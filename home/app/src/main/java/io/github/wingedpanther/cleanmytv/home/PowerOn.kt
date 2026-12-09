package io.github.wingedpanther.cleanmytv.home

import android.content.Context
import android.content.Intent
import android.media.tv.TvContract
import android.media.tv.TvInputManager
import android.os.SystemClock
import android.util.Log

/**
 * Back to the input at power on (#94). Some TVs come back on the input that was on when they went to sleep;
 * with CleanMyTV Home as Home, others start on Home every time. KeyService notes which app was in front
 * when the screen went off, and if it was the app that shows the TV's inputs, opens that app again when the
 * screen comes on. The TV's input app opens on the last input it showed.
 *
 * The owner can pick one input instead ([HomeConfig.powerOnTarget]), for a TV used as a monitor or one that
 * should start on its channels: that input opens at every power on, whatever the TV slept on.
 */
object PowerOn {
    /** How long after the screen comes on to look: the TV puts its own screen up first. */
    const val SETTLE_MS = 2000L

    /** What power on does, and why, so a recorded log says where it stopped. */
    sealed interface Wake {
        data class Skip(val why: String) : Wake
        data class App(val pkg: String) : Wake
        data class Input(val id: String) : Wake
    }

    /**
     * [noted] is the input app in front at screen off, if any; [front] is what the TV put up on waking;
     * [inputApps] are the apps that show inputs; [inputs] the input ids the TV has.
     */
    fun decide(on: Boolean, target: String, noted: String?, front: String?, inputApps: Set<String>, inputs: Set<String>): Wake = when {
        !on -> Wake.Skip("switched off")
        target.isNotEmpty() && target !in inputs -> Wake.Skip("the TV has no input $target")
        // The TV, or a device on HDMI, picked an input already.
        target.isNotEmpty() && front != null && front in inputApps -> Wake.Skip("the TV is already on an input in $front")
        target.isNotEmpty() -> Wake.Input(target)
        noted == null -> Wake.Skip("nothing to go back to, the screen went off away from an input")
        front == noted -> Wake.Skip("the TV is already on $noted")
        else -> Wake.App(noted)
    }

    /** How long after the screen comes on to act. */
    fun delayMs(cfg: HomeConfig): Long = SETTLE_MS + cfg.powerOnWait * 1000L

    private fun prefs(ctx: Context) = ctx.getSharedPreferences("power_on", Context.MODE_PRIVATE)

    /**
     * The last [KEEP] things power on did, with the time, kept on the TV. A TV's own log can roll over in
     * minutes, and the morning start that fails is hours after the screen went off (#94). The desktop app's
     * Send a report reads them.
     */
    private const val KEEP = 40

    private fun note(ctx: Context, line: String) {
        Log.i(TAG, line)
        runCatching {
            val stamp = java.text.SimpleDateFormat("MM-dd HH:mm:ss", java.util.Locale.ROOT).format(java.util.Date())
            val old = prefs(ctx).getString("notes", "").orEmpty().split('\n').filter { it.isNotEmpty() }
            prefs(ctx).edit().putString("notes", (old + "$stamp $line").takeLast(KEEP).joinToString("\n")).apply()
        }
    }

    /** What [note] kept, oldest first. */
    fun notes(ctx: Context): List<String> = prefs(ctx).getString("notes", "").orEmpty().split('\n').filter { it.isNotEmpty() }

    /** The screen came on: noted, with the time, for [kept]. */
    fun screenOn(ctx: Context) {
        prefs(ctx).edit().putLong("on_at", SystemClock.elapsedRealtime()).apply()
        if (ConfigStore.config.value.powerOnInput) note(ctx, "screen on")
    }

    /** KeyService started: after a long standby some TVs stop it, and then it can't see the TV wake (#94). */
    fun started(ctx: Context) {
        if (ConfigStore.config.value.powerOnInput) note(ctx, "power on: watching for the screen")
    }

    /** A screen on shorter than this, then off again, keeps the input from before it. */
    const val SHORT_MS = 90_000L

    /**
     * What to go back to next time: [app] in front now, if it's an input. A TV can wake for a minute in the night
     * with Home in front and nobody watching; going off again then would forget the input it slept on (#94).
     * So within [SHORT_MS] of the screen coming on, [earlier] stays.
     */
    fun kept(app: String?, earlier: String?, onForMs: Long): String? = app ?: earlier?.takeIf { onForMs in 0 until SHORT_MS }

