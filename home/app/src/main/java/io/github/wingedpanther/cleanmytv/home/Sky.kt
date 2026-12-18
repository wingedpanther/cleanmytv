package io.github.wingedpanther.cleanmytv.home

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameMillis
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Canvas as UiCanvas
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.asAndroidBitmap
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.CanvasDrawScope
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.graphics.drawscope.scale
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.LayoutDirection
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.time.ZonedDateTime
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.asin
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sin
import kotlin.math.tan

/**
 * Real sky, Glass's third backdrop: the sky over the home location now. Sun, moon and stars sit where they really
 * are, worked out from the date and the location with no network; the colours follow today's sunrise and sunset;
 * the weather Home already reads clouds it over.
 *
 * Cost on a Mali-450: the whole sky is painted into one picture, off the main thread, once a minute and when the
 * weather changes. Nothing in it repaints per frame. Rain is the only moving part, drawn straight over the
 * picture, and it stays still on boxes under 3 GB and with the TV's animations off.
 */
internal object SkyMath {
    private const val R = PI / 180

    fun julian(ms: Long): Double = ms / 86_400_000.0 + 2440587.5

    private fun norm(d: Double) = ((d % 360) + 360) % 360

    class Eq(val ra: Double, val dec: Double)
    class AltAz(val alt: Double, val az: Double)

    /** The sun's ecliptic longitude, degrees, to about 0.01 degree. */
    fun sunLon(jd: Double): Double {
        val n = jd - 2451545.0
        val l = 280.460 + 0.9856474 * n
        val g = (357.528 + 0.9856003 * n) * R
        return norm(l + 1.915 * sin(g) + 0.020 * sin(2 * g))
    }

    private fun obliquity(jd: Double) = 23.439 - 0.0000004 * (jd - 2451545.0)

    private fun toEq(lon: Double, lat: Double, jd: Double): Eq {
        val e = obliquity(jd) * R
        val l = lon * R
        val b = lat * R
        val ra = atan2(sin(l) * cos(e) - tan(b) * sin(e), cos(l))
        val dec = asin(sin(b) * cos(e) + cos(b) * sin(e) * sin(l))
        return Eq(norm(ra / R), dec / R)
    }

    fun sunEq(jd: Double): Eq = toEq(sunLon(jd), 0.0, jd)

    /** The moon's ecliptic longitude and latitude, degrees, to about 0.3 degree (the almanac's short series). */
    fun moonEcl(jd: Double): Pair<Double, Double> {
        val t = (jd - 2451545.0) / 36525.0
        fun s(a: Double, b: Double) = sin((a + b * t) * R)
        val lon = 218.32 + 481267.881 * t + 6.29 * s(134.9, 477198.85) - 1.27 * s(259.2, -413335.38) +
            0.66 * s(235.7, 890534.23) + 0.21 * s(269.9, 954397.70) - 0.19 * s(357.5, 35999.05) - 0.11 * s(186.6, 966404.05)
        val lat = 5.13 * s(93.3, 483202.03) + 0.28 * s(228.2, 960400.87) - 0.28 * s(318.3, 6003.18) - 0.17 * s(217.6, -407332.20)
        return norm(lon) to lat
    }

    fun moonEq(jd: Double): Eq = moonEcl(jd).let { (lon, lat) -> toEq(lon, lat, jd) }

    /** How much of the moon is lit, 0 to 1, and whether it is growing. */
    fun moonPhase(jd: Double): Pair<Double, Boolean> {
        val elong = norm(moonEcl(jd).first - sunLon(jd))
        return (1 - cos(elong * R)) / 2 to (elong < 180)
    }

    /** Local sidereal time, degrees. */
    fun lst(jd: Double, lon: Double): Double = norm(280.46061837 + 360.98564736629 * (jd - 2451545.0) + lon)

    /** Altitude above the horizon and azimuth from north through east, degrees. */
    fun altAz(eq: Eq, lat: Double, lst: Double): AltAz {
        val h = (lst - eq.ra) * R
        val d = eq.dec * R
        val p = lat * R
        val alt = asin(sin(p) * sin(d) + cos(p) * cos(d) * cos(h))
        val az = atan2(-sin(h) * cos(d), cos(p) * sin(d) - sin(p) * cos(d) * cos(h))
        return AltAz(alt / R, norm(az / R))
    }

    fun sunAltAz(ms: Long, lat: Double, lon: Double): AltAz = julian(ms).let { altAz(sunEq(it), lat, lst(it, lon)) }

