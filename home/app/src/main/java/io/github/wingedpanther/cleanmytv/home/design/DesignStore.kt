package io.github.wingedpanther.cleanmytv.home.design

import android.content.Context
import android.util.AtomicFile
import org.json.JSONObject
import java.io.File

/**
 * Private, atomic storage for the Studio document. Kept separate from HomeConfig so
 * older launcher settings and older desktop builds remain fully compatible.
 */
object DesignStore {
    private const val FILE_NAME = "studio-design.json"

    private fun file(context: Context) = AtomicFile(File(context.filesDir, FILE_NAME))

    fun read(context: Context): String? {
        val atomic = file(context)
        val base = atomic.baseFile
        if (!base.exists()) return null
        return atomic.openRead().bufferedReader(Charsets.UTF_8).use { it.readText() }
    }

    fun write(context: Context, json: String): DesignDocument {
        val parsed = DesignDocument.parse(JSONObject(json))
        val atomic = file(context)
        val stream = atomic.startWrite()
        try {
            stream.write(json.toByteArray(Charsets.UTF_8))
            atomic.finishWrite(stream)
        } catch (error: Throwable) {
            atomic.failWrite(stream)
            throw error
        }
        return parsed
    }

    fun clear(context: Context) {
        file(context).delete()
    }
}
