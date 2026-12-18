package io.github.wingedpanther.cleanmytv.home.customization

import android.content.Context
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.runtime.Composable
import androidx.compose.runtime.MutableState
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.tv.material3.Text
import io.github.wingedpanther.cleanmytv.home.ConfigStore
import io.github.wingedpanther.cleanmytv.home.DayNight
import io.github.wingedpanther.cleanmytv.home.HomeConfig
import io.github.wingedpanther.cleanmytv.home.PackTheme
import io.github.wingedpanther.cleanmytv.home.Slides
import io.github.wingedpanther.cleanmytv.home.ThemePack
import io.github.wingedpanther.cleanmytv.home.Wallpapers
import io.github.wingedpanther.cleanmytv.home.customization.components.Alert
import io.github.wingedpanther.cleanmytv.home.customization.components.MUTED_COLOR
import io.github.wingedpanther.cleanmytv.home.customization.components.TextPrompt
import io.github.wingedpanther.cleanmytv.home.customization.components.TvPrimaryButton
import io.github.wingedpanther.cleanmytv.home.customization.components.TvSecondaryButton
import io.github.wingedpanther.cleanmytv.home.customization.components.TvSwitch
import io.github.wingedpanther.cleanmytv.home.customization.components.stepAside
import io.github.wingedpanther.cleanmytv.home.customization.components.CARD_GOES
import io.github.wingedpanther.cleanmytv.home.customization.components.findable
import io.github.wingedpanther.cleanmytv.home.customization.components.TvRadioGroup
import io.github.wingedpanther.cleanmytv.home.customization.components.TvDestructiveButton
import io.github.wingedpanther.cleanmytv.home.tr
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject

/** A time of day as the TV writes it: 22:30, or 10:30 PM on a TV set to 12 hours (S25). */
/** The slideshow's times, as the desktop app offers them. */
private fun SLIDE_TIMES() = listOf("0" to tr("Off"), "5" to tr("{n} min", "n" to 5), "15" to tr("{n} min", "n" to 15), "30" to tr("{n} min", "n" to 30), "60" to tr("1 hour"))

internal fun clock(ctx: Context, minute: Int): String {
    val at = java.util.Calendar.getInstance().apply { set(java.util.Calendar.HOUR_OF_DAY, minute / 60); set(java.util.Calendar.MINUTE, minute % 60) }
    return android.text.format.DateFormat.getTimeFormat(ctx).format(at.time)
}

/**
 * Themes, wallpaper and the day and night looks, as the desktop app's Look tab has them. Pictures from the
 * computer or a USB drive still come through the desktop app, which shrinks them for the TV.
 */
