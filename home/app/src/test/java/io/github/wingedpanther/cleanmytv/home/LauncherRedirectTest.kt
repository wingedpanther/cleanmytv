package io.github.wingedpanther.cleanmytv.home

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class LauncherRedirectTest {
    @Test fun `each queued retry checks the current Amazon screen`() {
        val amazon = LauncherRedirect.AMAZON
        val queued = sortedMapOf<Long, Runnable>()
        var settingsVisible = false
        var returns = 0
        LauncherRedirect.scheduleRetries(
            { callback, delay -> queued[delay] = callback },
            { LauncherRedirect.mayReturn(amazon, amazon, settingsVisible) },
            { returns++ }
        )
        assertEquals(listOf(300L, 1200L, 5300L), queued.keys.toList())

        settingsVisible = true   // The Settings grid appeared after the Home activity event.
        queued.getValue(300L).run()
        assertEquals(0, returns)
        settingsVisible = false  // Back to Amazon Home before the second retry.
        queued.getValue(1200L).run()
        assertEquals(1, returns)
        settingsVisible = true   // Settings reopened before the final retry.
        queued.getValue(5300L).run()
        assertEquals(1, returns)
    }

    @Test fun `a queued retry cannot cover another app or an unavailable window`() {
        val amazon = LauncherRedirect.AMAZON
        assertFalse(LauncherRedirect.mayReturn(amazon, "com.amazon.tv.settings.v2", false))
        assertFalse(LauncherRedirect.mayReturn(amazon, "io.github.wingedpanther.cleanmytv.home", false))
        assertFalse(LauncherRedirect.mayReturn(amazon, null, false))
    }

    @Test fun `hidden settings controls do not block Amazon home`() {
        assertTrue(LauncherRedirect.mayReturn(LauncherRedirect.AMAZON, LauncherRedirect.AMAZON, false))
    }
    @Test fun `voice search results stay, and a later Home press goes back`() {
        val p = LauncherRedirect.OnPurpose()
        assertFalse(p.isOn(1_000))            // a plain Home press: back to Home
        p.opened(10_000)                      // the Assistant's window
        assertTrue(p.isOn(12_000))            // its results in Google TV's home screen
        assertTrue(p.isOn(13_000))            // the same page settling
        assertFalse(p.isOn(14_000))           // Home pressed on the results page
    }

    @Test fun `the Assistant's window only counts for 5 seconds`() {
        val p = LauncherRedirect.OnPurpose()
        p.opened(10_000)
        assertFalse(p.isOn(15_000))
    }

    @Test fun `Gemini's results count however long it took to answer`() {
        val p = LauncherRedirect.OnPurpose()
        p.assistantUp(10_000)                 // the Assistant opens, Gemini thinks
        assertTrue(p.isOn(22_000))            // results 12 s later, in Google TV's home screen (#225)
        assertTrue(p.isOn(23_000))            // the same page settling
        assertFalse(p.isOn(30_000))           // Home pressed on the results page
    }

    @Test fun `the Assistant's wait ends with another app or after 30 seconds`() {
        val p = LauncherRedirect.OnPurpose()
        p.assistantUp(10_000)
        p.otherApp()                          // it opened an app instead
        assertFalse(p.isOn(20_000))           // a later Home press goes back to Home
        p.assistantUp(40_000)
        assertFalse(p.isOn(71_000))           // dismissed long ago
    }

    @Test fun `only another app's screen stops Home coming back`() {
        assertTrue(LauncherRedirect.cancels(activity = true, ownHome = false))
        assertFalse(LauncherRedirect.cancels(activity = false, ownHome = false))  // a panel, toast or the volume bar
        assertFalse(LauncherRedirect.cancels(activity = true, ownHome = true))    // Home itself: the retries still look
    }
}
