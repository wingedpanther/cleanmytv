package io.github.wingedpanther.cleanmytv.home.design

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.tv.material3.Text

/**
 * First-pass renderer for portable Studio documents.
 *
 * It is intentionally standalone: Home does not select this renderer until document
 * transport, persistence and an explicit feature switch are in place.
 * The 16:9 viewport is uniformly scaled and centered, with letterboxing rather than distortion.
 */
@Composable
fun DesignDocumentView(
    document: DesignDocument,
    modifier: Modifier = Modifier,
) {
    BoxWithConstraints(modifier = modifier) {
        val scale = minOf(maxWidth.value / document.viewport.width, maxHeight.value / document.viewport.height)
        val contentWidth = (document.viewport.width * scale).dp
        val contentHeight = (document.viewport.height * scale).dp
        Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
            Box(
                Modifier
                    .width(contentWidth)
                    .height(contentHeight)
                    .background(document.background.toBrush())
            ) {
                document.nodes
                    .filter { it.visible }
                    .sortedBy { it.transform.zIndex }
                    .forEach { node ->
                        DesignNodeView(node, scale, scale)
                    }
            }
        }
    }
}

@Composable
private fun DesignNodeView(node: DesignNode, scaleX: Float, scaleY: Float) {
    val t = node.transform
    val effects = node.effects
    val radius = (effects?.cornerRadius ?: 0f).coerceAtLeast(0f)
    val shape = when {
        node.type == "shape" && node.properties.optString("shape") == "ellipse" -> CircleShape
        else -> RoundedCornerShape(radius.dp)
    }

    var modifier = Modifier
        .offset(x = (t.x * scaleX).dp, y = (t.y * scaleY).dp)
        .size(width = (t.width * scaleX).coerceAtLeast(0f).dp, height = (t.height * scaleY).coerceAtLeast(0f).dp)
        .graphicsLayer {
            rotationZ = t.rotation
            alpha = t.opacity
        }

    if (effects?.shadow != null) {
        val shadow = effects.shadow
        modifier = modifier.shadow(
            elevation = shadow.blur.coerceAtLeast(0f).dp,
            shape = shape,
            clip = false,
            ambientColor = parseColor(shadow.color).copy(alpha = shadow.opacity.coerceIn(0f, 1f)),
            spotColor = parseColor(shadow.color).copy(alpha = shadow.opacity.coerceIn(0f, 1f)),
        )
    }

    Box(modifier) {
        when (node.type) {
            "container" -> {
                val containerShape = RoundedCornerShape(radius.dp)
                var contentModifier = Modifier.fillMaxSize()
                if (node.fill != null) contentModifier = contentModifier.background(node.fill.toBrush(), containerShape)
                if (effects?.border != null && effects.border.width > 0f) {
                    val b = effects.border
                    contentModifier = contentModifier.border(
                        b.width.dp,
                        parseColor(b.color).copy(alpha = b.opacity.coerceIn(0f, 1f)),
                        containerShape,
                    )
                }
                if (node.properties.optBoolean("clipContent", false)) contentModifier = contentModifier.clip(containerShape)
                Box(contentModifier) {
                    node.children.filter { it.visible }.sortedBy { it.transform.zIndex }.forEach {
                        DesignNodeView(it, scaleX, scaleY)
                    }
                }
            }
            "text" -> {
                val typography = node.typography
                if (typography != null) {
                    Text(
                        text = node.text.orEmpty(),
                        modifier = Modifier.fillMaxSize(),
                        style = TextStyle(
                            color = parseColor(typography.color),
                            fontSize = typography.fontSize.coerceAtLeast(1f).sp,
                            fontWeight = FontWeight(typography.fontWeight.coerceIn(100, 900)),
                            letterSpacing = typography.letterSpacing.sp,
                            lineHeight = (typography.fontSize * typography.lineHeight).coerceAtLeast(1f).sp,
                            textAlign = when (typography.textAlign) {
                                "center" -> TextAlign.Center
                                "end" -> TextAlign.End
                                else -> TextAlign.Start
                            },
                            fontFamily = FontFamily.SansSerif,
                        ),
                        maxLines = (typography.maxLines ?: Int.MAX_VALUE).coerceAtLeast(1),
                        overflow = TextOverflow.Clip,
                    )
                }
            }
            "shape" -> {
                val shapeName = node.properties.optString("shape", "rectangle")
                if (shapeName == "line") {
                    Canvas(Modifier.fillMaxSize()) {
                        drawLine(
                            brush = node.fill?.toBrush() ?: SolidColor(Color.White),
                            start = Offset.Zero,
                            end = Offset(size.width, size.height),
                            strokeWidth = (effects?.border?.width ?: 2f).coerceAtLeast(1f).dp.toPx(),
                        )
                    }
                } else {
                    var shapeModifier = Modifier.fillMaxSize()
                    if (node.fill != null) shapeModifier = shapeModifier.background(node.fill.toBrush(), shape)
                    if (effects?.border != null && effects.border.width > 0f) {
                        val b = effects.border
                        shapeModifier = shapeModifier.border(
                            b.width.dp,
                            parseColor(b.color).copy(alpha = b.opacity.coerceIn(0f, 1f)),
                            shape,
                        )
                    }
                    Box(shapeModifier)
                }
            }
            "progress" -> {
                val value = node.properties.optDouble("value", 0.0).toFloat().coerceIn(0f, 1f)
                val track = parseColor(node.properties.optString("trackColor", "#55FFFFFF"))
                val progress = parseColor(node.properties.optString("progressColor", "#FFFFFFFF"))
                Canvas(Modifier.fillMaxSize()) {
                    val stroke = size.height.coerceAtMost(size.width).coerceAtLeast(1f)
                    val y = size.height / 2f
                    drawLine(track, Offset(0f, y), Offset(size.width, y), stroke, cap = StrokeCap.Round)
                    drawLine(progress, Offset(0f, y), Offset(size.width * value, y), stroke, cap = StrokeCap.Round)
                }
            }
            // Assets and platform-bound nodes are deliberately not guessed. They become visible
            // after the asset resolver and TV runtime bindings are added in the next stages.
            else -> Unit
        }
    }
}