    /**
     * Today's sunrise and sunset in hours after local midnight, where the sun's top crosses the horizon (-0.833
     * degree with the air's bending). Null for a day the sun never crosses it, in polar summer and winter.
     */
    fun sunTimes(date: LocalDate, zone: ZoneId, lat: Double, lon: Double): Pair<Double, Double>? {
        val start = date.atStartOfDay(zone).toInstant().toEpochMilli()
        val step = 5 * 60_000L
        var rise: Double? = null
        var set: Double? = null
        var last = sunAltAz(start, lat, lon).alt + 0.833
        for (i in 1..288) {
            val now = sunAltAz(start + i * step, lat, lon).alt + 0.833
            val at = (i - 1 + last / (last - now)) * step / 3_600_000.0
            if (last < 0 && now >= 0 && rise == null) rise = at
            if (last >= 0 && now < 0) set = at
            last = now
        }
        return if (rise != null && set != null && set > rise) rise to set else null
    }
}

internal enum class SkyWeather { CLEAR, CLOUD, OVERCAST, RAIN, SNOW }

/** A point on the screen as fractions of its width and height, and how bright and what colour a star is. */
internal class SkyStar(val x: Float, val y: Float, val mag: Float, val tint: Int)

internal class SkyScene(
    val top: Color, val mid: Color, val low: Color,
    val sunX: Float, val sunY: Float, val sunAlpha: Float, val sunLow: Float,
    val moonX: Float, val moonY: Float, val moonAlpha: Float, val moonLit: Float, val moonLitRight: Boolean,
    val starAlpha: Float, val stars: List<SkyStar>,
    val weather: SkyWeather, val day: Boolean,
)

internal object Sky {
    /** The horizon, as a fraction of the screen's height: the sun sets behind the far hill. */
    const val HORIZON = 0.59f

    /** WMO codes, as Home's weather has them, to the five skies. */
    fun weatherOf(code: Int?): SkyWeather = when (code) {
        null, 0, 1 -> SkyWeather.CLEAR
        2 -> SkyWeather.CLOUD
        3, 45, 48 -> SkyWeather.OVERCAST
        in 71..77, 85, 86 -> SkyWeather.SNOW
        in 51..67, in 80..82, in 95..99 -> SkyWeather.RAIN
        else -> SkyWeather.CLEAR
    }

    private val DEBUG_WEATHER = mapOf("clear" to SkyWeather.CLEAR, "cloudy" to SkyWeather.CLOUD, "overcast" to SkyWeather.OVERCAST,
        "rain" to SkyWeather.RAIN, "snow" to SkyWeather.SNOW)
    val DEBUG_WEATHER_NAMES = DEBUG_WEATHER.keys

    private fun c(hex: Long) = Color(hex or 0xFF000000)

    private class Row(val at: Double, val top: Color, val mid: Color, val low: Color)

    // The sky by the hour, for a day whose sun rises at `rise` and sets at `set`. Linear between rows.
    private fun rows(rise: Double, set: Double): List<Row> {
        val night = Triple(c(0x04060E), c(0x0A1124), c(0x16203A))
        val raw = listOf(
            Row(0.0, night.first, night.second, night.third),
            Row(rise - 1.1, c(0x060A16), c(0x111936), c(0x262A50)),
            Row(rise, c(0x1B2A5C), c(0x74507E), c(0xEE9660)),
            Row(rise + 1.5, c(0x1A4A88), c(0x3470B0), c(0x8FBBE2)),
            Row((rise + set) / 2, c(0x17468A), c(0x2F6DB0), c(0x86B6E0)),
            Row(set - 1.3, c(0x1D4780), c(0x56789E), c(0xDDB088)),
            Row(set, c(0x1A2350), c(0x864668), c(0xF08A4E)),
            Row(set + 1.0, c(0x0B1230), c(0x2A2556), c(0x583A64)),
            Row(set + 2.2, night.first, night.second, night.third),
            Row(24.0, night.first, night.second, night.third),
        )
        // A short winter day squeezes the rows together: keep them in order.
        val out = ArrayList<Row>()
        for (r in raw) {
            val at = r.at.coerceIn(out.lastOrNull()?.at ?: 0.0, 24.0)
            out.add(Row(at, r.top, r.mid, r.low))
        }
        return out
    }

    private fun mix(a: Color, b: Color, t: Float) = Color(
        a.red + (b.red - a.red) * t, a.green + (b.green - a.green) * t, a.blue + (b.blue - a.blue) * t, 1f)

