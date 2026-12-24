package io.github.wingedpanther.cleanmytv.home.customization

import android.content.Context
import io.github.wingedpanther.cleanmytv.home.customization.components.*
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Delete
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.collectAsState
import io.github.wingedpanther.cleanmytv.home.customization.components.Alert
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.tv.material3.Icon
import androidx.tv.material3.Text
import io.github.wingedpanther.cleanmytv.home.ConfigStore
import io.github.wingedpanther.cleanmytv.home.Fire
import io.github.wingedpanther.cleanmytv.home.HomeConfig
import io.github.wingedpanther.cleanmytv.home.Surround
import io.github.wingedpanther.cleanmytv.home.customization.components.findable
import io.github.wingedpanther.cleanmytv.home.tr
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL

@Composable
fun VisualizerCustomization(config: HomeConfig, ctx: Context) {
    Column(verticalArrangement = Arrangement.spacedBy(20.dp)) {
        TvSwitch(
            title = tr("Music bars"),
            subtitle = tr("Bars that move with the music while something plays"),
            checked = config.visualiser,
            onCheckedChange = { ConfigStore.update(ctx, JSONObject().put("visualiser", it)) }
        )

        // #154, #226: on some TVs the bars break Dolby and DTS in other apps until a restart.
        if (remember { Surround.out(ctx) }) {
            Text(
                tr("This TV can play Dolby or DTS sound as it is, over HDMI or on its own speakers. On some TVs the bars break that sound in other apps until a restart, so Home keeps them off."),
                color = MUTED_COLOR, fontSize = 13.sp,
                modifier = Modifier.fillMaxWidth().clip(RoundedCornerShape(10.dp)).background(Color(0x11FFFFFF)).padding(14.dp)
            )
            TvSwitch(
                title = tr("Use them with surround sound"),
                subtitle = tr("Turn on if Dolby and DTS still play in your apps with the bars on"),
                checked = config.vizSurround,
                onCheckedChange = { ConfigStore.update(ctx, JSONObject().put("viz_surround", it)) }
            )
        }

        TvRadioGroup(
            title = tr("Style"),
            alsoFind = tr("Music bars style and colour"),
            options = listOf("bars" to tr("Spectrum bars"), "mirror" to tr("Mirrored bars"), "wave" to tr("Waveform line")),
            current = config.vizStyle,
            onSelect = { ConfigStore.update(ctx, JSONObject().put("viz_style", it)) }
        )

        TvRadioGroup(
            title = tr("Colour"),
            options = listOf("accent" to tr("Accent"), "rainbow" to tr("Rainbow"), "white" to tr("White")),
            current = config.vizColour,
            onSelect = { ConfigStore.update(ctx, JSONObject().put("viz_colour", it)) }
        )

        TvSlider(
            title = tr("Height"),
            value = config.vizHeight,
            min = 4, max = 40, unit = "%",
            onChange = { ConfigStore.update(ctx, JSONObject().put("viz_height", it)) }
        )

        TvSlider(
            title = tr("Opacity"),
            value = config.vizOpacity,
            min = 20, max = 100, unit = "%",
            onChange = { ConfigStore.update(ctx, JSONObject().put("viz_opacity", it)) }
        )

        TvSlider(
            title = tr("Sensitivity"),
            value = config.vizSensitivity,
            min = 25, max = 300, unit = "%", step = 5,
            onChange = { ConfigStore.update(ctx, JSONObject().put("viz_sensitivity", it)) }
        )
    }
}

@Composable
fun FireplaceCustomization(config: HomeConfig, ctx: Context) {
    // Looked at again when the desktop app sends the fire while the editor is open.
    val fireVersion by Fire.version.collectAsState()
    val isReady = remember(fireVersion) { Fire.ready(ctx) }

    Column(verticalArrangement = Arrangement.spacedBy(20.dp)) {
        // With no fire on the TV, its settings would change nothing: one sentence says how to get it (S19).
        if (!isReady) {
            Alert(tr("The fireplace isn't on this TV yet. In CleanMyTV on a computer, open CleanMyTV Home, then Look & wallpaper, and press Put the fireplace on the TV."), Modifier.fillMaxWidth())
            return@Column
        }

        TvSwitch(
            title = tr("Fireplace as the wallpaper"),
            subtitle = tr("The fire burns behind Home"),
            checked = config.fireWall,
            onCheckedChange = { ConfigStore.update(ctx, JSONObject().put("fire_wall", it)) }
        )
        if (config.fireWall) TvSwitch(
            title = tr("Crackle behind Home too"),
            subtitle = tr("Off by default, so browsing stays quiet."),
            checked = config.fireWallSound,
            onCheckedChange = { ConfigStore.update(ctx, JSONObject().put("fire_wall_sound", it)) }
        )

        TvSwitch(
            title = tr("Crackle in full screen"),
            subtitle = tr("The fire's sound when it fills the screen"),
            modifier = Modifier.findable(tr("Fireplace sound and timer")),
            checked = config.fireSound,
            onCheckedChange = { ConfigStore.update(ctx, JSONObject().put("fire_sound", it)) }
        )

        TvSlider(
            title = tr("Volume"),
            value = config.fireVolume,
            min = 0, max = 100, unit = "%",
            onChange = { ConfigStore.update(ctx, JSONObject().put("fire_volume", it)) }
        )

        TvSlider(
            title = tr("Turn off after"),
            value = config.fireTimer,
            min = 0, max = 240, step = 5, valueText = { if (it == 0) tr("Off") else tr("{n} min", "n" to it) },
            onChange = { ConfigStore.update(ctx, JSONObject().put("fire_timer", it)) }
        )
        if (config.fireTimer > 0) SleepNote()
    }
}
