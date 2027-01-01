package tv.kyma

// Ταινίες και σειρές: κατηγορίες αριστερά, αφίσες δεξιά, φόρτωση όσο προχωράς.
val SORT = listOf("added" to "Newest first", "name" to "Alphabetical", "rating" to "Rating")
class Shelf(private val type: String) : Screen() {
    class Mem(var sort: String) { var cat = "*"; var i = 0 }
    private val m = App.shelf.getOrPut(type) { Mem(clean(Store.obj("shelf")[type]).ifEmpty { "added" }) }; private var col = 1; private var cats: List<Group> = emptyList(); private var list: Catalog? = null; private var msg = ""; private var busy = true
    private val g1 = VList(940f, 72f, mid = true); private val g2 = VList(912f, 384f, 18f, 6, 206f, 22f, 8f, peek = 90f); private val soon = Later(260); private val peek = Later(120); private val seen = HashMap<String, Cont?>()
    init { g2.focus = { m.i = it }; g2.end = { more() } }
    override fun show() { val s = Lib.source ?: return; Ui.work({ s.cats(type) }, { busy = false; msg = explain(it); Ui.host.redraw() }) { if (!dead && Lib.source === s) { Lib.cats[type] = it; menu(); open() } } }
    private fun menu() { val fav = Favs.items(type).size; cats = (if (fav > 0) listOf(Group("fav", tx("Favorites"))) else emptyList()) + Group("*", tx("All")) + Lib.visCats(type).map { Group(it.id, it.t) }; if (cats.none { it.id == m.cat }) { m.cat = "*"; m.i = 0 }; g1.set(cats.size, cats.indexOfFirst { it.id == m.cat }) }
    private fun open(keep: Boolean = true) {
        val at = if (keep) m.i else 0; m.i = at; val c = if (m.cat == "fav") Catalog(type, "*", fixed = Favs.items(type).filter { Lib.shown(it) }) else Catalog(type, m.cat, m.sort); list = c; g2.set(0); busy = true; msg = ""; Ui.host.redraw()
        c.more(maxOf(24, at + 12)) { if (!dead && list === c) { busy = false; msg = if (c.error != null && c.items.isEmpty()) explain(c.error!!) else if (c.items.isEmpty()) tx("There is nothing in this category.") else ""; g2.set(c.items.size, at); g2.active(on && col == 1); Ui.host.redraw() } }
    }
    private fun more() { val c = list ?: return; if (c.done || c.busy) return; c.more(18) { if (!dead && list === c) { g2.grow(c.items.size); Ui.host.redraw() } } }
    private fun col(c: Int) { val was = col; col = c; if (c == 1 && was == 0) { soon.stop(); cats.getOrNull(g1.i)?.let { if (it.id != m.cat) { m.cat = it.id; open(false) } } }; active(true) }
    override fun active(v: Boolean) { super.active(v); g1.active(v && col == 0); g2.active(v && col == 1) }
    override fun drop() { super.drop(); soon.stop(); peek.stop() }; override fun library() { if (cats.isNotEmpty()) { menu(); again() } }; override fun refresh() { if (cats.isNotEmpty()) menu(); if (m.cat == "fav") open() else again() }
    private fun again() { seen.clear(); list?.let { it.filter(); g2.set(it.items.size, m.i); if (it.items.size < 24) more() }; active(on) }
    override fun draw(g: Pen) {
        g1.draw(g, 24f, 100f, 370f, { i -> col = 0; g1.go(i); col(1) }) { i, x, y, w, f -> g.catRow(cats[i].t, -1, x, y, w, 72f, cats[i].id == m.cat, f) }; val t = if (type == "vod") tx("Movies") else tx("Series"); val head = cats.firstOrNull { it.id == m.cat }?.let { if (it.id == "*") t else it.t } ?: t; var x = 424f; x += g.text(head, x, 66f, 38f, C.tx, 650, 560f)
        val c = list; val n = c?.let { if (it.total < 0) 0 else if (it.done) it.items.size else maxOf(it.total, it.items.size) } ?: 0; if (n > 0) x += 20 + g.text(if (type == "vod") txn(n, "{n} movie", "{n} movies") else txn(n, "{n} series|one", "{n} series|many"), x + 20, 70f, 26f, C.mu); x += 40
        if (m.cat != "fav") { val s = tx(SORT.first { it.first == m.sort }.second); val f = on && col == 2; val w = g.width(s, 26f, 600) + 98; if (f) g.rect(x, 34f, w, 58f, C.ac, 6f) else g.ring(x, 34f, w, 58f, C.p3); g.icon("sort", x + 24, 47f, 32f, if (f) C.w else C.tx); g.text(s, x + 74, 63f, 26f, if (f) C.w else C.tx, 600); g.spot(x, 34f, w, 58f) { sort() }; x += w + 20 }; g.find(x, 34f, g.findW(), on && col == 3) { find() }
        if (c != null) { val still = g2.still; g2.draw(g, 416f, 128f, 1390f, { i -> col = 1; active(true); g2.go(i); key("enter") }) { i, px, py, w, f -> val it = c.items[i]; if (f) g.ring(px - 5, py - 5, w + 10, 319f, C.tx, 5f, 10f); g.poster(it.img, it.t, px, py, w, 309f, still); if (it.r > 0) { val r = "%.1f".format(java.util.Locale.ROOT, it.r); val rw = g.width(r, 21f, 650) + 24; g.rect(px + w - rw, py, rw, 38f, 0xBF000000.toInt()); g.text(r, px + w - 12, py + 19, 21f, C.tx, 650, align = 2) }; val p = seen.getOrPut(it.id) { Progress.get(it.type + ":" + it.id) }; if (p != null && p.pos > 0) g.bar(px, py + 304, w, p.pos / maxOf(1.0, p.dur)); g.text(it.t, px, py + 335, 23f, if (f) C.tx else C.mu, 650, w); g.text(it.y, px, py + 363, 21f, C.di) } }
        if (busy) g.say(tx("Loading"), 436f, 200f, true) else if (msg.isNotEmpty()) g.say(msg, 436f, 200f)
    }
    private fun find() = App.go("search", Search.Ask(true, type)); private fun sort() = menu(tx("Sort by"), SORT.map { Opt(tx(it.second), it.first, on = it.first == m.sort) }) { if (it != null && it != m.sort) { m.sort = it as String; Store.set("shelf", Store.obj("shelf") + (type to it)); col = 1; open(false); active(true) } }
    override fun key(k: String): Boolean {
        if (col >= 2) { when (k) { "down" -> col(1); "enter" -> if (col == 2) sort() else find(); "left" -> if (col == 3 && m.cat != "fav") { col = 2 } else col(1); "right" -> col = 3; "back" -> return false }; return true }
        if (col == 0) { when (k) { "up", "down" -> { g1.move(k); peek.go { val c = cats.getOrNull(g1.i); if (col == 0 && c != null && c.id != m.cat) { m.cat = c.id; soon.go { open(false) }; Ui.host.redraw() } } }; "right", "enter" -> col(1); "hold", "menu" -> catMenu(); "chup", "chdown" -> g1.page(if (k == "chup") -1 else 1); else -> return false }; return true }
        when (k) { "up" -> { if (!g2.move(k)) { col = if (m.cat == "fav") 3 else 2; active(true) }; return true }; "down", "right" -> { g2.move(k); return true }; "left" -> { if (!g2.move(k)) col(0); return true }; "chup", "chdown" -> { g2.page(if (k == "chup") -1 else 1); return true } }
        val x = list?.items?.getOrNull(g2.i) ?: return false; when (k) { "enter", "info", "play", "playpause" -> App.go("detail", x to null); "hold", "menu" -> itemMenu(x) { if (it == "fav") { menu(); if (m.cat == "fav") open() } }; else -> return false }; return true
    }
    private fun catMenu() { val c = cats.getOrNull(g1.i) ?: return; if (c.id == "*" || c.id == "fav") return; menu(c.t, listOf(Opt(tx("Move in the list"), 2, icon = "move"), Opt(tx("Hide category"), 1, icon = "eyeoff", danger = true), Opt(tx("Cancel"), 0)), side = true) { if (it == 2) App.go("tidy", Tidy.Go(type, cat = c.id)) else if (it == 1) { val was = m.cat; Lib.hide(type, "cats", listOf(c.id to c.t), true); if (was == c.id || m.cat != was) open(false) } } }
}

