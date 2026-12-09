package io.github.wingedpanther.cleanmytv.home

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.util.Log
import android.widget.Toast
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow

/**
 * The sleep timer: the TV goes to sleep after so many minutes, as the power button would. Home's button
 * service does the sleeping, so it's switched on for it. Android's alarm wakes Home for it even if the TV
 * closed Home in the meantime; a restart of the TV forgets it.
 *
 * The time is kept in Home's settings, so the timer still shows after Home's process was closed, and timed by
 * uptime, which a clock set at boot doesn't move. When the alarm starts Home afresh, the button service can
 * take a moment to come up: the sleep is tried again each second for ten seconds (H7).
 */
object SleepTimer {
    val CHOICES = listOf(15, 30, 60, 90, 120)

    private val _at = MutableStateFlow<Long?>(null)
    /** When the TV goes to sleep (wall clock), or null when no timer is set. */
    val at: StateFlow<Long?> = _at

    val pending: Boolean get() = (_at.value ?: 0L) > System.currentTimeMillis()

    private fun prefs(ctx: Context) = ctx.getSharedPreferences("sleep_timer", Context.MODE_PRIVATE)

    /** The timer saved before Home's process was closed, if it's still to come. A restart of the TV drops it. */
    fun load(ctx: Context) {
        if (_at.value != null) return
        val p = prefs(ctx)
        val at = p.getLong("at", 0L)
        val due = p.getLong("due", 0L)
        val left = at - System.currentTimeMillis()
        // Both clocks agree on what's left only when the TV hasn't restarted since.
        if (left > 0 && kotlin.math.abs(left - (due - SystemClock.elapsedRealtime())) < 120_000L) _at.value = at
        else p.edit().clear().apply()
    }

    private fun alarm(ctx: Context) = PendingIntent.getBroadcast(
        ctx, 0, Intent(ctx, SleepReceiver::class.java), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
    )

    /** Sleep in [minutes], or no timer with null. */
    fun set(ctx: Context, minutes: Int?) {
        val am = ctx.getSystemService(AlarmManager::class.java)
        am.cancel(alarm(ctx))
        if (minutes == null) { _at.value = null; prefs(ctx).edit().clear().apply(); return }
        val at = System.currentTimeMillis() + minutes * 60_000L
        val due = SystemClock.elapsedRealtime() + minutes * 60_000L
        _at.value = at
        prefs(ctx).edit().putLong("at", at).putLong("due", due).apply()
        KeyService.ensureOn(ctx, force = true)
        // Exact: an inexact alarm may come up to about ten minutes late on newer Android, so "sleep in 15 minutes"
        // was sometimes 25. USE_EXACT_ALARM in the manifest allows it.
        val exact = android.os.Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms()
        if (exact) am.setExactAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME_WAKEUP, due, alarm(ctx))
        else am.setAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME_WAKEUP, due, alarm(ctx))
    }

    /** For a remote button: off, then each choice in turn, then off again. Says what it set. */
    fun next(ctx: Context) {
        val left = _at.value?.let { ((it - System.currentTimeMillis()) / 60_000L).toInt() } ?: -1
        val pick = CHOICES.firstOrNull { it > left + 1 }
        set(ctx, pick)
        Toast.makeText(ctx, pick?.let { tr("Sleep in {time}", "time" to Limits.words(it)) } ?: tr("Sleep timer off"), Toast.LENGTH_SHORT).show()
    }

    internal fun fire(ctx: Context, done: () -> Unit = {}) {
        _at.value = null
        prefs(ctx).edit().clear().apply()
        val main = Handler(Looper.getMainLooper())
        fun attempt(n: Int) {
            if (KeyService.sleep(ctx)) return done()
            if (n >= 10) { Log.w(TAG, "sleep timer: the button service is off, so the TV stays on"); return done() }
            main.postDelayed({ attempt(n + 1) }, 1000L)
        }
        attempt(1)
    }
}

class SleepReceiver : BroadcastReceiver() {
    // Kept alive while the sleep is tried again, up to ten seconds.
    override fun onReceive(c: Context, i: Intent) {
        val pending = goAsync()
        SleepTimer.fire(c.applicationContext) { pending.finish() }
    }
}
