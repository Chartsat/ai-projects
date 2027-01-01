package tv.kyma

// Αρχική: αναζήτηση, ό,τι παίζει τώρα εκεί που το άφησες, γρήγορες ενέργειες και σειρές με περιεχόμενο.
class Row(val k: String, val t: String = "", val l: List<Any> = emptyList(), val w: Float = 0f, val h: Float = 0f, n: Int = -1) { val n = if (n >= 0) n else l.size; var c = 0; val x = Anim(220f) }
private object New { var vod: List<Item> = emptyList(); var series: List<Item> = emptyList(); var of: Source? = null }
open class Home : Screen() {
    protected var rows: List<Row> = emptyList(); protected var r = 1; private val y = Anim(240f); private var hero = 0; private var slides: List<Any> = emptyList(); private val soon = Later(400); private val settle = Later(80); private var still = true
    init { Lib.source?.let { if (New.of !== it) { New.of = it; New.vod = emptyList(); New.series = emptyList() } } }
    override fun show() { load(); build() }
    override fun drop() { super.drop(); soon.stop(); settle.stop() }
    protected open fun load() {
        val s = Lib.source ?: return; if (New.vod.isNotEmpty() || New.series.isNotEmpty()) return
        fun grab(t: String, then: () -> Unit) { Ui.work({ s.cats(t) }, { then() }) { cs -> if (Lib.source !== s) return@work; Lib.cats[t] = Lib.cats[t] ?: cs; val c = Catalog(t, "*"); c.more(14) { if (Lib.source === s && New.of === s) { val l = c.items.take(18); if (t == "vod") { New.vod = l; describe(s, l) } else New.series = l; if (!dead) build() }; then() } } }
        grab("vod") { grab("series") {} }
    }
    private fun describe(s: Source, l: List<Item>) { for (i in l.filter { it.img.isNotEmpty() }.take(4)) Ui.work({ s.details(i) }) { Ui.host.redraw() } }
    override fun epg() { if (!soon.busy) soon.go { build() } }
    override fun refresh() = build(); override fun tick() = build()
    override fun library() { New.vod = New.vod.filter { Lib.shown(it) }; New.series = New.series.filter { Lib.shown(it) }; build() }
    private fun slides(): List<Any> { val last = Lib.byId[clean(Store.obj("last")["ch"])]; val ch = last?.takeIf { it.id !in Lib.hid("itv", "items") } ?: Lib.vis("fav").firstOrNull() ?: Lib.vis().firstOrNull(); return listOfNotNull<Any>(ch) + New.vod.filter { it.img.isNotEmpty() }.take(4) }
    protected open fun build() {
        if (dead) return; val cw = Progress.recent(); val fv = Lib.vis("fav"); val rc = Recent.list().filter { it !in fv }; slides = slides(); hero = hero.coerceIn(0, maxOf(0, slides.size - 1))
        val l = arrayListOf(Row("top", n = 1), Row("hero", n = if (slides.getOrNull(hero) is Item) 2 else 1, h = 560f), Row("quick", n = 4, h = 150f))
        if (cw.isNotEmpty()) l.add(Row("cont", tx("Continue watching"), cw, 400f, 340f)); if (fv.isNotEmpty()) l.add(Row("chan", tx("On now in your favorites"), fv.take(20), 400f, 330f)); if (rc.isNotEmpty()) l.add(Row("chan", tx("Recent channels"), rc.take(12), 400f, 330f)); if (New.vod.isNotEmpty()) l.add(Row("post", tx("New movies"), New.vod, 232f, 505f)); if (New.series.isNotEmpty()) l.add(Row("post", tx("New series"), New.series, 232f, 505f))
        take(l); Epg.need((fv + rc).take(12).map { it.id })
    }
    // Οι σειρές που υπήρχαν κρατούν τη θέση τους.
    protected fun take(l: List<Row>) { for (n in l) rows.firstOrNull { it.k == n.k && it.t == n.t }?.let { o -> n.c = o.c.coerceIn(0, maxOf(0, n.n - 1)); n.x.to(off(n), true) }; rows = l; r = r.coerceIn(0, maxOf(0, l.size - 1)); move(true); Ui.host.redraw() }
    protected open val head get() = 3 to 690f
    private fun off(r: Row): Float { if (r.w == 0f) return 0f; val vis = (1700 / (r.w + 28)).toInt(); return maxOf(0, minOf(r.n - vis, r.c - vis / 2)) * (r.w + 28) }
    private fun top(i: Int): Float { val (from, h) = head; return if (i < from) 0f else h + rows.subList(from, i).sumOf { it.h.toDouble() }.toFloat() }
    protected fun move(jump: Boolean = false) { y.to(top(r), jump); rows.getOrNull(r)?.let { it.x.to(off(it), jump) }; if (!jump) { still = false; settle.go { still = true; Ui.host.redraw() } } }
    override fun draw(g: Pen) { val t = y.v; var at = if (head.first == 3) 0f else 0f; for ((i, row) in rows.withIndex()) { val h = row.h; if (at + h + 40 > t && at - 40 < t + 1080) g.at(0f, at - t) { section(g, row, i, on && !App.rail && i == r) }; at += h; if (i == head.first - 1) at = head.second } }
    protected open fun section(g: Pen, r: Row, i: Int, foc: Boolean) {
        when (r.k) {
            "top" -> g.at(0f, 0f) { }; "hero" -> { hero(g, r, i, foc); g.find(40f, 24f, 460f, on && this.r == 0 && rows[0].k == "top") { press(0, 0) } }
            "quick" -> { val w = (1716 - 60f) / 4; for ((n, q) in listOf("Guide" to "guide", "Channels" to "live", "Movies" to "movie", "Series" to "series").withIndex()) { val x = 40 + n * (w + 20); val f = foc && r.c == n; g.rect(x, 28f, w, 92f, if (f) C.ac else C.p1, 6f); g.text(tx(q.first), x + 30, 74f, 30f, if (f) C.w else C.tx, 600); g.icon(q.second, x + w - 68, 55f, 38f, if (f) C.w else C.mu); g.spot(x, 28f, w, 92f) { press(i, n) } } }
            else -> { g.text(r.t, 40f, 42f, 30f, C.tx, 650); val off = r.x.v; for ((n, x) in r.l.withIndex()) { val cx = 40 + n * (r.w + 28) - off; if (cx + r.w < -App.RAIL || cx > 1816) continue; card(g, r, x, cx, 79f, foc && r.c == n); g.spot(cx, 79f, r.w, r.h - 90) { press(i, n) } } }
        }
    }
    private fun press(i: Int, n: Int) { r = i; rows[i].c = n; move(); key("enter") }
    protected open fun card(g: Pen, r: Row, x: Any, cx: Float, y: Float, foc: Boolean) {
        when (x) {
            is Channel -> { val p = Epg.at(x.id).cur; if (foc) g.ring(cx - 5, y - 5, 410f, 175f, C.tx, 5f, 10f); g.rect(cx, y, 400f, 160f, if (foc) C.p3 else C.p1, 6f); g.logo(x, cx + 90, y + 28, 220f, 104f, load = still, size = 26f); g.bar(cx, y + 160, 400f, if (p == null) 0.0 else (now - p.s) / (p.e - p.s)); g.text(p?.t ?: x.n, cx, y + 196, 26f, C.tx, 650, 400f); if (p != null) g.text(span(p.s, p.e), cx, y + 229, 22f, C.mu) }
            is Cont -> { val it = x.it; if (foc) g.ring(cx - 5, y - 5, 410f, 175f, C.tx, 5f, 10f); g.rect(cx, y, 400f, 160f, C.p1, 6f); if (it.img.isNotEmpty()) g.pic(thumb(it.img), cx, y, 400f, 160f, 2, 0f, still); g.bar(cx, y + 160, 400f, if (x.done) 1.0 else maxOf(.02, x.pos / maxOf(1.0, x.dur))); g.text(it.t, cx, y + 196, 26f, C.tx, 650, 400f); g.text(if (x.ep > 0) (if (x.s > 0) tx("Season {s}, episode {n}", "s" to x.s, "n" to x.ep) else tx("Episode {n}", "n" to x.ep)) else if (x.dur > 0) tx("{time} left", "time" to mins(maxOf(1.0, (x.dur - x.pos) / 60))) else "", cx, y + 229, 22f, C.mu, max = 400f) }
            is Item -> { if (foc) g.ring(cx - 5, y - 5, 242f, 358f, C.tx, 5f, 10f); g.poster(x.img, x.t, cx, y, 232f, 348f, still); g.para(x.t, cx, y + 360, 24f, 1.2f, 232f, 2, if (foc) C.tx else C.mu, 650) }
        }
    }
    private fun hero(g: Pen, r: Row, i: Int, foc: Boolean) {
        val s = slides.getOrNull(hero) ?: return; var y = 96f
        if (s is Channel) {
            val a = Epg.at(s.id); val p = a.cur; g.logo(s, 40f, y, 170f, 76f, true, size = 26f); y += 100; y += g.para(p?.t ?: s.n, 40f, y, 68f, 1.06f, 900f, 2, C.tx, 700) + 20; if (p != null) { g.times(40f, y + 17, 560f, p); y += 52 }
            y += g.para(if (p != null) p.d.ifEmpty { a.next?.let { tx("Next, at {time}: {name}", "time" to hm(it.s), "name" to it.t) } ?: "" } else tx("Open the channel"), 40f, y, 27f, 1.35f, 780f, 2, C.mu) + 30; g.btn(40f, y, tx("Watch now"), "play", foc) { press(i, 0) }; tide(g, s.id)
        } else if (s is Item) {
            g.pic(s.img, 716f, 0f, 1100f, 560f, 2); g.grad(716f, 0f, 320f, 560f, C.b, 0x80000000.toInt(), false); g.grad(1036f, 0f, 300f, 560f, 0x80000000.toInt(), 0, false); g.grad(716f, 336f, 1100f, 224f, 0, C.b, true); y += g.para(s.t, 40f, y, 68f, 1.06f, 900f, 2, C.tx, 700) + 20
            var x = 40f; for (m in listOf(s.y, s.g.split(',', '/').take(2).joinToString(",").trim(), if (s.dur > 0) mins(s.dur.toDouble()) else "")) if (m.isNotEmpty()) x += g.text(m, x, y + 18, 27f) + 28; if (x > 40) y += 54; y += g.para(s.d, 40f, y, 27f, 1.35f, 780f, 2, C.mu) + 30; val w = g.btn(40f, y, tx("Watch now"), "play", foc && r.c == 0) { press(i, 0) }; g.btn(56 + w, y, tx("Details"), "", foc && r.c == 1, true) { press(i, 1) }
        }; if (slides.size > 1) for (n in slides.indices) g.rect(40f + n * 36, 545f, 26f, 5f, if (n == hero) C.tx else C.p3)
    }
    // Το πρόγραμμα των επόμενων ωρών του καναλιού: το ύψος κάθε εκπομπής είναι η διάρκειά της.
    private fun tide(g: Pen, id: String) { val t = now; val end = t + 6 * 3600; val l = Epg.between(id, t, end).take(7); if (l.isEmpty()) return; val k = l.map { maxOf(.6, (minOf(it.e, end) - maxOf(it.s, t)) / 1800) }; val sum = k.sum(); var y = 150f; val tw = if (hours12) 126f else 78f; for ((i, p) in l.withIndex()) { val h = maxOf(40f, (360 * k[i] / sum).toFloat()); g.rect(1116f, y, 5f, h, if (i == 0) C.ac else C.p3); val c = if (i == 0) C.tx else C.mu; g.text(if (i == 0) tx("Now") else hm(p.s), 1147f, y + 19, 25f, c, 650); g.text(p.t, 1147 + tw + 22, y + 19, 25f, c, max = 609 - tw - 22); y += h } }
    override fun key(k: String): Boolean {
        val w = rows.getOrNull(r) ?: return false
        when (k) {
            "up" -> { if (r > 0) { r--; move() }; return true }; "down" -> { if (r < rows.size - 1) { r++; move() }; return true }
            "left" -> { if (w.c > 0) { w.c--; move(); return true }; if (w.k == "hero" && hero > 0) { hero--; build(); rows[r].c = rows[r].n - 1; return true }; return false }; "right" -> { if (w.c < w.n - 1) { w.c++; move() } else if (w.k == "hero" && hero < slides.size - 1) { hero++; build(); rows[r].c = 0 }; return true }
            "enter", "play", "playpause" -> { open(w, w.l.getOrNull(w.c)); return true }
            "hold", "menu" -> { when (val x = w.l.getOrNull(w.c)) { is Channel -> Play.channelMenu(x) { build() }; is Cont -> itemMenu(x.it, x.k) { build() }; is Item -> itemMenu(x) { build() } }; return true }
        }; return false
    }
    protected open fun open(w: Row, x: Any?) { when (w.k) { "top" -> App.go("search", Search.Ask(true)); "hero" -> when (val s = slides.getOrNull(hero)) { is Channel -> Play.live(s, "*"); is Item -> if (w.c == 0) Play.vod(s) else App.go("detail", s to null) }; "quick" -> App.go(listOf("guide", "live", "movies", "series")[w.c]); else -> when (x) { is Channel -> Play.live(x, if (Favs.has("itv", x.id)) "fav" else "*"); is Cont -> App.go("detail", x.it to x); is Item -> App.go("detail", x to null) } } }
}

