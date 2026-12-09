package io.github.wingedpanther.cleanmytv.home

import android.app.ActivityOptions
import android.content.ComponentName
import android.content.Context
import android.graphics.Bitmap
import android.media.MediaMetadata
import android.media.session.MediaController
import android.media.session.MediaSessionManager
import android.media.session.PlaybackState
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.service.notification.NotificationListenerService
import android.util.Log
import android.view.KeyEvent
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.core.graphics.scale
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow

/**
 * Android only lists other apps' media sessions to a notification listener. This one reads no
 * notifications; it exists so Home may ask. CleanMyTV switches it on over ADB with the Now playing section.
 */
class NowPlayingListener : NotificationListenerService()

data class Track(val title: String, val artist: String, val app: String, val art: ImageBitmap?, val playing: Boolean)

/** What any music or video app is playing, from its media session, while Home is on screen. */
object NowPlaying {
    private val _track = MutableStateFlow<Track?>(null)
    val track: StateFlow<Track?> = _track
    private val main = Handler(Looper.getMainLooper())
    private var manager: MediaSessionManager? = null
    private var controller: MediaController? = null
    private var appContext: Context? = null

    private val sessions = MediaSessionManager.OnActiveSessionsChangedListener { list -> pick(list.orEmpty()) }
    private val callback = object : MediaController.Callback() {
        override fun onMetadataChanged(metadata: MediaMetadata?) = publish()
        override fun onPlaybackStateChanged(state: PlaybackState?) = publish()
        override fun onSessionDestroyed() = pick(manager?.let { active(it) }.orEmpty())
    }

    private fun component(ctx: Context) = ComponentName(ctx, NowPlayingListener::class.java)

    private fun active(m: MediaSessionManager): List<MediaController> =
        appContext?.let { runCatching { m.getActiveSessions(component(it)) }.getOrNull() }.orEmpty()

    /** Home and the Slideshow screensaver each start and stop it; it listens while either is on screen. */
    private var users = 0

    fun start(ctx: Context) {
        if (users++ > 0) return
        appContext = ctx.applicationContext
        val m = ctx.getSystemService(MediaSessionManager::class.java) ?: return
        try {
            m.addOnActiveSessionsChangedListener(sessions, component(ctx), main)
            manager = m
            pick(m.getActiveSessions(component(ctx)))
        } catch (e: SecurityException) {
            // The listener isn't switched on: the Now playing section stays empty.
            Log.i(TAG, "now playing: no access ($e)")
            _track.value = null
        }
    }

    fun stop() {
        if (users == 0 || --users > 0) return
        runCatching { manager?.removeOnActiveSessionsChangedListener(sessions) }
        controller?.unregisterCallback(callback)
        controller = null
        manager = null
    }

    /** Follow the session that is playing, or the first one that has something loaded and isn't over. */
    private fun pick(list: List<MediaController>) {
        val next = list.firstOrNull { it.playbackState?.state == PlaybackState.STATE_PLAYING }
            ?: list.firstOrNull { it.metadata?.getString(MediaMetadata.METADATA_KEY_TITLE) != null && !over(it.playbackState) }
        if (next?.sessionToken != controller?.sessionToken) {
            controller?.unregisterCallback(callback)
            controller = next
            next?.registerCallback(callback, main)
        }
        publish()
    }

    /** Stopped, failed or never started: an app that closed often leaves its session like this (#66). */
    private fun over(s: PlaybackState?): Boolean =
        s == null || s.state == PlaybackState.STATE_NONE || s.state == PlaybackState.STATE_STOPPED || s.state == PlaybackState.STATE_ERROR

    /** A pause this long counts as finished; some apps keep a paused session after they close. */
    private const val PAUSED_MS = 10 * 60_000L
    private val expire = Runnable { publish() }

    private var artFrom: Bitmap? = null
    private var artGen = 0
    private var artMade: androidx.compose.ui.graphics.ImageBitmap? = null
    private var labelFor: String? = null
    private var label = ""

