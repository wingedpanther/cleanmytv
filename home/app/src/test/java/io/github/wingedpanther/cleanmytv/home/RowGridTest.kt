package io.github.wingedpanther.cleanmytv.home

import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/** A named row that wraps like All apps, and an unlock that lasts until the TV restarts (#222). */
class RowGridTest {
    private val base = HomeConfig()

    @Test fun `a row keeps its grid through saving and reading back`() {
        val rows = listOf(Group("Kids", listOf("com.netflix.ninja"), grid = true), Group("Music", listOf("com.spotify.tv.android")))
        val back = HomeConfig.fromJson(JSONObject().put("rows", HomeConfig.groupsJson(rows)), base)
        assertEquals(rows, back.rows)
        assertTrue(HomeConfig.fromJson(back.toJson(), base).rows[0].grid)
    }

    @Test fun `a row without the flag scrolls sideways, as before`() {
        val old = JSONObject().put("rows", JSONArray().put(JSONObject().put("name", "Watch").put("apps", JSONArray().put("com.netflix.ninja"))))
        assertFalse(HomeConfig.fromJson(old, base).rows[0].grid)
        assertFalse(HomeConfig.groupsJson(listOf(Group("Watch", emptyList()))).getJSONObject(0).has("grid"))
    }

    @Test fun `an unlock can last until the TV restarts`() {
        assertEquals("boot", HomeConfig.fromJson(JSONObject().put("lock_for", "boot"), base).lockFor)
        assertEquals("sleep", HomeConfig.fromJson(JSONObject().put("lock_for", "forever"), base).lockFor)
    }
}
