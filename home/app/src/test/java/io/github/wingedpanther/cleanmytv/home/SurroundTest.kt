package io.github.wingedpanther.cleanmytv.home

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class SurroundTest {
    @Test fun speakersThatOffloadDolbyKeepTheBarsOff() {
        // #226: built-in speakers only, nothing on HDMI, surround setting on auto.
        assertTrue(Surround.decide(mode = 0, manualFormats = false, hdmiCompressed = false, offload = true))
    }

    @Test fun offloadCountsEvenWhenHdmiIsSetToPcm() {
        assertTrue(Surround.decide(mode = 1, manualFormats = false, hdmiCompressed = true, offload = true))
    }

    @Test fun hdmiRulesStayAsTheyWere() {
        assertTrue(Surround.decide(mode = 0, manualFormats = false, hdmiCompressed = true, offload = false))
        assertFalse(Surround.decide(mode = 0, manualFormats = false, hdmiCompressed = false, offload = false))
        assertFalse(Surround.decide(mode = 1, manualFormats = false, hdmiCompressed = true, offload = false))
        assertTrue(Surround.decide(mode = 2, manualFormats = false, hdmiCompressed = false, offload = false))
        assertTrue(Surround.decide(mode = 3, manualFormats = true, hdmiCompressed = false, offload = false))
        assertFalse(Surround.decide(mode = 3, manualFormats = false, hdmiCompressed = false, offload = false))
    }
}
