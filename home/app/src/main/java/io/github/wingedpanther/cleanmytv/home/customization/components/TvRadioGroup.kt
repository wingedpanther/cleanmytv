package io.github.wingedpanther.cleanmytv.home.customization.components

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.tv.material3.ClickableSurfaceDefaults
import androidx.tv.material3.Surface
import androidx.tv.material3.Text
import io.github.wingedpanther.cleanmytv.home.tr

@Composable
fun TvRadioGroup(
    title: String,
    options: List<Pair<String, String>>,
    current: String,
    /** A search for this name lands here too, when the choice leads a group with its own name. */
    alsoFind: String? = null,
    onSelect: (String) -> Unit
) {
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Text(title, color = TEXT_COLOR, fontSize = 15.sp, fontWeight = FontWeight.Bold)

        // Five to a row, so nine layouts don't break their names in half; each row has one height, a
        // long option wrapping to two lines and the others matching it (S20).
        val perRow = if (options.size > 5) (options.size + 1) / 2 else options.size
        options.chunked(perRow.coerceAtLeast(1)).forEach { row ->
        Row(
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            modifier = Modifier.fillMaxWidth().height(androidx.compose.foundation.layout.IntrinsicSize.Min)
        ) {
            row.forEach { (value, label) ->
                val isSelected = value == current
                var isFocused by remember { mutableStateOf(false) }

                Surface(
                    onClick = { onSelect(value) },
                    colors = ClickableSurfaceDefaults.colors(
                        containerColor = if (isSelected) PRIMARY_BUTTON_COLOR else Color(0x11FFFFFF),
                        focusedContainerColor = Color.White,
                        contentColor = if (isSelected) CUSTOMIZATION_BG else Color.White,
                        focusedContentColor = CUSTOMIZATION_BG
                    ),
                    scale = ClickableSurfaceDefaults.scale(focusedScale = 1f),
                    shape = ClickableSurfaceDefaults.shape(shape = RoundedCornerShape(8.dp)),
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxHeight()
                        .then(if (isSelected) Modifier.findable(title) else Modifier)
                        .then(if (isSelected && alsoFind != null) Modifier.findable(alsoFind) else Modifier)
                        .onFocusChanged { isFocused = it.isFocused }
                        .semantics {
                            role = Role.RadioButton
                            selected = isSelected
                            contentDescription = "$label, ${if (isSelected) tr("selected") else tr("not selected")}"
                        }
                ) {
                    Box(
                        modifier = Modifier
                            .fillMaxSize()
                            .padding(vertical = 10.dp, horizontal = 6.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        // The tick says which one is on even while the focus sits on it, when both are white (S14).
                        Text(
                            text = if (isSelected) "✓  $label" else label,
                            color = if (isFocused || isSelected) CUSTOMIZATION_BG else MUTED_COLOR,
                            fontSize = 14.sp,
                            fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Normal,
                            textAlign = androidx.compose.ui.text.style.TextAlign.Center
                        )
                    }
                }
            }
            // A short last row keeps the same widths as the one above.
            repeat(perRow - row.size) { androidx.compose.foundation.layout.Spacer(Modifier.weight(1f)) }
        }
        }
    }
}
