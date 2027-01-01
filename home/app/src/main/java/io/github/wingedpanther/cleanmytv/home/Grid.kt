package io.github.wingedpanther.cleanmytv.home

import androidx.compose.foundation.background
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.material.icons.outlined.Apps
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.foundation.focusGroup
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.wrapContentWidth
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.ui.zIndex
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.MoreHoriz
import androidx.compose.material.icons.outlined.Folder
import androidx.compose.material.icons.outlined.Pause
import androidx.compose.material.icons.outlined.PlayArrow
import androidx.compose.material.icons.outlined.SkipNext
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.ui.layout.layout
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusProperties
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.tv.material3.ClickableSurfaceDefaults
import androidx.tv.material3.Surface
import androidx.tv.material3.Text
import kotlinx.coroutines.delay
import org.json.JSONArray
import org.json.JSONObject

/*
 * Grid: Home as the owner arranged it in the desktop app. The screen inside the safe area is 12 columns by
 * 6 rows; each block sits on whole cells. The blocks are Home's usual parts (clock, weather, tiles, cards),
 * so the wallpaper, accent, focus and icon style all apply. One screen: a block shows as many tiles as fit
 * it, and an app block with more scrolls down a row at a time. Music bars rise behind the blocks, so the
 * grid fills the screen as the desktop app's editor shows it (#191).
 */

/** One block: what it is, its top-left cell (from 1), and how many cells wide and tall. */
data class GridBlock(val id: String, val c: Int, val r: Int, val w: Int, val h: Int) {
    fun overlaps(o: GridBlock): Boolean = c < o.c + o.w && o.c < c + w && r < o.r + o.h && o.r < r + h
}

object GridBlocks {
    const val COLS = 12
    const val ROWS = 6
    /** The smallest each block still reads at, as columns to rows. The desktop app's editor keeps the same list. */
    val MIN: Map<String, Pair<Int, Int>> = mapOf(
        "clock" to (3 to 1), "weather" to (3 to 1), "quick" to (1 to 1), "playing" to (3 to 2), "continue" to (4 to 2),
        "apps" to (3 to 2), "recent" to (3 to 2), "screentime" to (3 to 2), "allapps" to (2 to 1),
        "folders" to (3 to 2), "music" to (3 to 1),
        "row1" to (3 to 2), "row2" to (3 to 2), "row3" to (3 to 2),
    )
    val DEFAULT = listOf(
        GridBlock("clock", 1, 1, 4, 2), GridBlock("weather", 5, 1, 4, 1), GridBlock("quick", 10, 1, 3, 1), GridBlock("playing", 9, 2, 4, 2),
        GridBlock("continue", 1, 3, 8, 2), GridBlock("apps", 1, 5, 8, 2), GridBlock("screentime", 9, 4, 4, 3),
    )

    /** The blocks that are known, inside the screen, big enough, and clear of the ones before them. Null when the list isn't one. */
    fun parse(a: JSONArray?): List<GridBlock>? {
        a ?: return null
        val kept = ArrayList<GridBlock>()
        for (i in 0 until minOf(a.length(), 24)) {
            val o = a.optJSONObject(i) ?: continue
            val b = GridBlock(o.optString("id"), o.optInt("c"), o.optInt("r"), o.optInt("w"), o.optInt("h"))
            val min = MIN[b.id] ?: continue
            if (b.c < 1 || b.r < 1 || b.w < min.first || b.h < min.second || b.c + b.w - 1 > COLS || b.r + b.h - 1 > ROWS) continue
            if (kept.any { it.id == b.id || it.overlaps(b) }) continue
            kept += b
        }
        return kept
    }

    /** The block next to [b] in [dir], from [blocks]: one that shares rows (or columns) first, then the nearest, the most shared, the highest and leftmost. */
    fun beside(blocks: List<GridBlock>, b: GridBlock, dir: androidx.compose.ui.focus.FocusDirection): GridBlock? {
        fun shared(a1: Int, n1: Int, a2: Int, n2: Int) = (minOf(a1 + n1, a2 + n2) - maxOf(a1, a2)).coerceAtLeast(0)
        val near = blocks.filter { it.id != b.id }.mapNotNull { o ->
            val (gap, share) = when (dir) {
                androidx.compose.ui.focus.FocusDirection.Right -> (o.c - (b.c + b.w)) to shared(b.r, b.h, o.r, o.h)
                androidx.compose.ui.focus.FocusDirection.Left -> (b.c - (o.c + o.w)) to shared(b.r, b.h, o.r, o.h)
                androidx.compose.ui.focus.FocusDirection.Down -> (o.r - (b.r + b.h)) to shared(b.c, b.w, o.c, o.w)
                androidx.compose.ui.focus.FocusDirection.Up -> (b.r - (o.r + o.h)) to shared(b.c, b.w, o.c, o.w)
                else -> return null
            }
            if (gap < 0) null else Triple(o, gap, share)
        }
        val pool = near.filter { it.third > 0 }.ifEmpty { near }
        return pool.minWithOrNull(compareBy<Triple<GridBlock, Int, Int>>({ it.second }, { -it.third }, { it.first.r }, { it.first.c }))?.first
    }