    /** Where on the screen a point of the sky lands: east on the left, west on the right, over the equator side. */
    private fun screenX(az: Double, lat: Double): Float {
        val u = if (lat >= 0) (az - 90) / 180 else (((90 - az) % 360) + 360) % 360 / 180
        return (0.06 + 0.88 * u).toFloat()
    }

    private fun screenY(alt: Double): Float = (HORIZON - 0.52 * sin(alt.coerceAtLeast(-10.0) * PI / 180)).toFloat()

    /**
     * The sky at [time] over a home at [lat]/[lon], or with no home location ([lat] null) a plain day from 06:30
     * to 18:30 under a fixed field of stars (Y9).
     */
    fun scene(time: ZonedDateTime, lat: Double?, lon: Double?, weather: SkyWeather): SkyScene {
        val ms = time.toInstant().toEpochMilli()
        val jd = SkyMath.julian(ms)
        val t = time.hour + time.minute / 60.0 + time.second / 3600.0
        val located = lat != null && lon != null
        val times = if (located) SkyMath.sunTimes(time.toLocalDate(), time.zone, lat!!, lon!!) else 6.5 to 18.5
        val sunPos = if (located) SkyMath.sunAltAz(ms, lat!!, lon!!) else null
        // The palette: today's rise and set; a day with none is all midday or all night.
        val (rise, set) = times ?: if ((sunPos?.alt ?: 0.0) > 0) (-12.0 to 36.0) else (-100.0 to -99.0)
        val table = rows(rise, set)
        var k = 0
        while (k < table.size - 2 && t >= table[k + 1].at) k++
        val a = table[k]
        val b = table[k + 1]
        val f = if (b.at > a.at) ((t - a.at) / (b.at - a.at)).coerceIn(0.0, 1.0).toFloat() else 1f
        var top = mix(a.top, b.top, f)
        var mid = mix(a.mid, b.mid, f)
        var low = mix(a.low, b.low, f)

        val sunAlt = sunPos?.alt ?: (sin(PI * ((t - rise) / (set - rise)).coerceIn(-0.05, 1.05)) * 60)
        val day = if (located) sunAlt > -0.833 else t in rise..set
        val grey = if (day) c(0x566272) else c(0x141821)
        val greyed = when (weather) { SkyWeather.OVERCAST -> 0.6f; SkyWeather.RAIN, SkyWeather.SNOW -> 0.72f; else -> 0f }
        if (greyed > 0) { top = mix(top, grey, greyed); mid = mix(mid, grey, greyed); low = mix(low, grey, greyed) }

        val cover = when (weather) { SkyWeather.CLEAR -> 1f; SkyWeather.CLOUD -> 0.9f; SkyWeather.OVERCAST -> 0.22f; else -> 0.12f }
        val sunX: Float
        val sunY: Float
        if (sunPos != null) { sunX = screenX(sunPos.az, lat!!); sunY = screenY(sunPos.alt) }
        else { val u = ((t - rise) / (set - rise)).toFloat(); sunX = 0.06f + 0.88f * u; sunY = screenY(sunAlt) }
        val sunAlpha = if (sunAlt > -2) cover else 0f
        val sunLow = (1 - (sunAlt / 25).coerceIn(0.0, 1.0)).toFloat()

        val (lit, waxing) = SkyMath.moonPhase(jd)
        val moonX: Float
        val moonY: Float
        val moonAlt: Double
        if (located) {
            val m = SkyMath.altAz(SkyMath.moonEq(jd), lat!!, SkyMath.lst(jd, lon!!))
            moonX = screenX(m.az, lat); moonY = screenY(m.alt); moonAlt = m.alt
        } else {
            // No location: the moon rises later each day by its age, and crosses in about twelve hours.
            val elong = ((SkyMath.moonEcl(jd).first - SkyMath.sunLon(jd)) % 360 + 360) % 360
            val u = (((t - (rise + elong / 15)) % 24 + 24) % 24) / 12.4
            moonX = (0.06 + 0.88 * u).toFloat(); moonAlt = if (u in 0.0..1.0) sin(PI * u) * 50 else -10.0; moonY = screenY(moonAlt)
        }
        val moonNight = when (weather) { SkyWeather.CLEAR -> 1f; SkyWeather.CLOUD -> 0.92f; SkyWeather.OVERCAST -> 0.22f; else -> 0.1f }
        val moonAlpha = if (moonAlt <= -1) 0f else if (day) 0.18f * cover else moonNight

        // Stars come out over the 90 minutes after sunset and go over the 90 before sunrise.
        val sinceSet = ((t - set) % 24 + 24) % 24
        val untilRise = ((rise - t) % 24 + 24) % 24
        val dark = if (day || times == null && (sunPos?.alt ?: -1.0) > 0) 0f else (min(min(sinceSet, untilRise), 1.5) / 1.5).toFloat()
        val starWeather = when (weather) { SkyWeather.CLEAR -> 1f; SkyWeather.CLOUD -> 0.7f; SkyWeather.OVERCAST -> 0.12f; else -> 0.06f }
        val stars = if (dark <= 0f) emptyList() else if (located) placedStars(jd, lat!!, lon!!) else SEEDED_FIELD

        return SkyScene(top, mid, low, sunX, sunY, sunAlpha, sunLow, moonX, moonY, moonAlpha, lit.toFloat(),
            if (lat != null && lat < 0) !waxing else waxing, dark * starWeather, stars, weather, day)
    }

