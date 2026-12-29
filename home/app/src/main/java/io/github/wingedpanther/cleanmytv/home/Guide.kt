package io.github.wingedpanther.cleanmytv.home

import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.media.tv.TvContract
import android.util.Log
import android.view.KeyEvent

/**
 * The remote's Guide and TV buttons while Home is on screen. On most Android TVs these are global keys: the
 * system hands them to one app the TV maker names, and no other app sees them, Home included. On TVs without
 * that, they come to the app in front, and Home used to drop them (#161, Discord). Home now passes them on as
 * a stock launcher does: Guide asks the live TV app for its programme guide, TV opens its channels. A button
 * given a job in Remote buttons keeps that job.
 */
object Guide {
    val KEYS = setOf(KeyEvent.KEYCODE_GUIDE, KeyEvent.KEYCODE_TV)

    /** Android's TV app reads this as "started from the launcher" and tunes to the tuner's last channel. */
    private const val FROM_LAUNCHER = "from_launcher"

    /** What to ask for, best first. The programs directory is what Android's TV app opens its guide for. */
    fun intents(keyCode: Int): List<Intent> {
        // The TV app answers by type (vnd.android.cursor.dir/program and /channel), so the type is set here
        // rather than left for the TV's provider to report.
        val channels = Intent(Intent.ACTION_VIEW).setDataAndType(TvContract.Channels.CONTENT_URI, TvContract.Channels.CONTENT_TYPE)
            .putExtra(FROM_LAUNCHER, true)
        val guide = Intent(Intent.ACTION_VIEW).setDataAndType(TvContract.Programs.CONTENT_URI, TvContract.Programs.CONTENT_TYPE)
        return if (keyCode == KeyEvent.KEYCODE_GUIDE) listOf(guide, channels) else listOf(channels)
    }

    /** The first app that answers which isn't a launcher or Home itself: a launcher would only bring a home screen up. */
    fun pick(handlers: List<String>, launchers: Set<String>, self: String): String? =
        handlers.firstOrNull { it != self && it !in launchers }

    /** Whether something opened. */
    fun open(ctx: Context, keyCode: Int): Boolean = runCatching {
        val pm = ctx.packageManager
        val launchers = pm.queryIntentActivities(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME), 0)
            .map { it.activityInfo.packageName }.toSet()
        for (intent in intents(keyCode)) {
            val handlers = pm.queryIntentActivities(intent, 0).map { ComponentName(it.activityInfo.packageName, it.activityInfo.name) }
            val pkg = pick(handlers.map { it.packageName }, launchers, ctx.packageName) ?: continue
            val to = handlers.first { it.packageName == pkg }
            ctx.startActivity(Intent(intent).setComponent(to).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            Log.i(TAG, "${KeyEvent.keyCodeToString(keyCode)}: opened ${to.flattenToShortString()} for ${intent.data}")
            return@runCatching true
        }
        Log.i(TAG, "${KeyEvent.keyCodeToString(keyCode)}: no live TV app answers on this TV")
        false
    }.onFailure { Log.w(TAG, "guide: $it") }.getOrDefault(false)

    private const val TAG = "CMTVHome"
}
