package tv.kyma

// Κομμάτια που μοιράζονται όλες οι οθόνες: κουμπιά, λίστες, λογότυπα, κάρτες.
fun Pen.btn(x: Float, y: Float, t: String, icon: String = "", foc: Boolean = false, ghost: Boolean = false, h: Float = 72f, size: Float = 27f, pad: Float = 34f, set: Boolean = false, f: () -> Unit = {}): Float {
    val iw = if (icon.isEmpty()) 0f else size * 1.25f + 14f; val w = pad * 2 + iw + width(t, size, 600); if (foc) rect(x, y, w, h, C.ac, 6f) else if (ghost) ring(x, y, w, h, if (set) C.ac else C.p3) else rect(x, y, w, h, C.p3, 6f)
    val c = if (foc) C.w else C.tx; if (icon.isNotEmpty()) icon(icon, x + pad, y + (h - size * 1.25f) / 2, size * 1.25f, c); text(t, x + pad + iw, y + h / 2, size, c, 600); spot(x, y, w, h) { f() }; return w
}
fun Pen.find(x: Float, y: Float, w: Float, foc: Boolean, f: () -> Unit) { if (foc) rect(x, y, w, 58f, C.ac, 29f) else ring(x, y, w, 58f, C.p3, 2f, 29f); val c = if (foc) C.w else C.mu; icon("search", x + 24, y + 13, 31f, c); text(tx("Search"), x + 72, y + 29, 25f, c); spot(x, y, w, 58f) { f() } }
fun Pen.findW() = 72 + 24 + width(tx("Search"), 25f)
fun Pen.tab(x: Float, y: Float, t: String, n: String = "", sel: Boolean, foc: Boolean, size: Float = 27f, pad: Float = 28f, bg: Int = C.p2, icon: String = "", f: () -> Unit = {}): Float { val iw = if (icon.isEmpty()) 0f else size * 1.25f + 14f; val w = pad * 2 + iw + width(t, size) + if (n.isEmpty()) 0f else 12 + width(n, 22f); if (foc) rect(x, y, w, 62f, C.ac, 6f) else if (sel) rect(x, y, w, 62f, bg, 6f); val c = if (foc) C.w else if (sel) C.tx else C.mu; if (icon.isNotEmpty()) icon(icon, x + pad, y + 14, size * 1.25f, c); text(t, x + pad + iw, y + 31, size, c); if (n.isNotEmpty()) text(n, x + w - pad, y + 32, 22f, if (foc) C.w else C.di, align = 2); spot(x, y, w, 62f) { f() }; return w }
// Πλήκτρο και τι κάνει, για τις μικρές οδηγίες στο κάτω μέρος. Επιστρέφει το πλάτος.
fun Pen.hint(x: Float, cy: Float, key: String, t: String, icons: List<String> = emptyList()): Float { val kw = 24 + (if (icons.isEmpty()) width(key, 20f, 600) else icons.size * 22f); rect(x, cy - 19, kw, 38f, C.p3, 4f); if (icons.isEmpty()) text(key, x + 12, cy, 20f, C.tx, 600) else icons.forEachIndexed { i, n -> icon(n, x + 12 + i * 22, cy - 11, 22f, C.tx) }; return kw + 10 + text(t, x + kw + 10, cy, 22f, C.mu) }
fun Pen.say(t: String, x: Float, y: Float, spin: Boolean = false, max: Float = 1000f) { var a = x; if (spin) { spin(x, y - 14, 28f); a += 44 }; para(t, a, y - 20, 30f, 1.35f, max, 4, C.mu) }
private val LANDS = Regex("^[A-Z]{2,3}[:| ]+"); private val short = HashMap<String, String>()
fun Pen.logo(c: Channel, x: Float, y: Float, w: Float, h: Float, left: Boolean = false, load: Boolean = true, size: Float = 20f) {
    if (c.logo.isNotEmpty() && pic(c.logo, x, y, w, h, if (left) 3 else 0, 0f, load)) return; if (c.logo.isNotEmpty() && !Pics.failed(c.logo)) return
    val t = short.getOrPut(c.n) { if (short.size > 4000) short.clear(); LANDS.replaceFirst(c.n, "").take(14) }; val l = wrap(t, size, 700, w, 2); for ((i, s) in l.withIndex()) text(s, if (left) x else x + w / 2, y + h / 2 + (i - (l.size - 1) / 2f) * size * 1.1f, size, C.mu, 700, align = if (left) 0 else 1)
}
// Ποιες εικόνες δεν φορτώνονται, για να φαίνεται το όνομα στη θέση τους.
object Pics { private val bad = java.util.Collections.newSetFromMap(java.util.concurrent.ConcurrentHashMap<String, Boolean>()); fun fail(u: String) { if (bad.size > 5000) bad.clear(); bad.add(u) }; fun failed(u: String) = u in bad; fun retry() = bad.clear() }
fun Pen.poster(img: String, t: String, x: Float, y: Float, w: Float, h: Float, load: Boolean = true) { val u = thumb(img); if (u.isEmpty() || !pic(u, x, y, w, h, 1, 6f, load)) { rect(x, y, w, h, C.p2, 6f); val l = wrap(t, 26f, 650, w - 36, 5); for ((i, s) in l.withIndex()) text(s, x + 18, y + h - 18 - 30 * (l.size - i - .5f), 26f, C.mu, 650) } }
fun Pen.times(x: Float, y: Float, w: Float, p: Show) { val a = hm(p.s); val b = hm(p.e); val l = width(a, 24f, 650); val r = width(b, 24f, 650); text(a, x, y, 24f, C.mu, 650); bar(x + l + 18, y - 2.5f, w - l - r - 36, (now - p.s) / (p.e - p.s)); text(b, x + w - r, y, 24f, C.mu, 650) }