@Composable
fun ThemesCustomization(config: HomeConfig, ctx: Context, preview: MutableState<Previewed?>) {
    val packVersion by ThemePack.version.collectAsState()
    // Read off the main thread, so drawing the section doesn't hold up the remote (#133).
    val pack by produceState<Pair<List<PackTheme>, Set<String>>?>(null, packVersion, config) {
        value = withContext(Dispatchers.IO) { ThemePack.list(ctx).let { it to ThemePack.changed(ctx, it) } }
    }
    val (themes, changed) = pack ?: return
    var naming by remember { mutableStateOf(false) }
    var saveNote by remember { mutableStateOf("") }
    // Read again when the editor comes back to Themes, so photos sent from a phone meanwhile show.
    var slides by remember { mutableStateOf(Slides.count(ctx)) }
    var clearingSlides by remember { mutableStateOf(false) }
    var saved by remember { mutableStateOf(DayNight.saved(ctx)) }
    var bing by remember { mutableStateOf("") }
    var phone by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()
    val hasWallpaper = ConfigStore.wallpaper(ctx).exists()
    val aside = stepAside()
    // The photo buttons go with Remove, so the focus goes up to "Change every".
    val asideUp = stepAside(listOf(androidx.compose.ui.focus.FocusDirection.Up))

    Column(verticalArrangement = Arrangement.spacedBy(20.dp)) {
        // Wallpaper and Day and night first: a long list of themes pushed them 30 presses down (S16).
        // ---- Wallpaper ----
        Text(tr("Wallpaper"), color = Color.White, fontSize = 15.sp, fontWeight = FontWeight.Bold)
        UndoRow(ctx, "wallpaper")
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            TvPrimaryButton(text = tr("From your phone"), onClick = { phone = true }, modifier = Modifier.findable(tr("Wallpaper")))
            TvSecondaryButton(text = tr("Bing picture of the day"), onClick = {
                bing = tr("Getting today's picture…")
                val before = Undo.begin(ctx, wallpaper = true)
                scope.launch {
                    val failed = Wallpapers.bing(ctx)
                    bing = failed?.let { tr("That didn't work: {why}.", "why" to it) } ?: ""
                    if (failed == null) Undo.end("wallpaper", tr("New wallpaper: Bing's picture of the day."), before, wallpaper = true)
                }
            })
            if (hasWallpaper) TvSecondaryButton(text = tr("No wallpaper"), onClick = { aside(); Undo.around(ctx, "wallpaper", tr("The wallpaper is off."), wallpaper = true) { Wallpapers.remove(ctx) } })
        }
        if (bing.isNotEmpty()) Text(bing, color = MUTED_COLOR, fontSize = 13.sp)
        TvSwitch(
            title = tr("Snow"),
            subtitle = tr("Gentle snow over the wallpaper, behind the apps. The Christmas theme turns it on."),
            checked = config.snow,
            onCheckedChange = { ConfigStore.update(ctx, JSONObject().put("snow", it)) }
        )
        TvSwitch(
            title = tr("Bing every day"),
            subtitle = tr("Bing's new picture becomes the wallpaper each day. Picking another wallpaper doesn't stop it; this switch does."),
            checked = config.bingDaily,
            onCheckedChange = { ConfigStore.update(ctx, JSONObject().put("bing_daily", it)) }
        )
        TvSwitch(
            title = tr("Show where it was taken"),
            subtitle = tr("A small line in the bottom corner of Home says where Bing's picture was taken."),
            checked = config.bingCaption,
            onCheckedChange = { ConfigStore.update(ctx, JSONObject().put("bing_caption", it)) }
        )
        // ---- Slideshow: as the desktop app's, so a phone's photos can be set going and taken off from here (S25).
        Text(tr("Slideshow"), color = Color.White, fontSize = 15.sp, fontWeight = FontWeight.Bold)
        TvRadioGroup(tr("Pictures from"), listOf("mine" to tr("Your photos"), "theme" to tr("The theme's pictures")), config.slideFrom) {
            ConfigStore.update(ctx, JSONObject().put("slide_from", it))
        }
        TvRadioGroup(tr("Change every"), SLIDE_TIMES(), "${config.slideMinutes}") {
            ConfigStore.update(ctx, JSONObject().put("slide_minutes", it.toInt()))
        }
        if (config.slideFrom == "mine" && slides == 0) Text(tr("No photos yet. Send some with From your phone, or from the desktop app."), color = MUTED_COLOR, fontSize = 13.sp)
        if (slides > 0) {
            Text(tr("The slideshow's photos"), color = MUTED_COLOR, fontSize = 13.sp)
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                for (n in 0 until slides) {
                    val photo = Previewed(Slides.file(ctx, n), "${tr("The slideshow's photos")} · ${n + 1}")
                    TvSecondaryButton(text = "${n + 1}", modifier = Modifier.previews(photo, preview).then(if (n == 0) Modifier.findable(tr("Slideshow photos")) else Modifier), onClick = { Undo.around(ctx, "wallpaper", tr("New wallpaper: slideshow photo {n}.", "n" to n + 1), wallpaper = true) { Wallpapers.use(ctx, Slides.file(ctx, n)) } })
                }
                TvDestructiveButton(text = tr("Remove the photos"), onClick = { clearingSlides = true })
            }
        }
        Alert(text = tr("From your phone sends a photo as the wallpaper or into the slideshow. Pictures on your computer go through the desktop app."), modifier = Modifier.fillMaxWidth())

        // ---- Day and night ----
        Text(tr("Day and night"), color = Color.White, fontSize = 15.sp, fontWeight = FontWeight.Bold)
        Text(tr("Set Home up for the day and save it, then the same for the night. Home swaps them at these times."), color = MUTED_COLOR, fontSize = 13.sp)
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            for (slot in listOf("day", "night")) {
                TvSecondaryButton(
                    text = (if (slot == "day") tr("Save this look as day") else tr("Save this look as night")) + (if (slot in saved) tr(" (saved)") else ""),
                    modifier = if (slot == "day") Modifier.findable(tr("Day and night")) else Modifier,
                    onClick = { DayNight.save(ctx, slot); saved = DayNight.saved(ctx) }
                )
            }
        }
        TvSwitch(
            title = tr("Swap looks at these times"),
            subtitle = if (saved.size < 2) tr("Save a day look and a night look first") else null,
            checked = config.dayNight,
            onCheckedChange = { on ->
                if (!on || saved.size == 2) { ConfigStore.update(ctx, JSONObject().put("day_night", on)); DayNight.reset(ctx) }
            }
        )
        val located = config.weatherPlace.isNotBlank()
        TvSwitch(
            title = tr("Follow sunrise and sunset"),
            subtitle = if (!located) tr("Set a place for the weather first")
                else DayNight.times(config, java.time.LocalDate.now(), java.time.ZoneId.systemDefault()).let { (d, n) ->
                    tr("Today in {place}: day from {day}, night from {night}", "place" to config.weatherPlace, "day" to clock(ctx, d), "night" to clock(ctx, n))
                },
            checked = config.daySun,
            onCheckedChange = { on -> ConfigStore.update(ctx, JSONObject().put("day_sun", on)); DayNight.reset(ctx) }
        )
        if (!(config.daySun && located)) for ((key, label, at) in listOf(Triple("day_at", tr("Day from"), config.dayAt), Triple("night_at", tr("Night from"), config.nightAt))) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("$label ${clock(ctx, at)}", color = Color.White, fontSize = 14.sp, modifier = Modifier.weight(1f))
                val move = { by: Int -> ConfigStore.update(ctx, JSONObject().put(key, Math.floorMod(at + by, 24 * 60))); DayNight.reset(ctx) }
                TvSecondaryButton(text = tr("Earlier"), onClick = { move(-30) })
                TvSecondaryButton(text = tr("Later"), onClick = { move(30) })
            }
        }

        // ---- Themes ----
        Text(tr("Themes"), color = Color.White, fontSize = 15.sp, fontWeight = FontWeight.Bold)
        UndoRow(ctx, "themes")
        if (themes.isEmpty()) {
            Text(tr("No themes on the TV yet. The desktop app puts them here when you apply one from its Look tab."), color = MUTED_COLOR, fontSize = 13.sp)
        } else {
            themes.forEachIndexed { ti, t ->
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(t.name + if (t.id in changed) tr(" (your changes)") else "", color = Color.White, fontSize = 14.sp, modifier = Modifier.weight(1f))
                    val picture = { v: Int -> Previewed(ThemePack.picture(ctx, t.id, v), "${t.name} · ${tr("Picture {n}", "n" to v + 1)}") }
                    TvPrimaryButton(text = tr("Use theme"), onClick = { Undo.around(ctx, "themes", tr("{name} is on.", "name" to t.name), wallpaper = true) { ThemePack.apply(ctx, t, 0) } },
                        modifier = Modifier.previews(picture(0), preview).then(if (ti == 0) Modifier.findable(tr("Themes")) else Modifier))
                    // Only the picture: the colours and icons stay as they are.
                    for (v in 0 until t.pictures) {
                        TvSecondaryButton(text = "${v + 1}", onClick = { Undo.around(ctx, "themes", tr("New wallpaper: {name}.", "name" to "${t.name} · ${tr("Picture {n}", "n" to v + 1)}"), wallpaper = true) { ThemePack.apply(ctx, t, v, withLook = false) } }, modifier = Modifier.previews(picture(v), preview))
                    }
                    if (t.id in changed) TvSecondaryButton(text = tr("Forget changes"), onClick = { aside(); ThemePack.forget(ctx, t.id) })
                }
            }
        }
        TvSwitch(
            title = tr("Each theme keeps its changes"),
            subtitle = tr("Change the look while a theme is on, and the theme keeps it: colours, sizes, glass, shading, spacing and music bars. Rows, folders, App lock and buttons stay the same for every theme."),
            checked = config.themeMemory,
            modifier = if (themes.isEmpty()) Modifier.findable(tr("Themes")) else Modifier,
            onCheckedChange = { ConfigStore.update(ctx, JSONObject().put("theme_memory", it)) }
        )
        TvSecondaryButton(text = tr("Save this look as a theme"), onClick = { saveNote = ""; naming = true })
        if (saveNote.isNotEmpty()) Text(saveNote, color = MUTED_COLOR, fontSize = 13.sp)

    }
    if (phone) PhoneDialog(ctx) { phone = false; slides = Slides.count(ctx) }
    if (clearingSlides) Choose(tr("Remove the slideshow's {n} photos?", "n" to slides), listOf("keep" to tr("Keep them"), "remove" to tr("Remove them")), onDismiss = { clearingSlides = false }) { pick ->
        clearingSlides = false
        if (pick == "remove") {
            asideUp()
            Slides.clear(ctx)
            if (config.slideFrom == "mine") ConfigStore.update(ctx, JSONObject().put("slide_minutes", 0))
            slides = 0
        }
    }
    if (naming) TextPrompt(
        title = tr("A name for this theme"),
        hint = tr("The look and the wallpaper on now. A theme with the same name takes this look instead."),
        maxLength = 40,
        onDismiss = { naming = false },
        onDone = { name ->
            naming = false
            // ThemePack's reasons are for the log; the owner gets one of these instead (S25).
            saveNote = runCatching { ThemePack.saveCurrent(ctx, name); tr("Saved as {name}.", "name" to name) }.getOrElse {
                if (!ConfigStore.wallpaper(ctx).exists()) tr("Not saved: a theme needs a wallpaper. Put one on first.")
                else tr("Not saved. Try another name.")
            }
        }
    )
}
