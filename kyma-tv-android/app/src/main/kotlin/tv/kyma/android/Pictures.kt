package tv.kyma.android

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.BitmapShader
import android.graphics.Canvas
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.Shader
import android.os.SystemClock
import android.util.LruCache
import java.io.File
import java.util.concurrent.Executors
import tv.kyma.*

// Αφίσες και λογότυπα. Κάθε εικόνα φτιάχνεται μία φορά στο ακριβές μέγεθος που φαίνεται, με τις στρογγυλές γωνίες της,
// ώστε την ώρα της κίνησης να μένει μόνο μια απλή αντιγραφή.
class Pic(val bmp: Bitmap, val k: Float, val at: Double)
object Pictures {
    var scale = 1f; var frame = 0; private class Want(val key: String, val url: String, val w: Float, val h: Float, val mode: Int, val r: Float) { @Volatile var seen = 0 }
    private val mem = object : LruCache<String, Pic>((Runtime.getRuntime().maxMemory() / 6).coerceIn(12L shl 20, 56L shl 20).toInt()) { override fun sizeOf(k: String, v: Pic) = v.bmp.allocationByteCount }
    private val want = LinkedHashMap<String, Want>(); private var running = 0; private val pool = Executors.newFixedThreadPool(3) { r -> Thread({ android.os.Process.setThreadPriority(android.os.Process.THREAD_PRIORITY_BACKGROUND + 2); r.run() }, "kyma-pic") }; private var written = 0L
    private val names = HashMap<String, String>(); private val b = StringBuilder()
    fun get(url: String, w: Float, h: Float, mode: Int, r: Float, load: Boolean): Pic? {
        b.setLength(0); b.append(url).append('|').append(w.toInt()).append('x').append(h.toInt()).append('|').append(mode); val key = b.toString(); mem.get(key)?.let { return it }; if (!load || url.startsWith("data:") || Pics.failed(url)) { if (url.startsWith("data:")) Pics.fail(url); return null }
        val x = want[key] ?: Want(key, url, w, h, mode, r).also { want[key] = it }; x.seen = frame; next(); return null
    }
    // Πρώτα ό,τι ζητήθηκε τελευταίο. Ό,τι δεν φαίνεται πια δεν κατεβαίνει καθόλου.
    private fun next() {
        while (running < 3 && want.isNotEmpty()) { val x = want.values.last(); want.remove(x.key); if (x.seen < frame - 1) { want.entries.removeAll { it.value.seen < frame - 1 }; continue }; if (!busy.add(x.key)) continue; running++; pool.execute { val p = try { make(x) } catch (e: Throwable) { null }; Ui.host.post { running--; busy.remove(x.key); if (p != null) { mem.put(x.key, p); Ui.host.redraw() } else if (Pics.failed(x.url)) Ui.host.redraw(); next() } } }
    }
    private val busy = HashSet<String>()
    private fun file(url: String): File { val d = File(Main.live!!.cacheDir, "pics"); if (!d.isDirectory) d.mkdirs(); var h = 1125899906842597L; for (c in url) h = 31 * h + c.code; return File(d, java.lang.Long.toHexString(h)) }
    private fun bytes(url: String): ByteArray? {
        val f = file(url); if (f.exists() && f.length() > 0) { f.setLastModified(System.currentTimeMillis()); return f.readBytes() }; val d = try { Http.open(url, null, 15000).use { if (it.status >= 400) { Pics.fail(url); return null }; val o = java.io.ByteArrayOutputStream(); val t = ByteArray(16384); while (true) { val n = it.stream.read(t); if (n < 0) break; o.write(t, 0, n); if (o.size() > 12_000_000) break }; o.toByteArray() } } catch (e: Exception) { Pics.fail(url); return null }
        try { val t = File(f.path + ".t" + Thread.currentThread().id); t.writeBytes(d); t.renameTo(f); written += d.size; if (written > 8_000_000) { written = 0; tidy(f.parentFile!!) } } catch (e: Exception) { }; return d
    }
    @Synchronized private fun tidy(d: File) { val l = d.listFiles() ?: return; var s = l.sumOf { it.length() }; if (s > 90_000_000) for (f in l.sortedBy { it.lastModified() }) { s -= f.length(); f.delete(); if (s < 60_000_000) break } }
    private fun make(x: Want): Pic? {
        val d = bytes(x.url) ?: return null; val o = BitmapFactory.Options(); o.inJustDecodeBounds = true; BitmapFactory.decodeByteArray(d, 0, d.size, o); if (o.outWidth <= 0) { Pics.fail(x.url); file(x.url).delete(); return null }; val w = x.w * scale; val h = x.h * scale
        fun fit(iw: Int, ih: Int) = if (x.mode == 0 || x.mode == 3) minOf(w / iw, h / ih) else if (x.mode == 2) w / iw else maxOf(w / iw, h / ih)
        var s = 1; while (fit(o.outWidth, o.outHeight) * s * 2 <= 1f) s *= 2; o.inJustDecodeBounds = false; o.inSampleSize = s; val src = BitmapFactory.decodeByteArray(d, 0, d.size, o) ?: run { Pics.fail(x.url); return null }
        val f = minOf(fit(src.width, src.height), if (x.mode == 0 || x.mode == 3) 1.6f else 9f); val full = x.mode == 0 || x.mode == 3; val tw = (if (full) src.width * f else w).toInt().coerceAtLeast(1); val th = (if (full) src.height * f else h).toInt().coerceAtLeast(1); val flat = x.r <= 0 && !src.hasAlpha(); val out = Bitmap.createBitmap(tw, th, if (flat) Bitmap.Config.RGB_565 else Bitmap.Config.ARGB_8888); val c = Canvas(out); val p = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG or Paint.DITHER_FLAG); val m = Matrix(); m.setScale(f, f); if (!full) m.postTranslate((tw - src.width * f) / 2, if (x.mode == 2) -minOf(src.height * f - th, src.height * f * .16f).coerceAtLeast(0f) else (th - src.height * f) / 2)
        if (x.r > 0) { val sh = BitmapShader(src, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP); sh.setLocalMatrix(m); p.shader = sh; c.drawRoundRect(0f, 0f, tw.toFloat(), th.toFloat(), x.r * scale, x.r * scale, p) } else c.drawBitmap(src, m, p); src.recycle(); out.prepareToDraw(); return Pic(out, scale, SystemClock.uptimeMillis().toDouble())
    }
    fun trim() { mem.evictAll() }
}
