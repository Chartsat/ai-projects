package tv.kyma.android

import android.annotation.SuppressLint
import android.content.Context
import android.hardware.display.DisplayManager
import android.media.AudioFormat
import android.media.AudioManager
import android.os.Build
import android.view.Display
import android.view.Gravity
import android.view.Surface
import android.view.SurfaceHolder
import android.view.SurfaceView
import android.view.View
import android.widget.FrameLayout
import androidx.media3.common.text.Cue
import androidx.media3.ui.CaptionStyleCompat
import androidx.media3.ui.SubtitleView
import tv.kyma.*

// Το βίντεο πάει από τον αποκωδικοποιητή κατευθείαν στην οθόνη μέσα από ένα SurfaceView, χωρίς να περνά από τα γραφικά:
// έτσι δουλεύουν το 4K, το HDR και το upscaling της συσκευής.
@SuppressLint("ViewConstructor") class Video(private val a: Main) : FrameLayout(a), SurfaceHolder.Callback {
    private val view = SurfaceView(a); private val subs = SubtitleView(a); var surface: Surface? = null; private set; var ready: (() -> Unit)? = null; private var ratio = 16f / 9; private var mode = "auto"; private var size = "m"; private var lift = 0f
    init { addView(view, LayoutParams(-1, -1, Gravity.CENTER)); addView(subs, LayoutParams(-1, -1)); view.holder.addCallback(this); view.visibility = View.INVISIBLE; view.isFocusable = false; subs.setApplyEmbeddedFontSizes(false); style() }
    override fun surfaceCreated(h: SurfaceHolder) { surface = h.surface; ready?.invoke() }; override fun surfaceChanged(h: SurfaceHolder, f: Int, w: Int, t: Int) {}; override fun surfaceDestroyed(h: SurfaceHolder) { surface = null; ready?.invoke() }
    val holder: SurfaceHolder get() = view.holder
    fun on(v: Boolean) { if (v) setBackgroundColor(0xFF000000.toInt()) else background = null; view.visibility = if (v) View.VISIBLE else View.INVISIBLE; if (!v) cues(emptyList()) }
    fun cues(l: List<Cue>) = subs.setCues(l)
    fun aspect(w: Int, h: Int, pixel: Float) { if (w > 0 && h > 0) { val r = w * (if (pixel > 0) pixel else 1f) / h; if (Math.abs(r - ratio) > .005f) { ratio = r; place() } } }
    fun mode(m: String) { if (mode != m) { mode = m; place() } }
    fun textSize(m: String) { size = m; style() }; fun lift(px: Float) { lift = px; subs.translationY = -px * height / 1080f }
    private fun style() { subs.setStyle(CaptionStyleCompat(0xFFFFFFFF.toInt(), 0x99000000.toInt(), 0, CaptionStyleCompat.EDGE_TYPE_NONE, 0, a.type(600))); subs.setFractionalTextSize(when (size) { "s" -> .038f; "l" -> .062f; else -> .048f }) }
    override fun onSizeChanged(w: Int, h: Int, ow: Int, oh: Int) { super.onSizeChanged(w, h, ow, oh); post { place() } }
    // Σωστή αναλογία, όπως τη δηλώνει το ίδιο το βίντεο. Μικρές διαφορές από το 16:9 γεμίζουν την οθόνη.
    private fun place() { if (width == 0) return; val box = width.toFloat() / height; var w = width; var h = height; if (mode != "fill" && Math.abs(ratio / box - 1) > .012f) { val wide = ratio > box; if (wide == (mode != "zoom")) h = Math.round(width / ratio) else w = Math.round(height * ratio) }; val p = view.layoutParams as LayoutParams; if (p.width != w || p.height != h) { p.width = w; p.height = h; view.layoutParams = p } }
    fun release() { ready = null }
}

