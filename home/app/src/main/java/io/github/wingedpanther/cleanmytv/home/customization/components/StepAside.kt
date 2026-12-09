package io.github.wingedpanther.cleanmytv.home.customization.components

import androidx.compose.runtime.Composable
import androidx.compose.ui.focus.FocusDirection
import androidx.compose.ui.platform.LocalFocusManager

/**
 * For a button that goes away when pressed (Remove, Clear, No wallpaper): the focus moves to a neighbour first,
 * in the first of [ways] that has one, so the remote isn't left on nothing (S4).
 */
@Composable
fun stepAside(ways: List<FocusDirection> = listOf(FocusDirection.Left, FocusDirection.Up, FocusDirection.Down)): () -> Unit {
    val focus = LocalFocusManager.current
    return { ways.any { focus.moveFocus(it) } }
}

/** The neighbours above or below first, for a button whose whole card goes. */
val CARD_GOES = listOf(FocusDirection.Up, FocusDirection.Down)