    private fun placedStars(jd: Double, lat: Double, lon: Double): List<SkyStar> {
        val lst = SkyMath.lst(jd, lon)
        val out = ArrayList<SkyStar>(STARS.size + FAINT.size)
        for (s in STARS + FAINT) {
            val p = SkyMath.altAz(SkyMath.Eq(s.ra, s.dec), lat, lst)
            if (p.alt < 1) continue
            val x = screenX(p.az, lat)
            if (x < -0.02f || x > 1.02f) continue
            out.add(SkyStar(x, screenY(p.alt), s.mag, s.tint))
        }
        return out
    }

    class Star(val ra: Double, val dec: Double, val mag: Float, val tint: Int = WHITE)

    private const val WHITE = 0xFFFFFF
    private const val BLUE = 0xC8D8FF
    private const val GOLD = 0xFFE4BE
    private const val RED = 0xFFC496

    private fun st(h: Int, m: Int, dec: Double, mag: Float, tint: Int = WHITE) = Star((h + m / 60.0) * 15, dec, mag, tint)

    /** The bright stars that make the shapes people know. Positions J2000, rounded to the minute and tenth of a degree. */
    val STARS: List<Star> = listOf(
        st(6, 45, -16.7, -1.5f, WHITE), st(6, 24, -52.7, -0.7f), st(14, 40, -60.8, -0.3f, GOLD), st(14, 16, 19.2, -0.1f, RED),
        st(18, 37, 38.8, 0.0f, BLUE), st(5, 17, 46.0, 0.1f, GOLD), st(5, 15, -8.2, 0.1f, BLUE), st(7, 39, 5.2, 0.4f),
        st(1, 38, -57.2, 0.5f, BLUE), st(5, 55, 7.4, 0.5f, RED), st(14, 4, -60.4, 0.6f, BLUE), st(19, 51, 8.9, 0.8f),
        st(12, 27, -63.1, 0.8f, BLUE), st(4, 36, 16.5, 0.9f, RED), st(16, 29, -26.4, 1.0f, RED), st(13, 25, -11.2, 1.0f, BLUE),
        st(7, 45, 28.0, 1.1f, GOLD), st(22, 58, -29.6, 1.2f), st(20, 41, 45.3, 1.3f), st(12, 48, -59.7, 1.3f, BLUE),
        st(10, 8, 12.0, 1.4f, BLUE), st(6, 59, -29.0, 1.5f, BLUE), st(7, 35, 31.9, 1.6f), st(12, 31, -57.1, 1.6f, RED),
        st(17, 34, -37.1, 1.6f, BLUE), st(5, 25, 6.3, 1.6f, BLUE), st(5, 26, 28.6, 1.7f, BLUE), st(5, 36, -1.2, 1.7f, BLUE),
        st(5, 41, -1.9, 1.8f, BLUE), st(5, 32, -0.3, 2.2f, BLUE), st(5, 48, -9.7, 2.1f, BLUE), st(3, 24, 49.9, 1.8f, GOLD),
        st(11, 4, 61.8, 1.8f, GOLD), st(12, 54, 56.0, 1.8f), st(13, 48, 49.3, 1.9f, BLUE), st(13, 24, 54.9, 2.2f),
        st(11, 2, 56.4, 2.4f), st(11, 54, 53.7, 2.4f), st(12, 15, 57.0, 3.3f), st(7, 8, -26.4, 1.8f, GOLD),
        st(18, 24, -34.4, 1.8f), st(6, 0, 44.9, 1.9f), st(6, 38, 16.4, 1.9f), st(20, 26, -56.7, 1.9f, BLUE),
        st(22, 8, -47.0, 1.7f, BLUE), st(2, 32, 89.3, 2.0f, GOLD), st(2, 7, 23.5, 2.0f, GOLD), st(17, 35, 12.6, 2.1f),
        st(14, 51, 74.2, 2.1f, RED), st(18, 55, -26.3, 2.1f, BLUE), st(3, 8, 41.0, 2.1f, BLUE), st(0, 8, 29.1, 2.1f, BLUE),
        st(1, 10, 35.6, 2.1f, RED), st(2, 4, 42.3, 2.1f, GOLD), st(11, 49, 14.6, 2.1f), st(0, 40, 56.5, 2.2f, GOLD),
        st(0, 9, 59.1, 2.3f), st(0, 57, 60.7, 2.2f, BLUE), st(1, 26, 60.2, 2.7f), st(1, 54, 63.7, 3.4f, BLUE),
        st(17, 57, 51.5, 2.2f, GOLD), st(20, 22, 40.3, 2.2f, GOLD), st(19, 31, 28.0, 3.1f, GOLD), st(21, 44, 9.9, 2.4f, GOLD),
        st(23, 5, 15.2, 2.5f, BLUE), st(23, 4, 28.1, 2.4f, RED), st(0, 13, 15.2, 2.8f, BLUE),
    )