    /** The apps that open an HDMI port's picture, XGIMI's HDMI switcher or the tuner's channels, minus launchers. */
    fun inputApps(ctx: Context): Set<String> = runCatching {
        val tim = ctx.getSystemService(Context.TV_INPUT_SERVICE) as? TvInputManager ?: return emptySet()
        val uris = tim.tvInputList.map {
            if (it.isPassthroughInput) TvContract.buildChannelUriForPassthroughInput(it.id) else TvContract.buildChannelsUriForInput(it.id)
        } + TvContract.Channels.CONTENT_URI
        val pm = ctx.packageManager
        val launchers = pm.queryIntentActivities(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME), 0).map { it.activityInfo.packageName }.toSet()
        val views = uris.map { Intent(Intent.ACTION_VIEW, it) } + Intent(XGIMI_HDMI)
        views.flatMap { i -> pm.queryIntentActivities(i, 0).map { it.activityInfo.packageName } }.toSet() - launchers - ctx.packageName
    }.getOrDefault(emptySet())

    private fun inputIds(ctx: Context): Set<String> = runCatching {
        (ctx.getSystemService(Context.TV_INPUT_SERVICE) as? TvInputManager)?.tvInputList?.map { it.id }?.toSet()
    }.getOrNull() ?: emptySet()

    /**
     * The inputs the owner can pick: the TV's own tuner, HDMI and the other ports, named as the Inputs menu
     * names them. The tuner is there whatever the Live TV switch says, for a TV that should start on its
     * channels (#128).
     */
    fun choices(ctx: Context): List<Pair<String, String>> = tvInputs(ctx, liveTv = true)

    /**
     * The screen went off with [front] in front. The log line says what was in front and whether it counted
     * as an input, so a recorded log shows where a TV that wakes on Home lost the input (#94).
     */
    fun asleep(ctx: Context, front: String?) {
        val on = ConfigStore.config.value.powerOnInput
        val inputs = if (on) inputApps(ctx) else emptySet()
        val app = front?.takeIf { on && it in inputs }
        val p = prefs(ctx)
        val onFor = SystemClock.elapsedRealtime() - p.getLong("on_at", Long.MAX_VALUE)
        val keep = if (on) kept(app, p.getString("app", null) ?: p.getString("woke_from", null), onFor) else null
        p.edit().putString("app", keep).remove("woke_from").apply()
        if (on) note(ctx, "power on: screen off with $front in front, ${if (app != null) "an input" else "not an input"}; input apps: ${inputs.joinToString().ifEmpty { "none" }}" +
            if (keep != app) "; keeping $keep, the screen was on only ${onFor / 1000} s" else "")
    }

    /** The screen is on, or the TV started; [front] is what the TV put up. */
    fun awake(ctx: Context, front: String?) {
        val noted = prefs(ctx).getString("app", null)
        prefs(ctx).edit().remove("app").putString("woke_from", noted).apply()
        val cfg = ConfigStore.config.value
        if (!cfg.powerOnInput && noted == null) return
        val target = cfg.powerOnTarget
        val wake = decide(cfg.powerOnInput, target, noted, front, if (target.isEmpty()) emptySet() else inputApps(ctx), if (target.isEmpty()) emptySet() else inputIds(ctx))
        when (wake) {
            is Wake.Skip -> note(ctx, "power on: ${wake.why}")
            is Wake.Input -> {
                note(ctx, "power on: opening input ${wake.id}")
                openInput(ctx, wake.id)
            }
            is Wake.App -> {
                val pm = ctx.packageManager
                val open = pm.getLeanbackLaunchIntentForPackage(wake.pkg) ?: pm.getLaunchIntentForPackage(wake.pkg)
                if (open == null) { note(ctx, "power on: ${wake.pkg} has no screen to open"); return }
                runCatching { ctx.startActivity(open.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }
                    // Android can still drop a start from the background without an error; ActivityTaskManager logs that.
                    .onSuccess { note(ctx, "power on: opening ${wake.pkg}") }
                    .onFailure { note(ctx, "power on: $it") }
            }
        }
    }
}
