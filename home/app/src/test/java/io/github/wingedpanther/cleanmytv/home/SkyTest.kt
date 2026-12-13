package io.github.wingedpanther.cleanmytv.home

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import java.time.LocalDate
import java.time.ZoneId
import java.time.ZonedDateTime

/** Real sky: the sun, moon and stars where they really are, and the six states the board draws. */
class SkyTest {
    private val lisbon = ZoneId.of("Europe/Lisbon")
    private val sydney = ZoneId.of("Australia/Sydney")

    @Test fun `Lisbon's sunrise and sunset on 25 November are those of an almanac`() {
        // Almanacs give 07:30 and 17:17 for that day.
        val (rise, set) = SkyMath.sunTimes(LocalDate.of(2026, 11, 25), lisbon, 38.72, -9.14)!!
        assertEquals(7.5, rise, 0.1)
        assertEquals(17.28, set, 0.1)
    }

    @Test fun `the midsummer sun never sets in Tromso`() {
        assertEquals(null, SkyMath.sunTimes(LocalDate.of(2026, 6, 21), ZoneId.of("Europe/Oslo"), 69.65, 18.96))
    }

    @Test fun `the noon sun stands to the south in the north, to the north in the south`() {
        val north = SkyMath.sunAltAz(ZonedDateTime.of(2026, 6, 21, 13, 30, 0, 0, lisbon).toInstant().toEpochMilli(), 38.72, -9.14)
        assertTrue(north.alt > 70)
        assertEquals(180.0, north.az, 25.0)
        val south = SkyMath.sunAltAz(ZonedDateTime.of(2026, 6, 21, 12, 0, 0, 0, sydney).toInstant().toEpochMilli(), -33.87, 151.21)
        assertTrue(south.alt in 25.0..40.0)
        assertTrue(south.az > 330 || south.az < 30)
    }

    @Test fun `the moon was full on 13 January 2025 and new on 29 January`() {
        val full = SkyMath.julian(ZonedDateTime.of(2025, 1, 13, 22, 27, 0, 0, ZoneId.of("UTC")).toInstant().toEpochMilli())
        assertTrue(SkyMath.moonPhase(full).first > 0.98)
        val new = SkyMath.julian(ZonedDateTime.of(2025, 1, 29, 12, 36, 0, 0, ZoneId.of("UTC")).toInstant().toEpochMilli())
        assertTrue(SkyMath.moonPhase(new).first < 0.02)
        val waxing = SkyMath.julian(ZonedDateTime.of(2025, 1, 7, 0, 0, 0, 0, ZoneId.of("UTC")).toInstant().toEpochMilli())
        assertTrue(SkyMath.moonPhase(waxing).second)
    }

    @Test fun `night has stars and no sun, midday has the sun and no stars`() {
        val night = Sky.scene(ZonedDateTime.of(2026, 11, 25, 23, 0, 0, 0, lisbon), 38.72, -9.14, SkyWeather.CLEAR)
        assertEquals(0f, night.sunAlpha)
        assertTrue(night.starAlpha > 0.9f)
        assertTrue(night.stars.size > 50)
        assertTrue(night.stars.all { it.y < Sky.HORIZON })
        val noon = Sky.scene(ZonedDateTime.of(2026, 11, 25, 12, 30, 0, 0, lisbon), 38.72, -9.14, SkyWeather.CLEAR)
        assertEquals(1f, noon.sunAlpha)
        assertEquals(0f, noon.starAlpha)
        assertTrue(noon.sunX in 0.3f..0.7f)
        assertTrue(noon.day)
    }

    @Test fun `overcast greys the sky and hides most of the stars`() {
        val clear = Sky.scene(ZonedDateTime.of(2026, 11, 25, 22, 0, 0, 0, lisbon), 38.72, -9.14, SkyWeather.CLEAR)
        val grey = Sky.scene(ZonedDateTime.of(2026, 11, 25, 22, 0, 0, 0, lisbon), 38.72, -9.14, SkyWeather.OVERCAST)
        assertTrue(grey.starAlpha < clear.starAlpha * 0.2f)
        assertFalse(grey.top == clear.top)
    }

    @Test fun `with no home location the day runs 06 30 to 18 30 under a fixed field`() {
        val at = { h: Int -> Sky.scene(ZonedDateTime.of(2026, 11, 25, h, 0, 0, 0, lisbon), null, null, SkyWeather.CLEAR) }
        assertTrue(at(12).day)
        assertFalse(at(20).day)
        assertEquals(at(23).stars.size, at(2).stars.size)
    }

    @Test fun `weather codes map to the five skies`() {
        assertEquals(SkyWeather.CLEAR, Sky.weatherOf(0))
        assertEquals(SkyWeather.CLOUD, Sky.weatherOf(2))
        assertEquals(SkyWeather.OVERCAST, Sky.weatherOf(45))
        assertEquals(SkyWeather.RAIN, Sky.weatherOf(63))
        assertEquals(SkyWeather.SNOW, Sky.weatherOf(73))
        assertEquals(SkyWeather.RAIN, Sky.weatherOf(95))
    }

    @Test fun `the debug keys set the hour and the weather`() {
        val cfg = HomeConfig(skyDebugHour = 6.5, skyDebugWeather = "rain", weatherPlace = "")
        val t = Sky.timeFor(cfg, System.currentTimeMillis())
        assertEquals(6, t.hour)
        assertEquals(30, t.minute)
        assertEquals(SkyWeather.RAIN, Sky.weatherFor(cfg, null))
        assertEquals(SkyWeather.CLEAR, Sky.weatherFor(HomeConfig(), 63))
    }
}
