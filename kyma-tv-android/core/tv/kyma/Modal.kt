package tv.kyma

// Παράθυρα, μενού, εισαγωγή κειμένου και μικρά μηνύματα.
class Opt(val t: String, val v: Any?, val sub: String = "", val icon: String = "", val on: Boolean = false, val danger: Boolean = false)
abstract class Box { val show = Anim(150f).also { it.to(1f) }; abstract fun draw(g: Pen); abstract fun key(k: String); open fun gone() {}; fun close() { if (Modal.stack.remove(this)) { gone(); Ui.host.redraw() } } }

object Modal {
    val stack = ArrayList<Box>(); val open get() = stack.isNotEmpty()
    fun key(k: String): Boolean { val m = stack.lastOrNull() ?: return false; m.key(k); Ui.host.redraw(); return true }
    fun push(b: Box) { stack.add(b); Ui.host.redraw() }
    fun closeAll() { for (b in stack.toList()) b.key("back"); stack.clear() }
    fun draw(g: Pen) { val b = stack.lastOrNull(); if (b != null) g.fade(b.show.v) { if (b !is Menu || !b.side) g.rect(0f, 0f, 1920f, 1080f, 0xB8000000.toInt()); g.spots?.clear(); b.draw(g) }; toasts(g) }

    /* ---------- μικρά μηνύματα ---------- */
    private class Toast(val t: String, val icon: String, val one: Boolean) { val a = Anim(200f).also { it.to(1f) } }
    private val notes = ArrayList<Toast>()
    fun toast(t: String, icon: String = "info", ms: Long = 3200, one: Boolean = false) { if (one) notes.removeAll { it.one }; val x = Toast(t, icon, one); notes.add(x); Ui.host.redraw(); Ui.host.later(ms) { x.a.to(0f); Ui.host.redraw(); Ui.host.later(260) { notes.remove(x); Ui.host.redraw() } } }
    private fun toasts(g: Pen) { var y = 1020f; for (x in notes.asReversed()) { val l = g.wrap(x.t, 26f, 600, 1180f, 3); val w = l.maxOf { g.width(it, 26f, 600) } + 64 + 50; val h = 40 + l.size * 35f; y -= h; g.fade(x.a.v) { val ty = y + 16 * (1 - x.a.v); g.rect(960 - w / 2, ty, w, h, C.tx, 6f); g.icon(x.icon, 960 - w / 2 + 32, ty + h / 2 - 16, 32f, C.ink); for ((i, s) in l.withIndex()) g.text(s, 960 - w / 2 + 82, ty + 20 + 35 * (i + .5f), 26f, C.ink, 600) }; y -= 12 } }
}
fun toast(t: String, icon: String = "info", ms: Long = 3200, one: Boolean = false) = Modal.toast(t, icon, ms, one)

