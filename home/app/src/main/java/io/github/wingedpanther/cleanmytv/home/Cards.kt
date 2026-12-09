package io.github.wingedpanther.cleanmytv.home

import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.snap
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.focusGroup
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.BarChart
import androidx.compose.material.icons.outlined.Pause
import androidx.compose.material.icons.outlined.PlayArrow
import androidx.compose.material.icons.outlined.SkipNext
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.layout.layout
import androidx.compose.ui.graphics.TransformOrigin
import androidx.compose.ui.graphics.GraphicsLayerScope
import androidx.compose.ui.graphics.CompositingStrategy
import androidx.compose.runtime.derivedStateOf
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.dropShadow
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusProperties
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.FilterQuality
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.unit.IntSize
import kotlin.math.roundToInt
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.graphics.shadow.Shadow
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.DpOffset
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp
import androidx.tv.material3.Border
import androidx.tv.material3.ClickableSurfaceDefaults
import androidx.tv.material3.Surface
import androidx.tv.material3.Text
import java.text.DateFormat
import java.util.Date
import kotlin.math.abs
import kotlin.math.min
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.withContext

/*
 * Carousel and Fan: the dock's apps as cards, the way a phone shows recent apps. Android gives a launcher no
 * picture of another app's screen, so a card's face is the app's colour and name, with what it has to
 * continue from Watch Next. Carousel is one row with the focused card large in the middle. Fan overlaps the
 * cards behind the focused one, with its name large on the left. Both draw their own dark room, lit a little
 * in the focused app's colour.
 */

private val CARDS_SOFT = Color.White.copy(alpha = 0.68f)
private val CARDS_FAINT = Color.White.copy(alpha = 0.14f)
private val CARDS_INK = Color(0xFF16171B)
private val CARDS_X = 48.dp
private val CARDS_Y = 27.dp
private val CARDS_HEAD = 28.dp
private val CARDS_DROP = Shadow(radius = 34.dp, color = Color.Black, offset = DpOffset(0.dp, 16.dp), alpha = 0.55f)
private val CARD_COLOURS = listOf(0xFFB9552B, 0xFF2C7396, 0xFF7658C4, 0xFF2F8A5B, 0xFFC99A1E, 0xFFAD4670).map { Color(it) }

/** The app's own colour when Home knows it, toned down if white text wouldn't read on it; else one of six by its package. */
internal fun cardColour(app: TvApp): Color {
    val c = app.colour?.let { Color(it).copy(alpha = 1f) } ?: return CARD_COLOURS[Math.floorMod(app.pkg.hashCode(), CARD_COLOURS.size)]
    return if (c.luminance() > 0.45f) lerp(c, Color.Black, 0.45f) else if (c.luminance() < 0.03f) lerp(c, Color.White, 0.18f) else c
}

/** Where a card sits: its left edge, the centre line of its face, its width, and how much it shows. */
private class Place(val left: Dp, val width: Dp, val alpha: Float, val z: Float)

/** Carousel: [rel] cards away from the focused one, which is 420 dp wide in the middle; the rest are 250 dp. */
private fun rowPlace(rel: Float, screen: Dp): Place {
    val a = abs(rel)
    val near = min(1f, a)
    val w = 420.dp + (250.dp - 420.dp) * near
    val away = if (a <= 1f) 357.dp * a else 357.dp + 272.dp * (a - 1f)
    val centre = screen / 2 + if (rel < 0f) -away else away
    return Place(centre - w / 2, w, if (a <= 1f) 1f - 0.5f * a else (0.5f - 0.22f * (a - 1f)).coerceAtLeast(0f), -a)
}

/** Fan: the focused card in front, each one after it 115 dp further right, smaller and dimmer. Earlier ones slide off to the left. */
private fun fanPlace(rel: Float, screen: Dp): Place {
    val base = screen * 0.365f
    if (rel < 0f) return Place(base + 170.dp * rel, 380.dp, (1f + rel).coerceIn(0f, 1f), 1f)
    return Place(base + 115.dp * rel, (380.dp - 30.dp * rel).coerceAtLeast(200.dp), if (rel > 4.2f) 0f else (1f - 0.15f * rel).coerceAtLeast(0.3f), -rel)
}

/**
 * The room behind the cards: a dark ground, and the focused app's colour glowing from behind them. As two
 * gradients across the screen it was two full passes for the GPU on every frame, the most of what Carousel and
 * Fan cost on a slow box. Both are soft, so they are painted at an eighth of the size and stretched: one picture.
 */
