package io.github.wingedpanther.cleanmytv.home.customization

import android.content.Context
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.runtime.withFrameNanos
import androidx.compose.runtime.key
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.tv.material3.Text
import io.github.wingedpanther.cleanmytv.home.ConfigStore
import io.github.wingedpanther.cleanmytv.home.Group
import io.github.wingedpanther.cleanmytv.home.HomeConfig
import io.github.wingedpanther.cleanmytv.home.NewApps
import io.github.wingedpanther.cleanmytv.home.TvApp
import io.github.wingedpanther.cleanmytv.home.customization.components.Alert
import io.github.wingedpanther.cleanmytv.home.customization.components.MUTED_COLOR
import io.github.wingedpanther.cleanmytv.home.customization.components.ReorderableCheckList
import io.github.wingedpanther.cleanmytv.home.customization.components.TextPrompt
import io.github.wingedpanther.cleanmytv.home.customization.components.TvDestructiveButton
import io.github.wingedpanther.cleanmytv.home.customization.components.TvPrimaryButton
import io.github.wingedpanther.cleanmytv.home.customization.components.TvSecondaryButton
import io.github.wingedpanther.cleanmytv.home.customization.components.findable
import io.github.wingedpanther.cleanmytv.home.customization.components.stepAside
import io.github.wingedpanther.cleanmytv.home.customization.components.CARD_GOES
import io.github.wingedpanther.cleanmytv.home.tr
import org.json.JSONArray
import org.json.JSONObject

/** As Config.fromJson keeps them. */
private const val MAX_ROWS = 8
private const val MAX_FOLDERS = 12

/** Named rows and folders, as on the desktop app's Layout tab: make one, name it, fill it, order it, remove it. */
@Composable
fun RowsCustomization(config: HomeConfig, ctx: Context, apps: List<TvApp>) {
    Column(verticalArrangement = Arrangement.spacedBy(24.dp)) {
        Alert(text = tr("Rows show under the dock. Folders open on OK. An app can sit in a row and a folder at once."), modifier = Modifier.fillMaxWidth())
        NewAppsTo(config, ctx)
        Groups(tr("Rows"), "rows", config.rows, MAX_ROWS, ctx, apps)
        Groups(tr("Folders"), "folders", config.folders, MAX_FOLDERS, ctx, apps)
    }
}

/** Where newly installed apps go: All apps as before, the dock for a day, or the end of a row. */
@Composable
private fun NewAppsTo(config: HomeConfig, ctx: Context) {
    var picking by remember { mutableStateOf(false) }
    val options = listOf("" to tr("All apps only"), NewApps.DOCK to tr("The dock, for a day")) + config.rows.map { it.name to tr("Row: {name}", "name" to it.name) }
    val current = when {
        config.newAppsTo.isEmpty() || config.newAppsTo == NewApps.DOCK -> options.first { it.first == config.newAppsTo }.second
        config.rows.any { it.name == config.newAppsTo } -> config.newAppsTo
        else -> tr("A row that's gone")
    }
    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Text("${tr("New apps")}: $current", color = Color.White, fontSize = 15.sp, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f))
            TvSecondaryButton(text = tr("Change"), onClick = { picking = true }, modifier = Modifier.findable(tr("New apps")))
        }
        Text(tr("Apps you install from now on go there by themselves and show New for a day."), color = MUTED_COLOR, fontSize = 13.sp)
    }
    if (picking) Choose(tr("Where do new apps go?"), options, onDismiss = { picking = false }, current = config.newAppsTo) {
        picking = false
        ConfigStore.update(ctx, JSONObject().put("new_apps_to", it))
    }
}

