package io.github.wingedpanther.cleanmytv.home

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class GuideTest {
    private val self = "io.github.wingedpanther.cleanmytv.home"

    @Test fun theLiveTvAppGetsTheButton() {
        assertEquals("com.google.android.tv", Guide.pick(listOf("com.google.android.tv"), setOf("com.google.android.apps.tv.launcherx"), self))
    }

    @Test fun launchersAndHomeItselfAreSkipped() {
        val handlers = listOf(self, "com.google.android.apps.tv.launcherx", "com.tcl.tvinput")
        assertEquals("com.tcl.tvinput", Guide.pick(handlers, setOf(self, "com.google.android.apps.tv.launcherx"), self))
    }

    @Test fun nothingWhenOnlyALauncherAnswers() {
        assertNull(Guide.pick(listOf("com.google.android.apps.tv.launcherx"), setOf("com.google.android.apps.tv.launcherx"), self))
    }
}
