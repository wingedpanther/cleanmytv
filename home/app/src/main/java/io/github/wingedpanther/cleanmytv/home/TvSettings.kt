package io.github.wingedpanther.cleanmytv.home

import android.Manifest
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.media.AudioManager
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import kotlinx.coroutines.channels.awaitClose
import android.provider.Settings
import android.util.Log
import java.net.Inet4Address

/**
 * The TV settings the Quick settings panel changes. Most need WRITE_SECURE_SETTINGS (and the system table
 * WRITE_SETTINGS), which CleanMyTV grants over ADB when it installs Home; without them a row only shows
 * its value and OK opens the TV's own screen instead.
 */
object TvSettings {
    fun canWriteSecure(ctx: Context) = ctx.checkSelfPermission(Manifest.permission.WRITE_SECURE_SETTINGS) == PackageManager.PERMISSION_GRANTED
    fun canWriteSystem(ctx: Context) = Settings.System.canWrite(ctx)

    /** One row: its choices, which one is set now, and how to set another. */
    class Choice(val label: String, val options: List<String>, val current: Int, val writable: Boolean, val set: ((Int) -> Unit)?, val fallback: Intent? = null)

    private val SAVER_MIN = listOf(0, 5, 10, 15, 30, 60)
    private val SLEEP_MIN = listOf(-1, 15, 30, 60, 120, 240)
    private const val ADGUARD = "dns.adguard-dns.com"

    private fun secureInt(ctx: Context, k: String, d: Int) = runCatching { Settings.Secure.getInt(ctx.contentResolver, k, d) }.getOrDefault(d)
    private fun systemInt(ctx: Context, k: String, d: Int) = runCatching { Settings.System.getInt(ctx.contentResolver, k, d) }.getOrDefault(d)
    private fun globalFloat(ctx: Context, k: String, d: Float) = runCatching { Settings.Global.getFloat(ctx.contentResolver, k, d) }.getOrDefault(d)

    private fun guarded(what: String, block: () -> Unit) = runCatching(block).onFailure { Log.w(TAG, "setting $what: $it") }

    private fun nearest(list: List<Int>, v: Int) = list.indices.minBy { kotlin.math.abs(list[it] - v) }

    fun screensaver(ctx: Context): Choice {
        val on = secureInt(ctx, "screensaver_enabled", 1) == 1
        val after = systemInt(ctx, Settings.System.SCREEN_OFF_TIMEOUT, 15 * 60_000) / 60_000
        val ok = canWriteSecure(ctx) && canWriteSystem(ctx)
        return Choice(tr("Screensaver"), SAVER_MIN.map { if (it == 0) tr("Off") else tr("After {n} min", "n" to it) }, if (!on) 0 else nearest(SAVER_MIN, after).coerceAtLeast(1), ok,
            if (!ok) null else { i -> guarded("screensaver") {
                Settings.Secure.putInt(ctx.contentResolver, "screensaver_enabled", if (i == 0) 0 else 1)
                if (i > 0) Settings.System.putInt(ctx.contentResolver, Settings.System.SCREEN_OFF_TIMEOUT, SAVER_MIN[i] * 60_000)
            } }, Intent(Settings.ACTION_DREAM_SETTINGS))
    }

    /** The screensavers on this TV (Google's Ambient mode, the TV maker's, the basic clock). */
    fun saverApp(ctx: Context): Choice {
        val pm = ctx.packageManager
        val dreams = pm.queryIntentServices(Intent("android.service.dreams.DreamService"), 0).map {
            ComponentName(it.serviceInfo.packageName, it.serviceInfo.name) to it.loadLabel(pm).toString()
        }
        val now = Settings.Secure.getString(ctx.contentResolver, "screensaver_components")?.split(",")?.firstOrNull()
        val cur = dreams.indexOfFirst { it.first.flattenToString() == now }.coerceAtLeast(0)
        val ok = canWriteSecure(ctx) && dreams.size > 1
        return Choice(tr("Screensaver app"), dreams.map { it.second }.ifEmpty { listOf(tr("None on this TV")) }, cur, ok,
            if (!ok) null else { i -> guarded("screensaver app") { Settings.Secure.putString(ctx.contentResolver, "screensaver_components", dreams[i].first.flattenToString()) } },
            Intent(Settings.ACTION_DREAM_SETTINGS))
    }