    /** A fainter field, seeded, spread evenly over the sphere: the background a real sky has between the shapes. */
    private val FAINT: List<Star> = run {
        var s = 20261212L
        fun rnd(): Double { s = (s * 1664525 + 1013904223) % 4294967296L; return s / 4294967296.0 }
        val tints = intArrayOf(WHITE, WHITE, WHITE, BLUE, GOLD)
        List(230) { Star(rnd() * 360, asin(2 * rnd() - 1) * 180 / PI, (3.4 + 1.5 * rnd()).toFloat(), tints[(rnd() * tints.size).toInt().coerceAtMost(tints.size - 1)]) }
    }

    /** With no home location: a fixed field on the screen, as on the board. */
    private val SEEDED_FIELD: List<SkyStar> = run {
        var s = 20261125L
        fun rnd(): Double { s = (s * 1664525 + 1013904223) % 4294967296L; return s / 4294967296.0 }
        val tints = intArrayOf(WHITE, WHITE, WHITE, BLUE, GOLD)
        List(190) {
            val x = rnd().toFloat()
            val y = (rnd() * rnd() * 0.65).toFloat()
            val r = rnd()
            SkyStar(x, y, if (r > 0.93) 1.2f else if (r > 0.7) 2.4f else 3.8f, tints[(rnd() * tints.size).toInt().coerceAtMost(tints.size - 1)])
        }
    }

    // ---- painting ----

    private fun tint(rgb: Int, alpha: Float) = Color((rgb shr 16) and 0xFF, (rgb shr 8) and 0xFF, rgb and 0xFF, (alpha.coerceIn(0f, 1f) * 255).toInt())

    /** Paints [scene] into a picture [w] by [h]; [stillRain] draws the rain into it too, for boxes where it doesn't move. */
    fun paint(scene: SkyScene, w: Int, h: Int, stillRain: Boolean): ImageBitmap {
        val img = ImageBitmap(w, h)
        CanvasDrawScope().draw(Density(1f), LayoutDirection.Ltr, UiCanvas(img), Size(w.toFloat(), h.toFloat())) { drawSky(scene, stillRain) }
        dither(img)
        return img
    }

    /**
     * Eight bits a channel can't hold a long dusk gradient: it shows as stripes, and the soft clouds as rings (Z3).
     * One step of noise, up or down, on each pixel breaks the steps up. Once per picture, off the main thread.
     */
    private fun dither(img: ImageBitmap) {
        val b = img.asAndroidBitmap()
        val w = b.width
        val row = IntArray(w)
        var seed = 0x2545F491
        for (y in 0 until b.height) {
            b.getPixels(row, 0, w, 0, y, w, 1)
            for (x in 0 until w) {
                seed = seed xor (seed shl 13); seed = seed xor (seed ushr 17); seed = seed xor (seed shl 5)
                // -1, 0, 0 or +1: two coin flips, so most pixels stay and none moves more than a step.
                val n = (seed and 1) - ((seed ushr 1) and 1)
                if (n == 0) continue
                val p = row[x]
                val r = ((p shr 16 and 0xFF) + n).coerceIn(0, 255)
                val g = ((p shr 8 and 0xFF) + n).coerceIn(0, 255)
                val bl = ((p and 0xFF) + n).coerceIn(0, 255)
                row[x] = (p and -0x1000000) or (r shl 16) or (g shl 8) or bl
            }
            b.setPixels(row, 0, w, 0, y, w, 1)
        }
    }

