package io.github.wingedpanther.cleanmytv.home

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.drawable.Drawable
import android.os.Bundle
import android.os.SystemClock
import android.util.Log
import android.view.KeyEvent
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.runtime.getValue
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.core.graphics.drawable.toBitmap

const val TAG = "CMTVHome"

/**
 * [tint]: the icon's main colour, darkened, for the tile behind an app that has no TV banner (#4).
 * [colour]: the same for every app, banner or icon, for the background that follows focus.
 * [installed]: when the app was first installed, which an update keeps (NewApps); 0 for input tiles.
 */
data class TvApp(val pkg: String, val label: String, val art: ImageBitmap, val banner: Boolean, val launch: Intent, val tint: Int? = null, val colour: Int? = null, val glyph: Glyph? = null, val installed: Long = 0L)

class MainActivity : ComponentActivity() {
    private val visualiser = Visualiser()
    /** Bumped when apps are installed or removed, or Home comes back into view, so the list reloads. */
    private val appsVersion = mutableIntStateOf(0)
    /** Something a remote button asked Home to open; HomeScreen clears it. */
    private val open = androidx.compose.runtime.mutableStateOf<String?>(null)

    private val packages = object : BroadcastReceiver() {
        override fun onReceive(c: Context, i: Intent) { appsVersion.intValue++ }
    }

    /** Guest mode ends when the TV sleeps. The key service does the same, for when Home isn't running. */
    private val asleep = object : BroadcastReceiver() {
        override fun onReceive(c: Context, i: Intent) { Guest.end(c) }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        val created = SystemClock.uptimeMillis()
        super.onCreate(savedInstanceState)
        ConfigStore.load(this)
        KeyService.ensureOn(this)
        Keyboard.watch(this)
        Fire.syncDream(this)
        TvNote.load(this)
        Guest.load(this)
        registerReceiver(asleep, IntentFilter(Intent.ACTION_SCREEN_OFF))
        open.value = intent.getStringExtra(OPEN)
        setContent {
            val cfg by ConfigStore.config.collectAsState()
            // Glass and Teletext bring their own type; Teletext sets its own face on each page.
            HomeFont(if (cfg.layout in setOf("glass", "carousel", "fan")) "default" else cfg.font) { HomeScreen(visualiser, appsVersion.intValue, open) }
        }
        // Home is the bottom of the stack: Back here stays here instead of closing Home (#69). Folders,
        // Inputs and the panels are dialogs, so Back still closes those first.
        onBackPressedDispatcher.addCallback(this, object : androidx.activity.OnBackPressedCallback(true) { override fun handleOnBackPressed() {} })
        window.decorView.post { Log.i(TAG, "first frame ${SystemClock.uptimeMillis() - created} ms after onCreate") }
        registerReceiver(packages, IntentFilter().apply {
            addAction(Intent.ACTION_PACKAGE_ADDED)
            addAction(Intent.ACTION_PACKAGE_REMOVED)
            addAction(Intent.ACTION_PACKAGE_CHANGED)
            addDataScheme("package")
        })
    }

    override fun onDestroy() {
        unregisterReceiver(packages)
        unregisterReceiver(asleep)
        super.onDestroy()
    }

    override fun onStart() {
        super.onStart()
        NowPlaying.start(this)
    }

    override fun onResume() {
        super.onResume()
        appsVersion.intValue++
        Keyboard.check(this)
        visualiser.inFront = true
        if (ConfigStore.config.value.visualiser) visualiser.start(this)
    }

    // The music bars let go before the next app starts, not after it has drawn (#140).
    override fun onPause() {
        visualiser.inFront = false
        visualiser.stop()
        super.onPause()
    }

    override fun onStop() {
        NowPlaying.stop()
        super.onStop()
    }

    // Buttons Home sees go to the button finder too, for TVs where the key service is off. Nothing is swallowed.
    override fun dispatchKeyEvent(event: KeyEvent): Boolean {
        if (event.action == KeyEvent.ACTION_DOWN && event.repeatCount == 0) KeyLog.add(event.keyCode, event.scanCode)
        return super.dispatchKeyEvent(event)
    }

    // A mapped button can ask Home to open something, such as the Inputs picker. A Home press arrives here too,
    // without the extra: two of them close together go back to the last app.
    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        intent.getStringExtra(OPEN)?.let { open.value = it; return }
        if (!intent.hasCategory(Intent.CATEGORY_HOME)) return
        val now = SystemClock.uptimeMillis()
        if (now - lastHome < TWICE_MS && ConfigStore.config.value.homeTwice) { open.value = LAST; lastHome = 0L } else lastHome = now
    }
    private var lastHome = 0L

    companion object {
        const val OPEN = "open"
        /** What [open] says for Home pressed twice. */
        const val LAST = "last"
        private const val TWICE_MS = 600L
    }
}