    fun sleep(ctx: Context): Choice {
        val ms = secureInt(ctx, "sleep_timeout", -1)
        val cur = if (ms <= 0) 0 else nearest(SLEEP_MIN, ms / 60_000).coerceAtLeast(1)
        val ok = canWriteSecure(ctx)
        return Choice(tr("Turn the TV off"), SLEEP_MIN.map { if (it < 0) tr("Never") else if (it < 60) tr("After {n} min", "n" to it) else tr("After {n} h", "n" to it / 60) }, cur, ok,
            if (!ok) null else { i -> guarded("sleep") { Settings.Secure.putInt(ctx.contentResolver, "sleep_timeout", if (i == 0) -1 else SLEEP_MIN[i] * 60_000) } })
    }

    fun dns(ctx: Context): Choice {
        val on = Settings.Global.getString(ctx.contentResolver, "private_dns_mode") == "hostname"
        val host = Settings.Global.getString(ctx.contentResolver, "private_dns_specifier")?.takeIf { it.isNotBlank() } ?: ADGUARD
        val ok = canWriteSecure(ctx)
        return Choice(tr("Ad-blocking DNS"), listOf(tr("Off"), tr("On ({host})", "host" to host)), if (on) 1 else 0, ok,
            if (!ok) null else { i -> guarded("dns") {
                if (i == 1) Settings.Global.putString(ctx.contentResolver, "private_dns_specifier", host)
                Settings.Global.putString(ctx.contentResolver, "private_dns_mode", if (i == 1) "hostname" else "opportunistic")
            } })
    }

    private val SCALES = listOf(0f, 0.5f, 1f)
    fun animations(ctx: Context): Choice {
        val v = globalFloat(ctx, Settings.Global.ANIMATOR_DURATION_SCALE, 1f)
        val ok = canWriteSecure(ctx)
        return Choice(tr("Animations"), listOf(tr("Off"), tr("Fast"), tr("Normal")), SCALES.indices.minBy { kotlin.math.abs(SCALES[it] - v) }, ok,
            if (!ok) null else { i -> guarded("animations") {
                for (k in listOf(Settings.Global.WINDOW_ANIMATION_SCALE, Settings.Global.TRANSITION_ANIMATION_SCALE, Settings.Global.ANIMATOR_DURATION_SCALE)) {
                    Settings.Global.putFloat(ctx.contentResolver, k, SCALES[i])
                }
            } })
    }

    fun clock(ctx: Context): Choice {
        val h24 = android.text.format.DateFormat.is24HourFormat(ctx)
        val ok = canWriteSystem(ctx)
        return Choice(tr("Clock"), listOf(tr("12-hour"), tr("24-hour")), if (h24) 1 else 0, ok,
            if (!ok) null else { i -> guarded("clock") { Settings.System.putString(ctx.contentResolver, Settings.System.TIME_12_24, if (i == 1) "24" else "12") } })
    }

    /**
     * A stick or box rather than a TV: Android's HDMI type is set and has no 0, the desktop app's checkup rule. It sends
     * its picture to a TV, so it has no brightness of its own, and the TV keeps the volume. Unknown counts as a TV.
     */
    val playback: Boolean by lazy {
        val type = runCatching { ProcessBuilder("getprop", "ro.hdmi.device_type").start().inputStream.bufferedReader().use { it.readText() }.trim() }.getOrDefault("")
        type.isNotEmpty() && "0" !in type.split(',').map(String::trim)
    }

    /** Whether Volume does anything here: on a stick the sound goes to the TV at full, and the TV's remote sets it. */
    fun hasVolume(ctx: Context): Boolean = !playback && ctx.getSystemService(AudioManager::class.java)?.isVolumeFixed == false

    /** Whether Brightness does anything here: a stick or box has no screen of its own. */
    fun hasBrightness(): Boolean = !playback

    fun volume(ctx: Context): Choice {
        val am = ctx.getSystemService(AudioManager::class.java)
        val max = am.getStreamMaxVolume(AudioManager.STREAM_MUSIC)
        val muted = am.isStreamMute(AudioManager.STREAM_MUSIC)
        val opts = (0..max).map { if (it == 0) tr("Muted") else tr("{n} of {max}", "n" to it, "max" to max) }
        return Choice(tr("Volume"), opts, if (muted) 0 else am.getStreamVolume(AudioManager.STREAM_MUSIC), true, set = { i ->
            guarded("volume") {
                am.adjustStreamVolume(AudioManager.STREAM_MUSIC, if (i == 0) AudioManager.ADJUST_MUTE else AudioManager.ADJUST_UNMUTE, 0)
                if (i > 0) am.setStreamVolume(AudioManager.STREAM_MUSIC, i, AudioManager.FLAG_SHOW_UI)
            }
        })
    }

