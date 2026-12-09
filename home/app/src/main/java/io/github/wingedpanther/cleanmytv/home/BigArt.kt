package io.github.wingedpanther.cleanmytv.home

import android.content.Context
import android.graphics.drawable.Drawable
import android.util.DisplayMetrics
import android.util.Log
import android.util.LruCache
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.core.graphics.drawable.toBitmap

/**
 * Carousel and Fan draw an app's picture across a card about three tiles wide, and the art loaded for tiles
 * (320 by 180 banners, 128 px icons) went soft and jagged there (Discord, 8 Dec, a 4K Fire TV Stick). The
 * cards load their own art at the size they draw it, from the app's highest-density resources, only for the
 * apps on screen. The last few are kept, so moving along the row doesn't load them again.
 */
object BigArt {
    /** The art for one style: the banner, the icon, or the logo for the icon styles. Null where it doesn't apply. */
    class Art(val banner: ImageBitmap?, val icon: ImageBitmap?, val glyph: Glyph?)

    // About 1 MB each at most: a 640 by 360 banner, a 256 px icon, or a logo cut from a 512 px icon.
    private val cache = LruCache<String, Art>(10)

    private fun key(app: TvApp, style: String) = "${app.pkg}|$style"

    fun cached(app: TvApp, style: String): Art? = cache.get(key(app, style))

    /** Off the main thread: [style] is the owner's icon style; "banner" draws banners, the rest draw logos. */
    fun load(ctx: Context, app: TvApp, style: String): Art? = cache.get(key(app, style)) ?: runCatching {
        val pm = ctx.packageManager
        val cn = app.launch.component ?: return null
        val ai = pm.getActivityInfo(cn, 0)
        val res = pm.getResourcesForApplication(ai.applicationInfo)
        fun sharp(id: Int): Drawable? = if (id == 0) null else runCatching { res.getDrawableForDensity(id, DisplayMetrics.DENSITY_XXXHIGH, null) }.getOrNull()
        fun icon(): Drawable = sharp(ai.icon) ?: sharp(ai.applicationInfo.icon) ?: ai.loadIcon(pm)
        val art = when {
            // The logo is about half the icon and is drawn about 220 px tall on a 1080p card, so it comes from a 512 px icon.
            style != "banner" -> Art(null, null, IconArt.glyph(ctx, app.pkg, icon(), LOGO))
            app.banner -> {
                val b = sharp(ai.banner) ?: sharp(ai.applicationInfo.banner) ?: ai.loadBanner(pm) ?: ai.applicationInfo.loadBanner(pm)
                Art(b?.toBitmap(640, 360)?.asImageBitmap(), null, null)
            }
            else -> Art(null, icon().toBitmap(SIZE, SIZE).asImageBitmap(), null)
        }
        art.also { cache.put(key(app, style), it) }
    }.onFailure { Log.w(TAG, "card art for ${app.pkg}: $it") }.getOrNull()

    private const val SIZE = 256
    private const val LOGO = 512
}
