package tv.kyma

// Ο player της συσκευής, όπως τον βλέπει η κοινή εφαρμογή.
class Stream(val url: String, val live: Boolean, val start: Double = 0.0, val ua: String = "", val audioLang: String = "auto", val subLang: String = "off", val quality: Int = 0, val maxH: Int = 0, val aspect: String = "auto", val buffer: Int = 2000, val length: Double = 0.0, val title: String = "")
class Info(val w: Int = 0, val h: Int = 0, val fps: Float = 0f, val vc: String = "", val ac: String = "", val ch: Int = 0, val hdr: String = "", val hw: Boolean = true, val hz: Float = 0f)
class Track(val i: String, val lang: String, val note: String = "", val ch: Int = 0, val on: Boolean = false, val title: String = "", val forced: Boolean = false, val sdh: Boolean = false, val com: Boolean = false, val ok: Boolean = true)
class Tracks(val audio: List<Track> = emptyList(), val text: List<Track> = emptyList())
class Level(val w: Int, val h: Int, val bw: Int) { val id get() = if (h > 0) h else bw; val name get() = if (h == 0) nf(Math.round(bw / 1e5) / 10.0) + " Mbps" else if (w >= 7000) "8K" else if (w >= 3200) "4K" else "${h}p" }
class PlayError(val kind: String, val detail: String = "", val http: Int = 0, val text: String = "", val fatal: Boolean = false)
interface Listener { fun state(s: String); fun buffer(on: Boolean); fun error(e: PlayError); fun end(); fun info(i: Info); fun time() }
interface Engine {
    val name: String; val state: String; val pos: Double; val length: Double
    fun listen(l: Listener?)
    fun open(s: Stream); fun play(); fun pause(); fun seek(sec: Double); fun stop()
    fun aspect(m: String); fun subSize(m: String); fun lift(px: Float)
    fun tracks(): Tracks; fun select(text: Boolean, id: String?): Boolean
    fun levels(): List<Level>; fun level(id: Int)
    fun report(): List<Pair<String, String>> = emptyList()
}
fun quality(w: Int, h: Int) = if (h == 0) "" else if (w >= 7000) "8K" else if (w >= 3200) "4K" else if (w >= 1800 || h >= 1000) "1080p" else if (w >= 1200) "720p" else "${h}p"

// Καρέ ανά δευτερόλεπτο από τις στιγμές (σε εκατομμυριοστά) μερικών καρέ στη σειρά.
fun frameRate(t: LongArray): Float {
    val d = t.toList().zipWithNext { x, y -> y - x }.sorted(); val m = d[d.size / 2]; val near = d.filter { Math.abs(it - m) < m / 4 }; if (near.isEmpty() || m <= 0) return 0f; val r = (1e6 * near.size / near.sum()).toFloat()
    // Τα MKV στρογγυλεύουν στο χιλιοστό, και τότε το 24 από το 23,976 δεν ξεχωρίζει. Οι ταινίες είναι σχεδόν πάντα 23,976.
    val rough = t.all { it % 1000 == 0L }; val known = if (rough) listOf(23.976f, 25f, 29.97f, 48f, 50f, 59.94f) else listOf(23.976f, 24f, 25f, 29.97f, 30f, 48f, 50f, 59.94f, 60f); val best = known.minByOrNull { Math.abs(it - r) }!!; return if (Math.abs(best - r) < best * .004f) best else r
}
// Το καλύτερο Hz για τόσα καρέ: ακέραιο πολλαπλάσιο, όσο πιο ακριβές γίνεται, έως 60 αν υπάρχει.
fun pickRate(fps: Float, rates: List<Float>, now: Float): Int {
    var best = -1; var score = 1e9f; for ((i, r) in rates.withIndex()) { val n = Math.round(r / fps); if (n < 1) continue; val off = Math.abs(r / fps - n) / n; if (off > .0025f) continue; val s = off * 1000 + (if (r > 61f) 2f else 0f) + (if (r < 47f && fps > 24.5f) 1f else 0f) + (if (n > 1 && fps < 24.5f) .6f else 0f) + if (Math.abs(r - now) < .005f) -.3f else 0f; if (s < score) { score = s; best = i } }; return best
}

/* ---------- ονόματα για ήχο και υπότιτλους ---------- */
private val LETTERS = Regex("[^\\p{L}]+"); private var langWords: Map<String, String>? = null; private val CODES = listOf("el", "en", "de", "es", "fr", "it", "pt", "tr", "nl", "pl", "ro", "bg", "sq", "sr", "hr", "bs", "sl", "mk", "hu", "cs", "sk", "sv", "no", "da", "fi", "is", "et", "lv", "lt", "ru", "uk", "ar", "he", "fa", "hi", "zh", "ja", "ko", "vi", "th", "id", "ms", "ca", "eu", "gl")
private fun langWords(): Map<String, String> = langWords ?: HashMap<String, String>().also { m -> for (c in CODES) for (l in listOf("en", c, "el")) { val w = fold(java.util.Locale(c).getDisplayLanguage(java.util.Locale(l))); if (w.length > 3 && w !in m) m[w] = c }; m["ελληνικοι"] = "el"; m["αγγλικοι"] = "en"; langWords = m }
// Γλώσσα από τον τίτλο, όταν το αρχείο δεν τη δηλώνει σωστά: «Greek», «Ελληνικοί», «ENG forced».
fun nameLang(name: String): String { val t = LETTERS.replace(fold(name), " ").trim(); if (t.isEmpty()) return ""; val w = langWords(); t.split(" ").firstOrNull { it in w }?.let { return w[it]!! }; if (t.length !in 2..3) return ""; val c = langCode(t); return if (c in CODES) c else "" }
fun trackName(t: Track, i: Int, what: String): String = listOf(langName(t.lang).ifEmpty { "$what ${i + 1}" }, if (t.forced) tx("foreign parts only") else "", if (t.sdh) "SDH" else "", if (t.com) tx("commentary") else "", if (t.note.isEmpty()) "" else t.note + (if (t.ch == 6) " 5.1" else if (t.ch == 8) " 7.1" else "") + if (!t.ok) " (" + tx("not supported") + ")" else "").filter { it.isNotEmpty() }.joinToString(", ")
private val DULL = Regex("^(sdh|cc|forced|full|subs?|subtitles?|srt|ass|pgs|stereo|surround|audio|\\d|..|...)$"); private val LD = Regex("[^\\p{L}\\d]+")
private fun trackTitle(t: Track): String { if (t.title.isEmpty()) return ""; val w = langWords(); return if (LD.replace(fold(t.title), " ").split(" ").any { it.isNotEmpty() && it !in w && !DULL.matches(it) }) t.title.take(60) else "" }
// Δύο ίδια ονόματα στη σειρά δεν ξεχωρίζουν: παίρνουν αριθμό.
fun trackItems(l: List<Track>, what: String): List<Opt> { val names = l.mapIndexed { i, t -> trackName(t, i, what) }; val total = names.groupingBy { it }.eachCount(); val n = HashMap<String, Int>(); return l.mapIndexed { i, t -> val a = names[i]; n[a] = (n[a] ?: 0) + 1; Opt(if (total[a]!! > 1) "$a (${n[a]})" else a, t.i, trackTitle(t), on = t.on) } }
