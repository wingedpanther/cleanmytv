package io.github.wingedpanther.cleanmytv.home

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioDeviceInfo
import android.media.AudioFormat
import android.media.AudioManager
import android.os.Build
import android.provider.Settings

/**
 * Whether the TV can play Dolby or DTS untouched: over HDMI to a receiver, a soundbar or the TV itself, or
 * through an offload output that decodes it for the TV's own speakers (#226).
 *
 * The music bars listen to the output mix with a Visualizer, and Android won't start an offloaded track while
 * one is on. AudioFlinger also keeps refusing for up to 2 hours after it goes off, so on some TVs Dolby looks
 * broken until a restart (#154). So the bars stay off while this is true, unless the owner turns them on anyway.
 */
object Surround {
    private val HDMI = setOf(AudioDeviceInfo.TYPE_HDMI, AudioDeviceInfo.TYPE_HDMI_ARC, 29 /* TYPE_HDMI_EARC */)
    private val COMPRESSED = setOf(
        AudioFormat.ENCODING_AC3, AudioFormat.ENCODING_E_AC3, AudioFormat.ENCODING_DTS, AudioFormat.ENCODING_DTS_HD,
        14 /* DOLBY_TRUEHD */, 17 /* AC4 */, 18 /* E_AC3_JOC */,
    )

    /**
     * Set while the bars are listening. Offload support reads as none while a Visualizer is on, so then the
     * answer from before the bars started stands.
     */
    @Volatile var listening = false
    @Volatile private var offloadBefore = false

    fun out(ctx: Context): Boolean {
        // Settings > Sound > Surround sound: 0 auto, 1 never (always PCM), 2 always, 3 manual.
        val mode = Settings.Global.getInt(ctx.contentResolver, "encoded_surround_output", 0)
        val formats = Settings.Global.getString(ctx.contentResolver, "encoded_surround_output_enabled_formats")
        val am = ctx.getSystemService(Context.AUDIO_SERVICE) as? AudioManager
        val hdmi = am != null && runCatching {
            am.getDevices(AudioManager.GET_DEVICES_OUTPUTS).any { d -> d.type in HDMI && d.encodings.any { it in COMPRESSED } }
        }.getOrDefault(false)
        val offload = if (listening) offloadBefore else offloads().also { offloadBefore = it }
        return decide(mode, !formats.isNullOrBlank(), hdmi, offload)
    }

    /**
     * The surround setting decides for HDMI. Offload counts whatever it says: the setting only covers what goes
     * out over HDMI, and the TV's own speakers can still take Dolby as it is.
     */
    fun decide(mode: Int, manualFormats: Boolean, hdmiCompressed: Boolean, offload: Boolean): Boolean {
        if (offload) return true
        return when (mode) {
            1 -> false
            2 -> true
            3 -> manualFormats
            else -> hdmiCompressed
        }
    }

    /** Whether the current output takes 5.1 Dolby Digital or Dolby Digital Plus as it is, for films and shows. */
    private fun offloads(): Boolean = runCatching {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) return@runCatching false
        val attrs = AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_MEDIA)
            .setContentType(AudioAttributes.CONTENT_TYPE_MOVIE)
            .build()
        listOf(AudioFormat.ENCODING_E_AC3, AudioFormat.ENCODING_AC3).any { enc ->
            val format = AudioFormat.Builder()
                .setEncoding(enc)
                .setSampleRate(48_000)
                .setChannelMask(AudioFormat.CHANNEL_OUT_5POINT1)
                .build()
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                AudioManager.getPlaybackOffloadSupport(format, attrs) != AudioManager.PLAYBACK_OFFLOAD_NOT_SUPPORTED
            } else {
                @Suppress("DEPRECATION")
                AudioManager.isOffloadedPlaybackSupported(format, attrs)
            }
        }
    }.getOrDefault(false)
}
