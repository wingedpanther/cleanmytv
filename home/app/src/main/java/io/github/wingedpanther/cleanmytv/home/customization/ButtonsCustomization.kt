package io.github.wingedpanther.cleanmytv.home.customization

import android.content.Context
import android.view.KeyEvent
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.foundation.focusable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.onPreviewKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.tv.material3.Text
import io.github.wingedpanther.cleanmytv.home.ButtonMap
import io.github.wingedpanther.cleanmytv.home.ConfigStore
import io.github.wingedpanther.cleanmytv.home.HomeConfig
import io.github.wingedpanther.cleanmytv.home.KeyLog
import io.github.wingedpanther.cleanmytv.home.KeyService
import io.github.wingedpanther.cleanmytv.home.Memory
import io.github.wingedpanther.cleanmytv.home.TvApp
import io.github.wingedpanther.cleanmytv.home.customization.components.Alert
import io.github.wingedpanther.cleanmytv.home.customization.components.AlertType
import io.github.wingedpanther.cleanmytv.home.customization.components.DIALOG_BG
import io.github.wingedpanther.cleanmytv.home.customization.components.MUTED_COLOR
import io.github.wingedpanther.cleanmytv.home.customization.components.TvDestructiveButton
import io.github.wingedpanther.cleanmytv.home.customization.components.TvPrimaryButton
import io.github.wingedpanther.cleanmytv.home.customization.components.TvSecondaryButton
import io.github.wingedpanther.cleanmytv.home.customization.components.TvSwitch
import io.github.wingedpanther.cleanmytv.home.customization.components.stepAside
import io.github.wingedpanther.cleanmytv.home.customization.components.CARD_GOES
import io.github.wingedpanther.cleanmytv.home.customization.components.findable
import io.github.wingedpanther.cleanmytv.home.tr
import kotlinx.coroutines.delay
import io.github.wingedpanther.cleanmytv.home.buttonsJson
import org.json.JSONObject

/** What a button can do, worded as the desktop app's Remote buttons tab, in the TV's language. */
private fun actions() = listOf(
    "settings" to tr("Open Settings"), "inputs" to tr("Open Inputs"), "home" to tr("Go Home"), "launcher" to tr("Open CleanMyTV Home"), "back" to tr("Back"),
    "app" to tr("Open an app…"), "wifi" to tr("Open Wi-Fi"), "bluetooth" to tr("Open Bluetooth & remotes"),
    "display" to tr("Open Picture & sound"), "apps" to tr("Open the app list"), "sleep" to tr("Start the screensaver"),
    "search" to tr("Open Search"), "music" to tr("Music bars on or off"), "panel" to tr("Open Quick settings"),
    "themes" to tr("Open Themes"), "fireplace" to tr("Show the fireplace"), "memory" to tr("Clean memory"),
    "next_wallpaper" to tr("Next picture of the theme"), "brightness" to tr("Brightness: 10, 25, 50, 75, 100%"), "timer" to tr("Sleep timer: 15, 30, 60, 90, 120 min, off"), "customize" to tr("Open this editor"), "screentime" to tr("Open Screen time"), "none" to tr("Do nothing"),
)

/** The arrows, OK and Back move around Home and this editor, so they can't be given another job here. */
private val NAVIGATION = setOf(
    KeyEvent.KEYCODE_DPAD_UP, KeyEvent.KEYCODE_DPAD_DOWN, KeyEvent.KEYCODE_DPAD_LEFT, KeyEvent.KEYCODE_DPAD_RIGHT,
    KeyEvent.KEYCODE_DPAD_CENTER, KeyEvent.KEYCODE_ENTER, KeyEvent.KEYCODE_NUMPAD_ENTER, KeyEvent.KEYCODE_BACK,
)

/**
 * A button's name in the TV's language for the common ones ("Red button"), else Android's own, tidied:
 * KEYCODE_MEDIA_TOP_MENU -> "Media top menu". The desktop app names them the same (S25).
 */