// Λίστα ή πλέγμα που ζωγραφίζει μόνο όσα φαίνονται, όσες χιλιάδες κι αν είναι.
class VList(var h: Float, val itemH: Float, val gap: Float = 4f, val cols: Int = 1, val itemW: Float = 0f, val gapX: Float = 0f, val pad: Float = 0f, val mid: Boolean = false, val peek: Float = 0f) {
    var n = 0; private set; var i = 0; private set; var on = false; var focus: (Int) -> Unit = {}; var end: () -> Unit = {}; private val top = Anim(200f); private val rowH get() = itemH + gap; private val rows get() = (n + cols - 1) / cols; val still get() = Math.abs(top.v - top.target) < itemH * 2
    fun set(n: Int, i: Int = this.i) { this.n = n; this.i = i.coerceIn(0, maxOf(0, n - 1)); scroll(true) }
    fun grow(n: Int) { this.n = n; scroll(false) }
    fun active(a: Boolean) { on = a; if (a && n > 0) focus(i) }
    fun go(i: Int) { if (n == 0) return; this.i = i.coerceIn(0, n - 1); scroll(false); focus(this.i); if (n - this.i <= cols * 3) end() }
    fun move(k: String): Boolean { var j = i; when (k) { "up" -> { if (i - cols < 0) return false; j -= cols }; "down" -> { if (i / cols >= rows - 1) { end(); return false }; j = minOf(n - 1, i + cols) }; "left" -> { if (i % cols == 0) return false; j-- }; "right" -> { if (i % cols == cols - 1 || i >= n - 1) return false; j++ }; else -> return false }; go(j); return true }
    fun page(d: Int) = go(i + d * maxOf(1, (h / rowH).toInt() - 1) * cols)
    private fun scroll(jump: Boolean) { val y = i / cols * rowH; val max = maxOf(0f, rows * rowH - gap + pad * 2 - h); var t = top.target; if (mid) t = y - ((h / rowH - 1) / 2).toInt() * rowH else if (y < t) t = y else if (y + itemH + pad * 2 > t + h) t = y + itemH + pad * 2 - h + if (i / cols < rows - 1) peek else 0f; top.to(t.coerceIn(0f, max), jump) }
    inline fun draw(g: Pen, x: Float, y: Float, w: Float, crossinline tap: (Int) -> Unit, item: (Int, Float, Float, Float, Boolean) -> Unit) = g.clip(x, y, w, h) { val t = at(); val a = maxOf(0, ((t - pad) / (itemH + gap)).toInt()) * cols; val b = minOf(n, (((t + h) / (itemH + gap)).toInt() + 1) * cols); for (k in a until b) { val ix = x + pad + if (itemW > 0) k % cols * (itemW + gapX) else 0f; val iy = y + pad + k / cols * (itemH + gap) - t; val iw = if (itemW > 0) itemW else w - 14; item(k, ix, iy, iw, on && k == i); g.spot(ix, iy, iw, itemH) { tap(k) } }; track(g, x + w - 4, y, t) }
    fun at() = top.v
    fun track(g: Pen, x: Float, y: Float, t: Float) { val all = rows * rowH; if (all <= h + rowH) return; val bh = maxOf(40f, h * h / all); val max = maxOf(1f, all - gap + pad * 2 - h); g.rect(x, y + t / max * (h - bh), 4f, bh, C.p3, 2f) }
}
// Γραμμή κατηγορίας, κοινή σε κανάλια, ταινίες και λίστα πάνω από το βίντεο.
fun Pen.catRow(t: String, n: Int, x: Float, y: Float, w: Float, h: Float, sel: Boolean, foc: Boolean) { if (foc) rect(x, y, w, h, C.ac, 6f) else if (sel) rect(x, y, w, h, C.p1, 6f); val c = if (foc) C.w else if (sel) C.tx else C.mu; var r = 0f; if (n >= 0) r = text("$n", x + w - 20, y + h / 2, 22f, if (foc) C.w else C.di, align = 2) + 14; text(t, x + 20, y + h / 2, 27f, c, max = w - 40 - r) }
fun Pen.chanRow(c: Channel, x: Float, y: Float, w: Float, h: Float, cur: Boolean, sel: Boolean, foc: Boolean, nw: Float = 74f, lw: Float = 124f, lh: Float = 66f, load: Boolean = true) {
    if (foc) rect(x, y, w, h, C.ac, 6f) else if (cur) rect(x, y, w, h, C.p1, 6f); text("${Lib.num(c)}", x + nw, y + h / 2, 24f, if (foc) C.w else C.di, align = 2); logo(c, x + nw + 20, y + (h - lh) / 2, lw, lh, load = load); val a = x + nw + lw + 40; val tw = w - (a - x) - 24; val e = Epg.at(c.id); val p = e.cur; val cy = y + h / 2
    val fav = Favs.has("itv", c.id); val nmW = text(c.n, a, cy - if (p != null) 21 else if (e.next != null) 15 else 0, 28f, if (foc) C.w else if (sel) C.ac else C.tx, 650, tw - if (fav) 36 else 0); if (fav) icon("staron", a + nmW + 10, cy - (if (p != null) 21 else if (e.next != null) 15 else 0) - 13, 26f, if (foc) C.w else C.ac)
    val t = p?.t ?: e.next?.let { hm(it.s) + " " + it.t } ?: ""; if (t.isNotEmpty()) text(t, a, cy + if (p != null) 12 else 19, 23f, if (foc) C.w else C.mu, max = tw); if (p != null) bar(a, cy + 33, tw, (now - p.s) / (p.e - p.s), 4f, if (foc) 0x4D000000 else 0x33FFFFFF, if (foc) C.w else C.ac)
}

