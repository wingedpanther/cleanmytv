package io.github.wingedpanther.cleanmytv.home

import android.accessibilityservice.AccessibilityService
import android.accessibilityservice.AccessibilityServiceInfo
import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.os.Build
import android.os.SystemClock
import android.provider.Settings
import android.util.Log
import android.view.KeyEvent
import android.view.accessibility.AccessibilityEvent
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.flow.collectLatest
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.launch
import org.json.JSONArray
import org.json.JSONObject

/** The last buttons the TV received, for the desktop app's button finder. */
object KeyLog {
    private class Press(val seq: Int, val code: Int, val scan: Int)
    private val keys = ArrayDeque<Press>()
    private var seq = 0

    @Synchronized
    fun add(code: Int, scan: Int) {
        keys.addLast(Press(++seq, code, scan))
        while (keys.size > 30) keys.removeFirst()
    }

    @Synchronized
    fun json(): JSONArray = JSONArray(keys.map {
        JSONObject().put("seq", it.seq).put("code", it.code).put("scan", it.scan).put("name", KeyEvent.keyCodeToString(it.code))
    })

    /** Where the log is now, so the on-TV button finder only looks at presses after it. */
    @Synchronized
    fun mark(): Int = seq

    /** Key and scan codes pressed after [mark], oldest first. */
    @Synchronized
    fun since(mark: Int): List<Pair<Int, Int>> = keys.filter { it.seq > mark }.map { it.code to it.scan }
}

/**
 * Remote buttons and the app lock's guard.
 *
 * Remote buttons, mapped from CleanMyTV. Only buttons in the map are handled (and swallowed, so the
 * TV doesn't also do its own thing); every other button returns false and reaches apps untouched.
 * That is the line upstream's key helper crossed in #26.
 *
 * Seeing buttons at all (key filtering) is only on while a button is mapped, or the desktop app's button
 * finder is listening. On some TVs filtering stops held buttons repeating, so volume went up one step per
 * press (#87); owners who map nothing keep the TV's own behaviour. A volume change stops the filtering for
 * a few seconds, so holding the button repeats again after the first step. Most TVs never show this
 * service the volume buttons, so it goes by the volume changing, as upstream's volume_pauses_filter does.
 *
 * It also sends a launcher that keeps taking Home back to CleanMyTV Home ([HomeConfig.stockRedirect]), and
 * goes back to the TV's input after the TV wakes ([PowerOn]).
 */
class KeyService : AccessibilityService() {
    // An unlock lasts until the TV sleeps, unless the owner picked 15 minutes or every time.
    private val screen = object : BroadcastReceiver() {
        override fun onReceive(c: Context, i: Intent) {
            when (i.action) {
                // A TV switched off again inside the wait opens nothing.
                Intent.ACTION_SCREEN_OFF -> { timer.removeCallbacks(wake); if (ConfigStore.config.value.lockFor != "boot") Lock.lockAll(); Guest.end(c); PowerOn.asleep(c, front); Limits.front(c, null) }
                Intent.ACTION_SCREEN_ON -> { PowerOn.screenOn(c); timer.removeCallbacks(wake); timer.postDelayed(wake, PowerOn.delayMs(ConfigStore.config.value)) }
            }
        }
    }

    private val volume = object : BroadcastReceiver() {
        override fun onReceive(c: Context, i: Intent) {
            if (System.currentTimeMillis() >= listenUntil && needsKeys(ConfigStore.config.value, false)) pauseForVolume()
        }
    }

    /** Power on's look at the screen, after the wait; it reads [front] when it runs. */
    private val wake = Runnable { PowerOn.awake(this, front) }

    /** The app whose screen is in front, from window changes; the volume bar and other overlays don't count. */
    private var front: String? = null