private fun keyName(code: Int): String {
    val raw = KeyEvent.keyCodeToString(code).removePrefix("KEYCODE_")
    val known = mapOf(
        "PROG_RED" to tr("Red button"),
        "PROG_GREEN" to tr("Green button"),
        "PROG_YELLOW" to tr("Yellow button"),
        "PROG_BLUE" to tr("Blue button"),
        "GUIDE" to tr("Guide"),
        "TV_INPUT" to tr("Input"),
        "SETTINGS" to tr("Settings"),
        "INFO" to tr("Info"),
        "BOOKMARK" to tr("Bookmark"),
        "ASSIST" to tr("Assistant"),
        "VOICE_ASSIST" to tr("Voice"),
        "SEARCH" to tr("Search"),
        "MENU" to tr("Menu"),
        "MEDIA_PLAY_PAUSE" to tr("Play/pause"),
        "MEDIA_FAST_FORWARD" to tr("Fast forward"),
        "MEDIA_REWIND" to tr("Rewind"),
        "CHANNEL_UP" to tr("Channel up"),
        "CHANNEL_DOWN" to tr("Channel down"),
        "LAST_CHANNEL" to tr("Last channel"),
        "CAPTIONS" to tr("Subtitles"),
        "TV" to tr("TV"),
        "VOLUME_MUTE" to tr("Mute"),
    )
    return known[raw] ?: raw.lowercase().replace('_', ' ').replaceFirstChar { it.uppercase() }
}

/**
 * Remote buttons from the remote: press the button to give it a job, as the desktop app's button finder does.
 * Only the buttons mapped here change; every other button reaches the TV as before, and a mapped one fires
 * when it's let go, as Home's button service already does it.
 */
