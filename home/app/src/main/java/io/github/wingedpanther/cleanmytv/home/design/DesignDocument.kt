package io.github.wingedpanther.cleanmytv.home.design

import org.json.JSONArray
import org.json.JSONObject

/**
 * Android-side representation of the shared CleanMyTV Studio document.
 * Coordinates use logical pixels in the document viewport. Rendering code
 * scales them to the actual TV content area.
 */
data class DesignViewport(val width: Float, val height: Float)
data class DesignTransform(
    val x: Float,
    val y: Float,
    val width: Float,
    val height: Float,
    val rotation: Float = 0f,
    val opacity: Float = 1f,
    val zIndex: Float = 0f,
)
data class DesignGradientStop(val offset: Float, val color: String)
data class DesignPaint(
    val kind: String,
    val color: String? = null,
    val opacity: Float = 1f,
    val angle: Float? = null,
    val stops: List<DesignGradientStop> = emptyList(),
)
data class DesignTypography(
    val fontFamily: String,
    val fontSize: Float,
    val fontWeight: Int,
    val color: String,
    val letterSpacing: Float = 0f,
    val lineHeight: Float = 1f,
    val textAlign: String = "start",
    val maxLines: Int? = null,
)
data class DesignShadow(
    val color: String, val opacity: Float, val blur: Float,
    val spread: Float, val x: Float, val y: Float,
)
data class DesignBorder(val color: String, val width: Float, val opacity: Float)
data class DesignEffects(
    val cornerRadius: Float = 0f,
    val blur: Float = 0f,
    val shadow: DesignShadow? = null,
    val border: DesignBorder? = null,
)
data class DesignNode(
    val id: String,
    val name: String,
    val type: String,
    val visible: Boolean,
    val locked: Boolean,
    val transform: DesignTransform,
    val fill: DesignPaint? = null,
    val effects: DesignEffects? = null,
    val text: String? = null,
    val typography: DesignTypography? = null,
    val assetId: String? = null,
    val children: List<DesignNode> = emptyList(),
    /** Original JSON is retained for type-specific properties not yet rendered. */
    val properties: JSONObject = JSONObject(),
)
data class DesignAsset(
    val id: String,
    val kind: String,
    val name: String,
    val uri: String,
    val mimeType: String? = null,
)
data class DesignDocument(
    val schemaVersion: Int,
    val id: String,
    val name: String,
    val viewport: DesignViewport,
    val background: DesignPaint,
    val nodes: List<DesignNode>,
    val assets: List<DesignAsset>,
) {
    companion object {
        const val CURRENT_SCHEMA_VERSION = 1
        private const val MAX_NODES = 500
        private const val MAX_DEPTH = 12
        private val ID_PATTERN = Regex("^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$")
        private val COLOR_PATTERN = Regex("^#[0-9A-Fa-f]{6}([0-9A-Fa-f]{2})?$")
        private val NODE_TYPES = setOf(
            "container", "text", "shape", "image", "icon",
            "app", "clock", "weather", "progress"
        )

        fun parse(json: JSONObject): DesignDocument {
            val version = json.optInt("schemaVersion", -1)
            require(version == CURRENT_SCHEMA_VERSION) { "Unsupported design schema version: $version" }

            val viewportJson = json.getJSONObject("viewport")
            val viewport = DesignViewport(
                viewportJson.getDouble("width").toFloat(),
                viewportJson.getDouble("height").toFloat(),
            )
            require(viewport.width in 1f..16384f && viewport.height in 1f..16384f) {
                "Invalid design viewport"
            }

            val counter = intArrayOf(0)
            val ids = mutableSetOf<String>()
            val nodes = parseNodes(json.getJSONArray("nodes"), 0, counter, ids)
            val assets = parseAssets(json.optJSONArray("assets") ?: JSONArray())

            return DesignDocument(
                schemaVersion = version,
                id = json.getString("id").also { require(ID_PATTERN.matches(it)) { "Invalid document id" } },
                name = json.getString("name").also { require(it.isNotBlank()) { "Document name cannot be empty" } },
                viewport = viewport,
                background = parsePaint(json.getJSONObject("background")),
                nodes = nodes,
                assets = assets,
            )
        }

        private fun parseNodes(
            array: JSONArray,
            depth: Int,
            count: IntArray,
            ids: MutableSet<String>,
        ): List<DesignNode> {
            require(depth <= MAX_DEPTH) { "Design node nesting is too deep" }
            return (0 until array.length()).map { index ->
                count[0] += 1
                require(count[0] <= MAX_NODES) { "Design document has too many nodes" }
                val item = array.getJSONObject(index)
                val id = item.getString("id")
                require(ID_PATTERN.matches(id)) { "Invalid node id: $id" }
                require(ids.add(id)) { "Duplicate node id: $id" }
                val type = item.getString("type")
                require(type in NODE_TYPES) { "Unsupported design node type: $type" }

                val t = item.getJSONObject("transform")
                val transform = DesignTransform(
                    x = t.getDouble("x").toFloat(),
                    y = t.getDouble("y").toFloat(),
                    width = t.getDouble("width").toFloat(),
                    height = t.getDouble("height").toFloat(),
                    rotation = t.optDouble("rotation", 0.0).toFloat(),
                    opacity = t.optDouble("opacity", 1.0).toFloat(),
                    zIndex = t.optDouble("zIndex", 0.0).toFloat(),
                )
                require(transform.width in 0f..16384f && transform.height in 0f..16384f) {
                    "Invalid node dimensions: $id"
                }
                require(transform.opacity in 0f..1f) { "Invalid node opacity: $id" }

                val children = if (type == "container") {
                    parseNodes(item.optJSONArray("children") ?: JSONArray(), depth + 1, count, ids)
                } else emptyList()

                DesignNode(
                    id = id,
                    name = item.optString("name", id),
                    type = type,
                    visible = item.optBoolean("visible", true),
                    locked = item.optBoolean("locked", false),
                    transform = transform,
                    fill = item.optJSONObject("fill")?.let(::parsePaint),
                    effects = item.optJSONObject("effects")?.let(::parseEffects),
                    text = if (type == "text") item.optString("text") else null,
                    typography = item.optJSONObject("typography")?.let(::parseTypography),
                    assetId = item.optString("assetId").takeIf { it.isNotBlank() },
                    children = children,
                    properties = JSONObject(item.toString()),
                )
            }
        }

        private fun parsePaint(json: JSONObject): DesignPaint {
            val kind = json.getString("kind")
            require(kind in setOf("solid", "linear-gradient", "radial-gradient")) {
                "Unsupported paint kind: $kind"
            }
            val color = json.optString("color").takeIf { it.isNotBlank() }
            if (kind == "solid") require(color != null && COLOR_PATTERN.matches(color)) {
                "Invalid solid paint color"
            }
            val stopsJson = json.optJSONArray("stops") ?: JSONArray()
            val stops = (0 until stopsJson.length()).map { i ->
                val stop = stopsJson.getJSONObject(i)
                val stopColor = stop.getString("color")
                require(COLOR_PATTERN.matches(stopColor)) { "Invalid gradient stop color" }
                val offset = stop.getDouble("offset").toFloat()
                require(offset in 0f..1f) { "Invalid gradient stop offset" }
                DesignGradientStop(offset, stopColor)
            }
            if (kind != "solid") require(stops.size >= 2) { "Gradient requires at least two stops" }
            return DesignPaint(
                kind = kind,
                color = color,
                opacity = json.optDouble("opacity", 1.0).toFloat().also {
                    require(it in 0f..1f) { "Invalid paint opacity" }
                },
                angle = if (kind == "linear-gradient") json.optDouble("angle", 0.0).toFloat() else null,
                stops = stops,
            )
        }

        private fun parseTypography(json: JSONObject) = DesignTypography(
            fontFamily = json.optString("fontFamily", "default"),
            fontSize = json.optDouble("fontSize", 16.0).toFloat(),
            fontWeight = json.optInt("fontWeight", 400),
            color = json.optString("color", "#FFFFFF"),
            letterSpacing = json.optDouble("letterSpacing", 0.0).toFloat(),
            lineHeight = json.optDouble("lineHeight", 1.0).toFloat(),
            textAlign = json.optString("textAlign", "start"),
            maxLines = if (json.has("maxLines")) json.optInt("maxLines") else null,
        )

        private fun parseEffects(json: JSONObject) = DesignEffects(
            cornerRadius = json.optDouble("cornerRadius", 0.0).toFloat(),
            blur = json.optDouble("blur", 0.0).toFloat(),
            shadow = json.optJSONObject("shadow")?.let {
                DesignShadow(
                    color = it.optString("color", "#000000"),
                    opacity = it.optDouble("opacity", 0.35).toFloat(),
                    blur = it.optDouble("blur", 0.0).toFloat(),
                    spread = it.optDouble("spread", 0.0).toFloat(),
                    x = it.optDouble("x", 0.0).toFloat(),
                    y = it.optDouble("y", 0.0).toFloat(),
                )
            },
            border = json.optJSONObject("border")?.let {
                DesignBorder(
                    color = it.optString("color", "#FFFFFF"),
                    width = it.optDouble("width", 0.0).toFloat(),
                    opacity = it.optDouble("opacity", 1.0).toFloat(),
                )
            },
        )

        private fun parseAssets(array: JSONArray): List<DesignAsset> =
            (0 until array.length()).map { index ->
                val item = array.getJSONObject(index)
                DesignAsset(
                    id = item.getString("id"),
                    kind = item.getString("kind"),
                    name = item.getString("name"),
                    uri = item.getString("uri"),
                    mimeType = item.optString("mimeType").takeIf { it.isNotBlank() },
                )
            }
    }
}