private class Room {
    private var bitmap: android.graphics.Bitmap? = null
    private var image: ImageBitmap? = null
    private var painted: Pair<Color, Boolean>? = null
    private val paint = android.graphics.Paint()

    fun draw(scope: DrawScope, tint: Color, fan: Boolean) = with(scope) {
        val w = (size.width / 8f).roundToInt().coerceAtLeast(2)
        val h = (size.height / 8f).roundToInt().coerceAtLeast(2)
        var b = bitmap
        if (b == null || b.width != w || b.height != h) {
            b = android.graphics.Bitmap.createBitmap(w, h, android.graphics.Bitmap.Config.ARGB_8888)
            bitmap = b; image = b.asImageBitmap(); painted = null
        }
        if (painted != tint to fan) {
            val c = android.graphics.Canvas(b)
            val clamp = android.graphics.Shader.TileMode.CLAMP
            paint.shader = android.graphics.LinearGradient(0f, 0f, 0f, h.toFloat(), 0xFF15171C.toInt(), 0xFF0B0C0F.toInt(), clamp)
            c.drawRect(0f, 0f, w.toFloat(), h.toFloat(), paint)
            paint.shader = android.graphics.RadialGradient(w * (if (fan) 0.66f else 0.5f), h * 0.55f, w * 0.42f, tint.copy(alpha = 0.36f).toArgb(), 0, clamp)
            c.drawRect(0f, 0f, w.toFloat(), h.toFloat(), paint)
            painted = tint to fan
        }
        drawImage(image!!, dstSize = IntSize(size.width.roundToInt(), size.height.roundToInt()), filterQuality = FilterQuality.Low)
    }
}

