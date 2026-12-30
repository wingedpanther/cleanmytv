package io.github.wingedpanther.cleanmytv.home

import android.content.ContentProvider
import android.content.ContentValues
import android.database.Cursor
import android.graphics.BitmapFactory
import android.net.Uri
import android.os.Binder
import android.os.Bundle
import android.os.Process
import android.util.Base64
import io.github.wingedpanther.cleanmytv.home.design.DesignStore
import org.json.JSONObject
import java.security.MessageDigest

/**
 * The desktop app's way in, over ADB (`content call --uri content://io.github.wingedpanther.cleanmytv.home.config`):
 *   get                        the settings, plus whether a wallpaper is set
 *   set64 <base64 JSON>        merge settings (base64, so no text needs shell quoting)
 *   wallpaper_begin            start a new wallpaper upload
 *   wallpaper_chunk <base64>   append a piece of the JPEG
 *   wallpaper_end <md5>        check it and swap it in
 *   wallpaper_remove           back to the plain background
 *   apps                       the apps Home can show, with the names the TV uses
 *   keys                       the last remote buttons the TV received (for the button finder)
 *   wallpaper_read <offset>    a piece of the wallpaper in use, so any computer can save the look with it
 *   lock_pin <base64 JSON>     set the app lock PIN ({"pin":"1234"}); it is stored hashed and never read back
 *   lock_clear                 forget the PIN and turn the lock off
 *   pack_begin, pack_meta <base64 JSON>, pack_file_begin <base64 "id:n">, pack_file_chunk <base64>,
 *   pack_file_end <md5>, pack_end <base64 JSON order>, pack_clear
 *                              the built-in themes and their pictures, for switching themes on the TV
 *   slides_begin, slide_file_begin <n>, slide_file_chunk <base64>, slide_file_end <md5>, slides_end, slides_clear
 *                              the slideshow's pictures (#56)
 *   fire_file_begin <base64 name>, fire_file_chunk <base64>, fire_file_end <md5>
 *                              one fireplace file (fireplace.mp4 or crackle.m4a), into Home's own storage
 *   fire_dir                   the old upload folder on shared storage, for CleanMyTV 0.7.0 and 0.7.1
 *   fire_ready, fire_clear     the files have arrived, or are gone; Home looks again
 *   look_save <day|night>      keep Home's look and wallpaper as they are now, for the day and night switch
 *   screentime <n>             Screen time from n days before today, up to 60 days, as JSON (ScreenTime.page)
 *   screentime_clear           forget the saved Screen time days
 * Only the shell user (ADB) and root may call it, so other apps on the TV can't restyle Home.
 */
class ConfigProvider : ContentProvider() {
    override fun onCreate(): Boolean = true