@Composable
private fun Groups(title: String, key: String, groups: List<Group>, max: Int, ctx: Context, apps: List<TvApp>) {
    // Which group's apps are open for picking, and which name is being typed (-1: a new one).
    var picking by remember { mutableStateOf<Int?>(null) }
    var naming by remember { mutableStateOf<Int?>(null) }
    var nameNote by remember { mutableStateOf("") }
    // Remove asks first: a row's apps go with it, and a second press would reach the next card's Remove (S9).
    var removing by remember { mutableStateOf<Int?>(null) }
    val aside = stepAside(CARD_GOES)
    val save = { next: List<Group> ->
        ConfigStore.update(ctx, JSONObject().put(key, JSONArray(next.map { JSONObject().put("name", it.name).put("apps", JSONArray(it.apps)) })))
    }
    val folders = key == "folders"
    // Up and Down take the focus along with the card they moved (S9): its name, and the button to land on.
    var follow by remember { mutableStateOf<Pair<String, String>?>(null) }
    val upAt = remember { mutableMapOf<String, FocusRequester>() }
    val downAt = remember { mutableMapOf<String, FocusRequester>() }
    LaunchedEffect(groups) {
        val (name, way) = follow ?: return@LaunchedEffect
        follow = null
        val at = groups.indexOfFirst { it.name == name }
        // At the top there's no Up, at the bottom no Down: the other one then.
        val req = when {
            way == "up" && at > 0 -> upAt[name]
            way == "down" && at < groups.size - 1 -> downAt[name]
            else -> (if (at > 0) upAt[name] else downAt[name])
        }
        withFrameNanos { }
        runCatching { req?.requestFocus() }
    }

    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Text(title, color = Color.White, fontSize = 15.sp, fontWeight = FontWeight.Bold)
        if (groups.isEmpty()) Text(if (folders) tr("No folders yet.") else tr("No rows yet."), color = MUTED_COLOR, fontSize = 13.sp)
        groups.forEachIndexed { i, g -> key(g.name) {
            Column(
                Modifier.fillMaxWidth().clip(RoundedCornerShape(10.dp)).background(Color(0x11FFFFFF)).padding(12.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(g.name, color = Color.White, fontSize = 15.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.weight(1f))
                    Text(tr("{n} {n|app|apps}", "n" to g.apps.size), color = MUTED_COLOR, fontSize = 13.sp)
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    TvPrimaryButton(text = if (picking == i) tr("Done") else tr("Apps"), onClick = { picking = if (picking == i) null else i },
                        modifier = if (i == 0) Modifier.findable(if (folders) tr("Folders") else tr("Rows")) else Modifier)
                    TvSecondaryButton(text = tr("Rename"), onClick = { naming = i })
                    if (i > 0) TvSecondaryButton(text = tr("Up"), modifier = Modifier.focusRequester(upAt.getOrPut(g.name) { FocusRequester() }),
                        onClick = { follow = g.name to "up"; save(groups.toMutableList().apply { add(i - 1, removeAt(i)) }); picking = null })
                    if (i < groups.size - 1) TvSecondaryButton(text = tr("Down"), modifier = Modifier.focusRequester(downAt.getOrPut(g.name) { FocusRequester() }),
                        onClick = { follow = g.name to "down"; save(groups.toMutableList().apply { add(i + 1, removeAt(i)) }); picking = null })
                    TvDestructiveButton(text = tr("Remove"), onClick = { removing = i })
                }
                if (picking == i) {
                    val byPkg = apps.associateBy { it.pkg }
                    ReorderableCheckList(
                        title = "",
                        subtitle = "",
                        // Apps that left the TV stay in the saved list, as the desktop app keeps them.
                        allItems = apps.map { it.pkg } + g.apps.filter { it !in byPkg },
                        activeItems = g.apps,
                        getLabel = { pkg -> byPkg[pkg]?.label ?: pkg },
                        onUpdateActive = { picked -> save(groups.mapIndexed { j, o -> if (j == i) o.copy(apps = picked) else o }) }
                    )
                }
            }
        } }
        if (groups.size < max) TvSecondaryButton(text = if (folders) tr("New folder") else tr("New row"), onClick = { naming = -1 },
            modifier = if (groups.isEmpty()) Modifier.findable(if (folders) tr("Folders") else tr("Rows")) else Modifier)
        else Text(if (folders) tr("That's the most folders Home shows.") else tr("That's the most rows Home shows."), color = MUTED_COLOR, fontSize = 13.sp)
    }

    removing?.let { i ->
        val g = groups.getOrNull(i) ?: run { removing = null; return@let }
        Choose(tr("Remove {name}?", "name" to g.name), listOf("keep" to tr("Keep it"), "remove" to tr("Remove")), onDismiss = { removing = null }) { pick ->
            removing = null
            if (pick == "remove") { aside(); save(groups.filterIndexed { j, _ -> j != i }); picking = null }
        }
    }
    naming?.let { i ->
        TextPrompt(
            title = if (i < 0) (if (folders) tr("Name the new folder") else tr("Name the new row")) else tr("Rename {name}", "name" to groups[i].name),
            initial = if (i < 0) "" else groups[i].name,
            note = nameNote,
            onDismiss = { naming = null; nameNote = "" },
            onDone = { name ->
                // Folders open by name and new apps find their row by name, so two can't share one (S10).
                val taken = groups.filterIndexed { j, _ -> j != i }.any { it.name.equals(name, ignoreCase = true) }
                if (taken || (!folders && name.equals(NewApps.DOCK, ignoreCase = true))) {
                    nameNote = if (taken) tr("There's already one called {name}. Pick another name.", "name" to name)
                        else tr("\"{name}\" is kept for the dock. Pick another name.", "name" to name)
                    return@TextPrompt
                }
                naming = null
                nameNote = ""
                if (name.isEmpty()) return@TextPrompt
                if (i < 0) { save(groups + Group(name, emptyList())); picking = groups.size }
                else save(groups.mapIndexed { j, o -> if (j == i) o.copy(name = name) else o })
            }
        )
    }
}
