package io.github.wingedpanther.cleanmytv.home

import java.time.ZoneId
import java.time.ZonedDateTime
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class BedtimeTest {
    private val zone = ZoneId.of("Europe/Dublin")
    // Saturday 21 November 2026.
    private fun at(day: Int, h: Int, m: Int, s: Int = 0) = ZonedDateTime.of(2026, 11, day, h, m, s, 0, zone)
    private val half11 = 23 * 60 + 30

    @Test fun `tonight when the note is still ahead`() {
        assertEquals(at(21, 23, 30), Bedtime.next(at(21, 20, 0), half11, (1..7).toList()))
    }

    @Test fun `inside the last minute it waits for the next night`() {
        assertEquals(at(22, 23, 30), Bedtime.next(at(21, 23, 29, 30), half11, (1..7).toList()))
    }

    @Test fun `only on the picked days`() {
        // Saturday evening, school nights only: Sunday's bedtime is next.
        assertEquals(at(22, 23, 30), Bedtime.next(at(21, 20, 0), half11, listOf(1, 2, 3, 4, 7)))
        assertEquals(at(23, 23, 30), Bedtime.next(at(21, 20, 0), half11, (1..5).toList()))
    }

    @Test fun `no days, no bedtime`() {
        assertNull(Bedtime.next(at(21, 20, 0), half11, emptyList()))
    }

    @Test fun `an alarm right at the note is a bedtime, one set off by a clock jump hours later isn't`() {
        val all = (1..7).toList()
        assert(Bedtime.near(at(21, 23, 29), half11, all))
        assert(Bedtime.near(at(21, 23, 33), half11, all))
        assert(!Bedtime.near(at(22, 8, 0), half11, all))
        assert(!Bedtime.near(at(21, 23, 29), half11, listOf(1)))
        // Just past midnight, a bedtime at 23:59 the day before still counts.
        assert(Bedtime.near(at(22, 0, 1), 23 * 60 + 59, all))
    }
}