    fun json(list: List<GridBlock>): JSONArray = JSONArray(list.map { JSONObject().put("id", it.id).put("c", it.c).put("r", it.r).put("w", it.w).put("h", it.h) })
}

private val GRID_X = 48.dp
private val GRID_Y = 27.dp
private val GRID_GAP = 12.dp
private val GRID_TITLE = 26.dp

@OptIn(androidx.compose.ui.ExperimentalComposeUiApi::class)
@Composable
internal fun GridLayout(home: Home, ui: Ui, quick: List<QuickAction>, onQuick: (QuickAction) -> Unit, onAllApps: () -> Unit) {
    val blocks = ui.cfg.gridBlocks
    val start = remember { FocusRequester() }
    var inside by remember { mutableStateOf(false) }
    // Home's first focus can be on a tile no block shows: then the first thing in the grid takes it.
    LaunchedEffect(blocks) { delay(120); if (!inside) runCatching { start.requestFocus() } }
    BoxWithConstraints(Modifier.fillMaxSize().padding(start = GRID_X, end = GRID_X, top = GRID_Y, bottom = GRID_Y).focusRequester(start).onFocusChanged { inside = it.hasFocus }.focusGroup()) {
        val cw = (maxWidth + GRID_GAP) / GridBlocks.COLS
        val rh = (maxHeight + GRID_GAP) / GridBlocks.ROWS
        // The blocks that have something to focus. Leaving one goes to the block beside it that shares the most rows or
        // columns, the higher or more left one on a tie: the usual search went past Now playing to Screen time (L5).
        // row1 to row3: the owner's first three named rows, by their place in the list of rows (#191). Each keeps
        // Shelf's section name, row<i> by the rows Home shows, so hold OK and Move work the same in them.
        fun row(id: String): Triple<String, String, List<TvApp>>? {
            val n = id.removePrefix("row").toIntOrNull() ?: return null
            val name = ui.cfg.rows.getOrNull(n - 1)?.name ?: return null
            val i = home.rows.indexOfFirst { it.first == name }
            return if (i < 0) null else Triple("row$i", name, home.rows[i].second)
        }
        val live = blocks.filter { b -> when (b.id) {
            "clock", "weather" -> false
            "quick" -> quick.isNotEmpty()
            "playing" -> ui.track != null
            "continue" -> home.watch.isNotEmpty()
            "apps" -> home.dock.isNotEmpty() || home.grid.isNotEmpty()
            "recent" -> home.recent.isNotEmpty()
            "row1", "row2", "row3" -> row(b.id) != null
            else -> true
        } }
        val doors = remember(blocks) { blocks.associate { it.id to FocusRequester() } }
        val ctx = LocalContext.current
        // All apps is drawn the size of a Favourites tile, so it reads as one more app (Discord, 8 Dec).
        val appsBlock = blocks.firstOrNull { it.id == "apps" }
        val appsTile = appsBlock?.let { appsFit(cw * it.w - GRID_GAP, rh * it.h - GRID_GAP, ui).tile }
        blocks.forEach { b ->
            val w = cw * b.w - GRID_GAP
            val h = rh * b.h - GRID_GAP
            @Suppress("DEPRECATION")
            Box(Modifier.offset(cw * (b.c - 1), rh * (b.r - 1)).size(w, h).focusRequester(doors.getValue(b.id))
                .focusProperties { exit = { dir -> GridBlocks.beside(live, b, dir)?.let { doors[it.id] } ?: FocusRequester.Default } }.focusGroup()) {
                when (b.id) {
                    "clock" -> Box(Modifier.fillMaxSize(), contentAlignment = Alignment.CenterStart) { if (b.h >= 2) Clock(ui.cfg, 64.sp, 15.sp, Alignment.Start) else Clock(ui.cfg, 34.sp, 12.sp, Alignment.Start) }
                    "weather" -> Column(Modifier.fillMaxSize(), verticalArrangement = Arrangement.Center) {
                        WeatherLine(ui, 15.sp)
                        if (b.h >= 2) HourLine(ui, 13.sp, Modifier.padding(top = 8.dp))
                    }
                    "quick" -> GridQuick(quick, b, w, h, ui, onQuick)
                    "folders" -> if (home.folders.isNotEmpty()) GridTitled(tr("Folders")) {
                        Row(horizontalArrangement = Arrangement.spacedBy(GAP)) {
                            home.folders.take(((w + GAP) / 140.dp).toInt().coerceAtLeast(1)).forEach { f ->
                                Box(Modifier.width(128.dp)) { FolderTile(f, ui, Modifier.fillMaxWidth()) }
                            }
                        }
                    }
                    "music" -> GridCard(ui, onClick = {
                        ConfigStore.update(ctx, org.json.JSONObject().put("visualiser", !ui.cfg.visualiser))
                    }) {
                        Row(Modifier.fillMaxSize().padding(horizontal = 16.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            Text(if (ui.cfg.visualiser) tr("Music bars: On") else tr("Music bars: Off"), color = TEXT, fontSize = 14.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        }
                    }
                    "playing" -> ui.track?.let { GridPlaying(it, ui) }
                    "screentime" -> GridScreenTime(ui)
                    "allapps" -> GridAllApps(ui, appsTile ?: appsFit(w, h, ui).tile, w, h, beside = appsBlock?.r == b.r, onAllApps)
                    "continue" -> if (home.watch.isNotEmpty()) GridTitled(tr("Continue watching")) {
                        // The picture, then two lines of words under it.
                        val (cols, tw) = fit(w, h - GRID_TITLE, 190.dp, 46.dp, 1f)
                        Row(horizontalArrangement = Arrangement.spacedBy(GAP)) { home.watch.take(cols).forEach { item -> Box(Modifier.width(tw)) { WatchTile(item, home.app(item.pkg), ui, tw) } } }
                    }
                    "apps" -> if (home.dock.isNotEmpty()) GridApps(tr("Favourites"), "dock", home.dock, ui, w, h) else GridApps(tr("All apps"), "grid", home.grid, ui, w, h)
                    "recent" -> GridApps(tr("Recently used"), "recent", home.recent, ui, w, h)
                    "row1", "row2", "row3" -> row(b.id)?.let { (section, name, list) -> GridApps(name, section, list, ui, w, h) }
                }
            }
        }
    }
}

/**
 * How many tiles go across a block [w] wide, and how wide each is, so that one row of them, [under] dp of
 * words included, is no taller than [h]. [slot] is how much of its width a tile's picture takes.
 */
private fun fit(w: Dp, h: Dp, want: Dp, under: Dp, slot: Float): Pair<Int, Dp> {
    val cols = ((w + GAP) / (want + GAP)).toInt().coerceAtLeast(1)
    val wide = (w - GAP * (cols - 1)) / cols
    val tallest = ((h - under).coerceAtLeast(40.dp)) * (if (slot == 1f) 16f / 9f else 1f / slot)
    return if (wide <= tallest) cols to wide else ((w + GAP) / (tallest + GAP)).toInt().coerceAtLeast(1) to tallest
}

/** How an app block [w] by [h] lays out: rows that show at once, tiles across, and each tile's width. */
private class AppsFit(val rows: Int, val cols: Int, val tile: Dp)

private fun appsFit(w: Dp, h: Dp, ui: Ui): AppsFit {
    val wideTile = ui.shape == "wide"
    val under = if (ui.cfg.showNames) 26.dp else 0.dp
    val room = h - GRID_TITLE
    // Two rows once each can be a fair size; else one row of larger tiles.
    val rows = if (room >= 190.dp) (room / 105.dp).toInt().coerceIn(2, 4) else 1
    val each = (room - GAP * (rows - 1)) / rows
    val (cols, tw) = fit(w, each, if (wideTile) 130.dp else 96.dp, under, if (wideTile) 1f else 0.72f)
    return AppsFit(rows, cols, if (wideTile) tw else tw * 0.72f)
}

/**
 * App tiles in rows, as many across as fit the block. With more apps than the block shows, Down on the last
 * row it shows scrolls to the next, and leaving it from the last row goes to the block below (Discord, 8 Dec).
 */
@OptIn(androidx.compose.foundation.ExperimentalFoundationApi::class)
@Composable
private fun GridApps(title: String, section: String, apps: List<TvApp>, ui: Ui, w: Dp, h: Dp) {
    if (apps.isEmpty()) return
    val fit = appsFit(w, h, ui)
    // Single-row/compact blocks (h <= 2 or fit.rows == 1) slide horizontally like a carousel so Right past the
    // last visible tile brings the next app in from the right while the first slides out to the left.
    val slideHorizontal = fit.rows <= 1 || apps.size <= fit.cols
    GridTitled(title) {
        if (slideHorizontal) {
            val rowState = androidx.compose.foundation.lazy.rememberLazyListState()
            BackToStart(rowState)
            val rowHeight = fit.tile * (if (ui.shape == "wide") 9f / 16f else 1f) + (if (ui.cfg.showNames) 30.dp else 4.dp) + RING * 2
            LazyRow(
                Modifier.fillMaxWidth().reachUp(RING).height(rowHeight),
                state = rowState,
                contentPadding = PaddingValues(top = RING, start = 4.dp, end = 4.dp),
                horizontalArrangement = Arrangement.spacedBy(GAP)
            ) {
                items(apps.size, key = { apps[it].pkg }) { idx ->
                    Tile(section, apps[idx], ui, Modifier.width(fit.tile), big = false)
                }
            }
            return@GridTitled
        }
        val lines = apps.chunked(fit.cols)
        val list = androidx.compose.foundation.lazy.rememberLazyListState()
        BackToStart(list)
        // Whole rows only: the list is as tall as the rows that fit, measured from the first, and a move past the
        // last one shown brings the next one in whole. It used to show a sliver of the next row and cut the last.
        var line by remember { androidx.compose.runtime.mutableIntStateOf(0) }
        val room = h - GRID_TITLE
        val tall = if (line == 0) room else with(androidx.compose.ui.platform.LocalDensity.current) {
            val one = line.toDp()
            val n = ((room + GAP) / (one + GAP)).toInt().coerceAtLeast(1)
            // A few dp over, less than the gap, so a focused row's names aren't clipped and the next row stays out.
            (one * n + GAP * (n - 1) + GAP / 2).coerceAtMost(room)
        }
        val pad = with(androidx.compose.ui.platform.LocalDensity.current) { RING.roundToPx() }
        androidx.compose.runtime.CompositionLocalProvider(androidx.compose.foundation.gestures.LocalBringIntoViewSpec provides remember(line, pad) { wholeRows(line, pad) }) {
            // The list cuts off what's drawn past its top, so it reaches RING up into the title's room and pads its
            // first row back down by as much: the focused tile's zoom and outline show whole (#203).
            LazyColumn(Modifier.fillMaxWidth().reachUp(RING).height(tall + RING), state = list,
                contentPadding = PaddingValues(top = RING), verticalArrangement = Arrangement.spacedBy(GAP)) {
                items(lines.size, key = { lines[it].first().pkg }) { i ->
                    Row(if (i == 0) Modifier.onSizeChanged { line = it.height } else Modifier, horizontalArrangement = Arrangement.spacedBy(GAP)) {
                        lines[i].forEach { app -> Tile(section, app, ui, Modifier.width(fit.tile), big = false) }
                    }
                }
            }
        }
    }
}

/** Room above a Grid block's first row of apps for the focused tile's zoom and outline. */
private val RING = 8.dp

/** Lays this out [by] higher than its spot, and that much taller, so it takes no more room than before. */
private fun Modifier.reachUp(by: Dp) = layout { m, c ->
    val px = by.roundToPx()
    val p = m.measure(if (c.hasBoundedHeight) c.copy(maxHeight = c.maxHeight + px) else c)
    layout(p.width, (p.height - px).coerceAtLeast(0)) { p.place(0, -px) }
}

/**
 * Scrolls only as far as it takes to show the focused tile's whole row, [line] px with the name under the tile,
 * so the rows stay in line with the block. The focused tile alone is shorter than its row. A row brought in
 * sits [pad] px down, below the room kept for the focus outline.
 */
@OptIn(androidx.compose.foundation.ExperimentalFoundationApi::class)
private fun wholeRows(line: Int, pad: Int) = object : androidx.compose.foundation.gestures.BringIntoViewSpec {
    override fun calculateScrollDistance(offset: Float, size: Float, containerSize: Float): Float {
        val row = maxOf(size, line.toFloat())
        return when {
            offset < pad -> offset - pad
            // Past the bottom: the row goes to the top of the block, the tile's top being the row's.
            offset + row > containerSize -> offset - pad
            else -> 0f
        }
    }
}

/**
 * All apps as one more app tile, the size of a Favourites tile. In a block level with Favourites and tall
 * enough, it lines up with their first row, its name under it; in a shorter block it shrinks to fit, and
 * the name goes inside the tile when there's no room under it.
 */
@Composable
private fun GridAllApps(ui: Ui, tile: Dp, w: Dp, h: Dp, beside: Boolean, onClick: () -> Unit) {
    val wide = ui.shape == "wide"
    val ratio = if (wide) 16f / 9f else 1f
    val full = minOf(tile, w)
    val nameRoom = if (ui.cfg.showNames) 33.dp else 0.dp
    val lined = beside && h >= GRID_TITLE + full / ratio + nameRoom
    val under = ui.cfg.showNames && (lined || h >= full / ratio + nameRoom)
    val tw = if (lined || under) full else minOf(full, h * ratio)
    val shape = tileShape(ui.shape, false)
    val (scale, glow, border) = focusStyle(ui, shape, lifted = true)
    var focused by remember { mutableStateOf(false) }
    Box(Modifier.fillMaxSize().padding(top = if (lined) GRID_TITLE else 0.dp), contentAlignment = if (lined) Alignment.TopCenter else Alignment.Center) {
        Column(Modifier.width(tw), horizontalAlignment = Alignment.CenterHorizontally) {
            Surface(
                onClick = onClick,
                modifier = Modifier.pointer(onClick = onClick).fillMaxWidth().aspectRatio(ratio).onFocusChanged { focused = it.isFocused }.lift(ui, shape, focused),
                shape = ClickableSurfaceDefaults.shape(shape), scale = scale, glow = glow, border = border,
                colors = ClickableSurfaceDefaults.colors(containerColor = TILE, focusedContainerColor = TILE_FOCUSED),
            ) {
                Column(Modifier.fillMaxSize(), verticalArrangement = Arrangement.Center, horizontalAlignment = Alignment.CenterHorizontally) {
                    Image(Icons.Outlined.Apps, null, Modifier.fillMaxHeight(0.34f).aspectRatio(1f), colorFilter = ColorFilter.tint(TEXT))
                    if (!under) Text(tr("All apps"), color = TEXT, fontSize = 13.sp, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.padding(top = 4.dp, start = 6.dp, end = 6.dp))
                }
                LiftLight(ui, focused)
            }
            if (under) Text(tr("All apps"), color = TEXT, fontSize = 14.sp, maxLines = 1, overflow = TextOverflow.Ellipsis, textAlign = TextAlign.Center, modifier = Modifier.fillMaxWidth().padding(top = 7.dp, start = 2.dp))
        }
    }
}

/**
 * Quick actions block inside Grid: stacks vertically when tall (h > w), keeps horizontal otherwise, shows
 * an automatic "More" button when items exceed the block's room, and shows each item's icon only at rest —
 * revealing the label cleanly ONLY while focused.
 */
@Composable
private fun GridQuick(quick: List<QuickAction>, b: GridBlock, w: Dp, h: Dp, ui: Ui, onQuick: (QuickAction) -> Unit) {
    if (quick.isEmpty()) return
    var showMore by remember { mutableStateOf(false) }
    val vertical = b.h > b.w
    val maxItems = if (vertical) ((h + 6.dp) / 50.dp).toInt().coerceAtLeast(1) else ((w + 10.dp) / 50.dp).toInt().coerceAtLeast(1)
    val overflow = quick.size > maxItems
    val shown = if (overflow) quick.take((maxItems - 1).coerceAtLeast(1)) else quick

    if (vertical) {
        Column(
            Modifier.fillMaxSize(),
            verticalArrangement = Arrangement.spacedBy(8.dp, Alignment.CenterVertically),
            horizontalAlignment = Alignment.Start
        ) {
            shown.forEach { a -> QuickIconFocusLabel(iconFor(a, ui.cfg), a.label, ui, vertical = true) { onQuick(a) } }
            if (overflow) QuickIconFocusLabel(Icons.Outlined.MoreHoriz, tr("More"), ui, vertical = true) { showMore = true }
        }
    } else {
        Row(
            Modifier.fillMaxSize(),
            horizontalArrangement = Arrangement.spacedBy(10.dp, Alignment.End),
            verticalAlignment = Alignment.CenterVertically
        ) {
            shown.forEach { a -> QuickIconFocusLabel(iconFor(a, ui.cfg), a.label, ui, vertical = false) { onQuick(a) } }
            if (overflow) QuickIconFocusLabel(Icons.Outlined.MoreHoriz, tr("More"), ui, vertical = false) { showMore = true }
        }
    }

    if (showMore) {
        androidx.compose.ui.window.Dialog(
            onDismissRequest = { showMore = false },
            properties = androidx.compose.ui.window.DialogProperties(usePlatformDefaultWidth = false)
        ) {
            Box(Modifier.fillMaxSize().background(androidx.compose.ui.graphics.Color.Black.copy(alpha = 0.55f)), contentAlignment = Alignment.Center) {
                Column(
                    Modifier.width(380.dp)
                        .background(HomeColours.panel.copy(alpha = 0.96f), RoundedCornerShape(22.dp))
                        .padding(20.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Text(tr("All options"), color = TEXT, fontSize = 18.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.padding(bottom = 4.dp))
                    quick.forEach { a ->
                        QuickRow(a, ui, { act -> showMore = false; onQuick(act) }, expanded = true)
                    }
                }
            }
        }
    }
}

/** Round icon button at rest; reveals its name cleanly ONLY while focused (beside when vertical, below when horizontal). */
@Composable
private fun QuickIconFocusLabel(icon: androidx.compose.ui.graphics.vector.ImageVector, label: String, ui: Ui, vertical: Boolean, onClick: () -> Unit) {
    var focused by remember { mutableStateOf(false) }
    val shape = CircleShape
    val (scale, glow, border) = focusStyle(ui, shape, zoom = 1.1f)
    val ink = if (focused) androidx.compose.ui.graphics.Color(0xFF141820) else TEXT
    val pillBg = if (focused) ui.accent.copy(alpha = 0.94f) else androidx.compose.ui.graphics.Color.White.copy(alpha = 0.10f)
    Box(Modifier.zIndex(if (focused) 2f else 0f), contentAlignment = if (vertical) Alignment.CenterStart else Alignment.TopCenter) {
        Surface(
            onClick = onClick,
            modifier = Modifier.pointer(onClick = onClick)
                .height(42.dp)
                .then(if (focused && vertical) Modifier.wrapContentWidth(Alignment.Start, unbounded = true) else Modifier.width(42.dp))
                .onFocusChanged { focused = it.isFocused },
            shape = ClickableSurfaceDefaults.shape(RoundedCornerShape(21.dp)),
            scale = scale, glow = glow, border = border,
            colors = ClickableSurfaceDefaults.colors(containerColor = pillBg, focusedContainerColor = ui.accent.copy(alpha = 0.94f))
        ) {
            Row(
                Modifier.padding(horizontal = if (focused && vertical) 12.dp else 0.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.Center
            ) {
                Box(if (focused && vertical) Modifier.size(22.dp) else Modifier.size(42.dp), contentAlignment = Alignment.Center) {
                    Image(icon, label, Modifier.size(21.dp), colorFilter = ColorFilter.tint(ink))
                }
                if (focused && vertical) {
                    Spacer(Modifier.width(8.dp))
                    Text(label, color = ink, fontSize = 13.sp, fontWeight = FontWeight.SemiBold, maxLines = 1, softWrap = false)
                }
            }
        }
        if (focused && !vertical) {
            Box(
                Modifier.offset(y = 48.dp)
                    .wrapContentWidth(Alignment.CenterHorizontally, unbounded = true)
                    .background(HomeColours.panel.copy(alpha = 0.95f), RoundedCornerShape(8.dp))
                    .padding(horizontal = 8.dp, vertical = 3.dp)
            ) {
                Text(label, color = TEXT, fontSize = 11.sp, fontWeight = FontWeight.Medium, maxLines = 1, softWrap = false)
            }
        }
    }
}

@Composable
private fun GridTitled(title: String, content: @Composable () -> Unit) {
    Column(Modifier.fillMaxSize()) {
        Box(Modifier.height(GRID_TITLE)) { Text(title, color = TEXT, fontSize = 15.sp, fontWeight = FontWeight.Medium, maxLines = 1, overflow = TextOverflow.Ellipsis) }
        content()
    }
}

/** A panel that takes the focus the way Home's cards do. */
@Composable
private fun GridCard(ui: Ui, onClick: () -> Unit, content: @Composable () -> Unit) {
    val shape = RoundedCornerShape(14.dp)
    // A whole block grows only a little: at 1.03 the Screen time block reached over the tile beside it.
    val (scale, glow, border) = focusStyle(ui, shape, zoom = 1.01f, lifted = true)
    var focused by remember { mutableStateOf(false) }
    Surface(
        onClick = onClick,
        // No lift: Lift grows what has focus by 9%, which for a whole block covers its neighbours (L5).
        modifier = Modifier.pointer(onClick = onClick).fillMaxSize().onFocusChanged { focused = it.isFocused },
        shape = ClickableSurfaceDefaults.shape(shape), scale = scale, glow = glow, border = border,
        colors = ClickableSurfaceDefaults.colors(containerColor = TILE, focusedContainerColor = TILE_FOCUSED),
    ) { content() }
}

/** What is playing, with pause and next. OK on the card opens the app that plays it. */
@Composable
private fun GridPlaying(t: Track, ui: Ui) {
    val ctx = LocalContext.current
    Column(Modifier.fillMaxSize().background(TILE, RoundedCornerShape(14.dp)).padding(horizontal = 14.dp, vertical = 12.dp).focusGroup()) {
        Text(listOf(tr("Now playing"), t.app).filter { it.isNotBlank() }.joinToString(" · "), color = MUTED, fontSize = 12.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
        Text(t.title, color = TEXT, fontSize = 20.sp, fontWeight = FontWeight.Medium, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.padding(top = 3.dp))
        if (t.artist.isNotBlank()) Text(t.artist, color = MUTED, fontSize = 13.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
        Spacer(Modifier.weight(1f))
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            RoundButton(if (t.playing) Icons.Outlined.Pause else Icons.Outlined.PlayArrow, if (t.playing) tr("Pause") else tr("Play"), ui) { NowPlaying.playPause() }
            RoundButton(Icons.Outlined.SkipNext, tr("Next"), ui) { NowPlaying.next() }
        }
    }
}

/** Screen time today, yesterday under it, and the week's days as bars with today in the accent. OK opens the dashboard. */
@Composable
private fun GridScreenTime(ui: Ui) {
    val ctx = LocalContext.current
    val (today, yesterday) = screenMinutes(ui.screenTime) ?: (0 to null)
    val week = ui.screenTime?.week.orEmpty().takeLast(7).map { it.total }
    val most = (week.maxOrNull() ?: 0L).coerceAtLeast(1L)
    GridCard(ui, { ScreenTimeApps.open(ctx) }) {
        Column(Modifier.fillMaxSize().padding(horizontal = 14.dp, vertical = 12.dp)) {
            Text(tr("Screen time today"), color = MUTED, fontSize = 12.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
            // Without usage access every day reads 0 min: say what's missing instead.
            if (ui.screenTimeSeen && ui.screenTime == null) {
                Text(tr("Needs usage access. CleanMyTV on a computer turns it on when you pick this layout there."), color = TEXT, fontSize = 14.sp, modifier = Modifier.padding(top = 6.dp))
                return@Column
            }
            Text(Limits.words(today), color = TEXT, fontSize = 22.sp, fontWeight = FontWeight.Medium, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.padding(top = 3.dp))
            yesterday?.let { Text(tr("Yesterday {time}", "time" to shortTime(it)), color = MUTED, fontSize = 12.sp, maxLines = 1) }
            BoxWithConstraints(Modifier.weight(1f).fillMaxWidth().padding(top = 10.dp)) {
                val tall = minOf(maxHeight, 90.dp)
                Row(Modifier.align(Alignment.BottomStart).fillMaxWidth().height(tall), horizontalArrangement = Arrangement.spacedBy(7.dp), verticalAlignment = Alignment.Bottom) {
                    week.forEachIndexed { i, ms ->
                        Box(Modifier.weight(1f).height(maxOf(4.dp, tall * (ms.toFloat() / most))).clip(RoundedCornerShape(4.dp))
                            .background(if (i == week.lastIndex) ui.accent else ui.accent.copy(alpha = 0.45f)))
                    }
                }
            }
        }
    }
}