    private fun DrawScope.drawSky(sc: SkyScene, stillRain: Boolean) {
        val w = size.width
        val h = size.height
        val s = h / 1080f
        drawRect(Brush.verticalGradient(0f to sc.top, 0.42f to sc.mid, 0.62f to sc.low, 1f to sc.low))

        if (sc.starAlpha > 0f) for (st in sc.stars) {
            val bright = ((4.8f - st.mag) / 6.3f).coerceIn(0.08f, 1f)
            val fade = 1 - 0.5f * (st.y / HORIZON).coerceIn(0f, 1f)
            val a = sc.starAlpha * (0.35f + 0.65f * bright) * fade
            val r = s * (0.7f + 1.9f * bright)
            val c = Offset(st.x * w, st.y * h)
            if (st.mag < 1.6f) drawCircle(Brush.radialGradient(listOf(tint(st.tint, a * 0.45f), tint(st.tint, 0f)), c, r * 5), r * 5, c)
            drawCircle(tint(st.tint, a), r, c)
        }

        val sun = Offset(sc.sunX * w, sc.sunY * h)
        val greyed = sc.weather == SkyWeather.OVERCAST || sc.weather == SkyWeather.RAIN || sc.weather == SkyWeather.SNOW
        if (greyed) {
            // Behind cloud the sun is only a brighter patch, with no edge (Z1).
            if (sc.sunAlpha > 0f) drawCircle(Brush.radialGradient(listOf(Color.White.copy(alpha = 0.9f * sc.sunAlpha), Color.White.copy(alpha = 0f)), sun, 170 * s), 170 * s, sun)
        } else if (sc.sunAlpha > 0f) {
            val glow = sc.sunLow * 0.8f * sc.sunAlpha
            if (glow > 0.01f) drawCircle(Brush.radialGradient(0f to Color(255, 176, 104, (0.75f * 255 * glow).toInt()), 0.62f to Color(255, 170, 100, 0),
                center = sun, radius = 0.29f * w), 0.29f * w, sun)
            val disc = mix(Color(0xFFFFF6DC), Color(0xFFFFB26A), sc.sunLow)
            val halo = if (sc.sunLow > 0.5f) Color(255, 170, 96) else Color(255, 244, 214)
            drawCircle(Brush.radialGradient(listOf(halo.copy(alpha = 0.5f * sc.sunAlpha), halo.copy(alpha = 0f)), sun, 46 * s + 96 * s), 46 * s + 96 * s, sun)
            drawCircle(disc.copy(alpha = sc.sunAlpha), 46 * s, sun)
        }

        val moon = Offset(sc.moonX * w, sc.moonY * h)
        if (sc.moonAlpha > 0f && greyed) drawCircle(Brush.radialGradient(listOf(Color(0xFFE8EDF7).copy(alpha = 0.9f * sc.moonAlpha * sc.moonLit), Color.Transparent), moon, 120 * s), 120 * s, moon)
        else if (sc.moonAlpha > 0f) drawMoon(moon, 42 * s, sc)

        drawClouds(sc, w, h)
        if (stillRain && (sc.weather == SkyWeather.RAIN || sc.weather == SkyWeather.SNOW)) drawRain(sc.weather, w, h, 0f)
        drawHills(sc.low, w, h)
    }

    private fun DrawScope.drawMoon(c: Offset, r: Float, sc: SkyScene) {
        val a = sc.moonAlpha
        drawCircle(Brush.radialGradient(listOf(Color(196, 212, 255, (0.32f * 255 * a * sc.moonLit).toInt()), Color(196, 212, 255, 0)), c, r * 2.6f), r * 2.6f, c)
        // Only the lit part is drawn: the dark side is the sky itself (Z2).
        val lit = Path().apply {
            val k = sc.moonLit
            val rx = r * abs(1 - 2 * k)
            val disc = Rect(c.x - r, c.y - r, c.x + r, c.y + r)
            val term = Rect(c.x - rx, c.y - r, c.x + rx, c.y + r)
            moveTo(c.x, c.y - r)
            if (sc.moonLitRight) {
                arcTo(disc, -90f, 180f, false)
                arcTo(term, 90f, if (k >= 0.5f) 180f else -180f, false)
            } else {
                arcTo(disc, -90f, -180f, false)
                arcTo(term, 90f, if (k >= 0.5f) -180f else 180f, false)
            }
            close()
        }
        drawPath(lit, Brush.radialGradient(0f to Color.White, 0.52f to Color(0xFFE8EDF7), 1f to Color(0xFFC4CFE3),
            center = Offset(c.x - r * 0.24f, c.y - r * 0.28f), radius = r * 1.3f), alpha = a)
    }

