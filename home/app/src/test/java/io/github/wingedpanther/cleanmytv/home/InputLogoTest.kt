package io.github.wingedpanther.cleanmytv.home

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class InputLogoTest {
    @Test fun consolesAndBoxesGetTheirMark() {
        assertEquals("input.gamepad", InputTiles.logo("Xbox Series X"))
        assertEquals("input.playstation", InputTiles.logo("PS5"))
        assertEquals("input.playstation", InputTiles.logo("PlayStation 4"))
        assertEquals("input.nintendoswitch", InputTiles.logo("Nintendo Switch"))
        assertEquals("input.appletv", InputTiles.logo("Apple TV 4K"))
        assertEquals("input.nvidia", InputTiles.logo("SHIELD"))
        assertEquals("input.amazonfiretv", InputTiles.logo("Fire TV Stick"))
    }

    @Test fun otherHdmiDevicesGetAPlug() {
        assertEquals("input.hdmi", InputTiles.logo("HDMI 2"))
        assertEquals("input.hdmi", InputTiles.logo("Soundbar"))
    }

    @Test fun theTunerAndAnalogueInputsKeepTheLetter() {
        assertNull(InputTiles.logo("TV"))
        assertNull(InputTiles.logo("Antenna"))
        assertNull(InputTiles.logo("AV"))
        assertNull(InputTiles.logo("Composite"))
    }
}