    override fun call(method: String, arg: String?, extras: Bundle?): Bundle {
        val uid = Binder.getCallingUid()
        if (uid != SHELL_UID && uid != ROOT_UID && uid != Process.myUid()) {
            throw SecurityException("only ADB may change CleanMyTV Home")
        }
        val ctx = requireNotNull(context)
        val out = Bundle()
        if (method == "keys") {
            KeyService.listen()
            out.putString("keys", KeyLog.json().toString())
            return out
        }
        if (method == "screentime") {
            out.putString("screentime", ScreenTime.page(ctx, arg?.toLongOrNull() ?: 6).toString())
            return out
        }
        if (method == "screentime_clear") {
            ScreenTime.clear(ctx)
            out.putString("screentime", "{}")
            return out
        }
        if (method == "fire_dir") {
            out.putString("dir", ctx.getExternalFilesDir("fireplace")?.path ?: "")
            return out
        }
        if (method == "apps") {
            val apps = listApps(ctx.packageManager, ctx.packageName)
            ConfigStore.load(ctx)
            if (ConfigStore.config.value.inputTiles) InputTiles.list(ctx).forEach { (pkg, name) ->
                apps.put(org.json.JSONObject().put("pkg", pkg).put("label", name).put("tv", true))
            }
            out.putString("apps", apps.toString())
            return out
        }
        if (method == "design_read") {
            val bytes = DesignStore.read(ctx)?.toByteArray(Charsets.UTF_8) ?: ByteArray(0)
            val at = (arg?.toIntOrNull() ?: 0).coerceIn(0, bytes.size)
            out.putLong("size", bytes.size.toLong())
            if (at < bytes.size) {
                out.putString("data", Base64.encodeToString(bytes, at, minOf(DESIGN_PIECE, bytes.size - at), Base64.NO_WRAP))
            } else {
                out.putString("data", "")
            }
            return out
        }
        if (method == "wallpaper_read") {
            // Bundles cross a binder limit, so the picture comes back in pieces; the caller asks until done.
            val f = ConfigStore.wallpaper(ctx)
            if (!f.exists()) { out.putLong("size", 0); return out }
            val bytes = f.readBytes()
            val at = (arg?.toIntOrNull() ?: 0).coerceIn(0, bytes.size)
            out.putLong("size", bytes.size.toLong())
            out.putString("data", Base64.encodeToString(bytes, at, minOf(READ_PIECE, bytes.size - at), Base64.NO_WRAP))
            return out
        }
        when (method) {
            "get" -> ConfigStore.load(ctx)
            "set" -> ConfigStore.update(ctx, json(arg), remember = false)
            "set64" -> {
                val change = json(String(Base64.decode(arg ?: "", Base64.DEFAULT), Charsets.UTF_8))
                ConfigStore.update(ctx, change, remember = false)
                // A new time or the switch turned on: the right look goes on at the next check, even mid-half.
                if (listOf("day_night", "day_at", "night_at", "day_sun").any { change.has(it) }) DayNight.reset(ctx)
            }
            "design_begin" -> {
                val f = designUpload(ctx)
                f.writeBytes(ByteArray(0))
                designFile = f
            }
            "design_chunk" -> {
                val f = designUpload(ctx)
                val bytes = Base64.decode(arg ?: "", Base64.DEFAULT)
                if (f.length() + bytes.size > MAX_DESIGN) throw IllegalArgumentException("design document is over 4 MB")
                f.appendBytes(bytes)
            }
            "design_end" -> {
                val f = designUpload(ctx)
                val got = MessageDigest.getInstance("MD5").digest(f.readBytes()).joinToString("") { "%02x".format(it) }
                if (got != arg?.lowercase()) throw IllegalArgumentException("design upload is damaged (md5 $got)")
                DesignStore.write(ctx, f.readText(Charsets.UTF_8))
                f.delete()
                designFile = null
            }
            "design_clear" -> {
                DesignStore.clear(ctx)
                designFile?.delete()
                designFile = null
            }
            "wallpaper_begin" -> ConfigStore.wallpaperUpload(ctx).writeBytes(ByteArray(0))
            "wallpaper_chunk" -> {
                val f = ConfigStore.wallpaperUpload(ctx)
                val bytes = Base64.decode(arg ?: "", Base64.DEFAULT)
                if (f.length() + bytes.size > MAX_WALLPAPER) throw IllegalArgumentException("wallpaper is over 4 MB")
                f.appendBytes(bytes)
            }
            "wallpaper_end" -> {
                val f = ConfigStore.wallpaperUpload(ctx)
                val got = MessageDigest.getInstance("MD5").digest(f.readBytes()).joinToString("") { "%02x".format(it) }
                if (got != arg?.lowercase()) throw IllegalArgumentException("wallpaper upload is damaged (md5 $got)")
                val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
                BitmapFactory.decodeFile(f.path, bounds)
                if (bounds.outWidth <= 0) throw IllegalArgumentException("that is not a picture")
                f.renameTo(ConfigStore.wallpaper(ctx))
                ConfigStore.wallpaperChanged()
            }
            "wallpaper_remove" -> {
                ConfigStore.wallpaper(ctx).delete()
                ConfigStore.update(ctx, JSONObject().put("wallpaper_from", ""))
                ConfigStore.wallpaperChanged()
            }
            "lock_pin" -> {
                val pin = json(String(Base64.decode(arg ?: "", Base64.DEFAULT), Charsets.UTF_8)).optString("pin")
                Lock.setPin(ctx, pin)
            }
            "lock_clear" -> {
                Lock.clearPin(ctx)
                ConfigStore.update(ctx, JSONObject().put("lock_on", false))
            }
            "pack_begin" -> ThemePack.begin(ctx)
            "pack_meta" -> ThemePack.meta(ctx, json(String(Base64.decode(arg ?: "", Base64.DEFAULT), Charsets.UTF_8)))
            "pack_file_begin" -> {
                val target = ThemePack.target(ctx, String(Base64.decode(arg ?: "", Base64.DEFAULT), Charsets.UTF_8))
                packFile = Upload.start(ThemePack.upload(ctx), target)
            }
            "pack_file_chunk" -> Upload.append(themeUpload(ctx), Base64.decode(arg ?: "", Base64.DEFAULT), MAX_WALLPAPER, "picture is over 4 MB")
            "pack_file_end" -> {
                val f = themeUpload(ctx)
                packFile = null
                Upload.finish(f, arg, "picture")
            }
            "pack_end" -> ThemePack.end(ctx, runCatching { org.json.JSONArray(String(Base64.decode(arg ?: "", Base64.DEFAULT), Charsets.UTF_8)) }
                .getOrElse { throw IllegalArgumentException("arg must be a JSON list of theme ids") })
            "pack_clear" -> ThemePack.clear(ctx)
            "slides_begin" -> Slides.begin(ctx)
            "slide_file_begin" -> packFile = Upload.start(Slides.upload(ctx), Slides.target(ctx, arg?.toIntOrNull() ?: -1))
            "slide_file_chunk" -> Upload.append(slideUpload(ctx), Base64.decode(arg ?: "", Base64.DEFAULT), MAX_WALLPAPER, "picture is over 4 MB")
            "slide_file_end" -> {
                val f = slideUpload(ctx)
                packFile = null
                Upload.finish(f, arg, "picture")
            }
            "slides_end" -> Slides.end(ctx)
            "slides_clear" -> {
                Slides.clear(ctx)
                ConfigStore.update(ctx, JSONObject().put("slide_minutes", 0))
            }
            "fire_file_begin" -> {
                val name = String(Base64.decode(arg ?: "", Base64.DEFAULT), Charsets.UTF_8)
                require(name in Fire.NAMES) { "bad fireplace file $name" }
                fireFile = Upload.start(Fire.dir(ctx), java.io.File(Fire.dir(ctx), name))
            }
            "fire_file_chunk" -> Upload.append(fireUpload(ctx), Base64.decode(arg ?: "", Base64.DEFAULT), MAX_FIRE, "fireplace file is over 64 MB")
            "fire_file_end" -> {
                val f = fireUpload(ctx)
                fireFile = null
                Upload.finish(f, arg, "fireplace")
            }
            "fire_ready" -> Fire.changed(ctx)
            "note_set" -> TvNote.set(ctx, String(Base64.decode(arg ?: "", Base64.DEFAULT), Charsets.UTF_8))
            "note_clear" -> TvNote.clear(ctx)
            "look_save" -> DayNight.save(ctx, arg.orEmpty())
            "theme_save" -> out.putString("theme", ThemePack.saveCurrent(ctx, String(Base64.decode(arg ?: "", Base64.DEFAULT), Charsets.UTF_8)))
            "keyboard" -> Keyboard.note(ctx, String(Base64.decode(arg ?: "", Base64.DEFAULT), Charsets.UTF_8).trim())
            "fire_clear" -> {
                Fire.clear(ctx)
                ConfigStore.update(ctx, JSONObject().put("fire_wall", false))
                Fire.changed(ctx)
            }
            else -> throw IllegalArgumentException("unknown method: $method")
        }
        val config = ConfigStore.config.value.toJson()
            .put("has_wallpaper", ConfigStore.wallpaper(ctx).exists())
            .put("configured", ConfigStore.configured(ctx))
            .put("quick_available", org.json.JSONArray(availableQuick(ctx)))
            .put("tv_inputs", org.json.JSONArray(PowerOn.choices(ctx).map { (id, name) -> JSONObject().put("id", id).put("name", name) }))
            .put("lock_pin_set", Lock.hasPin(ctx))
            .put("themes_on_tv", ThemePack.list(ctx).size)
            .put("fire_on_tv", Fire.ready(ctx))
            .put("slides_on_tv", Slides.count(ctx))
            .put("note_on_tv", TvNote.current(ctx)?.text ?: "")
            .put("can_change_settings", TvSettings.canWriteSecure(ctx))
            // Android gives no app on a low-memory TV notification access, so Now playing stays empty there (#156).
            .put("low_ram", (ctx.getSystemService(android.content.Context.ACTIVITY_SERVICE) as? android.app.ActivityManager)?.isLowRamDevice == true)
            .put("looks_saved", org.json.JSONArray(DayNight.saved(ctx)))
            // For Send a report: what power on did lately (#94).
            .put("power_on_notes", org.json.JSONArray(PowerOn.notes(ctx)))
        out.putString("config", config.toString())
        return out
    }