private fun DesignPaint.toBrush(): Brush = when (kind) {
    "solid" -> Brush.solidColor(parseColor(color ?: "#000000").copy(alpha = opacity.coerceIn(0f, 1f)))
    "radial-gradient" -> Brush.radialGradient(
        colorStops = stops.sortedBy { it.offset }.map { it.offset to parseColor(it.color) }.toTypedArray(),
    )
    "linear-gradient" -> {
        // Offset.Infinite makes Compose resolve the endpoint against the actual node bounds.
        // Angle-specific endpoints will be added with the renderer's measured-size brush.
        Brush.linearGradient(
            colorStops = stops.sortedBy { it.offset }.map { it.offset to parseColor(it.color) }.toTypedArray(),
            start = Offset.Zero,
            end = Offset.Infinite,
        )
    }
    else -> Brush.solidColor(Color.Transparent)
}

private fun parseColor(value: String): Color = runCatching {
    val hex = value.removePrefix("#")
    when (hex.length) {
        6 -> Color(android.graphics.Color.parseColor("#$hex"))
        // Shared schema uses CSS #RRGGBBAA, Android's parser expects #AARRGGBB.
        8 -> {
            val red = hex.substring(0, 2).toInt(16)
            val green = hex.substring(2, 4).toInt(16)
            val blue = hex.substring(4, 6).toInt(16)
            val alpha = hex.substring(6, 8).toInt(16)
            Color(red, green, blue, alpha)
        }
        else -> Color.Transparent
    }
}.getOrDefault(Color.Transparent)