@Composable
fun ButtonsCustomization(config: HomeConfig, ctx: Context, apps: List<TvApp>) {
    var finding by remember { mutableStateOf(false) }
    // A found button (key and scan code) waiting for its job, and the job waiting for its app.
    var found by remember { mutableStateOf<Pair<Int, Int>?>(null) }
    var pickApp by remember { mutableStateOf(false) }
    // Whether the job being picked is the one for holding the button down.
    var forHold by remember { mutableStateOf(false) }
    val save = { next: List<ButtonMap> ->
        ConfigStore.update(ctx, JSONObject().put("buttons", buttonsJson(next)))
        KeyService.ensureOn(ctx)
    }
    val label = { action: String, app: String? ->
        if (action == "app") tr("Open {app}", "app" to (apps.firstOrNull { it.pkg == app }?.label ?: app.toString()))
        else actions().firstOrNull { it.first == action }?.second ?: action
    }
    // A new press job keeps the hold job, and a new hold job keeps the press job. One saved without a scan
    // code is the same button, and learns it now.
    val pick = { c: Int, scan: Int, action: String, app: String? ->
        val old = config.buttons.firstOrNull { it.code == c && (it.scan == scan || it.scan == 0) }
        val next = when {
            !forHold -> ButtonMap(c, action, app, old?.hold, old?.holdApp, scan)
            action == "none" -> ButtonMap(c, old?.action ?: "none", old?.app, scan = scan)
            else -> ButtonMap(c, old?.action ?: "none", old?.app, action, app, scan)
        }
        save(config.buttons.filter { it != old } + next)
        pickApp = false; found = null; forHold = false
    }
    // Buttons that share a key code (#148) show their scan codes, or they'd read the same.
    val name = { b: ButtonMap ->
        if (b.scan > 0 && config.buttons.count { it.code == b.code } > 1) "${keyName(b.code)} · ${b.scan}" else keyName(b.code)
    }

    Column(verticalArrangement = Arrangement.spacedBy(16.dp)) {
        TvSwitch(
            title = tr("Remote buttons"),
            subtitle = tr("Give spare buttons, like the colour buttons or a streaming app's, a new job"),
            modifier = Modifier.findable(tr("Sleep timer button")),
            checked = config.buttonsOn,
            onCheckedChange = {
                ConfigStore.update(ctx, JSONObject().put("buttons_on", it))
                KeyService.ensureOn(ctx)
            }
        )
        if (config.buttonsOn) {
            config.buttons.forEach { b ->
                Row(
                    Modifier.fillMaxWidth().clip(RoundedCornerShape(10.dp)).background(Color(0x11FFFFFF)).padding(12.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Column(Modifier.weight(1f)) {
                        Text(name(b), color = Color.White, fontSize = 15.sp, fontWeight = FontWeight.SemiBold)
                        Text(label(b.action, b.app), color = MUTED_COLOR, fontSize = 13.sp)
                        b.hold?.let { Text(tr("Held down: {job}", "job" to label(it, b.holdApp)), color = MUTED_COLOR, fontSize = 13.sp) }
                    }
                    TvSecondaryButton(text = tr("Change"), onClick = { forHold = false; found = b.code to b.scan })
                    TvSecondaryButton(text = tr("When held"), onClick = { forHold = true; found = b.code to b.scan })
                    val aside = stepAside(CARD_GOES)
                    TvDestructiveButton(text = tr("Remove"), onClick = { aside(); save(config.buttons.filter { it != b }) })
                }
            }
            ServiceNote(tr("mapped buttons do nothing"))
            TvPrimaryButton(text = tr("Add a button"), onClick = { finding = true })
            if (Memory.canClean.not()) Alert(text = tr("Clean memory doesn't work on Android 14 and later, so a button for it does nothing."), modifier = Modifier.fillMaxWidth())
        }
        // Both work on Home itself, so they don't need Remote buttons on.
        TvSwitch(
            title = tr("Number keys open the dock"),
            subtitle = tr("On Home, 1 opens the first app in the dock, 2 the second, and so on"),
            checked = config.numberKeys,
            onCheckedChange = { ConfigStore.update(ctx, JSONObject().put("number_keys", it)) }
        )
        TvSwitch(
            title = tr("Press Home twice for the last app"),
            subtitle = tr("Two quick presses of Home go back to the app you were in"),
            checked = config.homeTwice,
            onCheckedChange = { ConfigStore.update(ctx, JSONObject().put("home_twice", it)) }
        )
    }

    if (finding) FindButton(onDismiss = { finding = false }) { c, scan -> finding = false; found = c to scan }
    found?.let { (c, scan) ->
        if (pickApp) {
            val now = config.buttons.firstOrNull { it.code == c && it.scan == scan }
            Choose(tr("Which app should {button} open?", "button" to keyName(c)), apps.map { it.pkg to it.label }, onDismiss = { pickApp = false; found = null; forHold = false },
                current = if (forHold) now?.holdApp else now?.app) { pkg ->
                pick(c, scan, "app", pkg)
            }
        } else {
            val title = if (forHold) tr("What should holding {button} down do?", "button" to keyName(c)) else tr("What should {button} do?", "button" to keyName(c))
            val now = config.buttons.firstOrNull { it.code == c && it.scan == scan }
            Choose(title, actions().filter { it.first != "memory" || Memory.canClean }, onDismiss = { found = null; forHold = false },
                current = if (forHold) now?.hold ?: "none" else now?.action) { action ->
                if (action == "app") pickApp = true else pick(c, scan, action, null)
            }
        }
    }
}

/**
 * Waits for one press. Home's button service sees buttons the TV keeps from apps; while it listens, it logs
 * them. The editor's own window catches the rest. The arrows, OK and Back don't count.
 */
@Composable
private fun FindButton(onDismiss: () -> Unit, onFound: (code: Int, scan: Int) -> Unit) {
    val focus = remember { FocusRequester() }
    var note by remember { mutableStateOf("") }
    LaunchedEffect(Unit) {
        runCatching { focus.requestFocus() }
        val mark = KeyLog.mark()
        KeyService.listen()
        repeat(240) {
            delay(500)
            KeyLog.since(mark).lastOrNull { it.first !in NAVIGATION }?.let { onFound(it.first, it.second); return@LaunchedEffect }
        }
        onDismiss()
    }
    Dialog(onDismissRequest = onDismiss, properties = DialogProperties(usePlatformDefaultWidth = false)) {
        Box(
            Modifier.fillMaxSize().background(Color(0xBB000000)).focusRequester(focus).focusable().onPreviewKeyEvent { e ->
                val k = e.nativeKeyEvent.keyCode
                when {
                    k == KeyEvent.KEYCODE_BACK -> { if (e.type == KeyEventType.KeyUp) onDismiss(); true }
                    k in NAVIGATION -> { if (e.type == KeyEventType.KeyUp) note = tr("The arrows and OK move around Home, so they keep their job."); true }
                    else -> { if (e.type == KeyEventType.KeyUp) onFound(k, e.nativeKeyEvent.scanCode); true }
                }
            },
            contentAlignment = Alignment.Center
        ) {
            Column(
                Modifier.width(460.dp).clip(RoundedCornerShape(16.dp)).background(DIALOG_BG).padding(24.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Text(tr("Press the button on your remote"), color = Color.White, fontSize = 18.sp, fontWeight = FontWeight.Bold)
                Text(tr("Back cancels. If nothing happens, the TV handles that button itself and Home can't change it."), color = MUTED_COLOR, fontSize = 13.sp)
                if (note.isNotEmpty()) Alert(text = note, type = AlertType.WARNING, modifier = Modifier.fillMaxWidth())
            }
        }
    }
}

/**
 * Mapped buttons, App lock and the power-on input run in Home's button service. It comes on by itself where
 * CleanMyTV granted Home the secure-settings permission; elsewhere this says so, with [what] stops working.
 */
@Composable
internal fun ServiceNote(what: String) {
    var on by remember { mutableStateOf(KeyService.isOn) }
    LaunchedEffect(Unit) { repeat(10) { on = KeyService.isOn; if (on) return@LaunchedEffect; delay(500) } }
    if (!on) Alert(
        text = tr("Home's button service is off, so {what}. In CleanMyTV on your computer, open the Home screen step and press Update and use to turn it on.", "what" to what),
        type = AlertType.WARNING,
        modifier = Modifier.fillMaxWidth()
    )
}

/** Android 8 has no way for an app to turn the TV off, so where sleep is set this says what happens instead. */
@Composable
internal fun SleepNote() {
    if (KeyService.sleepsByScreensaver) Alert(text = tr("On Android 8 Home starts the screensaver instead of turning the TV off."), modifier = Modifier.fillMaxWidth())
}

/** A list of choices in a dialog, for a button's job or app. */
@Composable
internal fun Choose(title: String, options: List<Pair<String, String>>, onDismiss: () -> Unit, current: String? = null, onPick: (String) -> Unit) {
    val first = remember { FocusRequester() }
    // Opens on the value in use, ticked, so the owner sees what they'd change (S21).
    val start = options.indexOfFirst { it.first == current }.coerceAtLeast(0)
    val list = androidx.compose.foundation.lazy.rememberLazyListState(start)
    LaunchedEffect(Unit) { delay(150); runCatching { first.requestFocus() } }
    // A second press of the OK that opened this mustn't pick for the owner.
    val opened = remember { android.os.SystemClock.uptimeMillis() }
    val pick = { id: String -> if (android.os.SystemClock.uptimeMillis() - opened > 400) onPick(id) }
    Dialog(onDismissRequest = onDismiss, properties = DialogProperties(usePlatformDefaultWidth = false)) {
        Box(Modifier.fillMaxSize().background(Color(0xBB000000)), contentAlignment = Alignment.Center) {
            Column(
                Modifier.width(460.dp).clip(RoundedCornerShape(16.dp)).background(DIALOG_BG).padding(24.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Text(title, color = Color.White, fontSize = 18.sp, fontWeight = FontWeight.Bold)
                androidx.compose.foundation.lazy.LazyColumn(Modifier.fillMaxWidth().padding(top = 4.dp), state = list, verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    items(options.size) { i ->
                        val (id, text) = options[i]
                        TvSecondaryButton(text = if (id == current) "✓  $text" else text, onClick = { pick(id) }, modifier = Modifier.fillMaxWidth().then(if (i == start) Modifier.focusRequester(first) else Modifier))
                    }
                }
            }
        }
    }
}