// Φέρνει την τηλεόραση στα Hz του βίντεο: 50 για τα ευρωπαϊκά κανάλια, 24 για τις ταινίες, 60 για τα αμερικανικά.
// Χωρίς αυτό, κάποια καρέ μένουν διπλάσιο χρόνο στην οθόνη και η κίνηση πηδά.
class Rate(private val a: Main) {
    private val display: Display get() = (a.getSystemService(Context.DISPLAY_SERVICE) as DisplayManager).getDisplay(Display.DEFAULT_DISPLAY); var want = 0; private set; var last = ""; private set
    val hz: Float get() = try { display.mode.refreshRate } catch (e: Exception) { 0f }
    fun describe(): String = try { val m = display.mode; val l = display.supportedModes.filter { it.physicalWidth == m.physicalWidth && it.physicalHeight == m.physicalHeight }.map { show(it.refreshRate) }.distinct(); "${m.physicalWidth}×${m.physicalHeight}, ${show(m.refreshRate)} Hz" + (if (l.size > 1) " (${l.joinToString(", ")})" else "") + hdr() } catch (e: Exception) { "–" }
    private fun hdr(): String = if (Build.VERSION.SDK_INT < 24) "" else try { @Suppress("DEPRECATION") display.hdrCapabilities?.supportedHdrTypes?.map { when (it) { 1 -> "Dolby Vision"; 2 -> "HDR10"; 3 -> "HLG"; 4 -> "HDR10+"; else -> "" } }?.filter { it.isNotEmpty() }?.joinToString("") { ", $it" } ?: "" } catch (e: Exception) { "" }
    private fun show(f: Float) = if (Math.abs(f - Math.round(f)) < .005f) "${Math.round(f)}" else "%.2f".format(java.util.Locale.ROOT, f)
    // Το καλύτερο Hz για τόσα καρέ: ακέραιο πολλαπλάσιο, όσο πιο ακριβές γίνεται, έως 60 αν υπάρχει.
    fun pick(fps: Float, rates: List<Float>, now: Float): Int {
        var best = -1; var score = 1e9f; for ((i, r) in rates.withIndex()) { val n = Math.round(r / fps); if (n < 1) continue; val off = Math.abs(r / fps - n) / n; if (off > .0025f) continue; val s = off * 1000 + (if (r > 61f) 2f else 0f) + (if (r < 47f && fps > 24.5f) 1f else 0f) + (if (n > 1 && fps < 24.5f) .6f else 0f) + if (Math.abs(r - now) < .005f) -.3f else 0f; if (s < score) { score = s; best = i } }; return best
    }
    // Επιστρέφει true αν η οθόνη θα αλλάξει, δηλαδή αν θα σβήσει για μια στιγμή.
    fun match(fps: Float): Boolean {
        if (!Settings.b("match") || fps < 10) return false; return try { val m = display.mode; val l = display.supportedModes.filter { it.physicalWidth == m.physicalWidth && it.physicalHeight == m.physicalHeight }; val i = pick(fps, l.map { it.refreshRate }, m.refreshRate); last = "${show(fps)} fps"; if (i < 0 || l[i].modeId == m.modeId) { if (i >= 0 && want != 0) set(m.modeId); false } else { set(l[i].modeId); last += " → ${show(l[i].refreshRate)} Hz"; true } } catch (e: Exception) { false }
    }
    private fun set(id: Int) { want = id; val p = a.window.attributes; if (p.preferredDisplayModeId != id) { p.preferredDisplayModeId = id; a.window.attributes = p } }
    // Στα μενού τα 50 Hz είναι εντάξει και δεν ξανασβήνει η οθόνη σε κάθε αλλαγή. Τα 24 όμως φαίνονται αργά.
    fun rest() { if (want != 0 && hz < 49f) set(0) }
    fun restore() { if (want != 0) set(0) }
}
object Sound {
    // Τι στέλνει η συσκευή αυτούσιο στην τηλεόραση ή στον ενισχυτή.
    fun describe(c: Context): String { if (Build.VERSION.SDK_INT < 23) return "–"; return try { val m = c.getSystemService(Context.AUDIO_SERVICE) as AudioManager; val e = m.getDevices(AudioManager.GET_DEVICES_OUTPUTS).filter { it.type == 9 || it.type == 10 || it.type == 29 }.flatMap { it.encodings.toList() }.toSet(); listOf(AudioFormat.ENCODING_AC3 to "Dolby Digital", AudioFormat.ENCODING_E_AC3 to "Dolby Digital+", 18 to "Atmos", AudioFormat.ENCODING_DTS to "DTS", AudioFormat.ENCODING_DTS_HD to "DTS-HD", 14 to "TrueHD").filter { it.first in e }.joinToString(", ") { it.second }.ifEmpty { "PCM" } } catch (e: Exception) { "–" } }
}