    // The file between begin and end: the one this process noted, or the one a killed Home left on disk (#121).
    private fun fireUpload(ctx: android.content.Context): java.io.File {
        val dir = Fire.dir(ctx)
        return (fireFile ?: Upload.resume(dir) { it.parentFile == dir && it.name in Fire.NAMES }?.also { fireFile = it })
            ?: throw IllegalStateException("fire_file_begin first")
    }

    private fun designUpload(ctx: android.content.Context): java.io.File {
        val target = java.io.File(ctx.filesDir, "studio-design.upload")
        return (designFile ?: target.also { designFile = it })
    }

    private fun themeUpload(ctx: android.content.Context): java.io.File =
        (packFile ?: Upload.resume(ThemePack.upload(ctx)) { f ->
            runCatching { ThemePack.target(ctx, "${f.parentFile?.name}:${f.name.removeSuffix(".jpg")}") }.getOrNull() == f
        }?.also { packFile = it }) ?: throw IllegalStateException("pack_file_begin first")

    private fun slideUpload(ctx: android.content.Context): java.io.File =
        (packFile ?: Upload.resume(Slides.upload(ctx)) { f ->
            f.name.removeSuffix(".jpg").toIntOrNull()?.let { runCatching { Slides.target(ctx, it) }.getOrNull() } == f
        }?.also { packFile = it }) ?: throw IllegalStateException("slide_file_begin first")