/* ---------- σελίδα ταινίας ή σειράς ---------- */
class Detail(private val it: Item, private var cont: Cont?) : Screen() {
    private var z = 0; private var b = 0; private var sn = 0; private var ss: List<Season>? = null; private var vers: List<Item> = emptyList(); private var acts: List<Triple<String, String, String>> = emptyList(); private var msg = ""; private var busy = false; private val g1 = VList(404f, 76f, 6f); private val seen = HashMap<Int, Cont?>()
    override fun show() {
        buttons(); val s = Lib.source ?: return; val i = it; Ui.work({ Lib.cats[i.type] ?: s.cats(i.type) }) { c -> if (Lib.source === s) { Lib.cats[i.type] = c; Ui.work({ Lib.titleVersions(i) }) { if (!dead && it.isNotEmpty()) { vers = it; buttons(); Ui.host.redraw() } } } }
        if (i.ser) load() else if (!i.full) Ui.work({ s.details(i) }) { Ui.host.redraw() }
    }
    private fun load() { val s = Lib.source ?: return; busy = true; Ui.work({ s.seasons(it) }, { busy = false; msg = explain(it); Ui.host.redraw() }) { l -> busy = false; if (dead) return@work; if (l.isEmpty()) { msg = tx("The provider gave no episodes for this series."); Ui.host.redraw(); return@work }; ss = l; val x = last(); if (x != null) l.indexOfFirst { it.s == x.s }.let { i -> if (i >= 0) sn = i }; season(sn, x?.ep ?: 0); buttons(); Ui.host.redraw() } }
    private fun last(): Cont? = cont?.takeIf { it.ep > 0 } ?: Progress.recent().firstOrNull { x -> x.it.id == it.id && x.it.type == it.type && x.ep > 0 }
    private fun season(i: Int, ep: Int = 0) { sn = i; seen.clear(); val l = ss!![i].eps; g1.set(l.size, maxOf(0, l.indexOfFirst { it.n == ep })); g1.active(on && z == 2) }
    private fun buttons() {
        val a = ArrayList<Triple<String, String, String>>(); if (it.ser) { val l = last(); if (ss != null) { if (l != null && !l.done) a.add(Triple("cont", tx("Continue episode {n}", "n" to l.ep), "play")) else if (l != null) a.add(Triple("nextup", tx("Next episode"), "play")) else a.add(Triple("first", tx("Start from episode 1"), "play")) } } else { val p = Progress.get(Progress.key(it)); if (p != null && p.pos > 0) { a.add(Triple("cont", tx("Continue from {time}", "time" to dur(p.pos)), "play")); a.add(Triple("zero", tx("From the start"), "replay")) } else a.add(Triple("zero", tx("Watch"), "play")) }
        if (vers.isNotEmpty()) a.add(Triple("vers", tx("Resolution: {name}", "name" to label(it.t).first), "settings")); val f = Favs.has(it.type, it.id); a.add(Triple("fav", if (f) tx("In favorites") else tx("Favorite"), if (f) "staron" else "star")); a.add(Triple("hide", tx("Hide"), "eyeoff")); acts = a; b = b.coerceIn(0, a.size - 1)
    }
    override fun active(v: Boolean) { super.active(v); g1.active(v && z == 2) }; override fun refresh() { cont = null; seen.clear(); buttons() }; override fun library() { buttons() }
    private fun zone(n: Int) { z = n; active(true) }
    override fun draw(g: Pen) {
        val s = it.ser; if (it.img.isNotEmpty()) { g.fade(.15f) { g.pic(it.img, -App.RAIL, 0f, 1920f, 1080f, 2) }; g.grad(-App.RAIL, 300f, 1920f, 780f, 0, C.b, true) }; val pw = if (s) 300f else 420f; g.poster(it.img, it.t, 60f, 130f, pw, pw * 1.5f); val x = if (s) 430f else 550f; val w = 1726 - x; var y = if (s) 110f else 130f
        y += g.para(it.t, x, y, if (s) 54f else 64f, 1.08f, w, 2, C.tx, 700) + 18; var mx = x; for (m in listOf(it.y, it.g, if (it.dur > 0 && !s) mins(it.dur.toDouble()) else "", if (it.r > 0) "IMDb " + "%.1f".format(java.util.Locale.ROOT, it.r) else "", it.tech)) if (m.isNotEmpty()) mx += g.text(m, mx, y + 18, 26f, max = maxOf(1f, x + w - mx)) + 28; if (mx > x) y += 35
        y += if (s) 16 else 24; y += g.para(it.d.ifEmpty { tx("There is no description.") }, x, y, 28f, 1.45f, 1040f, if (s) 2 else 6) + if (s) 10 else 24; for ((a, v) in listOf(tx("Director") to it.dir, tx("Cast") to it.act)) if (v.isNotEmpty()) { val aw = g.text(a, x, y + 18, 26f, C.di); g.text(v, x + aw + 12, y + 18, 26f, C.mu, max = w - aw - 12); y += 41 }
        y += if (s) 20 else 34; var bx = x; for ((i, a) in acts.withIndex()) bx += g.btn(bx, y, a.second, a.third, on && z == 0 && i == b, a.first in setOf("fav", "hide", "vers")) { z = 0; b = i; act(a.first) } + 16; y += 72; if (!s) return; val l = ss; if (l == null) { g.say(if (busy) tx("Loading episodes") else msg, x + 20, y + 90, busy); return }; y += 30
        if (l.size > 1) { val from = maxOf(0, minOf(sn - 3, l.size - 7)); var tx = x; for (i in from until minOf(l.size, from + 7)) { val t = g.cut(l[i].n, 27f, 400, 260f); tx += g.tab(tx, y, t, "", i == sn, on && z == 1 && i == sn) { season(i); zone(1) } + 8; if (tx > x + w) break }; y += 78 }
        val eps = l[sn].eps; g1.h = minOf(486f, 1040 - y); run { g1.draw(g, x, y, w, { i -> zone(2); g1.go(i); key("enter") }) { i, ex, ey, ew, f -> val e = eps[i]; val p = seen.getOrPut(i) { Progress.get(Progress.key(it, e, l[sn].s)) }; g.rect(ex, ey, ew, 76f, if (f) C.ac else 0xBF201E23.toInt(), 4f); g.text("${e.n}", ex + 24, ey + 38, 26f, if (f) C.w else C.mu); var r = ex + ew - 24; if (p != null && p.done) { g.icon("check", r - 32, ey + 22, 32f, if (f) C.w else C.ok); r -= 46 } else if (p != null && p.pos > 0) { r -= g.text(dur(p.pos), r, ey + 38, 22f, if (f) C.w else C.mu, align = 2) + 14; g.bar(ex, ey + 71, ew, p.pos / maxOf(1.0, p.dur), on = if (f) C.w else C.ac) }; g.text(e.t, ex + 90, ey + 38, 26f, if (f) C.w else C.tx, max = r - ex - 90) } }
    }
    private fun play(s: Season, e: Ep, at: Double) = Play.vod(it, e, s, ss, at)
    private fun act(a: String) {
        when (a) {
            "fav" -> { toast(if (Favs.toggle(it.type, it.id, it)) tx("Added to favorites") else tx("Removed from favorites"), "star"); buttons() }; "hide" -> itemMenu(it) { r -> if (r == "hide") App.back() else buttons() }; "vers" -> menu(tx("Resolution and version"), vers.map { v -> Opt(label(v.t).first, v, v.t, on = v.id == it.id) }) { x -> if (x is Item && x.id != it.id) App.swap(x) }
            else -> { if (!it.ser) { Play.vod(it, start = if (a == "cont") Progress.get(Progress.key(it))?.pos ?: 0.0 else 0.0); return }; val l = ss ?: return; if (a == "first") { l[sn].eps.firstOrNull()?.let { play(l[sn], it, 0.0) }; return }; val x = last() ?: return; val s = l.firstOrNull { it.s == x.s } ?: l[sn]; val i = s.eps.indexOfFirst { it.n == x.ep }; if (a == "cont") { s.eps.getOrNull(maxOf(0, i))?.let { play(s, it, x.pos) }; return }; val n = s.eps.getOrNull(i + 1); val s2 = l.getOrNull(l.indexOf(s) + 1); if (n != null) play(s, n, 0.0) else if (s2 != null && s2.eps.isNotEmpty()) play(s2, s2.eps[0], 0.0) else toast(tx("There are no more episodes")) }
        }
    }
    override fun key(k: String): Boolean {
        val many = (ss?.size ?: 0) > 1
        if (z == 0) { when (k) { "left" -> { if (b == 0) return false; b-- }; "right" -> b = minOf(acts.size - 1, b + 1); "down" -> if (ss != null) zone(if (many) 1 else 2); "enter", "play", "playpause" -> act(acts[if (k == "enter") b else 0].first); "hold", "menu" -> act("hide"); "up" -> {}; else -> return false }; return true }
        if (z == 1) { when (k) { "up" -> zone(0); "down", "enter" -> zone(2); "left" -> { if (sn == 0) return false; season(sn - 1) }; "right" -> if (sn < ss!!.size - 1) season(sn + 1); else -> return false }; return true }
        when (k) { "up" -> if (!g1.move(k)) zone(if (many) 1 else 0); "down" -> g1.move(k); "chup", "chdown" -> g1.page(if (k == "chup") -1 else 1); "enter", "play", "playpause" -> { val s = ss!![sn]; val e = s.eps.getOrNull(g1.i) ?: return true; val p = Progress.get(Progress.key(it, e, s.s)); play(s, e, if (p != null && !p.done) p.pos else 0.0) }; "right" -> {}; else -> return false }; return true
    }
}
