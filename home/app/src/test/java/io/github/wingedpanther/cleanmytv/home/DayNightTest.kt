package io.github.wingedpanther.cleanmytv.home

import org.junit.Assert.assertEquals
import org.junit.Test
import java.time.LocalDate
import java.time.ZoneId

/** Day and night looks: which half a minute falls in, and when the halves start. */
class DayNightTest {
    private val lisbon = ZoneId.of("Europe/Lisbon")
    private val nov25 = LocalDate.of(2026, 11, 25)
    private val picked = HomeConfig(dayAt = 6 * 60, nightAt = 20 * 60)

    @Test fun `the picked times hold without sunrise and sunset`() {
        assertEquals(360 to 1200, DayNight.times(picked, nov25, lisbon))
    }

    @Test fun `sunrise and sunset need a weather place`() {
        assertEquals(360 to 1200, DayNight.times(picked.copy(daySun = true), nov25, lisbon))
    }

    @Test fun `with a place, day starts at sunrise and night at sunset`() {
        val cfg = picked.copy(daySun = true, weatherPlace = "Lisbon", weatherLat = 38.72, weatherLon = -9.14)
        val (day, night) = DayNight.times(cfg, nov25, lisbon)
        // Almanacs give 07:30 and 17:17 for that day.
        assertEquals(7 * 60 + 30.0, day.toDouble(), 6.0)
        assertEquals(17 * 60 + 17.0, night.toDouble(), 6.0)
        assertEquals("night", DayNight.slotAt(7 * 60, day, night))
        assertEquals("day", DayNight.slotAt(12 * 60, day, night))
        assertEquals("night", DayNight.slotAt(18 * 60, day, night))
    }

    @Test fun `a day the sun never sets keeps the picked times`() {
        val cfg = picked.copy(daySun = true, weatherPlace = "Tromsø", weatherLat = 69.65, weatherLon = 18.96)
        assertEquals(360 to 1200, DayNight.times(cfg, LocalDate.of(2026, 6, 21), ZoneId.of("Europe/Oslo")))
    }
}