    private fun DrawScope.drawClouds(sc: SkyScene, w: Float, h: Float) {
        if (sc.weather == SkyWeather.CLEAR) return
        val day = sc.day
        val colour = when (sc.weather) {
            SkyWeather.CLOUD -> if (day) Color(255, 255, 255, 128) else Color(88, 100, 130, 128)
            SkyWeather.OVERCAST -> if (day) Color(170, 180, 194, 158) else Color(40, 46, 62, 199)
            else -> if (day) Color(96, 106, 122, 184) else Color(26, 30, 42, 219)
        }
        val few = listOf(floatArrayOf(1180f, 150f, 520f, 120f), floatArrayOf(300f, 60f, 420f, 90f), floatArrayOf(820f, 430f, 380f, 80f))
        val many = listOf(floatArrayOf(-100f, -40f, 900f, 260f), floatArrayOf(600f, 20f, 900f, 240f), floatArrayOf(1300f, -30f, 800f, 280f),
            floatArrayOf(200f, 220f, 800f, 200f), floatArrayOf(1000f, 260f, 900f, 200f), floatArrayOf(-80f, 420f, 700f, 160f),
            floatArrayOf(700f, 470f, 800f, 150f), floatArrayOf(1400f, 440f, 700f, 170f))
        val sx = w / 1920f
        val sy = h / 1080f
        for (b in if (sc.weather == SkyWeather.CLOUD) few else many) {
            // A soft blob: a round gradient squashed to the blob's shape, wider than the box so its edge fades out.
            val cx = (b[0] + b[2] / 2) * sx
            val cy = (b[1] + b[3] / 2) * sy
            val rw = b[2] * sx * 0.75f
            val ry = b[3] * sy * 0.95f
            scale(1f, ry / rw, Offset(cx, cy)) {
                drawCircle(Brush.radialGradient(0f to colour, 0.5f to colour.copy(alpha = colour.alpha * 0.7f), 1f to colour.copy(alpha = 0f),
                    center = Offset(cx, cy), radius = rw), rw, Offset(cx, cy))
            }
        }
    }

    private class Streak(val x: Float, val y: Float, val near: Boolean)

    private val STREAKS: List<Streak> = run {
        var s = 8121L
        fun rnd(): Float { s = (s * 1664525 + 1013904223) % 4294967296L; return (s / 4294967296.0).toFloat() }
        List(166) { Streak(rnd(), rnd(), it >= 120) }
    }

    /** Rain, thin streaks leaning 8 degrees; snow, short ones. [phase] 0 to 1 moves them down one loop. */
    fun DrawScope.drawRain(kind: SkyWeather, w: Float, h: Float, phase: Float) {
        val s = h / 1080f
        val snow = kind == SkyWeather.SNOW
        rotate(8f, Offset(w / 2, h / 2)) {
            for (r in STREAKS) {
                val len = (if (r.near) 110f else 64f) * s * (if (snow) 0.12f else 1f)
                val travel = if (r.near) 1.55f else 1f
                val y = ((r.y + phase * travel) % 1f) * (h * 1.3f) - h * 0.15f
                val x = r.x * w * 1.2f - w * 0.1f
                drawLine(Color(214, 228, 255, if (r.near) 66 else 41), Offset(x, y), Offset(x, y + len),
                    strokeWidth = (if (r.near) 3f else 2f) * s * (if (snow) 1.6f else 1f), cap = StrokeCap.Round)
            }
        }
    }

