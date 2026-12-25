package io.github.wingedpanther.cleanmytv.home.design

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertThrows
import org.junit.Test

class DesignDocumentTest {
    private fun sample(): JSONObject = JSONObject(
        """
        {
          "schemaVersion": 1,
          "id": "test-design",
          "name": "Test TV",
          "viewport": { "width": 1920, "height": 1080 },
          "background": { "kind": "solid", "color": "#101116" },
          "assets": [],
          "nodes": [{
            "id": "clock-main",
            "name": "Main clock",
            "type": "text",
            "visible": true,
            "locked": false,
            "transform": {
              "x": 80, "y": 60, "width": 420, "height": 100,
              "rotation": 0, "opacity": 1, "zIndex": 1
            },
            "text": "21:45",
            "typography": {
              "fontFamily": "default", "fontSize": 72, "fontWeight": 700,
              "color": "#FFFFFF", "letterSpacing": 0, "lineHeight": 1,
              "textAlign": "start"
            }
          }]
        }
        """.trimIndent()
    )

    @Test
    fun parsesSharedDocumentAndNodeGeometry() {
        val document = DesignDocument.parse(sample())
        assertEquals(1, document.schemaVersion)
        assertEquals(1920f, document.viewport.width)
        assertEquals("clock-main", document.nodes.single().id)
        assertEquals(80f, document.nodes.single().transform.x)
        assertEquals("21:45", document.nodes.single().text)
    }

    @Test
    fun parsesSolidPaintOpacity() {
        val json = sample()
        json.put("background", JSONObject("""{"kind":"solid","color":"#101116","opacity":0.4}"""))
        assertEquals(0.4f, DesignDocument.parse(json).background.opacity, 0.001f)
    }

    @Test
    fun rejectsDuplicateNodeIds() {
        val json = sample()
        val nodes = json.getJSONArray("nodes")
        nodes.put(JSONObject(nodes.getJSONObject(0).toString()))
        assertThrows(IllegalArgumentException::class.java) {
            DesignDocument.parse(json)
        }
    }

    @Test
    fun rejectsUnsupportedSchemaVersion() {
        val json = sample().put("schemaVersion", 2)
        assertThrows(IllegalArgumentException::class.java) {
            DesignDocument.parse(json)
        }
    }
}