/** TV apps (with their banners), then phone apps that only have an icon. [glyphs]: also each app's logo, for the icon styles. */
fun loadApps(ctx: Context, glyphs: Boolean): List<TvApp> {
    val pm = ctx.packageManager
    val self = ctx.packageName
    val seen = HashSet<String>()
    val out = ArrayList<TvApp>()
    for ((category, isTv) in listOf(Intent.CATEGORY_LEANBACK_LAUNCHER to true, Intent.CATEGORY_LAUNCHER to false)) {
        for (ri in pm.queryIntentActivities(Intent(Intent.ACTION_MAIN).addCategory(category), 0)) {
            val ai = ri.activityInfo
            if (ai.packageName == self || !seen.add(ai.packageName)) continue
            val banner: Drawable? = if (isTv) ai.loadBanner(pm) ?: ai.applicationInfo.loadBanner(pm) else null
            val art = runCatching {
                (banner ?: ai.loadIcon(pm)).toBitmap(if (banner != null) 320 else 128, if (banner != null) 180 else 128)
            }.getOrNull() ?: continue
            val launch = Intent(Intent.ACTION_MAIN).addCategory(category)
                .setClassName(ai.packageName, ai.name)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_RESET_TASK_IF_NEEDED)
            val colour = tileTint(art)
            val glyph = if (glyphs) IconArt.glyph(ctx, ai.packageName, ai.loadIcon(pm)) else null
            val installed = runCatching { pm.getPackageInfo(ai.packageName, 0).firstInstallTime }.getOrDefault(0L)
            out += TvApp(ai.packageName, ri.loadLabel(pm).toString(), art.asImageBitmap(), banner != null, launch, if (banner == null) colour else null, colour, glyph, installed)
        }
    }
    if (ConfigStore.config.value.inputTiles) out += InputTiles.apps(ctx)
    return out
}

/**
 * A tile colour from an icon: the average of its colourful pixels, weighted by how colourful they are,
 * then darkened so white text and the icon stand out. Null for grey or white icons, which keep the plain tile.
 */
fun tileTint(icon: Bitmap): Int? {
    var r = 0.0; var g = 0.0; var b = 0.0; var weight = 0.0
    val hsv = FloatArray(3)
    // Every 4th pixel: 1,024 reads for a 128 px icon, 3,600 for a 320x180 banner. Cheap enough for a 2 GB box.
    for (y in 0 until icon.height step 4) for (x in 0 until icon.width step 4) {
        val c = icon.getPixel(x, y)
        if (android.graphics.Color.alpha(c) < 200) continue
        android.graphics.Color.colorToHSV(c, hsv)
        val w = (hsv[1] * hsv[2]).toDouble()
        if (w < 0.15) continue
        r += android.graphics.Color.red(c) * w; g += android.graphics.Color.green(c) * w; b += android.graphics.Color.blue(c) * w; weight += w
    }
    if (weight < 8) return null
    android.graphics.Color.colorToHSV(android.graphics.Color.rgb((r / weight).toInt(), (g / weight).toInt(), (b / weight).toInt()), hsv)
    hsv[1] = hsv[1].coerceIn(0.35f, 0.75f)
    hsv[2] = hsv[2].coerceAtMost(0.42f)
    return android.graphics.Color.HSVToColor(hsv)
}

/** The same apps as loadApps, names only, for the desktop app's editor. */
fun listApps(pm: PackageManager, self: String): org.json.JSONArray {
    val seen = HashSet<String>()
    val out = org.json.JSONArray()
    for ((category, isTv) in listOf(Intent.CATEGORY_LEANBACK_LAUNCHER to true, Intent.CATEGORY_LAUNCHER to false)) {
        for (ri in pm.queryIntentActivities(Intent(Intent.ACTION_MAIN).addCategory(category), 0)) {
            val pkg = ri.activityInfo.packageName
            if (pkg == self || !seen.add(pkg)) continue
            out.put(org.json.JSONObject().put("pkg", pkg).put("label", ri.loadLabel(pm).toString()).put("tv", isTv))
        }
    }
    return out
}

/** The order from CleanMyTV first, then everything else alphabetically; hidden apps left out. */
fun arrange(apps: List<TvApp>, cfg: HomeConfig): List<TvApp> {
    val byPkg = apps.associateBy { it.pkg }
    val first = cfg.order.mapNotNull { byPkg[it] }
    val rest = apps.filter { it.pkg !in cfg.order }.sortedBy { it.label.lowercase() }
    return (first + rest).filter { it.pkg !in cfg.hidden }
}