/* ---------- αναζήτηση ---------- */
// Τα αποτελέσματα αλλάζουν όσο πληκτρολογείς, σε κανάλια, πρόγραμμα, ταινίες και σειρές μαζί.
class Search(private val p: Ask) : Home() {
    class Ask(val type: Boolean = false, val first: String = ""); class Mem { var q = ""; var res: Res? = null }; class Res { var ch: List<Any> = emptyList(); var pr: List<Any> = emptyList(); var vod: List<Any> = emptyList(); var series: List<Any> = emptyList() }; private class Find
    private val m = App.found; private var seq = 0; private val soon = Later(130); private val slow = Later(700); private var ed: Editor? = null; private var status = ""; private var busy = false; private var ix: Index<Channel>? = null; private val look = Find()
    override val head get() = 1 to 190f
    init { r = 0 }
    override fun load() { val l = Lib.vis(); Ui.work({ Index(l, { it.n }, { -it.num.toDouble() }).build() }) { ix = it }; Epg.indexTitles() }
    override fun show() { super.show(); if (p.type || m.q.isEmpty()) Ui.host.later(140) { if (on && !dead) type() } }
    override fun epg() {}; override fun tick() {}; override fun library() { load(); val q = m.q; m.q = ""; if (q.isNotEmpty()) run(q) }
    override fun drop() { super.drop(); soon.stop(); slow.stop(); stop() }; override fun blur() = stop()
    private fun hist() = Store.arr("searches").map { clean(it) }; private fun remember() { val q = m.q; if (q.length > 1) Store.set("searches", (listOf(q) + hist().filter { it != q }).take(8)) }
    private fun stop() { ed?.let { ed = null; it.close() } }
    private fun type() { r = 0; move(); if (ed != null) return; ed = Ui.host.edit(Field(m.q, tx("Channel, program, movie or series"), false, false, App.RAIL + 110f, 43f, 1140f, 80f, 32f, { t -> soon.go { run(t.trim()) } }) { how -> val t = ed?.text()?.trim() ?: m.q; stop(); soon.stop(); if (how == "back") Ui.host.redraw() else { run(t); remember(); if (rows.size > 1) { r = 1; move() } else want = true } }) }
    private var want = false
    override fun build() {
        if (dead) return; val x = m.res; val l = arrayListOf(Row("ask", n = 1, h = 190f)); if (x != null && m.q.isNotEmpty()) { val o = listOf("ch", "vod", "series", "pr"); for (k in listOf(p.first).filter { it.isNotEmpty() } + o.filter { it != p.first }) when (k) { "ch" -> if (x.ch.isNotEmpty()) l.add(Row("chan", tx("Channels"), x.ch, 400f, 330f)); "pr" -> if (x.pr.isNotEmpty()) l.add(Row("prog", tx("In the guide"), x.pr, 400f, 330f)); "vod" -> if (x.vod.isNotEmpty()) l.add(Row("post", tx("Movies"), x.vod, 232f, 505f)); "series" -> if (x.series.isNotEmpty()) l.add(Row("post", tx("Series"), x.series, 232f, 505f)) } } else if (hist().isNotEmpty()) l.add(Row("hist", tx("Recent searches"), hist(), 300f, 200f)); take(l); if (want && l.size > 1 && r == 0 && ed == null) { want = false; r = 1; move() }
    }
    override fun section(g: Pen, r: Row, i: Int, foc: Boolean) { if (r.k != "ask") return super.section(g, r, i, foc); val f = foc || ed != null; if (f) { g.rect(40f, 40f, 1240f, 86f, C.p1, 43f); g.ring(40f, 40f, 1240f, 86f, C.ac, 4f, 43f) } else g.ring(40f, 40f, 1240f, 86f, C.p3, 2f, 43f); g.icon("search", 72f, 63f, 40f, C.mu); if (ed == null) g.text(m.q.ifEmpty { tx("Channel, program, movie or series") }, 134f, 83f, 32f, if (m.q.isEmpty()) C.di else C.tx, max = 1100f); g.spot(40f, 40f, 1240f, 86f) { type() }; if (busy) { g.spin(72f, 146f, 28f); g.text(tx("Preparing the index, first time only"), 116f, 160f, 26f, C.mu) } else if (status.isNotEmpty()) g.text(status, 72f, 160f, 26f, C.mu, max = 1500f) }
    override fun card(g: Pen, r: Row, x: Any, cx: Float, y: Float, foc: Boolean) { when (x) { is Hit -> { if (foc) g.ring(cx - 5, y - 5, 410f, 170f, C.tx, 5f, 10f); g.rect(cx, y, 400f, 160f, if (foc) C.p3 else C.p1, 6f); g.logo(x.c, cx + 90, y + 28, 220f, 104f, size = 26f); g.text(x.p.t, cx, y + 196, 26f, C.tx, 650, 400f); g.text(dayName(x.p.s) + ", " + hm(x.p.s), cx, y + 229, 22f, C.mu) }; is String -> { if (foc) g.rect(cx, y, 300f, 62f, C.ac, 6f) else g.rect(cx, y, 300f, 62f, C.p1, 6f); g.icon("replay", cx + 24, y + 15, 32f, if (foc) C.w else C.mu); g.text(x, cx + 70, y + 31, 27f, if (foc) C.w else C.mu, max = 210f) }; else -> super.card(g, r, x, cx, y, foc) } }
    private fun run(q: String) {
        if (q == m.q && m.res != null) return; val me = ++seq; m.q = q; status = ""; slow.stop(); busy = false; if (q.isEmpty()) { m.res = null; build(); return }; val res = Res(); m.res?.let { res.ch = it.ch; res.pr = it.pr; res.vod = it.vod; res.series = it.series }; m.res = res; val src = Lib.source ?: return; var left = 4
        fun live() = me == seq && !dead
        fun end() { if (--left == 0 && live()) { slow.stop(); busy = false; build(); status = if (rows.size == 1) tx("Nothing found for “{q}”. Try fewer letters.", "q" to q) else ""; Ui.host.redraw() } }
        slow.go { if (live()) { busy = true; Ui.host.redraw() } }; val i = ix; val l = Lib.vis(); Ui.work({ (i ?: Index(l, { c: Channel -> c.n }, { c -> -c.num.toDouble() }).build()).find(q, 30).items }, { end() }) { if (live()) { res.ch = it; build() }; end() }
        if (q.length < 2) { res.vod = emptyList(); res.series = emptyList(); res.pr = emptyList(); end(); end(); end(); return }
        Epg.search(q, 30) { if (live()) { res.pr = it; build() }; end() }
        for (t in listOf("vod", "series")) Ui.work({ src.cats(t) }, { if (live()) { if (t == "vod") res.vod = emptyList() else res.series = emptyList() }; end() }) { cs -> if (Lib.source === src) Lib.cats[t] = Lib.cats[t] ?: cs; val only = Lib.only(t); Ui.work({ src.find(t, q, only) }, { end() }) { r -> if (live()) { val s = r.filter { Lib.shown(it) }.take(40); if (t == "vod") res.vod = s else res.series = s; build() }; end() } }
    }
    override fun key(k: String): Boolean { val w = rows.getOrNull(r) ?: return false; if (w.k == "ask") { if (k == "enter") { type(); return true }; if (k == "left" || k == "back") return false }; if (w.k == "ask" && k == "right") return true; return super.key(k) }
    override fun open(w: Row, x: Any?) { if (w.k == "hist") { r = 0; want = true; run(x as String); return }; remember(); if (x is Hit) program(x.p) else super.open(w, x) }
}