    private fun publish() {
        main.removeCallbacks(expire)
        val c = controller
        val md = c?.metadata
        val title = md?.getString(MediaMetadata.METADATA_KEY_DISPLAY_TITLE) ?: md?.getString(MediaMetadata.METADATA_KEY_TITLE)
        val state = c?.playbackState
        if (c == null || md == null || title.isNullOrBlank() || over(state)) { _track.value = null; return }
        if (state?.state == PlaybackState.STATE_PAUSED) {
            val idle = android.os.SystemClock.elapsedRealtime() - state.lastPositionUpdateTime
            if (idle >= PAUSED_MS) { _track.value = null; return }
            main.postDelayed(expire, PAUSED_MS - idle + 1000)
        }
        val artist = md.getString(MediaMetadata.METADATA_KEY_ARTIST) ?: md.getString(MediaMetadata.METADATA_KEY_DISPLAY_SUBTITLE) ?: ""
        val pm = appContext?.packageManager
        val app = if (c.packageName == labelFor) label else runCatching { pm!!.getApplicationLabel(pm.getApplicationInfo(c.packageName, 0)).toString() }.getOrDefault(c.packageName).also { labelFor = c.packageName; label = it }
        val bmp: Bitmap? = md.getBitmap(MediaMetadata.METADATA_KEY_ART) ?: md.getBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART) ?: md.getBitmap(MediaMetadata.METADATA_KEY_DISPLAY_ICON)
        // Cover art can arrive at full size; Home only needs a thumbnail. Players send the same picture with every
        // position update, so it is scaled once: the track then comes out equal and nothing redraws (H15).
        val same = bmp != null && bmp === artFrom && bmp.generationId == artGen
        val art = if (same) artMade else bmp?.let { b -> runCatching { (if (b.width > 256) b.scale(256, 256 * b.height / b.width) else b).asImageBitmap() }.getOrNull() }
        artFrom = bmp; artGen = bmp?.generationId ?: 0; artMade = art
        _track.value = Track(title, artist, app, art, c.playbackState?.state == PlaybackState.STATE_PLAYING)
    }

    // Media keys first: some players ignore transport controls but obey the remote's keys (N1). A player that
    // turns the key down falls back to the transport controls.
    fun playPause() {
        val c = controller ?: return
        val playing = _track.value?.playing == true
        if (!press(c, if (playing) KeyEvent.KEYCODE_MEDIA_PAUSE else KeyEvent.KEYCODE_MEDIA_PLAY)) c.transportControls.run { if (playing) pause() else play() }
    }

    fun next() {
        val c = controller ?: return
        if (!press(c, KeyEvent.KEYCODE_MEDIA_NEXT)) c.transportControls.skipToNext()
    }

    private fun press(c: MediaController, code: Int): Boolean = runCatching {
        c.dispatchMediaButtonEvent(KeyEvent(KeyEvent.ACTION_DOWN, code)) && c.dispatchMediaButtonEvent(KeyEvent(KeyEvent.ACTION_UP, code))
    }.onFailure { Log.w(TAG, "now playing: key $code: $it") }.getOrDefault(false)

    /** Opens what is playing: the screen the session names, else the app's own start (N3). */
    fun open(ctx: Context) {
        val c = controller ?: return
        val shown = c.sessionActivity?.let { pi ->
            runCatching {
                // Home is in front, so it may start the player's screen for it.
                val options = if (Build.VERSION.SDK_INT >= 34) ActivityOptions.makeBasic()
                    .setPendingIntentBackgroundActivityStartMode(ActivityOptions.MODE_BACKGROUND_ACTIVITY_START_ALLOWED).toBundle() else null
                pi.send(ctx, 0, null, null, null, null, options)
            }.onFailure { Log.w(TAG, "now playing: session screen: $it") }.isSuccess
        } == true
        if (shown) return
        val pm = ctx.packageManager
        (pm.getLeanbackLaunchIntentForPackage(c.packageName) ?: pm.getLaunchIntentForPackage(c.packageName))?.let { i ->
            runCatching { ctx.startActivity(i.addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK)) }.onFailure { Log.w(TAG, "now playing: open: $it") }
        }
    }
}
