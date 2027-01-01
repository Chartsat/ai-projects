package tv.kyma

// Ζωγραφική. Όλες οι οθόνες σχεδιάζονται σε έναν καμβά 1920×1080 και η συσκευή τον φέρνει στα μέτρα της.
// Τα κείμενα δίνονται με το κέντρο της γραμμής τους, όχι με τη βάση των γραμμάτων.
interface Back {
    fun rect(x: Float, y: Float, w: Float, h: Float, r: Float, c: Int)
    fun ring(x: Float, y: Float, w: Float, h: Float, r: Float, t: Float, c: Int)
    fun grad(x: Float, y: Float, w: Float, h: Float, a: Int, b: Int, down: Boolean)
    fun text(s: String, x: Float, base: Float, size: Float, weight: Int, c: Int)
    fun width(s: String, size: Float, weight: Int): Float
    // Εικόνα από διεύθυνση. Επιστρέφει αν ζωγραφίστηκε. mode: 0 ολόκληρη, 1 γεμίζει, 2 γεμίζει το πλάτος από ψηλά, 3 ολόκληρη και αριστερά.
    fun pic(url: String, x: Float, y: Float, w: Float, h: Float, mode: Int, r: Float, alpha: Float, load: Boolean): Boolean
    fun shape(s: Shape, x: Float, y: Float, k: Float, stroke: Float, c: Int)
    fun arc(x: Float, y: Float, r: Float, t: Float, from: Float, sweep: Float, c: Int)
    fun clip(x: Float, y: Float, w: Float, h: Float)
    fun unclip()
}
object C {
    var ac = 0xFFE6297F.toInt(); const val p1 = 0xFF141316.toInt(); const val p2 = 0xFF201E23.toInt(); const val p3 = 0xFF2D2A32.toInt(); const val tx = 0xFFF6F4F8.toInt(); const val mu = 0xFFABA6B3.toInt(); const val di = 0xFF77727F.toInt(); const val ok = 0xFF6CCB8E.toInt(); const val w = 0xFFFFFFFF.toInt(); const val b = 0xFF000000.toInt(); const val ink = 0xFF141316.toInt(); const val w9 = 0xE6FFFFFF.toInt()
    fun a(c: Int, k: Float) = (c and 0xFFFFFF) or ((((c ushr 24) * k).toInt().coerceIn(0, 255)) shl 24)
}
val ACCENTS = linkedMapOf("fuchsia" to ("Fuchsia" to 0xFFE6297F.toInt()), "coral" to ("Coral" to 0xFFE8503A.toInt()), "violet" to ("Violet" to 0xFF8B5CF0.toInt()), "sea" to ("Sea blue" to 0xFF1683D8.toInt()), "pine" to ("Pine green" to 0xFF1B9A6B.toInt()))
fun accent() { C.ac = (ACCENTS[Settings.s("accent")] ?: ACCENTS["fuchsia"]!!).second }