    private val BRIGHT_PCT = listOf(10, 25, 50, 75, 100)

    /**
     * Android's own brightness (#74). TVs that follow it change the backlight; many keep their own in the
     * picture settings, which OK opens.
     */
    fun brightness(ctx: Context): Choice {
        val v = systemInt(ctx, Settings.System.SCREEN_BRIGHTNESS, 255)
        val ok = canWriteSystem(ctx)
        return Choice(tr("Brightness"), BRIGHT_PCT.map { "$it%" }, nearest(BRIGHT_PCT, v * 100 / 255), ok,
            if (!ok) null else { i -> setBrightness(ctx, BRIGHT_PCT[i]) }, Intent(Settings.ACTION_DISPLAY_SETTINGS))
    }

    private fun setBrightness(ctx: Context, pct: Int) = guarded("brightness") {
        Settings.System.putInt(ctx.contentResolver, Settings.System.SCREEN_BRIGHTNESS_MODE, Settings.System.SCREEN_BRIGHTNESS_MODE_MANUAL)
        Settings.System.putInt(ctx.contentResolver, Settings.System.SCREEN_BRIGHTNESS, (pct * 255 / 100).coerceIn(1, 255))
    }

    /** A remote button's step: the next brightness up, and from full back to the lowest. Null without the permission. */
    fun nextBrightness(ctx: Context): Int? {
        if (!canWriteSystem(ctx)) return null
        val now = brightness(ctx).current
        val pct = BRIGHT_PCT[(now + 1) % BRIGHT_PCT.size]
        setBrightness(ctx, pct)
        return pct
    }

    /** The TV's network as the Wi-Fi icon shows it: a plug on a cable, a lock while a VPN is on. */
    data class Net(val cable: Boolean = false, val vpn: Boolean = false)

    /** [Net], kept up to date while Home is open. Android 12 and later also name the cable or Wi-Fi under a VPN. */
    fun onNetwork(ctx: Context): kotlinx.coroutines.flow.Flow<Net> = kotlinx.coroutines.flow.callbackFlow {
        val cm = ctx.getSystemService(ConnectivityManager::class.java)
        val cb = object : ConnectivityManager.NetworkCallback() {
            override fun onCapabilitiesChanged(n: android.net.Network, caps: NetworkCapabilities) {
                trySend(Net(caps.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET), caps.hasTransport(NetworkCapabilities.TRANSPORT_VPN)))
            }
            override fun onLost(n: android.net.Network) { trySend(Net()) }
        }
        runCatching { cm.registerDefaultNetworkCallback(cb) }.onFailure { trySend(Net()) }
        awaitClose { runCatching { cm.unregisterNetworkCallback(cb) } }
    }

    /** "Ethernet · 192.168.0.8" or "Wi-Fi · …", read only; OK opens the network screen. */
    fun network(ctx: Context): String = runCatching { networkLine(ctx) }.getOrDefault(tr("Open"))

    private fun networkLine(ctx: Context): String {
        val cm = ctx.getSystemService(ConnectivityManager::class.java)
        val net = cm.activeNetwork ?: return tr("Not connected")
        val caps = cm.getNetworkCapabilities(net)
        val kind = when {
            caps?.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET) == true -> tr("Ethernet")
            caps?.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) == true -> tr("Wi-Fi")
            else -> tr("Connected")
        }
        val ip = cm.getLinkProperties(net)?.linkAddresses?.firstOrNull { it.address is Inet4Address }?.address?.hostAddress
        return listOfNotNull(kind, ip).joinToString(" · ")
    }

    fun debuggingOn(ctx: Context) = runCatching { Settings.Global.getInt(ctx.contentResolver, Settings.Global.ADB_ENABLED, 0) == 1 }.getOrDefault(false)

    /** CleanMyTV's Finish step, from the TV: ADB and wireless debugging off. CleanMyTV can't connect after this. */
    fun debuggingOff(ctx: Context) = guarded("debugging") {
        runCatching { Settings.Global.putInt(ctx.contentResolver, "adb_wifi_enabled", 0) }
        Settings.Global.putInt(ctx.contentResolver, Settings.Global.ADB_ENABLED, 0)
    }
}
