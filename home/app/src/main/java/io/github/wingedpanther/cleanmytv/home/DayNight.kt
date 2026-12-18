package io.github.wingedpanther.cleanmytv.home

import android.content.Context
import android.util.Log
import org.json.JSONObject
import java.io.File
import java.time.LocalDate
import java.time.ZoneId

/**
 * Day and night looks: the owner sets Home up the way they like it in the day, saves that as "day", does
 * the same for "night", and Home switches between them at the two times. A look is its colours, icons and
 * glass, plus the wallpaper, so any theme works, a shared one too. Home only switches when the time
 * crosses into the other half, so a theme picked by hand stays until then.
 */
object DayNight {
    val SLOTS = setOf("day", "night")

    private fun dir(ctx: Context, slot: String) = File(File(ctx.filesDir, "looks"), slot)

    fun saved(ctx: Context): List<String> = SLOTS.filter { File(dir(ctx, it), "look.json").exists() }.sorted()

    /** Keeps Home's look and wallpaper as it is now, as [slot]. */
    fun save(ctx: Context, slot: String) {
        require(slot in SLOTS) { "bad look $slot" }
        val d = dir(ctx, slot).apply { mkdirs() }
        val now = ConfigStore.config.value.toJson()
        val look = JSONObject()
        for (k in ThemePack.SAVED_LOOK_KEYS) if (now.has(k)) look.put(k, now.get(k))
        val wall = ConfigStore.wallpaper(ctx)
        if (wall.exists()) wall.copyTo(File(d, "wallpaper.jpg"), overwrite = true) else File(d, "wallpaper.jpg").delete()
        File(d, "look.json").writeText(look.toString())
        Log.i(TAG, "saved the $slot look")
    }

    /** Which half of the day [minute] (since midnight) falls in. Night may run past midnight, or not. */
    fun slotAt(minute: Int, dayAt: Int, nightAt: Int): String = when {
        dayAt == nightAt -> "day"
        dayAt < nightAt -> if (minute in dayAt until nightAt) "day" else "night"
        else -> if (minute in nightAt until dayAt) "night" else "day"
    }

    /**
     * When day and night start on [date], in minutes past midnight: sunrise and sunset at the weather place when
     * the owner asked for that and a place is set, else the two times they picked. A day the sun doesn't rise or
     * set (far north or south) keeps the picked times too.
     */
    fun times(cfg: HomeConfig, date: LocalDate, zone: ZoneId): Pair<Int, Int> {
        if (!cfg.daySun || cfg.weatherPlace.isBlank()) return cfg.dayAt to cfg.nightAt
        val (rise, set) = SkyMath.sunTimes(date, zone, cfg.weatherLat, cfg.weatherLon) ?: return cfg.dayAt to cfg.nightAt
        return Math.round(rise * 60).toInt().coerceIn(0, 24 * 60 - 1) to Math.round(set * 60).toInt().coerceIn(0, 24 * 60 - 1)
    }

    /** Puts on the look the clock asks for, once per change of half. Cheap enough to call every minute. */
    fun check(ctx: Context, minute: Int) {
        val cfg = ConfigStore.config.value
        if (!cfg.dayNight) return
        val (dayAt, nightAt) = times(cfg, LocalDate.now(), ZoneId.systemDefault())
        val slot = slotAt(minute, dayAt, nightAt)
        val prefs = ctx.getSharedPreferences("day_night", Context.MODE_PRIVATE)
        if (prefs.getString("applied", null) == slot) return
        if (apply(ctx, slot)) prefs.edit().putString("applied", slot).apply()
    }

    /** The owner turned the schedule on or changed a time: the next check puts the right look on again. */
    fun reset(ctx: Context) = ctx.getSharedPreferences("day_night", Context.MODE_PRIVATE).edit().remove("applied").apply()

    private fun apply(ctx: Context, slot: String): Boolean {
        val d = dir(ctx, slot)
        val look = runCatching { JSONObject(File(d, "look.json").readText()) }.getOrNull() ?: return false
        val wall = File(d, "wallpaper.jpg")
        if (wall.exists()) {
            val tmp = ConfigStore.wallpaperTemp(ctx, "daynight")
            wall.copyTo(tmp, overwrite = true)
            tmp.renameTo(ConfigStore.wallpaper(ctx))
        }
        // A theme's own changes since the look was saved come with it.
        ThemePack.kept(ctx, look.optString("wallpaper_from").substringBefore(':'))?.let { kept ->
            for (k in kept.keys()) look.put(k, kept.get(k))
        }
        ConfigStore.update(ctx, look, remember = false)
        if (wall.exists()) ConfigStore.wallpaperChanged()
        Log.i(TAG, "$slot look on")
        return true
    }
}