    override fun onServiceConnected() {
        running = this
        ConfigStore.load(this)
        registerReceiver(screen, IntentFilter(Intent.ACTION_SCREEN_OFF).apply { addAction(Intent.ACTION_SCREEN_ON) })
        registerReceiver(volume, IntentFilter(VOLUME_CHANGED))
        Keyboard.watch(this)
        PowerOn.started(this)
        // A cold start: the service comes up with the TV, and the input it was on may be due back.
        if (SystemClock.elapsedRealtime() < 5 * 60_000L) timer.postDelayed(wake, PowerOn.delayMs(ConfigStore.config.value) + PowerOn.SETTLE_MS)
        scope.launch {
            ConfigStore.config.map { needsKeys(it, false) to (it.stockRedirect == LauncherRedirect.AMAZON) }
                .distinctUntilChanged().collect { updateServiceInfo() }
        }
        scope.launch {
            ConfigStore.config.map { it.screenGoal }.distinctUntilChanged().collectLatest { goal -> if (goal > 0) watchGoal(goal) }
        }
        scope.launch {
            ConfigStore.config.map { Triple(it.bedtimeOn, it.bedtimeAt, it.bedtimeDays) }
                .distinctUntilChanged().collect { Bedtime.schedule(this@KeyService) }
        }
        Log.i(TAG, "key service on")
    }

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)

    /** Request buttons and Amazon layout events independently, only while each is needed. */
    private fun updateServiceInfo() {
        val now = System.currentTimeMillis()
        val cfg = ConfigStore.config.value
        val on = needsKeys(cfg, now < listenUntil, now < pausedUntil)
        val watchAmazon = cfg.stockRedirect == LauncherRedirect.AMAZON
        runCatching {
            serviceInfo = serviceInfo.apply {
                eventTypes = if (watchAmazon) eventTypes or AMAZON_EVENTS else eventTypes and AMAZON_EVENTS.inv()
                flags = if (watchAmazon) flags or AccessibilityServiceInfo.FLAG_REPORT_VIEW_IDS else flags and AccessibilityServiceInfo.FLAG_REPORT_VIEW_IDS.inv()
                flags = if (on) flags or AccessibilityServiceInfo.FLAG_REQUEST_FILTER_KEY_EVENTS else flags and AccessibilityServiceInfo.FLAG_REQUEST_FILTER_KEY_EVENTS.inv()
            }
        }.onFailure { Log.w(TAG, "service info: $it") }
        Log.i(TAG, "key filter ${if (on) "on" else "off"}")
    }

    override fun onKeyEvent(event: KeyEvent): Boolean {
        if (event.action == KeyEvent.ACTION_DOWN && event.repeatCount == 0) KeyLog.add(event.keyCode, event.scanCode)
        // The bedtime note is up: any button keeps the TV on, and does nothing else.
        if (Bedtime.warning && event.action == KeyEvent.ACTION_DOWN) { keepAwake(); swallowUp = event.keyCode; return true }
        if (event.action == KeyEvent.ACTION_UP && event.keyCode == swallowUp) { swallowUp = -1; return true }
        val cfg = ConfigStore.config.value
        val map = if (cfg.buttonsOn) cfg.buttons.forKey(event.keyCode, event.scanCode) else null
        if (map == null) {
            if (event.keyCode in VOLUME_KEYS && System.currentTimeMillis() >= listenUntil) pauseForVolume()
            return false
        }
        // A button with a hold job waits to see which it is: held past HOLD_MS runs the hold job at once,
        // let go sooner runs the press job. Without one, the press job runs on release as before.
        when {
            event.action == KeyEvent.ACTION_DOWN && event.repeatCount == 0 -> {
                timer.removeCallbacks(holdJob)
                held = false
                val hold = map.hold
                if (hold != null) {
                    holdJob = Runnable { held = true; run(map.code, hold, map.holdApp) }
                    timer.postDelayed(holdJob, HOLD_MS)
                }
            }
            event.action == KeyEvent.ACTION_UP -> {
                timer.removeCallbacks(holdJob)
                if (!held) run(map.code, map.action, map.app)
                held = false
            }
        }
        return true
    }

    /** This press went through as usual; the ones after it, for a few seconds, never pass the filter. */
    private fun pauseForVolume() {
        val first = System.currentTimeMillis() >= pausedUntil
        pausedUntil = System.currentTimeMillis() + VOLUME_PAUSE_MS
        if (first) updateServiceInfo()
        timer.removeCallbacks(endPause)
        timer.postDelayed(endPause, VOLUME_PAUSE_MS + 100)
    }

    private var swallowUp = -1
    private var note: android.view.View? = null

    private val bedtimeSleep = Runnable {
        hideNote()
        Bedtime.warningUntil = 0L
        updateServiceInfo()
        if (!sleep(this)) Log.w(TAG, "bedtime: sleep didn't go through")
        Bedtime.schedule(this)
    }

    /**
     * Screen time's daily goal: once the TV has been on [goal] minutes today, a note says so over whatever is
     * on, once a day. It looks again when the goal could next be reached, and at least every 5 minutes.
     */
    private suspend fun watchGoal(goal: Int) {
        val prefs = getSharedPreferences("screentime", MODE_PRIVATE)
        while (true) {
            val today = java.time.LocalDate.now()
            val used = kotlinx.coroutines.withContext(Dispatchers.IO) { ScreenTime.days(this@KeyService, today)?.lastOrNull()?.total }
            val left = if (used == null) 5 * 60_000L else goal * 60_000L - used
            if (used != null && left <= 0 && prefs.getString("goal_said", null) != today.toString()) {
                prefs.edit().putString("goal_said", today.toString()).apply()
                showNote(tr("{time} on the TV today", "time" to ScreenTime.words(used)))
                timer.postDelayed({ if (!Bedtime.warning) hideNote() }, 10_000L)
            }
            // Said already, or no usage access: look again in a while for tomorrow's or for the access.
            kotlinx.coroutines.delay(if (left <= 0) 5 * 60_000L else left.coerceIn(60_000L, 5 * 60_000L))
        }
    }

    /** A minute before bedtime: say so over whatever is on, and listen for any button. */
    fun bedtimeNote() {
        Bedtime.warningUntil = System.currentTimeMillis() + Bedtime.WARN_MS + 5_000L
        updateServiceInfo()
        showNote(tr("The TV turns off in a minute for bedtime. Press any button to keep it on."))
        timer.removeCallbacks(bedtimeSleep)
        timer.postDelayed(bedtimeSleep, Bedtime.WARN_MS)
    }

    private fun keepAwake() {
        Bedtime.warningUntil = 0L
        timer.removeCallbacks(bedtimeSleep)
        hideNote()
        android.widget.Toast.makeText(this, tr("Bedtime skipped for tonight"), android.widget.Toast.LENGTH_SHORT).show()
        // Later, so the button's release is still caught.
        timer.postDelayed({ updateServiceInfo() }, 1_000L)
        Bedtime.schedule(this)
    }

    /** A note above every app: an accessibility overlay needs no extra permission. */
    private fun showNote(text: String) {
        hideNote()
        val wm = getSystemService(android.view.WindowManager::class.java) ?: return
        val d = resources.displayMetrics.density
        val view = android.widget.TextView(this).apply {
            this.text = text
            setTextColor(android.graphics.Color.WHITE)
            textSize = 18f
            setPadding((24 * d).toInt(), (14 * d).toInt(), (24 * d).toInt(), (14 * d).toInt())
            background = android.graphics.drawable.GradientDrawable().apply { setColor(0xE6202020.toInt()); cornerRadius = 14 * d }
        }
        val lp = android.view.WindowManager.LayoutParams(
            android.view.WindowManager.LayoutParams.WRAP_CONTENT, android.view.WindowManager.LayoutParams.WRAP_CONTENT,
            android.view.WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
            android.view.WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or android.view.WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE,
            android.graphics.PixelFormat.TRANSLUCENT
        ).apply { gravity = android.view.Gravity.TOP or android.view.Gravity.CENTER_HORIZONTAL; y = (40 * d).toInt() }
        runCatching { wm.addView(view, lp); note = view }.onFailure { Log.w(TAG, "bedtime note: $it") }
    }

    private fun hideNote() {
        note?.let { v -> runCatching { getSystemService(android.view.WindowManager::class.java)?.removeView(v) } }
        note = null
    }

    private var holdJob = Runnable {}
    private var held = false

    private fun run(code: Int, action: String, app: String?) =
        runCatching { perform(action, app) }.onFailure { Log.w(TAG, "button $code: $it") }

    private fun perform(action: String, app: String?) {
        when (action) {
            "home" -> performGlobalAction(GLOBAL_ACTION_HOME)
            // On TVs that won't let another launcher be Home, the Home button can still open this one (#137).
            "launcher" -> bringHome()
            "back" -> performGlobalAction(GLOBAL_ACTION_BACK)
            "none" -> Unit
            "inputs" -> startActivity(Intent(this, MainActivity::class.java).putExtra(MainActivity.OPEN, "inputs").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            "music" -> ConfigStore.update(this, JSONObject().put("visualiser", !ConfigStore.config.value.visualiser))
            "timer" -> SleepTimer.next(this)
            "panel", "themes", "customize" -> startActivity(Intent(this, MainActivity::class.java).putExtra(MainActivity.OPEN, action).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            "next_wallpaper" -> ThemePack.next(this)
            "fireplace" -> startActivity(Intent(this, FireplaceActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            "screentime" -> ScreenTimeApps.open(this)
            "memory" -> if (Memory.canClean) scope.launch { Memory.cleanAndSay(this@KeyService) }
            "brightness" -> android.widget.Toast.makeText(this, TvSettings.nextBrightness(this)?.let { tr("Brightness {n}%", "n" to it) } ?: tr("Brightness needs CleanMyTV's permission"), android.widget.Toast.LENGTH_SHORT).show()
            "app" -> if (InputTiles.isInput(app)) InputTiles.open(this, app!!) else app?.let { pkg ->
                (packageManager.getLeanbackLaunchIntentForPackage(pkg) ?: packageManager.getLaunchIntentForPackage(pkg))
                    ?.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)?.let { startActivity(it) }
            }
            else -> quickActions()[action]?.let { a -> resolve(this, a)?.let { startActivity(it) } }
        }
    }

    /** A locked app came to the front, however it was opened: cover it with the PIN pad. */
    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        val pkg = event?.packageName?.toString() ?: return
        if (event.eventType != AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) {
            // Fire TV moves between its Settings grid and Home without changing activities.
            // Coalesce frequent content/focus events; unrelated apps never trigger a layout read.
            if (pkg == LauncherRedirect.AMAZON && amazonHomeWindow &&
                ConfigStore.config.value.stockRedirect == pkg && !amazonCheckPending) {
                amazonCheckPending = true
                redirect.postDelayed({
                    amazonCheckPending = false
                    if (amazonHomeWindow && mayRedirect(pkg)) bringHome()
                }, 300)
            }
            return
        }
        val cls = event.className?.toString()
        val activity = cls != null && isActivity(pkg, cls)
        if (activity) {
            front = pkg
            Limits.front(this, pkg)
            amazonHomeWindow = pkg == LauncherRedirect.AMAZON && cls in homeActivities(pkg)
        }
        // Fire OS won't let the Amazon launcher be disabled or replaced as Home, and Google TV's launcher may
        // be left on for apps that need it (#99), so it opens at boot and on every Home press. Bring CleanMyTV
        // Home back in front of its home screen, but not of its other screens: Fire TV's Settings live in
        // Amazon's launcher. Android blocks app starts for about 5 s after a Home press, hence the retry.
        val stock = ConfigStore.config.value.stockRedirect
        val now = android.os.SystemClock.elapsedRealtime()
        if (pkg == stock) {
            if (sendsBack(cls, homeActivities(pkg), activity)) {
                cancelRedirect()
                if (!onPurpose.isOn(now)) LauncherRedirect.scheduleRetries(redirect::postDelayed, { mayRedirect(pkg) }, ::bringHome)
                return
            }
            if (activity) {
                cancelRedirect()
                if (pkg == LauncherRedirect.GOOGLE_TV) onPurpose.opened(now)
            }
        } else if (pkg == LauncherRedirect.ASSISTANT) {
            cancelRedirect()
            if (stock.isNotEmpty()) onPurpose.assistantUp(now)
        } else {
            if (activity) onPurpose.otherApp()
            if (LauncherRedirect.cancels(activity, ownHome = pkg == packageName && cls == MainActivity::class.java.name)) cancelRedirect()
        }
        Lock.seen(pkg, lockScreen = event.className?.toString()?.endsWith("LockActivity") == true)
        if (pkg == packageName || pkg == LockActivity.showing || Lock.justBackedOut(pkg)) return
        if (Lock.needsPin(this, pkg)) runCatching { startActivity(LockActivity.intent(this, pkg)) }.onFailure { Log.w(TAG, "lock $pkg: $it") }
        else if (activity) checkLimit(pkg)
    }

    /** Daily limits: out of time now, the PIN pad covers the app; otherwise look again when its time runs out. */
    private fun checkLimit(pkg: String) {
        timer.removeCallbacks(limitCheck)
        val left = Limits.left(this, pkg) ?: return
        if (left > 0) { limitCheck = Runnable { if (front == pkg) checkLimit(pkg) }; timer.postDelayed(limitCheck, left + 500); return }
        runCatching { startActivity(LockActivity.intent(this, pkg, limit = true)) }.onFailure { Log.w(TAG, "limit $pkg: $it") }
    }
    private var limitCheck = Runnable {}

    private var amazonHomeWindow = false
    private val onPurpose = LauncherRedirect.OnPurpose()
    private var amazonCheckPending = false

    private fun cancelRedirect() {
        redirect.removeCallbacksAndMessages(null)
        amazonCheckPending = false
    }

    private fun bringHome() {
        runCatching {
            startActivity(Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_REORDER_TO_FRONT))
        }.onFailure { Log.w(TAG, "home back: $it") }
    }

    /** No text is read: only Amazon's Settings control IDs and visibility, while redirecting Amazon. */
    private fun mayRedirect(pkg: String): Boolean {
        if (ConfigStore.config.value.stockRedirect != pkg) return false
        if (pkg != LauncherRedirect.AMAZON) return true
        val root = rootInActiveWindow ?: return false
        return try {
            if (root.packageName?.toString() != pkg) false
            else {
                val visibleSettings = LauncherRedirect.SETTINGS_IDS.any { id ->
                    val nodes = root.findAccessibilityNodeInfosByViewId(id).orEmpty()
                    try { nodes.any { it.isVisibleToUser } }
                    finally { nodes.forEach { it.recycle() } }
                }
                LauncherRedirect.mayReturn(pkg, root.packageName?.toString(), visibleSettings)
            }
        } finally { root.recycle() }
    }

    private val activities = HashMap<String, Boolean>()
    private val homes = HashMap<String, Set<String>>()

    /** A window class that is one of the app's activities, as opposed to a dialog, toast or the volume bar. */
    private fun isActivity(pkg: String, cls: String): Boolean = activities.getOrPut("$pkg/$cls") {
        runCatching { packageManager.getActivityInfo(ComponentName(pkg, cls), PackageManager.MATCH_DISABLED_COMPONENTS) }.isSuccess
    }

    private fun homeActivities(pkg: String): Set<String> = homes.getOrPut(pkg) {
        runCatching {
            packageManager.queryIntentActivities(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME).setPackage(pkg), PackageManager.MATCH_DISABLED_COMPONENTS)
                .flatMap { listOfNotNull(it.activityInfo.name, it.activityInfo.targetActivity) }.toSet()
        }.getOrDefault(emptySet())
    }

    private val redirect = android.os.Handler(android.os.Looper.getMainLooper())
    // Its own handler: window changes clear `redirect`'s queue.
    private val timer = android.os.Handler(android.os.Looper.getMainLooper())
    private val stopListening = Runnable { updateServiceInfo() }
    private val endPause = Runnable { updateServiceInfo() }
    @Volatile private var pausedUntil = 0L

    override fun onDestroy() {
        hideNote()
        cancelRedirect()
        timer.removeCallbacksAndMessages(null)
        scope.cancel()
        if (running === this) running = null
        runCatching { unregisterReceiver(screen) }
        runCatching { unregisterReceiver(volume) }
        super.onDestroy()
    }

    override fun onInterrupt() {}

    companion object {
        /** The service while it's on, so the fireplace timer can put the TV to sleep. */
        @Volatile var running: KeyService? = null

        /** Until when the button finder wants every button, whether or not one is mapped. */
        @Volatile private var listenUntil = 0L

        private const val AMAZON_EVENTS = AccessibilityEvent.TYPE_WINDOW_CONTENT_CHANGED or AccessibilityEvent.TYPE_VIEW_FOCUSED

        /** AudioManager's own broadcast when a stream's volume changes; not in the public API, sent on every TV. */
        private const val VOLUME_CHANGED = "android.media.VOLUME_CHANGED_ACTION"
        private val VOLUME_KEYS = setOf(KeyEvent.KEYCODE_VOLUME_UP, KeyEvent.KEYCODE_VOLUME_DOWN, KeyEvent.KEYCODE_VOLUME_MUTE)
        /** How long an unmapped volume press stops the filtering: long enough to hold it, short enough not to miss a mapped button. */
        const val VOLUME_PAUSE_MS = 4000L
        /** How long a button is held before its hold job runs instead of its press job. */
        const val HOLD_MS = 600L

        /** Mapped buttons need the TV's buttons, except just after a volume press; the finder needs them while it listens. */
        fun needsKeys(cfg: HomeConfig, listening: Boolean, volumePaused: Boolean = false) =
            listening || Bedtime.warning || (!volumePaused && cfg.buttonsOn && cfg.buttons.isNotEmpty())

        /** The service has work while any of these is on. */
        fun needsService(cfg: HomeConfig) = cfg.buttonsOn || cfg.lockOn || cfg.stockRedirect.isNotEmpty() || cfg.powerOnInput || cfg.limits.isNotEmpty() || cfg.bedtimeOn || cfg.screenGoal > 0

        /**
         * Whether a window of such a launcher is its home screen. Only another of its own activities says no;
         * a class Android doesn't name, or a launcher whose home activity can't be read, keeps the old redirect.
         */
        fun sendsBack(cls: String?, homes: Set<String>, activity: Boolean): Boolean =
            cls == null || homes.isEmpty() || cls in homes || !activity

        /** The desktop app's button finder asked for the last buttons: listen for the next two minutes. */
        fun listen() {
            val first = System.currentTimeMillis() >= listenUntil
            listenUntil = System.currentTimeMillis() + 2 * 60_000L
            val s = running ?: return
            // Called on a binder thread; the service's info changes on the main one.
            if (first) s.timer.post { s.updateServiceInfo() }
            s.timer.removeCallbacks(s.stopListening)
            s.timer.postDelayed(s.stopListening, 2 * 60_000L + 500)
        }

        /** Whether the service is running, so the on-TV editor can say when mapped buttons won't work yet. */
        val isOn: Boolean get() = running != null

        /**
         * Screen off, as the power button would: Android 9's lock-screen action, which needs the key service
         * on. Android 8 has no such action for apps, so there the screensaver starts instead, and many TVs turn
         * the panel off after it has run a while. False when neither can happen.
         */
        fun sleep(ctx: Context? = running): Boolean {
            val saver = if (Build.VERSION.SDK_INT < LOCK_SDK) ctx?.let(::screensaver) else null
            return when (sleepBy(Build.VERSION.SDK_INT, running != null, saver != null)) {
                SleepBy.LOCK -> running?.performGlobalAction(GLOBAL_ACTION_LOCK_SCREEN) ?: false
                SleepBy.SCREENSAVER -> runCatching { ctx!!.startActivity(saver) }.onFailure { Log.w(TAG, "screensaver: $it") }.isSuccess
                SleepBy.NONE -> false
            }
        }

        /** GLOBAL_ACTION_LOCK_SCREEN came with Android 9. */
        const val LOCK_SDK = 28

        /** Whether this TV sleeps by starting the screensaver, so the editor can say so where sleep is set. */
        val sleepsByScreensaver: Boolean get() = Build.VERSION.SDK_INT < LOCK_SDK

        fun sleepBy(sdk: Int, serviceOn: Boolean, screensaver: Boolean): SleepBy = when {
            sdk >= LOCK_SDK -> if (serviceOn) SleepBy.LOCK else SleepBy.NONE
            screensaver -> SleepBy.SCREENSAVER
            else -> SleepBy.NONE
        }

        /** The system's "start screensaver now" screen, or TV Settings' sleep action, when this TV has one. */
        private fun screensaver(ctx: Context): Intent? = Screensaver.ways(ctx).firstOrNull()

        /**
         * Some TVs take this service out of the accessibility list when they restart, so mapped buttons, the
         * app lock, the Home redirect and the power-on input stopped until the desktop app saved something
         * (#78). Home puts it back itself, with the secure-settings permission CleanMyTV granted. Without that
         * permission nothing changes.
         */
        fun ensureOn(ctx: Context, force: Boolean = false) {
            if (!force && !needsService(ConfigStore.config.value)) return
            val me = ComponentName(ctx, KeyService::class.java)
            val r = ctx.contentResolver
            val list = Settings.Secure.getString(r, Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES).orEmpty()
                .split(':').filter { it.isNotBlank() && it != "null" }
            val listed = list.any { ComponentName.unflattenFromString(it) == me }
            val on = Settings.Secure.getInt(r, Settings.Secure.ACCESSIBILITY_ENABLED, 0) == 1
            if (listed && on) return
            runCatching {
                if (!listed) Settings.Secure.putString(r, Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES, (list + me.flattenToString()).joinToString(":"))
                Settings.Secure.putInt(r, Settings.Secure.ACCESSIBILITY_ENABLED, 1)
                Log.i(TAG, "key service switched back on")
            }.onFailure { Log.w(TAG, "key service: $it") }
        }
    }
}

/** How the TV goes to sleep: the lock-screen action, the screensaver on Android 8, or not at all. */
enum class SleepBy { LOCK, SCREENSAVER, NONE }

/** At boot, before anyone presses Home: Fire TV opens Amazon's launcher first and needs the service to leave it. */
class BootReceiver : BroadcastReceiver() {
    override fun onReceive(c: Context, i: Intent) {
        if (i.action != Intent.ACTION_BOOT_COMPLETED) return
        ConfigStore.load(c)
        Guest.end(c)
        KeyService.ensureOn(c)
        Keyboard.restore(c)
        Keyboard.watch(c)
    }
}
