package io.github.wingedpanther.cleanmytv.home.customization

import android.content.Context
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.runtime.Composable
import androidx.compose.runtime.mutableStateOf
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.tv.material3.Text
import io.github.wingedpanther.cleanmytv.home.ConfigStore
import io.github.wingedpanther.cleanmytv.home.customization.components.MUTED_COLOR
import io.github.wingedpanther.cleanmytv.home.customization.components.TvSecondaryButton
import io.github.wingedpanther.cleanmytv.home.tr
import org.json.JSONObject
import java.io.File

/**
 * One press in the editor can swap the wallpaper and the look, or wipe the app order (S11). Before such a
 * press the settings and the picture are kept, and the section shows Undo until the next one.
 */
internal object Undo {
    class Step(val where: String, val what: String, val config: JSONObject, val wallpaper: Boolean, val hadWallpaper: Boolean)
    class Before(val config: JSONObject, val hadWallpaper: Boolean)

    val last = mutableStateOf<Step?>(null)

    private fun copy(ctx: Context) = File(ctx.filesDir, "undo.jpg")

    /** Keeps what's on now. [wallpaper]: the press may change the picture too. */
    fun begin(ctx: Context, wallpaper: Boolean): Before {
        val wall = ConfigStore.wallpaper(ctx)
        val had = wallpaper && wall.exists()
        if (had) runCatching { wall.copyTo(copy(ctx), overwrite = true) } else if (wallpaper) copy(ctx).delete()
        return Before(ConfigStore.config.value.toJson(), had)
    }

    /** After the press: the settings it changed, as they were, make the step Undo puts back. */
    fun end(where: String, what: String, before: Before, wallpaper: Boolean) {
        val now = ConfigStore.config.value.toJson()
        val changed = JSONObject()
        for (k in before.config.keys()) if (before.config.opt(k).toString() != now.opt(k)?.toString()) changed.put(k, before.config.get(k))
        if (changed.length() == 0 && !wallpaper) return
        last.value = Step(where, what, changed, wallpaper, before.hadWallpaper)
    }

    fun around(ctx: Context, where: String, what: String, wallpaper: Boolean = false, act: () -> Unit) {
        val before = begin(ctx, wallpaper)
        act()
        end(where, what, before, wallpaper)
    }

    fun undo(ctx: Context) {
        val s = last.value ?: return
        last.value = null
        if (s.wallpaper) {
            val wall = ConfigStore.wallpaper(ctx)
            if (s.hadWallpaper) {
                val tmp = ConfigStore.wallpaperTemp(ctx, "undo")
                runCatching { copy(ctx).copyTo(tmp, overwrite = true); tmp.renameTo(wall) }
            } else wall.delete()
        }
        if (s.config.length() > 0) ConfigStore.update(ctx, s.config, remember = false)
        if (s.wallpaper) ConfigStore.wallpaperChanged()
    }
}

/** "Undo: <what>" in the section where the last one-press change was made. */
@Composable
internal fun UndoRow(ctx: Context, where: String) {
    val focus = androidx.compose.ui.platform.LocalFocusManager.current
    val s = Undo.last.value?.takeIf { it.where == where } ?: return
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
        TvSecondaryButton(text = tr("Undo"), onClick = {
            // The row goes once it's used: the focus moves on first, so the remote isn't left on nothing.
            if (!focus.moveFocus(androidx.compose.ui.focus.FocusDirection.Down)) focus.moveFocus(androidx.compose.ui.focus.FocusDirection.Up)
            Undo.undo(ctx)
        })
        Text(s.what, color = MUTED_COLOR, fontSize = 14.sp, modifier = Modifier.weight(1f))
    }
}
