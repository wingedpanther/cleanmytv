package io.github.wingedpanther.cleanmytv.home

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.os.Handler
import android.os.Looper
import android.util.Log
import android.widget.Toast

/**
 * TV Settings' "start the screensaver" action, the one voice search uses. Some Google TV builds have no
 * Somnambulator but answer this (Hisense U75), and some TVs ignore Somnambulator and may answer this.
 */
const val SLEEP_ACTION = "com.google.android.pano.action.SLEEP"

/**
 * The TV's own screensaver, now, from the Screensaver button or Back on Home. It goes a moment after the
 * press: a dream wakes on any button, and starting it on the press let the release wake it at once, which
 * looked like nothing happening (TCL, Discord). If a way leaves Home on screen, the next one is tried.
 */
internal object Screensaver {
    private const val TAG = "CMTVHome"
    const val AFTER_MS = 400L
    private const val CHECK_MS = 1500L

    /** The ways this TV can start its screensaver, SystemUI's shortcut first. Each call makes new intents. */
    fun ways(ctx: Context): List<Intent> =
        listOf(Intent(Intent.ACTION_MAIN).setComponent(SCREENSAVER), Intent(SLEEP_ACTION))
            .filter { canStart(ctx, it) }
            .map { it.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK) }

    fun start(ctx: Context) {
        val main = Handler(Looper.getMainLooper())
        val ways = ways(ctx)
        val home = ctx as? Activity
        fun attempt(i: Int) {
            if (i >= ways.size) {
                Log.i(TAG, "screensaver didn't start")
                Toast.makeText(ctx, tr("This TV didn't start the screensaver. It still starts by itself when the TV is idle."), Toast.LENGTH_LONG).show()
                return
            }
            val ok = runCatching { ctx.startActivity(ways[i]) }.onFailure { Log.w(TAG, "screensaver ${ways[i]}: $it") }.isSuccess
            when {
                !ok -> attempt(i + 1)
                // A screensaver takes the screen from Home. If Home still has it, this TV ignored that way.
                home != null -> main.postDelayed({ if (!home.isFinishing && home.hasWindowFocus()) attempt(i + 1) }, CHECK_MS)
            }
        }
        main.postDelayed({ attempt(0) }, AFTER_MS)
    }
}