    private fun DrawScope.drawHills(low: Color, w: Float, h: Float) {
        val sx = w / 1920f
        val sy = h / 1080f
        fun p(x: Float, y: Float) = Offset(x * sx, (640 + y) * sy)
        fun ridge(colour: Color, build: Path.() -> Unit) = drawPath(Path().apply { build(); lineTo(w, h); lineTo(0f, h); close() }, colour)
        ridge(mix(low, Color(0xFF1C2A3A), 0.5f)) {
            p(0f, 80f).let { moveTo(it.x, it.y) }
            cubic(p(200f, 20f), p(380f, 110f), p(620f, 70f)); cubic(p(860f, 30f), p(1000f, 10f), p(1240f, 60f)); cubic(p(1480f, 110f), p(1640f, 120f), p(1920f, 50f))
        }
        ridge(mix(low, Color(0xFF101820), 0.74f)) {
            p(0f, 190f).let { moveTo(it.x, it.y) }
            cubic(p(240f, 130f), p(460f, 230f), p(760f, 170f)); cubic(p(1060f, 110f), p(1220f, 110f), p(1500f, 190f)); cubic(p(1780f, 270f), p(1800f, 230f), p(1920f, 180f))
        }
        ridge(mix(low, Color(0xFF070B10), 0.9f)) {
            p(0f, 310f).let { moveTo(it.x, it.y) }
            cubic(p(300f, 250f), p(620f, 350f), p(980f, 290f)); cubic(p(1340f, 230f), p(1560f, 250f), p(1920f, 320f))
        }
    }

    private fun Path.cubic(a: Offset, b: Offset, c: Offset) = cubicTo(a.x, a.y, b.x, b.y, c.x, c.y)

    /** The weather the sky shows: the debug key first, then Home's reading. No home location, no weather (Y9). */
    fun weatherFor(cfg: HomeConfig, code: Int?): SkyWeather =
        DEBUG_WEATHER[cfg.skyDebugWeather] ?: if (cfg.weatherPlace.isBlank()) SkyWeather.CLEAR else weatherOf(code)

    /** The time the sky shows: now, or today at the debug hour (Y10). */
    fun timeFor(cfg: HomeConfig, now: Long): ZonedDateTime {
        val zone = ZoneId.systemDefault()
        val real = Instant.ofEpochMilli(now).atZone(zone)
        if (cfg.skyDebugHour < 0) return real
        val minutes = (cfg.skyDebugHour * 60).toLong().coerceIn(0, 24 * 60 - 1)
        return real.toLocalDate().atStartOfDay(zone).plusMinutes(minutes)
    }
}

/**
 * Glass's Real sky backdrop. The picture is made off the main thread when the minute, the weather or the size
 * changes, and Compose draws it as a plain image. On small boxes it is made at half size and stretched: the sky
 * is gradients and soft shapes, which lose nothing.
 */
@Composable
internal fun SkyBackdrop(cfg: HomeConfig, weatherCode: Int?, motion: Boolean) {
    val ctx = LocalContext.current
    val small = remember { smallBox(ctx) }
    val clock = minuteClock()
    var size by remember { mutableStateOf(IntSize.Zero) }
    val kind = Sky.weatherFor(cfg, weatherCode)
    val wet = kind == SkyWeather.RAIN || kind == SkyWeather.SNOW
    val moving = wet && motion && !small
    val located = cfg.weatherPlace.isNotBlank()
    val lat = cfg.weatherLat.takeIf { located }
    val lon = cfg.weatherLon.takeIf { located }
    val picture by produceState<ImageBitmap?>(null, clock, kind, size, lat, lon, cfg.skyDebugHour, moving) {
        if (size.width == 0 || size.height == 0) return@produceState
        val div = if (small) 2 else 1
        value = withContext(Dispatchers.Default) {
            val scene = Sky.scene(Sky.timeFor(cfg, clock.time), lat, lon, kind)
            Sky.paint(scene, max(1, size.width / div), max(1, size.height / div), stillRain = wet && !moving)
        }
    }
    Box(Modifier.fillMaxSize().background(Color(0xFF04060E)).onSizeChanged { size = it }) {
        picture?.let { Image(it, null, Modifier.fillMaxSize(), contentScale = ContentScale.FillBounds) }
        if (moving) SkyRain(kind)
    }
}

/** Moving rain over the sky picture: lines drawn straight to the screen each frame, no layer of their own. */
@Composable
private fun SkyRain(kind: SkyWeather) {
    var ms by remember { mutableLongStateOf(0L) }
    androidx.compose.runtime.LaunchedEffect(kind) { while (true) withFrameMillis { ms = it } }
    Canvas(Modifier.fillMaxSize()) {
        val loop = if (kind == SkyWeather.SNOW) 9000L else 900L
        with(Sky) { drawRain(kind, size.width, size.height, (ms % loop) / loop.toFloat()) }
    }
}