    private fun json(s: String?): JSONObject =
        runCatching { JSONObject(s ?: "") }.getOrElse { throw IllegalArgumentException("arg must be a JSON object") }

    override fun query(uri: Uri, p: Array<String>?, s: String?, a: Array<String>?, o: String?): Cursor? = null
    override fun getType(uri: Uri): String? = null
    override fun insert(uri: Uri, values: ContentValues?): Uri? = null
    override fun delete(uri: Uri, s: String?, a: Array<String>?): Int = 0
    override fun update(uri: Uri, v: ContentValues?, s: String?, a: Array<String>?): Int = 0

    private companion object {
        const val SHELL_UID = 2000
        const val ROOT_UID = 0
        const val MAX_WALLPAPER = 4 * 1024 * 1024
        const val READ_PIECE = 192 * 1024
        const val MAX_FIRE = 64 * 1024 * 1024
        const val MAX_DESIGN = 4 * 1024 * 1024
        const val DESIGN_PIECE = 64 * 1024
        /** The fireplace file being uploaded, between fire_file_begin and fire_file_end, while this process lives. */
        @Volatile var fireFile: java.io.File? = null
        /** Studio document being uploaded, between design_begin and design_end. */
        @Volatile var designFile: java.io.File? = null
        /** The picture being uploaded for the theme pack, between pack_file_begin and pack_file_end. */
        @Volatile var packFile: java.io.File? = null
    }
}