// Μενού επιλογών. Με side ανοίγει δεξιά, πάνω από το βίντεο, χωρίς να το κρύβει.
class Menu(private val title: String, private val items: List<Opt>, private val sub: String, val side: Boolean, at: Int, private val done: (Any?) -> Unit) : Box() {
    private var n = items.indexOfFirst { it.on }.let { if (it >= 0) it else at }.coerceIn(0, maxOf(0, items.size - 1)); private val top = Anim(180f); private var first = true
    private fun rowH(g: Pen, o: Opt, w: Float) = if (o.sub.isEmpty()) maxOf(78f, 24 + 35f * g.wrap(o.t, 28f, 400, w, 2).size) else 24 + 35f * g.wrap(o.t, 28f, 400, w, 2).size + 31f
    private fun pick() { val o = items.getOrNull(n); close(); done(o?.v) }
    override fun key(k: String) { when (k) { "up" -> n = (n - 1 + items.size) % items.size; "down" -> n = (n + 1) % items.size; "enter" -> pick(); "back" -> { close(); done(null) }; "left" -> if (side) { close(); done(null) } } }
    override fun draw(g: Pen) {
        val w = if (side) 620f else 820f; val x = if (side) 1300f else 550f; val iw = w - 92; val tl = if (title.isEmpty()) emptyList() else g.wrap(title, 40f, 650, iw, 3); val sl = if (sub.isEmpty()) emptyList() else g.wrap(sub, 26f, 400, iw, 4); val hd = tl.size * 46f + (if (tl.isEmpty()) 0f else 14f) + sl.size * 35f + (if (sl.isEmpty()) 0f else 20f) + 8
        val hs = items.map { rowH(g, it, iw - 48 - (if (it.icon.isEmpty()) 0 else 54) - (if (it.on) 54 else 0)) }; val all = hs.sum(); val view = minOf(all, if (side) 800f else 620f); val h = 92 + hd + view; val y = if (side) 0f else (1080 - h) / 2
        if (side) { g.grad(1000f, 0f, 300f, 1080f, 0, 0xF2121114.toInt(), false); g.rect(1300f, 0f, 620f, 1080f, 0xF2121114.toInt()) } else g.rect(x, y, w, h, 0xFF1A181C.toInt(), 8f); var cy = y + if (side) 110f else 46f
        for (t in tl) { g.text(t, x + 46, cy + 23, 40f, C.tx, 650); cy += 46 }; if (tl.isNotEmpty()) cy += 14; for (t in sl) { g.text(t, x + 46, cy + 17, 26f, C.mu); cy += 35 }; if (sl.isNotEmpty()) cy += 20; cy += 8
        var at = 0f; for (i in 0 until n) at += hs[i]; top.to((at - view / 2 + hs[n] / 2).coerceIn(0f, maxOf(0f, all - view)), first); first = false
        g.clip(x, cy, w, view) { var ry = cy - top.v; for ((i, o) in items.withIndex()) { val rh = hs[i]; if (ry + rh > cy && ry < cy + view) { val foc = i == n; if (foc) g.rect(x + 46, ry, iw, rh, C.ac, 6f); val c = if (foc) C.w else C.tx; var tx = x + 70; if (o.icon.isNotEmpty()) { g.icon(o.icon, tx, ry + rh / 2 - 16, 32f, if (foc) C.w else C.mu); tx += 54 }; val l = g.wrap(o.t, 28f, 400, iw - 48 - (if (o.icon.isEmpty()) 0 else 54) - (if (o.on) 54 else 0), 2); var ty = ry + (rh - l.size * 35f - if (o.sub.isEmpty()) 0f else 31f) / 2; for (s in l) { g.text(s, tx, ty + 17.5f, 28f, c); ty += 35 }; if (o.sub.isNotEmpty()) g.text(o.sub, tx, ty + 15, 22f, if (foc) C.w else C.mu, max = iw - 48 - (if (o.icon.isEmpty()) 0 else 54) - (if (o.on) 54 else 0)); if (o.on) g.icon("check", x + 46 + iw - 56, ry + rh / 2 - 16, 32f, if (foc) C.w else C.ac); g.spot(x + 46, ry, iw, rh) { n = i; pick() } }; ry += rh } }
    }
}
fun menu(title: String, items: List<Opt?>, sub: String = "", side: Boolean = false, at: Int = 0, done: (Any?) -> Unit) = Modal.push(Menu(title, items.filterNotNull(), sub, side, at, done))
fun confirm(title: String, sub: String, yes: String, no: String = tx("Cancel"), done: () -> Unit) = menu(title, listOf(Opt(yes, true), Opt(no, false)), sub) { if (it == true) done() }