/* ---------- σχήματα από SVG ---------- */
class Shape(val ops: ByteArray, val p: FloatArray, val fill: Boolean) { var native: Any? = null }
private class ShapeMaker { val ops = ArrayList<Byte>(); val p = ArrayList<Float>(); fun m(x: Float, y: Float) { ops.add(0); p.add(x); p.add(y) }; fun l(x: Float, y: Float) { ops.add(1); p.add(x); p.add(y) }; fun c(a: Float, b: Float, c: Float, d: Float, x: Float, y: Float) { ops.add(2); for (v in floatArrayOf(a, b, c, d, x, y)) p.add(v) }; fun z() { ops.add(3) }; fun done(fill: Boolean) = Shape(ops.toByteArray(), p.toFloatArray(), fill) }
private val TOKEN = Regex("[a-zA-Z]|-?(?:\\d+\\.?\\d*|\\.\\d+)")
fun shape(d: String, fill: Boolean = false): Shape {
    val t = TOKEN.findAll(d).map { it.value }.toList(); var i = 0; val o = ShapeMaker(); var x = 0f; var y = 0f; var sx = 0f; var sy = 0f; var cx = 0f; var cy = 0f; var cmd = ' '; fun n() = t[i++].toFloat()
    while (i < t.size) {
        if (t[i][0].isLetter()) cmd = t[i++][0]; val r = cmd.isLowerCase(); val bx = if (r) x else 0f; val by = if (r) y else 0f
        when (cmd.uppercaseChar()) {
            'M' -> { x = bx + n(); y = by + n(); sx = x; sy = y; o.m(x, y); cmd = if (r) 'l' else 'L' }; 'L' -> { x = bx + n(); y = by + n(); o.l(x, y) }; 'H' -> { x = bx + n(); o.l(x, y) }; 'V' -> { y = by + n(); o.l(x, y) }
            'C' -> { val a = bx + n(); val b = by + n(); cx = bx + n(); cy = by + n(); x = bx + n(); y = by + n(); o.c(a, b, cx, cy, x, y); cx = 2 * x - cx; cy = 2 * y - cy; continue }
            'S' -> { val a = cx; val b = cy; cx = bx + n(); cy = by + n(); x = bx + n(); y = by + n(); o.c(a, b, cx, cy, x, y); cx = 2 * x - cx; cy = 2 * y - cy; continue }
            'A' -> { val rx = n(); val ry = n(); n(); val large = n() > 0; val sweep = n() > 0; val ex = bx + n(); val ey = by + n(); arc(o, x, y, rx, ry, large, sweep, ex, ey); x = ex; y = ey }
            'Z' -> { o.z(); x = sx; y = sy }; else -> i++
        }; cx = x; cy = y
    }; return o.done(fill)
}
private fun arc(o: ShapeMaker, x1: Float, y1: Float, r0: Float, r1: Float, large: Boolean, sweep: Boolean, x2: Float, y2: Float) {
    val dx = (x1 - x2) / 2.0; val dy = (y1 - y2) / 2.0; var rx = r0.toDouble(); var ry = r1.toDouble(); val l = dx * dx / (rx * rx) + dy * dy / (ry * ry); if (l > 1) { rx *= Math.sqrt(l); ry *= Math.sqrt(l) }; val q = Math.sqrt(maxOf(0.0, (rx * rx * ry * ry - rx * rx * dy * dy - ry * ry * dx * dx) / (rx * rx * dy * dy + ry * ry * dx * dx))) * if (large == sweep) -1 else 1
    val cx = q * rx * dy / ry; val cy = -q * ry * dx / rx; val mx = cx + (x1 + x2) / 2; val my = cy + (y1 + y2) / 2; val a1 = Math.atan2((dy - cy) / ry, (dx - cx) / rx); var da = Math.atan2((-dy - cy) / ry, (-dx - cx) / rx) - a1; if (sweep && da < 0) da += 2 * Math.PI; if (!sweep && da > 0) da -= 2 * Math.PI
    val n = Math.ceil(Math.abs(da) / (Math.PI / 2)).toInt().coerceAtLeast(1); val d = da / n; val k = 4.0 / 3 * Math.tan(d / 4); var a = a1
    repeat(n) { val b = a + d; o.c((mx + rx * (Math.cos(a) - k * Math.sin(a))).toFloat(), (my + ry * (Math.sin(a) + k * Math.cos(a))).toFloat(), (mx + rx * (Math.cos(b) + k * Math.sin(b))).toFloat(), (my + ry * (Math.sin(b) - k * Math.cos(b))).toFloat(), (mx + rx * Math.cos(b)).toFloat(), (my + ry * Math.sin(b)).toFloat()); a = b }
}
private fun box(x: Float, y: Float, w: Float, h: Float, r: Float) = "M${x + r} ${y}h${w - 2 * r}a$r $r 0 0 1 $r ${r}v${h - 2 * r}a$r $r 0 0 1 ${-r} ${r}h${-(w - 2 * r)}a$r $r 0 0 1 ${-r} ${-r}v${-(h - 2 * r)}a$r $r 0 0 1 $r ${-r}z"
private fun ball(x: Float, y: Float, r: Float) = "M${x - r} ${y}a$r $r 0 1 0 ${2 * r} 0a$r $r 0 1 0 ${-2 * r} 0z"
private val ICONS: Map<String, List<String>> = mapOf(
    "home" to listOf("M4 11.5 12 4l8 7.5", "M6 10v10h12V10"), "live" to listOf(box(3f, 5f, 18f, 12f, 1.5f), "M8 21h8"), "guide" to listOf("M4 6h10M4 12h16M4 18h7M17 6h3M14 18h6"),
    "movie" to listOf(box(3f, 5f, 18f, 14f, 1.5f), "M7.5 5v14M16.5 5v14M3 9.7h4.5M3 14.3h4.5M16.5 9.7H21M16.5 14.3H21"), "series" to listOf(box(3f, 8f, 18f, 12f, 1.5f), "M6 5h12M8.5 2.5h7"), "search" to listOf(ball(10.5f, 10.5f, 6.5f), "M15.5 15.5l5 5"),
    "tidy" to listOf("M4 7h9M4 12h6M4 17h9", "M16 9l5 6M21 9l-5 6"), "settings" to listOf("M4 7h7M16 7h4M4 17h4M13 17h7", ball(13.5f, 7f, 2.5f), ball(10.5f, 17f, 2.5f)), "play" to listOf("!M7 4.5v15l12-7.5z"), "pause" to listOf("!M7 5h3.6v14H7zM13.4 5H17v14h-3.6z"),
    "replay" to listOf("M5 12a7 7 0 1 0 2.2-5.1", "M4 4v4.5h4.5"), "star" to listOf("M12 3.5l2.6 5.4 5.9 .8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z"), "staron" to listOf("!M12 3.5l2.6 5.4 5.9 .8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z"),
    "bell" to listOf("M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15z", "M10 20.5h4"), "eye" to listOf("M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z", ball(12f, 12f, 3f)), "eyeoff" to listOf("M4.5 8.5C3.2 10.2 2.5 12 2.5 12S6 18.5 12 18.5c1.5 0 2.9-.4 4-1M9 5.9A9 9 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5s-.8 1.5-2.3 3.1", "M4 3l16.5 18"),
    "down" to listOf("M6 9.5l6 6 6-6"), "up" to listOf("M6 14.5l6-6 6 6"), "right" to listOf("M9.5 6l6 6-6 6"), "left" to listOf("M14.5 6l-6 6 6 6"), "filter" to listOf("M4 6h16M7 12h10M10 18h4"), "check" to listOf("M5 12.5l4.5 4.5L19 7"), "info" to listOf(ball(12f, 12f, 8.5f), "M12 11v5.5M12 7.5v.2"),
    "list" to listOf("M8 6h12M8 12h12M8 18h12M4 6h.1M4 12h.1M4 18h.1"), "subs" to listOf(box(3f, 5f, 18f, 14f, 2f), "M6.5 14.5h6M15 14.5h2.5M6.5 11h3M12 11h5.5"), "move" to listOf("M12 3.5v17M8 7.5l4-4 4 4M8 16.5l4 4 4-4"), "sort" to listOf("M4 7h10M4 12h7M4 17h4M18 5.5v13M14.5 15l3.5 3.5 3.5-3.5"),
    "sound" to listOf("M4 9.5v5h3.5L12 19V5L7.5 9.5z", "M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"), "next" to listOf("!M6 5v14l9-7z", "M18 5v14"))