@Composable
internal fun CardsLayout(home: Home, ui: Ui, quick: List<QuickAction>, onQuick: (QuickAction) -> Unit, onAllApps: () -> Unit, seen: Int, fan: Boolean) {
    val ctx = LocalContext.current
    // With the dock emptied, the cards are the first of All apps, so Home is never a bare room.
    val section = if (home.dock.isNotEmpty()) "dock" else "grid"
    val apps = home.dock.ifEmpty { home.grid.take(8) }
    val pkgs = apps.map { it.pkg }
    val used by produceState(emptyMap<String, Long>(), seen, pkgs) { value = withContext(Dispatchers.IO) { Recent.lastUsed(ctx, pkgs) } }
    var at by remember { mutableIntStateOf(apps.indexOfFirst { "$section:${it.pkg}" == ui.focusKey }.coerceAtLeast(0)) }
    // Home pressed on Home: back to the first card (H12).
    val again = LocalHomeAgain.current
    LaunchedEffect(again) { if (again > 0) at = apps.indexOfFirst { "$section:${it.pkg}" == ui.focusKey }.coerceAtLeast(0) }
    val index = at.coerceIn(0, (apps.size - 1).coerceAtLeast(0))
    val current = apps.getOrNull(index)
    // Read only in the layout and layer steps, so its frames don't recompose the room.
    val pos = animateFloatAsState(index.toFloat(), if (ui.motion) tween(260) else snap(), label = "cards")
    val tint by animateColorAsState(current?.let(::cardColour) ?: CARDS_INK, tween(400), label = "room")
    val cards = remember(pkgs) { apps.map { FocusRequester() } }
    val top = remember { FocusRequester() }
    // Home's first focus can be in a section these layouts don't draw: then it starts on the first card.
    val ownStart = ui.focusKey?.startsWith("$section:") != true
    LaunchedEffect(ownStart, pkgs.firstOrNull()) { if (ownStart) { delay(60); runCatching { (cards.firstOrNull() ?: top).requestFocus() } } }
    val room = remember { Room() }
    BoxWithConstraints(Modifier.fillMaxSize().drawBehind { room.draw(this, tint, fan) }) {
        LocalBarsLayer.current?.invoke(Modifier.align(Alignment.BottomCenter).fillMaxWidth())
        val screen = maxWidth
        val middle = maxHeight * (if (fan) 0.52f else 0.49f)
        // Now playing and Screen time, when they're on in Sections, as a slim row under the top bar (L2).
        val playing = ui.track.takeIf { "nowplaying" in ui.cfg.sections }
        val minutes = if ("screentime" in ui.cfg.sections && ui.screenTimeSeen) screenMinutes(ui.screenTime)?.first else null
        val strip = remember { FocusRequester() }
        val hasStrip = playing != null || minutes != null
        val card = { cards.getOrNull(index) ?: FocusRequester.Cancel }
        CardsTopBar(ui, quick, onQuick, onAllApps, top, Modifier.padding(horizontal = CARDS_X, vertical = CARDS_Y)) { if (hasStrip) strip else card() }
        if (hasStrip) CardsWidgets(ui, playing, minutes, strip, top, card, Modifier.padding(start = CARDS_X, top = CARDS_Y + 28.dp + 14.dp))
        if (fan && current != null) FanLead(current, home.watch.firstOrNull { it.pkg == current.pkg }, used[current.pkg],
            Modifier.padding(start = CARDS_X).width(screen * 0.365f - CARDS_X - 24.dp).align(Alignment.CenterStart))
        // A card is laid out once, at full size, and its own layer moves, shrinks and fades it as [pos] runs.
        // Laid out at each frame's width, a move measured and recorded every card again on every frame:
        // about 14 ms of each frame on the Mi Box 4.
        val full = if (fan) 380.dp else 420.dp
        val place = { rel: Float -> if (fan) fanPlace(rel, screen) else rowPlace(rel, screen) }
        apps.forEachIndexed { i, app ->
            // Only the cards near the focused one are drawn; the arrows only ever reach a neighbour.
            if (abs(i - index) > 5) return@forEachIndexed
            // Where the card settles: its name gets that width, and its corners look 20 dp there.
            val end = place((i - index).toFloat())
            val near by remember(i) { derivedStateOf { abs(i - pos.value) < 0.5f } }
            val now = { place(i - pos.value) }
            if (!fan) CardName(app, used[app.pkg], cardColour(app), Modifier.width(end.width).moving({ now().z }) {
                val p = now()
                alpha = p.alpha
                translationX = p.left.toPx()
                translationY = (middle - p.width * 9f / 32f - CARDS_HEAD).toPx()
            })
            CardFace(app, section, home.watch.firstOrNull { it.pkg == app.pkg }.takeIf { !fan && near }, ui, full, 20.dp * (full / end.width), { full / now().width },
                Modifier.width(full).moving({ now().z }) {
                    val p = now()
                    val s = p.width / full
                    transformOrigin = TransformOrigin(0f, 0f)
                    scaleX = s
                    scaleY = s
                    alpha = p.alpha
                    translationX = p.left.toPx()
                    translationY = (middle - p.width * 9f / 32f).toPx()
                }.focusRequester(cards[i]).then(ui.focusFor(section, app)).focusProperties {
                    left = cards.getOrNull(i - 1) ?: FocusRequester.Cancel
                    right = cards.getOrNull(i + 1) ?: FocusRequester.Cancel
                    up = if (hasStrip) strip else top
                    down = FocusRequester.Cancel
                }) { at = i; ui.onFocusApp(app) }
        }
        val lift = LocalBarsRoom.current
        Row(Modifier.align(Alignment.BottomStart).padding(start = CARDS_X, end = CARDS_X, bottom = CARDS_Y + lift), horizontalArrangement = Arrangement.spacedBy(16.dp), verticalAlignment = Alignment.CenterVertically) {
            CardsKey("OK", tr("Open"))
            CardsKey(tr("Hold OK"), tr("Options"))
        }
        if (apps.isNotEmpty()) Text("${index + 1} / ${apps.size}", color = CARDS_SOFT, fontSize = 12.sp, modifier = Modifier.align(Alignment.BottomEnd).padding(end = CARDS_X, bottom = CARDS_Y + lift))
    }
}

/**
 * Placed at the room's corner in its own layer, which [layer] moves; [z] orders it among the cards. The
 * animation is read only here, so a frame re-places the layer without measuring or recording what's in it.
 * A faded card is drawn with its alpha on each part instead of through a picture of its own: eight such
 * pictures a frame were most of what Carousel still cost the Mi Box 4's GPU.
 */
private fun Modifier.moving(z: () -> Float, layer: GraphicsLayerScope.() -> Unit): Modifier = layout { m, c ->
    val p = m.measure(c)
    layout(p.width, p.height) {
        p.placeWithLayer(0, 0, z()) {
            compositingStrategy = CompositingStrategy.ModulateAlpha
            layer()
        }
    }
}