/* ---------- εικόνες του δείγματος ---------- */
object Art {
    private val PAL = arrayOf(intArrayOf(0xFF0B2A3C.toInt(), 0xFFE8A33D.toInt(), 0xFFF4E3C1.toInt()), intArrayOf(0xFF2B0F2E.toInt(), 0xFFF05D5E.toInt(), 0xFFF9D9C2.toInt()), intArrayOf(0xFF102A1E.toInt(), 0xFF8FC93A.toInt(), 0xFFF2F5DE.toInt()), intArrayOf(0xFF1A1B41.toInt(), 0xFF6290C8.toInt(), 0xFFF1F7ED.toInt()), intArrayOf(0xFF3A1410.toInt(), 0xFFE4572E.toInt(), 0xFFFFE0B5.toInt()), intArrayOf(0xFF08262B.toInt(), 0xFF2EC4B6.toInt(), 0xFFE0FBFC.toInt()), intArrayOf(0xFF261C15.toInt(), 0xFFC9A227.toInt(), 0xFFF5EFE0.toInt()), intArrayOf(0xFF1F1135.toInt(), 0xFFB388EB.toInt(), 0xFFF7E1FF.toInt()))
    fun draw(g: Pen, u: String, x: Float, y: Float, w: Float, h: Float, mode: Int, r: Float): Boolean {
        val p = u.split(":", limit = 4); val i = p[2].toInt(); val t = p[3]; val c = PAL[i % PAL.size]
        if (p[1] == "logo") { val k = minOf(w / 240, h / 136); val s = minOf(64f, 390f / t.length) * k; val a = x + if (mode == 3) 0f else (w - 240 * k) / 2; val cx = if (mode == 3) a else a + 120 * k; g.text(t, cx, y + h / 2, s, if (i % 3 != 0) c[2] else c[1], 700, align = if (mode == 3) 0 else 1); if (i % 2 == 1) g.rect(if (mode == 3) a else a + 20 * k, y + h / 2 + s * .75f, minOf(200 * k, g.width(t, s, 700)), 6 * k, c[1]); return true }
        // Αφίσα: ένας μεγάλος κύκλος, λόφοι σε στρώσεις και ο τίτλος.
        val ph = if (mode == 2) w * 1.5f else h; val top = if (mode == 2) y - w * .24f else y
        g.clip(x, y, w, h) { g.rect(x, y, w, h, c[0]); val d = w * (.32f + (i * 37 % 30) / 100f); val sx = x + w * ((i * 53 % 60) / 100f); val sy = top + ph * (.12f + (i * 29 % 20) / 100f); g.rect(sx, sy, d, d, c[1], d / 2); for (n in 0..2) { val hw = w * (1.1f + n * .2f); val hx = x + w * ((i * (17 + n * 11) % 70) / 100f - .5f); val hy = top + ph * (.42f + n * .1f); g.rect(hx, hy, hw, hw, mix(c[0], c[1], .55f - n * .2f), hw / 2) }; g.grad(x, top + ph * .5f, w, ph * .36f, C.a(c[0], 0f), c[0], true); g.rect(x, top + ph * .86f, w, ph * .2f, c[0])
            if (mode != 2) { val fs = w * .115f; val l = g.wrap(t, fs, 700, w * .86f, 3); for ((n, s) in l.withIndex()) g.text(s, x + w * .075f, top + ph * .955f - fs * 1.1f * (l.size - 1 - n) - fs * .35f, fs, c[2], 700) } }; return true
    }
    private fun mix(a: Int, b: Int, k: Float): Int { var o = 0xFF000000.toInt(); for (s in intArrayOf(16, 8, 0)) { val p = (a shr s) and 255; val q = (b shr s) and 255; o = o or ((p + (q - p) * k).toInt() shl s) }; return o }
}