private val icons = HashMap<String, List<Shape>>()
private val MARK by lazy { listOf(shape("M4 22 C16 4 28 4 40 18 S64 34 76 18 S90 8 92 10"), shape("M4 42 C16 24 28 24 40 38 S64 54 76 38 S90 28 92 30"), shape("M4 60 C16 44 28 44 40 56")) }

// Κομμένα και τυλιγμένα κείμενα: η μέτρηση γίνεται μία φορά για κάθε κείμενο.
private class Cache<V>(private val max: Int) : LinkedHashMap<String, V>(256, .75f, true) { override fun removeEldestEntry(e: MutableMap.MutableEntry<String, V>?) = size > max }
class Pen(val b: Back) {
    var ox = 0f; var oy = 0f; var al = 1f; var spots: ArrayList<Spot>? = null
    class Spot(val x: Float, val y: Float, val w: Float, val h: Float, val f: () -> Unit)
    private fun c(c: Int) = if (al >= 1f) c else C.a(c, al)
    fun rect(x: Float, y: Float, w: Float, h: Float, c: Int, r: Float = 0f) { if (w > 0 && h > 0) b.rect(x + ox, y + oy, w, h, r, c(c)) }
    fun ring(x: Float, y: Float, w: Float, h: Float, c: Int, t: Float = 2f, r: Float = 6f) = b.ring(x + ox, y + oy, w, h, r, t, c(c))
    fun grad(x: Float, y: Float, w: Float, h: Float, a: Int, z: Int, down: Boolean) = b.grad(x + ox, y + oy, w, h, c(a), c(z), down)
    fun width(s: String, size: Float, wt: Int = 400): Float { val k = "$wt|$size|$s"; return widths.getOrPut(k) { b.width(s, size, wt) } }
    fun cut(s: String, size: Float, wt: Int, max: Float): String {
        if (s.isEmpty() || max <= 0) return ""; if (width(s, size, wt) <= max) return s
        return cuts.getOrPut("$wt|$size|$max|$s") { var lo = 0; var hi = s.length; val e = b.width("…", size, wt); while (lo < hi) { val m = (lo + hi + 1) / 2; if (b.width(s.substring(0, m), size, wt) + e <= max) lo = m else hi = m - 1 }; s.substring(0, lo).trimEnd() + "…" }
    }
    // align: 0 αριστερά, 1 κέντρο, 2 δεξιά. Επιστρέφει το πλάτος που έπιασε.
    fun text(s: String, x: Float, cy: Float, size: Float, c: Int = C.tx, wt: Int = 400, max: Float = 0f, align: Int = 0): Float { val t = if (max > 0) cut(s, size, wt, max) else s; if (t.isEmpty()) return 0f; val w = width(t, size, wt); b.text(t, x + ox - if (align == 1) w / 2 else if (align == 2) w else 0f, cy + oy + size * .35f, size, wt, c(c)); return w }
    fun wrap(s: String, size: Float, wt: Int, max: Float, lines: Int): List<String> = wraps.getOrPut("$wt|$size|$max|$lines|$s") {
        val out = ArrayList<String>(); var cur = ""; val w = s.split(" "); var i = 0
        while (i < w.size) { val t = if (cur.isEmpty()) w[i] else "$cur ${w[i]}"; if (b.width(t, size, wt) <= max || cur.isEmpty()) { cur = t; i++ } else { if (out.size == lines - 1) { cur = cur + " " + w.subList(i, minOf(w.size, i + 12)).joinToString(" "); break }; out.add(cur); cur = "" } }
        if (cur.isNotEmpty()) out.add(cut(cur, size, wt, max)); out }
    // Παράγραφος. y: η κορυφή της. Επιστρέφει το ύψος της.
    fun para(s: String, x: Float, y: Float, size: Float, lh: Float, max: Float, lines: Int, c: Int = C.tx, wt: Int = 400): Float { val l = wrap(s, size, wt, max, lines); for ((i, t) in l.withIndex()) text(t, x, y + size * lh * (i + .5f), size, c, wt); return l.size * size * lh }
    fun pic(u: String, x: Float, y: Float, w: Float, h: Float, mode: Int, r: Float = 0f, load: Boolean = true): Boolean = if (u.isEmpty()) false else if (u.startsWith("demo:")) Art.draw(this, u, x, y, w, h, mode, r) else b.pic(u, x + ox, y + oy, w, h, mode, r, al, load)
    fun icon(n: String, x: Float, y: Float, s: Float, c: Int = C.tx) { val l = icons.getOrPut(n) { (ICONS[n] ?: emptyList()).map { shape(it.removePrefix("!"), it[0] == '!') } }; for (p in l) b.shape(p, x + ox, y + oy, s / 24f, 1.9f, c(c)) }
    fun mark(x: Float, y: Float, w: Float) { for ((i, p) in MARK.withIndex()) b.shape(p, x + ox, y + oy, w / 96f, 7f, c(if (i == 2) C.ac else C.tx)) }
    fun draw(p: Shape, x: Float, y: Float, k: Float, stroke: Float, c: Int) = b.shape(p, x + ox, y + oy, k, stroke, c(c))
    fun spin(x: Float, y: Float, d: Float, t: Float = d / 7, base: Int = C.p3) { b.arc(x + ox + d / 2, y + oy + d / 2, (d - t) / 2, t, 0f, 360f, c(base)); b.arc(x + ox + d / 2, y + oy + d / 2, (d - t) / 2, t, (Motion.time % 900).toFloat() / 900f * 360f, 90f, c(C.ac)); Motion.busy = true }
    fun bar(x: Float, y: Float, w: Float, p: Double, h: Float = 5f, base: Int = 0x33FFFFFF, on: Int = C.ac) { rect(x, y, w, h, base); rect(x, y, w * p.coerceIn(0.0, 1.0).toFloat(), h, on) }
    inline fun clip(x: Float, y: Float, w: Float, h: Float, f: () -> Unit) { b.clip(x + ox, y + oy, w, h); f(); b.unclip() }
    inline fun at(dx: Float, dy: Float, f: () -> Unit) { ox += dx; oy += dy; f(); ox -= dx; oy -= dy }
    inline fun fade(a: Float, f: () -> Unit) { if (a <= 0.01f) return; val o = al; al = o * a; f(); al = o }
    // Σημεία που δέχονται άγγιγμα ή ποντίκι. Μαζεύονται μόνο τη στιγμή που κάποιος πατά.
    inline fun spot(x: Float, y: Float, w: Float, h: Float, crossinline f: () -> Unit) { spots?.add(Spot(x + ox, y + oy, w, h) { f() }) }
    companion object { private val widths = Cache<Float>(4000); private val cuts = Cache<String>(1200); private val wraps = Cache<List<String>>(300); fun forget() { widths.clear(); cuts.clear(); wraps.clear() } }
}

/* ---------- κίνηση ---------- */
object Motion { var time = 0.0; var busy = false }
class Anim(private val ms: Float = 200f) {
    private var a = 0f; private var b = 0f; private var t0 = 0.0; val target get() = b
    val v: Float get() { if (a == b) return b; val p = (Motion.time - t0).toFloat() / ms; if (p >= 1f) { a = b; return b }; Motion.busy = true; val q = 1 - maxOf(0f, p); return a + (b - a) * (1 - q * q * q) }
    fun to(x: Float, jump: Boolean = false) { if (jump) { a = x; b = x; return }; if (x == b) return; a = v; b = x; t0 = Motion.time; if (a != b) Ui.host.redraw() }
}
