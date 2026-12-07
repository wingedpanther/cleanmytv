package io.github.wingedpanther.cleanmytv.home

import androidx.compose.ui.focus.FocusDirection
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class GridTest {
    private val blocks = GridBlocks.DEFAULT.filter { it.id !in setOf("clock", "weather") }
    private fun beside(id: String, dir: FocusDirection) = GridBlocks.beside(blocks, blocks.first { it.id == id }, dir)?.id

    @Test fun `right from Continue watching goes to Now playing, which shares its top row`() {
        assertEquals("playing", beside("continue", FocusDirection.Right))
    }

    @Test fun `up from Screen time goes to Now playing above it, not the quick icons`() {
        assertEquals("playing", beside("screentime", FocusDirection.Up))
    }

    @Test fun `right from Favourites goes to Screen time, and left from Screen time to Favourites, which shares more of its rows`() {
        assertEquals("screentime", beside("apps", FocusDirection.Right))
        assertEquals("apps", beside("screentime", FocusDirection.Left))
    }

    @Test fun `up and down between rows, and nothing past the edge`() {
        assertEquals("continue", beside("apps", FocusDirection.Up))
        assertEquals("apps", beside("continue", FocusDirection.Down))
        assertNull(beside("apps", FocusDirection.Down))
        assertNull(beside("screentime", FocusDirection.Right))
    }
}
