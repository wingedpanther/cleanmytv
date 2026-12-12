package io.github.wingedpanther.cleanmytv.home

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.os.Handler
import android.os.Looper
import android.util.Log
import android.widget.Toast

/**
 * The TV's own screensaver, now, from the Screensaver button or Back on Home. Android starts it through
 * SystemUI's shortcut. It goes a moment after the press: a dream wakes on any button, and starting it on
 * the press let the release wake it at once, which looked like nothing happening (TCL, Discord).
 */
internal object Screensaver {
    private const val TAG = "CMTVHome"
    const val AFTER_MS = 400L
    private const val CHECK_MS = 1500L

    fun start(ctx: Context) {
        val main = Handler(Looper.getMainLooper())
        main.postDelayed({
            val ok = runCatching { ctx.startActivity(Intent(Intent.ACTION_MAIN).setComponent(SCREENSAVER).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }
                .onFailure { Log.w(TAG, "screensaver: $it") }.isSuccess
            // A screensaver takes the screen from Home. If Home still has it, this TV ignored the shortcut: say so.
            val home = ctx as? Activity
            if (!ok || home != null) main.postDelayed({
                if (!ok || (home != null && !home.isFinishing && home.hasWindowFocus())) {
                    Log.i(TAG, "screensaver didn't start")
                    Toast.makeText(ctx, tr("This TV didn't start the screensaver. It still starts by itself when the TV is idle."), Toast.LENGTH_LONG).show()
                }
            }, if (ok) CHECK_MS else 0L)
        }, AFTER_MS)
    }
}
