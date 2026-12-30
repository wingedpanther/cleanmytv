package io.github.wingedpanther.cleanmytv.home

import android.content.Context
import android.graphics.Typeface
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.tv.material3.LocalTextStyle
import java.io.File

/**
 * Home's typeface. A custom face is copied into private app storage by the on-TV editor,
 * so it survives restarts and does not need broad storage permissions.
 */
fun homeFont(id: String, context: Context? = null): FontFamily = when (id) {
    "condensed" -> FontFamily(Typeface.create("sans-serif-condensed", Typeface.NORMAL))
    "serif" -> FontFamily.Serif
    "casual" -> FontFamily(Typeface.create("casual", Typeface.NORMAL))
    "custom" -> runCatching {
        val file = context?.let { File(it.filesDir, "custom-font.ttf") }
        if (file != null && file.isFile && file.length() > 0) FontFamily(Typeface.createFromFile(file))
        else FontFamily.Default
    }.getOrDefault(FontFamily.Default)
    else -> FontFamily.Default
}

@Composable
fun HomeFont(id: String, content: @Composable () -> Unit) {
    val context = LocalContext.current
    CompositionLocalProvider(
        LocalTextStyle provides LocalTextStyle.current.copy(fontFamily = homeFont(id, context)),
        content = content
    )
}
