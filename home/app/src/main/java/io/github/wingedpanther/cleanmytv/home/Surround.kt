package io.github.wingedpanther.cleanmytv.home

import android.content.Context
import android.media.AudioDeviceInfo
import android.media.AudioFormat
import android.media.AudioManager
import android.provider.Settings

/**
 * Whether the TV can send Dolby or DTS untouched over HDMI, to a receiver, a soundbar or the TV itself.
 *
 * On some boxes, listening to the output mix once leaves that path broken for every app until a restart,
 * even after the listener is gone (#154). So the music bars stay off while this is true, unless the owner
 * turns them on anyway.
 */
object Surround {
    private val HDMI = setOf(AudioDeviceInfo.TYPE_HDMI, AudioDeviceInfo.TYPE_HDMI_ARC, 29 /* TYPE_HDMI_EARC */)
    private val COMPRESSED = setOf(
        AudioFormat.ENCODING_AC3, AudioFormat.ENCODING_E_AC3, AudioFormat.ENCODING_DTS, AudioFormat.ENCODING_DTS_HD,
        14 /* DOLBY_TRUEHD */, 17 /* AC4 */, 18 /* E_AC3_JOC */,
    )

    fun out(ctx: Context): Boolean {
        // Settings > Sound > Surround sound: 0 auto, 1 never (always PCM), 2 always, 3 manual.
        val mode = Settings.Global.getInt(ctx.contentResolver, "encoded_surround_output", 0)
        if (mode == 1) return false
        if (mode == 2) return true
        if (mode == 3) return !Settings.Global.getString(ctx.contentResolver, "encoded_surround_output_enabled_formats").isNullOrBlank()
        val am = ctx.getSystemService(Context.AUDIO_SERVICE) as? AudioManager ?: return false
        return runCatching {
            am.getDevices(AudioManager.GET_DEVICES_OUTPUTS).any { d -> d.type in HDMI && d.encodings.any { it in COMPRESSED } }
        }.getOrDefault(false)
    }
}