/** The line over a card: a square in the app's colour, its name, and when it was last open. */
@Composable
private fun CardName(app: TvApp, lastUsed: Long?, colour: Color, modifier: Modifier) {
    Row(modifier.height(CARDS_HEAD).padding(bottom = 10.dp), verticalAlignment = Alignment.CenterVertically) {
        Box(Modifier.size(18.dp).background(colour, RoundedCornerShape(6.dp)))
        Text(app.label, color = Color.White, fontSize = 14.sp, fontWeight = FontWeight.Medium, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.padding(start = 8.dp).weight(1f, fill = false))
        if (lastUsed != null) Text(tr("Opened {when}", "when" to usedWhen(lastUsed)), color = CARDS_SOFT, fontSize = 12.sp, maxLines = 1, modifier = Modifier.padding(start = 8.dp))
    }
}

/**
 * A card's face. With "App icons on the cards" on, it is the app's banner, or its icon in the owner's icon
 * style; off, a plain colour. The name is never on the face: Carousel has it on the line above the card and
 * Fan large on the left. The focused card says what it has to continue. A white edge and a shadow mark the focus.
 */
@Composable
private fun CardFace(app: TvApp, section: String, item: WatchItem?, ui: Ui, width: Dp, radius: Dp, unscale: () -> Float, modifier: Modifier, onFocus: () -> Unit) {
    val ctx = LocalContext.current
    var focused by remember { mutableStateOf(false) }
    val shape = RoundedCornerShape(radius)
    val colour = if (ui.cfg.cardIcons) CARDS_PLATE else cardColour(app)
    val open = { launch(ctx, app) }
    val menu = { ui.onAppMenu(section, app) }
    Surface(
        onClick = open, onLongClick = menu,
        modifier = modifier.fillMaxWidth().aspectRatio(16f / 9f).pointer(onLongClick = menu, onClick = open)
            .onFocusChanged { focused = it.isFocused; if (it.isFocused) onFocus() }
            .then(if (focused) Modifier.dropShadow(shape, CARDS_DROP) else Modifier),
        shape = ClickableSurfaceDefaults.shape(shape), scale = ClickableSurfaceDefaults.scale(focusedScale = 1f, pressedScale = 1f),
        border = ClickableSurfaceDefaults.border(focusedBorder = Border(BorderStroke(2.dp, Color.White.copy(alpha = 0.9f)), shape = shape)),
        colors = ClickableSurfaceDefaults.colors(containerColor = colour, focusedContainerColor = colour, pressedContainerColor = colour),
    ) {
        Box(Modifier.fillMaxSize()) {
            if (ui.cfg.cardIcons) CardArt(app, ui)
            else Box(Modifier.fillMaxSize().background(Brush.linearGradient(listOf(lerp(colour, Color.White, 0.08f), lerp(colour, Color.Black, 0.45f)))).drawBehind {
                // A large pale circle off the top right corner, so a plain face isn't flat.
                drawCircle(Color.White.copy(alpha = 0.1f), radius = size.width * 0.3f, center = Offset(size.width * 0.82f, size.height * 0.12f))
            })
            // Over a dark foot, so the words read on any banner.
            if (item != null) Column(Modifier.align(Alignment.BottomStart).fillMaxWidth().background(CARD_FOOT).padding(start = width * 0.07f, end = width * 0.07f, top = 34.dp, bottom = width * 0.05f)) {
                Text(continueLine(item), color = Color.White.copy(alpha = 0.82f), fontSize = 14.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                Text(item.title, color = Color.White, fontSize = 22.sp, fontWeight = FontWeight.Medium, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.padding(top = 5.dp))
                item.progress?.let { CardsProgress(it, Modifier.padding(top = 9.dp).fillMaxWidth()) }
            }
            // The card's layer shrinks it; the badge keeps its size.
            if (Lock.isLocked(ui.cfg, app.pkg)) LockBadge(Modifier.align(Alignment.TopEnd).graphicsLayer {
                val k = unscale()
                transformOrigin = TransformOrigin(1f, 0f)
                scaleX = k
                scaleY = k
            }.padding(6.dp))
        }
    }
}

private val CARDS_PLATE = Color(0xFF1B1D22)
private val CARD_FOOT = Brush.verticalGradient(0f to Color.Transparent, 1f to Color.Black.copy(alpha = 0.78f))

/**
 * The app's own picture: its TV banner, its icon in the chosen icon style, or, with no banner, its icon on its
 * own colour. The tile's art shows first, then the card's own, sharper art once [BigArt] has it.
 */
@Composable
private fun CardArt(app: TvApp, ui: Ui) {
    val ctx = LocalContext.current
    val style = ui.cfg.iconStyle
    val big by produceState(BigArt.cached(app, style), app.pkg, app.launch, style) {
        if (value == null) value = withContext(Dispatchers.IO) { BigArt.load(ctx, app, style) }
    }
    when {
        style != "banner" -> IconTile(big?.glyph?.let { app.copy(glyph = it) } ?: app, ui)
        app.banner -> Image(big?.banner ?: app.art, app.label, Modifier.fillMaxSize(), contentScale = ContentScale.Crop)
        else -> {
            val base = app.tint?.let { Color(it) } ?: cardColour(app)
            Box(Modifier.fillMaxSize().background(Brush.linearGradient(listOf(lerp(base, Color.White, 0.12f), lerp(base, Color.Black, 0.35f)))), contentAlignment = Alignment.Center) {
                Image(big?.icon ?: app.art, app.label, Modifier.fillMaxHeight(0.44f).aspectRatio(1f))
            }
        }
    }
}

/** Fan's left side: the focused app's name large, when it was last open, and what it has to continue. */
@Composable
private fun FanLead(app: TvApp, item: WatchItem?, lastUsed: Long?, modifier: Modifier) {
    Column(modifier) {
        FitLine(app.label, Color.White, 52.sp, FontWeight.Bold, min = 26.sp)
        if (lastUsed != null) Text(tr("Opened {when}", "when" to usedWhen(lastUsed)), color = CARDS_SOFT, fontSize = 14.sp, modifier = Modifier.padding(top = 8.dp))
        if (item != null) {
            Text(continueLine(item), color = CARDS_SOFT, fontSize = 12.sp, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.padding(top = 26.dp))
            Text(item.title, color = Color.White, fontSize = 20.sp, fontWeight = FontWeight.Medium, maxLines = 2, overflow = TextOverflow.Ellipsis, modifier = Modifier.padding(top = 4.dp))
            item.progress?.let { CardsProgress(it, Modifier.padding(top = 10.dp).width(220.dp)) }
        }
    }
}

/** "Continue · S1 E4 · 42 min left". */
private fun continueLine(item: WatchItem): String {
    val left = if (item.duration > 0 && item.position > 0) ((item.duration - item.position) / 60_000L).toInt().takeIf { it > 0 } else null
    return listOfNotNull(tr("Continue"), WatchNext.episodeLine(item), left?.let { tr("{time} left", "time" to Limits.words(it)) }).joinToString(" · ")
}

@Composable
private fun CardsProgress(done: Float, modifier: Modifier) {
    Box(modifier.height(4.dp).clip(RoundedCornerShape(2.dp)).background(Color.White.copy(alpha = 0.26f))) {
        Box(Modifier.fillMaxHeight().fillMaxWidth(done).background(Color.White))
    }
}

/** The clock and date on the left; All apps and the quick actions as capsules on the right. */
@Composable
private fun CardsTopBar(ui: Ui, quick: List<QuickAction>, onQuick: (QuickAction) -> Unit, onAllApps: () -> Unit, top: FocusRequester, modifier: Modifier, down: () -> FocusRequester) {
    val now = minuteClock()
    Row(modifier.fillMaxWidth().height(28.dp), verticalAlignment = Alignment.CenterVertically) {
        Row(Modifier.weight(1f), verticalAlignment = Alignment.CenterVertically) {
            if (ui.cfg.clock != "off") Text(DateFormat.getTimeInstance(DateFormat.SHORT).format(now), color = Color.White, fontSize = 18.sp, fontWeight = FontWeight.Medium)
            val w = ui.weather?.takeIf { ui.cfg.weatherPlace.isNotBlank() }
            val line = listOfNotNull(DateFormat.getDateInstance(DateFormat.FULL).format(now).takeIf { ui.cfg.clock == "time_date" }, w?.let { "${it.temp}°, ${weatherWords(it.code)}" }).joinToString(" · ")
            if (line.isNotEmpty()) Text(line, color = CARDS_SOFT, fontSize = 13.sp, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.padding(start = 10.dp))
        }
        Row(Modifier.focusGroup(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            CardsCapsule(tr("All apps"), Modifier.focusRequester(top).focusProperties { this.down = down(); left = FocusRequester.Cancel }, onClick = onAllApps)
            // Icons only, so the date and weather keep their room; the focused one opens out to say what it is.
            quick.take(6).forEach { a -> CardsCapsule(a.label, Modifier.focusProperties { this.down = down() }, a.icon, a.art) { onQuick(a) } }
        }
    }
}

@Composable
private fun CardsCapsule(label: String, modifier: Modifier, icon: ImageVector? = null, art: ImageBitmap? = null, always: Boolean = false, onClick: () -> Unit) {
    var focused by remember { mutableStateOf(false) }
    val shape = RoundedCornerShape(14.dp)
    val pictured = icon != null || art != null
    val ink = if (focused) CARDS_INK else Color.White
    Surface(
        onClick = onClick, modifier = modifier.height(28.dp).pointer(onLongClick = null, onClick = onClick).onFocusChanged { focused = it.isFocused },
        shape = ClickableSurfaceDefaults.shape(shape), scale = ClickableSurfaceDefaults.scale(focusedScale = 1.06f, pressedScale = 1f),
        colors = ClickableSurfaceDefaults.colors(containerColor = CARDS_FAINT, focusedContainerColor = Color.White),
    ) {
        Row(Modifier.fillMaxHeight().padding(horizontal = if (pictured && !focused && !always) 6.dp else 13.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(7.dp)) {
            if (art != null) Image(art, null, Modifier.size(16.dp).clip(CircleShape), contentScale = ContentScale.Crop)
            else if (icon != null) Image(icon, null, Modifier.size(16.dp), colorFilter = ColorFilter.tint(ink))
            if (!pictured || focused || always) Text(label, color = ink, fontSize = 12.sp, fontWeight = FontWeight.Medium, maxLines = 1)
        }
    }
}

/** What's playing, with Pause and Next, and today's screen time, in the order of Sections. OK on the time opens the dashboard. */
@Composable
private fun CardsWidgets(ui: Ui, playing: Track?, minutes: Int?, first: FocusRequester, up: FocusRequester, down: () -> FocusRequester, modifier: Modifier) {
    val ctx = LocalContext.current
    var lead = true
    fun nav(m: Modifier): Modifier = (if (lead) m.focusRequester(first) else m).focusProperties { this.up = up; this.down = down() }.also { lead = false }
    Row(modifier.focusGroup(), horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
        for (s in ui.cfg.sections) when (s) {
            "nowplaying" -> if (playing != null) {
                Row(Modifier.height(28.dp).widthIn(max = 340.dp).background(CARDS_FAINT, RoundedCornerShape(14.dp)).padding(start = 6.dp, end = 13.dp), verticalAlignment = Alignment.CenterVertically) {
                    playing.art?.let { Image(it, null, Modifier.size(18.dp).clip(RoundedCornerShape(4.dp)), contentScale = ContentScale.Crop) }
                    Text(listOf(playing.title, playing.artist).filter { it.isNotBlank() }.joinToString(" · "), color = Color.White, fontSize = 12.sp, maxLines = 1, overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.padding(start = if (playing.art != null) 8.dp else 7.dp))
                }
                CardsCapsule(if (playing.playing) tr("Pause") else tr("Play"), nav(Modifier), if (playing.playing) Icons.Outlined.Pause else Icons.Outlined.PlayArrow) { NowPlaying.playPause() }
                CardsCapsule(tr("Next"), nav(Modifier), Icons.Outlined.SkipNext) { NowPlaying.next() }
            }
            "screentime" -> if (minutes != null) CardsCapsule(tr("{time} today", "time" to Limits.words(minutes)), nav(Modifier), Icons.Outlined.BarChart, always = true) { ScreenTimeApps.open(ctx) }
        }
    }
}

/** A remote key in a thin box, and what it does. */
@Composable
private fun CardsKey(key: String, does: String) {
    Row(verticalAlignment = Alignment.CenterVertically) {
        Text(key, color = Color.White, fontSize = 12.sp, modifier = Modifier.border(1.dp, Color.White.copy(alpha = 0.4f), RoundedCornerShape(5.dp)).padding(horizontal = 7.dp, vertical = 2.dp))
        Text(does, color = CARDS_SOFT, fontSize = 12.sp, modifier = Modifier.padding(start = 6.dp))
    }
}