// Ένα πεδίο κειμένου με δύο κουμπιά. Το παράθυρο μένει ψηλά, για να χωρά από κάτω το πληκτρολόγιο της συσκευής.
class Ask(private val title: String, private val sub: String, private var value: String, private val hint: String, private val ok: String, private val secret: Boolean, private val web: Boolean, private val done: (String?) -> Unit) : Box() {
    private var at = 0; private var ed: Editor? = null; private var fx = 0f; private var fy = 0f
    private fun finish(v: String?) { stop(); close(); done(v?.trim()) }
    private fun stop() { ed?.let { value = it.text(); ed = null; it.close() } }
    private fun type() { at = 0; if (ed != null) return; ed = Ui.host.edit(Field(value, hint, secret, web, 446f, fy, 1028f, 86f, 34f, { value = it }) { how -> stop(); when (how) { "done", "down" -> at = 1; "back" -> at = 2 }; Ui.host.redraw() }) }
    override fun gone() { stop() }
    override fun key(k: String) { when (k) { "down" -> if (at == 0) at = 1; "up" -> if (at > 0) type(); "right" -> if (at == 1) at = 2; "left" -> if (at == 2) at = 1; "enter" -> if (at == 0) type() else finish(if (at == 1) value else null); "back" -> finish(null) } }
    override fun draw(g: Pen) {
        val x = 400f; var y = 110f; val sl = if (sub.isEmpty()) emptyList() else g.wrap(sub, 26f, 400, 1028f, 3); val h = 46 + 46 + 14 + sl.size * 35f + 14 + 86 + 30 + 72 + 46; g.rect(x, y, 1120f, h, 0xFF1A181C.toInt(), 8f); y += 46; g.text(title, x + 46, y + 23, 40f, C.tx, 650, 1028f); y += 60; for (s in sl) { g.text(s, x + 46, y + 17, 26f, C.mu); y += 35 }; y += 14
        val first = fy == 0f; fx = x + 46; fy = y; if (ed == null) { g.field(value, hint, secret, fx, fy, 1028f, 86f, 34f, at == 0); g.spot(fx, fy, 1028f, 86f) { type() } } else g.field("", "", false, fx, fy, 1028f, 86f, 34f, true); y += 116; val w = g.btn(fx, y, ok, foc = at == 1) { finish(value) }; g.btn(fx + w + 16, y, tx("Cancel"), foc = at == 2) { finish(null) }
        if (first) Ui.host.later(60) { if (Modal.stack.lastOrNull() === this) { type(); Ui.host.redraw() } }
    }
}
fun Pen.field(v: String, hint: String, secret: Boolean, x: Float, y: Float, w: Float, h: Float, size: Float, foc: Boolean) { rect(x, y, w, h, C.b, 6f); ring(x, y, w, h, if (foc) C.ac else C.p3, if (foc) 4f else 2f); val t = if (secret) "•".repeat(minOf(30, v.length)) else v; text(t.ifEmpty { hint }, x + 26, y + h / 2, size, if (t.isEmpty()) C.di else C.tx, 500, w - 52) }
fun ask(title: String, sub: String = "", value: String = "", hint: String = "", ok: String = tx("Save"), secret: Boolean = false, web: Boolean = false, done: (String?) -> Unit) = Modal.push(Ask(title, sub, value, hint, ok, secret, web, done))

