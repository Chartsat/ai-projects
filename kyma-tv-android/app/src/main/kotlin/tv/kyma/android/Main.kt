package tv.kyma.android

import android.app.Activity
import android.app.ActivityManager
import android.content.Context
import android.content.pm.ActivityInfo
import android.content.res.Configuration
import android.graphics.Typeface
import android.media.MediaCodecList
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.text.Editable
import android.text.InputType
import android.text.TextWatcher
import android.util.TypedValue
import android.view.KeyEvent
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.view.inputmethod.EditorInfo
import android.view.inputmethod.InputMethodManager
import android.widget.EditText
import android.widget.FrameLayout
import java.io.File
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicInteger
import tv.kyma.*

// Η μοναδική οθόνη του Android: από κάτω το βίντεο, από πάνω ό,τι ζωγραφίζει η εφαρμογή.
class Main : Activity(), Host {
    private val ui = Handler(Looper.getMainLooper()); private lateinit var root: FrameLayout; private lateinit var stage: Stage; lateinit var video: Video; private set; lateinit var rate: Rate; private set; private var field: Box? = null; private var visible = false

    override fun onCreate(b: Bundle?) {
        super.onCreate(b); Crash.watch(this); window.addFlags(WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED); window.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_NOTHING or WindowManager.LayoutParams.SOFT_INPUT_STATE_HIDDEN)
        root = FrameLayout(this); video = Video(this); stage = Stage(this); rate = Rate(this); root.addView(video, FrameLayout.LayoutParams(-1, -1)); root.addView(stage, FrameLayout.LayoutParams(-1, -1)); setContentView(root); window.setBackgroundDrawable(null); full()
        Motion.time = uptime().toDouble(); val first = live !== this; live = this; Ui.host = this
        if (!booted) { booted = true; Http.agent = "KymaTV/${App.VERSION} (Linux; Android ${Build.VERSION.RELEASE}; ${Build.MODEL})"; App.boot(File(filesDir, "kyma")); } else if (first) { Play.detach(); App.relang() }
        stage.requestFocus()
    }
    override fun onStart() { super.onStart(); if (!visible) { visible = true; if (waiting) { waiting = false; App.shown() } } }
    override fun onStop() { visible = false; waiting = true; log("drawing ${stage.pace()}"); App.hide(); rate.restore(); super.onStop() }
    override fun onDestroy() { if (isFinishing) { Store.flush(); if (live === this) { Play.stop(); Play.detach(); booted = false } }; video.release(); super.onDestroy() }
    override fun onTrimMemory(level: Int) { super.onTrimMemory(level); if (level >= TRIM_MEMORY_RUNNING_LOW) Pictures.trim(); if (level >= TRIM_MEMORY_RUNNING_CRITICAL && level != TRIM_MEMORY_UI_HIDDEN) App.lowMemory() }
    override fun onConfigurationChanged(c: Configuration) { super.onConfigurationChanged(c); full(); stage.invalidate() }
    override fun onWindowFocusChanged(f: Boolean) { super.onWindowFocusChanged(f); if (f) full() }
    @Suppress("DEPRECATION") private fun full() { window.decorView.systemUiVisibility = View.SYSTEM_UI_FLAG_FULLSCREEN or View.SYSTEM_UI_FLAG_HIDE_NAVIGATION or View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY or View.SYSTEM_UI_FLAG_LAYOUT_STABLE or View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN or View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION }

    /* ---------- τηλεχειριστήριο ---------- */
    private var down = false; private var held = false; private val hold = Runnable { held = true; App.key("hold") }
    private val keys = mapOf(KeyEvent.KEYCODE_DPAD_LEFT to "left", KeyEvent.KEYCODE_DPAD_RIGHT to "right", KeyEvent.KEYCODE_DPAD_UP to "up", KeyEvent.KEYCODE_DPAD_DOWN to "down", KeyEvent.KEYCODE_BACK to "back", KeyEvent.KEYCODE_ESCAPE to "back", KeyEvent.KEYCODE_BUTTON_B to "back", KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE to "playpause", KeyEvent.KEYCODE_SPACE to "playpause", KeyEvent.KEYCODE_HEADSETHOOK to "playpause", KeyEvent.KEYCODE_MEDIA_PLAY to "play", KeyEvent.KEYCODE_MEDIA_PAUSE to "pause", KeyEvent.KEYCODE_MEDIA_STOP to "stop", KeyEvent.KEYCODE_MEDIA_FAST_FORWARD to "ff", KeyEvent.KEYCODE_MEDIA_REWIND to "rw", KeyEvent.KEYCODE_MEDIA_STEP_FORWARD to "ff", KeyEvent.KEYCODE_MEDIA_STEP_BACKWARD to "rw", KeyEvent.KEYCODE_MEDIA_NEXT to "next", KeyEvent.KEYCODE_MEDIA_PREVIOUS to "prev", KeyEvent.KEYCODE_LAST_CHANNEL to "prev",
        KeyEvent.KEYCODE_CHANNEL_UP to "chup", KeyEvent.KEYCODE_PAGE_UP to "chup", KeyEvent.KEYCODE_CHANNEL_DOWN to "chdown", KeyEvent.KEYCODE_PAGE_DOWN to "chdown", KeyEvent.KEYCODE_GUIDE to "guide", KeyEvent.KEYCODE_TV_CONTENTS_MENU to "guide", KeyEvent.KEYCODE_PROG_BLUE to "guide", KeyEvent.KEYCODE_INFO to "info", KeyEvent.KEYCODE_MENU to "menu", KeyEvent.KEYCODE_BUTTON_Y to "menu", KeyEvent.KEYCODE_PROG_YELLOW to "list")
    private val oks = setOf(KeyEvent.KEYCODE_DPAD_CENTER, KeyEvent.KEYCODE_ENTER, KeyEvent.KEYCODE_NUMPAD_ENTER, KeyEvent.KEYCODE_BUTTON_A, KeyEvent.KEYCODE_BUTTON_SELECT)
    override fun dispatchKeyEvent(e: KeyEvent): Boolean {
        val c = e.keyCode; if (field != null) return super.dispatchKeyEvent(e); val press = e.action == KeyEvent.ACTION_DOWN
        // Το παρατεταμένο OK ανοίγει τις επιλογές.
        if (c in oks) { if (press) { if (e.repeatCount == 0) { down = true; held = false; ui.removeCallbacks(hold); ui.postDelayed(hold, 520) } } else { ui.removeCallbacks(hold); if (down && !held) App.key("enter"); down = false }; return true }
        val k = keys[c] ?: if (c in KeyEvent.KEYCODE_0..KeyEvent.KEYCODE_9) "d${c - KeyEvent.KEYCODE_0}" else if (c in KeyEvent.KEYCODE_NUMPAD_0..KeyEvent.KEYCODE_NUMPAD_9) "d${c - KeyEvent.KEYCODE_NUMPAD_0}" else return super.dispatchKeyEvent(e)
        // Κουμπιά που δεν έχουν νόημα πατημένα συνέχεια.
        if (press && (e.repeatCount == 0 || k in setOf("left", "right", "up", "down", "chup", "chdown", "ff", "rw"))) App.key(k); return true
    }
    override fun dispatchGenericMotionEvent(e: MotionEvent): Boolean { if (e.action == MotionEvent.ACTION_SCROLL) { App.key(if (e.getAxisValue(MotionEvent.AXIS_VSCROLL) > 0) "up" else "down"); return true }; return super.dispatchGenericMotionEvent(e) }

    /* ---------- πληκτρολόγηση ---------- */
    private inner class Box(val f: Field) : EditText(this@Main), Editor {
        private var over = false
        init {
            background = null; setTextColor(C.tx); setHintTextColor(C.di); typeface = type(500); hint = f.hint; isSingleLine = true; setPadding((26 * stage.k).toInt(), 0, (10 * stage.k).toInt(), 0); setTextSize(TypedValue.COMPLEX_UNIT_PX, f.size * stage.k); inputType = InputType.TYPE_CLASS_TEXT or (if (f.web) InputType.TYPE_TEXT_VARIATION_URI else 0) or InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS; imeOptions = EditorInfo.IME_ACTION_DONE or EditorInfo.IME_FLAG_NO_EXTRACT_UI or EditorInfo.IME_FLAG_NO_FULLSCREEN; setText(f.text); setSelection(text!!.length)
            addTextChangedListener(object : TextWatcher { override fun afterTextChanged(s: Editable?) { f.change(s.toString()) }; override fun beforeTextChanged(s: CharSequence?, a: Int, b: Int, c: Int) {}; override fun onTextChanged(s: CharSequence?, a: Int, b: Int, c: Int) {} }); setOnEditorActionListener { _, _, _ -> end("done"); true }
        }
        private fun end(how: String) { if (!over) f.done(how) }
        override fun onKeyPreIme(c: Int, e: KeyEvent): Boolean { if (c == KeyEvent.KEYCODE_BACK) { if (e.action == KeyEvent.ACTION_UP) end("back"); return true }; return super.onKeyPreIme(c, e) }
        override fun onKeyDown(c: Int, e: KeyEvent): Boolean { when (c) { KeyEvent.KEYCODE_DPAD_DOWN -> { end("down"); return true }; KeyEvent.KEYCODE_DPAD_UP -> return true; KeyEvent.KEYCODE_DPAD_CENTER -> { board(true); return true }; KeyEvent.KEYCODE_ENTER, KeyEvent.KEYCODE_NUMPAD_ENTER -> { end("done"); return true } }; return super.onKeyDown(c, e) }
        fun board(on: Boolean) { val m = getSystemService(Context.INPUT_METHOD_SERVICE) as InputMethodManager; if (on) m.showSoftInput(this, InputMethodManager.SHOW_FORCED) else m.hideSoftInputFromWindow(windowToken, 0) }
        override fun text() = text.toString(); override fun close() { if (over) return; over = true; board(false); if (field === this) field = null; ui.post { root.removeView(this); stage.requestFocus() } }
    }
    override fun edit(f: Field): Editor { val b = Box(f); field?.close(); field = b; val p = FrameLayout.LayoutParams((f.w * stage.k).toInt(), (f.h * stage.k).toInt()); p.leftMargin = (stage.dx + f.x * stage.k).toInt(); p.topMargin = (stage.dy + f.y * stage.k).toInt(); root.addView(b, p); b.requestFocus(); b.postDelayed({ if (field === b) b.board(true) }, 80); return b }
    fun typing() = field != null; fun write(t: String) { field?.setText(t) }; fun typed() { field?.f?.done?.invoke("done") }

    /* ---------- ό,τι ζητά η κοινή εφαρμογή ---------- */
    override fun bg(f: () -> Unit) { pool.execute { try { f() } catch (e: Throwable) { Crash.note(this, e, false) } } }
    override fun post(f: () -> Unit) { ui.post(f) }
    override fun later(ms: Long, f: () -> Unit): () -> Unit { val r = Runnable { f() }; ui.postDelayed(r, ms); return { ui.removeCallbacks(r) } }
    override fun uptime() = SystemClock.uptimeMillis()
    override fun asset(name: String) = try { assets.open(name).use { it.reader().readText() } } catch (e: Exception) { null }
    override fun redraw() { if (Looper.myLooper() == Looper.getMainLooper()) stage.postInvalidateOnAnimation() else ui.post { stage.postInvalidateOnAnimation() } }
    override fun engine(system: Boolean): Engine = if (system) SysEngine(this) else ExoEngine(this)
    override fun locale(): java.util.Locale = if (Build.VERSION.SDK_INT >= 24) resources.configuration.locales[0] else @Suppress("DEPRECATION") resources.configuration.locale
    override fun awake(on: Boolean) { if (on) window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON) else window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON) }
    override fun exit() { finish() }
    override fun log(s: String) { android.util.Log.i("Kyma", s) }
    override fun device(): List<Pair<String, String>> {
        val m = getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager; val i = ActivityManager.MemoryInfo(); m.getMemoryInfo(i); val out = arrayListOf("Device" to "${Build.MANUFACTURER} ${Build.MODEL} (${Build.DEVICE})", "Android" to "${Build.VERSION.RELEASE}, ${Build.SUPPORTED_ABIS.firstOrNull()}", "Memory" to "${nf(Math.round(i.totalMem / 1e8) / 10.0)} GB, ${m.largeMemoryClass} MB", "Screen" to rate.describe(), "Drawing time" to stage.pace(), "Video decoders" to decoders(), "Sound over HDMI" to Sound.describe(this)); Crash.last(this)?.let { out.add("Last crash" to it) }; return out
    }
    // Ποιες μορφές αποκωδικοποιεί η ίδια η συσκευή, χωρίς τον επεξεργαστή.
    private fun decoders(): String = codecs ?: try { val l = MediaCodecList(MediaCodecList.REGULAR_CODECS).codecInfos.filter { !it.isEncoder && !soft(it.name) }.flatMap { it.supportedTypes.toList() }.map { it.lowercase() }.toSet(); listOf("video/avc" to "H.264", "video/hevc" to "HEVC", "video/av01" to "AV1", "video/x-vnd.on2.vp9" to "VP9", "video/mpeg2" to "MPEG-2", "video/dolby-vision" to "Dolby Vision").filter { it.first in l }.joinToString(", ") { it.second }.ifEmpty { "–" } } catch (e: Exception) { "–" }.also { codecs = it }
    fun type(w: Int): Typeface = types.getOrPut(w) { val id = when (w) { 400 -> R.font.w400; 500 -> R.font.w500; 600 -> R.font.w600; 650 -> R.font.w650; else -> R.font.w700 }; if (Build.VERSION.SDK_INT >= 26) resources.getFont(id) else { val f = File(cacheDir, "w$w.ttf"); if (!f.exists()) resources.openRawResource(id).use { i -> f.outputStream().use { i.copyTo(it) } }; Typeface.createFromFile(f) } }
    companion object {
        @android.annotation.SuppressLint("StaticFieldLeak") var live: Main? = null; private var booted = false; private var waiting = false; private var codecs: String? = null; private val types = HashMap<Int, Typeface>(); private val n = AtomicInteger()
        private val pool = Executors.newFixedThreadPool(5) { r -> Thread({ android.os.Process.setThreadPriority(android.os.Process.THREAD_PRIORITY_BACKGROUND); r.run() }, "kyma-${n.incrementAndGet()}") }
        fun soft(name: String) = name.lowercase().let { it.startsWith("omx.google.") || it.startsWith("c2.android.") || it.contains(".sw.") || it.startsWith("ffmpeg") || it.startsWith("libffmpeg") }
    }
}
// Κρατά σε αρχείο το τελευταίο σφάλμα που έκλεισε την εφαρμογή, για να φαίνεται στη Διάγνωση.
object Crash {
    private fun file(c: Context) = File(c.filesDir, "crash.txt")
    fun watch(c: Context) { val a = c.applicationContext; val old = Thread.getDefaultUncaughtExceptionHandler(); if (old is H) return; Thread.setDefaultUncaughtExceptionHandler(H(a, old)) }
    private class H(val c: Context, val old: Thread.UncaughtExceptionHandler?) : Thread.UncaughtExceptionHandler { override fun uncaughtException(t: Thread, e: Throwable) { note(c, e, true); old?.uncaughtException(t, e) } }
    fun note(c: Context, e: Throwable, fatal: Boolean) { android.util.Log.e("Kyma", if (fatal) "crash" else "background", e); if (fatal) try { file(c).writeText("${App.VERSION} " + java.text.SimpleDateFormat("d/M HH:mm", java.util.Locale.ROOT).format(java.util.Date()) + "\n" + android.util.Log.getStackTraceString(e)) } catch (x: Exception) { } }
    fun last(c: Context): String? = try { val l = file(c).readLines(); l[0] + " " + l[1].take(90) + " " + (l.firstOrNull { it.contains("tv.kyma") }?.trim()?.take(70) ?: "") } catch (e: Exception) { null }
}