/* ---------- παράθυρο εκπομπής ---------- */
fun canReplay(p: Show): Boolean { val c = Lib.byId[p.ch] ?: return false; return c.a > 0 && p.s < now && p.s > now - maxOf(24, c.a) * 3600.0 }
class ProgBox(private val p: Show, private val genre: String?, private val done: () -> Unit) : Box() {
    private val c = Lib.byId[p.ch]; private val acts = ArrayList<Triple<String, String, String>>(); private var n = 0
    init { val t = now; val live = p.s <= t && p.e > t; val re = canReplay(p); if (live) acts.add(Triple("live", tx("Watch now"), "play")); if (re) acts.add(Triple("replay", if (live) tx("From the start") else tx("Watch the program"), "replay")); if (p.s > t) { acts.add(Triple("bell", if (Reminders.has(p)) tx("Cancel reminder") else tx("Remind me"), "bell")); acts.add(Triple("chan", tx("Open the channel"), "live")) }; if (!live && p.s < t && !re) acts.add(Triple("chan", tx("Open the channel"), "live")) }
    private fun run() { val a = acts[n].first; close(); when (a) { "live", "chan" -> if (c != null) Play.live(c, genre); "replay" -> Play.archive(p); "bell" -> toast(if (Reminders.toggle(p)) tx("You will be reminded at {time}, while Kyma TV is open", "time" to hm(p.s)) else tx("Reminder canceled"), "bell") }; done() }
    override fun key(k: String) { when (k) { "left" -> n = maxOf(0, n - 1); "right" -> n = minOf(acts.size - 1, n + 1); "enter" -> run(); "back" -> { close(); done() } } }
    override fun draw(g: Pen) {
        val tl = g.wrap(p.t, 40f, 650, 1028f, 2); val dl = g.wrap(p.d.ifEmpty { tx("There is no description for this program.") }, 28f, 400, 1028f, 8); val h = 46 + 62 + 24 + tl.size * 46f + 14 + 35 + 24 + dl.size * 42f + 36 + 72 + 46; val x = 400f; var y = (1080 - h) / 2; g.rect(x, y, 1120f, h, 0xFF1A181C.toInt(), 8f); y += 46
        if (c != null) { g.logo(c, x + 46, y, 130f, 62f, true); g.text(c.n, x + 196, y + 31, 26f, C.mu, max = 860f) }; y += 86; for (s in tl) { g.text(s, x + 46, y + 23, 40f, C.tx, 650); y += 46 }; y += 14; val w = g.text(dayName(p.s) + ", " + span(p.s, p.e), x + 46, y + 17, 26f, C.mu); g.text(mins((p.e - p.s) / 60), x + 62 + w, y + 17, 26f, C.di); y += 59; for (s in dl) { g.text(s, x + 46, y + 21, 28f); y += 42 }; y += 36
        var bx = x + 46; for ((i, a) in acts.withIndex()) bx += g.btn(bx, y, a.second, a.third, i == n) { n = i; run() } + 16
    }
}
fun program(p: Show, genre: String? = null, done: () -> Unit = {}) = Modal.push(ProgBox(p, genre, done))

/* ---------- μενού ταινίας και σειράς ---------- */
fun itemMenu(it: Item, cont: String? = null, done: (String) -> Unit) {
    val t = it.type; val fav = Favs.has(t, it.id); val cat = Lib.cats[t]?.firstOrNull { c -> c.id == it.cat }
    menu(it.t, listOf(Opt(if (fav) tx("Remove from favorites") else tx("Add to favorites"), "fav", icon = if (fav) "staron" else "star"), if (cont != null) Opt(tx("Remove from “Continue watching”"), "cont", icon = "replay") else null, Opt(if (it.ser) tx("Hide series") else tx("Hide movie"), "hide", icon = "eyeoff", danger = true), if (cat != null) Opt(tx("Hide the whole category"), "cat", cat.t, "eyeoff", danger = true) else null), side = true) { v ->
        when (v) { "fav" -> { toast(if (Favs.toggle(t, it.id, it)) tx("Added to favorites") else tx("Removed from favorites"), "star"); done("fav") }; "cont" -> { Progress.drop(cont!!); done("cont") }; "hide" -> { Lib.hide(t, "items", listOf(it.id to it.t), true); toast(tx("{name} is now under Hidden, in Organize.", "name" to it.t), "eyeoff", 4200); done("hide") }
            "cat" -> confirm(tx("Hide the category “{name}”?", "name" to cat!!.t), tx("It will not appear anywhere. You will find it in Organize, under Hidden."), tx("Hide")) { Lib.hide(t, "cats", listOf(cat.id to cat.t), true); done("hide") } }
    }
}
