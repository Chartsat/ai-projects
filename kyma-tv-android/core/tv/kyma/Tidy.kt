package tv.kyma

import java.text.Collator
import java.util.Locale

// Τακτοποίηση: «Ενεργά» με τη δική σου σειρά και «Απενεργοποιημένα» με ό,τι έβγαλες, για κανάλια, ταινίες και σειρές.
class Tidy(private var p: Go?) : Screen() {
    class Mem { var t = 0; var off = false; var q = "" }; class Go(val t: String = "itv", val ch: String = "", val g: String = "", val cat: String = "", val off: Boolean = false)
    private class T(val id: String, val t: String, val one: String, val many: String, val single: String)
    private val TYPES = listOf(T("itv", "Channels", "{n} channel", "{n} channels", "Single channels"), T("vod", "Movies", "{n} movie", "{n} movies", "Single movies"), T("series", "Series", "{n} series|one", "{n} series|many", "Single series"))
    private val MODE = mapOf("prov" to "From the provider", "manual" to "By hand", "name" to "Alphabetical", "res" to "Best resolution first", "seen" to "Most watched first", "greek" to "{name} first")
    private val m = App.tidy; private var z = 2; private var a = 0; private var b = 0; private var cats: List<Group> = emptyList(); private var items: List<Any> = emptyList(); private var tools: List<String> = emptyList(); private val g1 = VList(840f, 76f, mid = true); private val g2 = VList(840f, 76f, mid = true); private val soon = Later(200); private var pg: Catalog? = null; private var shown = ""; private var msg = ""; private var busy = false; private var count: Map<String, Int>? = null
    private class Mv(val col: Char, var i: Int, val at: Int, val was: List<Any>); private var mv: Mv? = null
    init { p?.let { if (it.off) m.off = true else if (it.ch.isNotEmpty() || it.cat.isNotEmpty()) { m.t = TYPES.indexOfFirst { x -> x.id == it.t }; m.off = false; m.q = "" } }; g1.focus = { later() }; g2.end = { more() } }
    private val type get() = TYPES[m.t].id; private val W get() = TYPES[m.t]; private val cat get() = cats.getOrNull(g1.i); private fun mode(x: String) = tx(MODE[x]!!, "name" to langName(lang)); private fun catsN(n: Int) = txn(n, "{n} category", "{n} categories")
    private fun id(x: Any) = if (x is Channel) x.id else (x as Item).id; private fun nm(x: Any) = when (x) { is Channel -> x.n; is Item -> x.t; is Group -> x.t; else -> "" }; private fun real(c: Group?) = c != null && c.id != "fav" && c.id != "*" && c.id != "_items"; private fun some(l: List<Any>, n: Int) = l.take(n).joinToString(", ") { nm(it) } + if (l.size > n) "…" else "."
    override fun show() = open(); override fun drop() { super.drop(); soon.stop() }

    /* ---------- τι δείχνει ---------- */
    private fun hit(n: String) = m.q.isEmpty() || fold(n).contains(fold(m.q))
    private fun channelsOf(id: String, t: String): List<Channel> { val l = if (m.off) Lib.channels.filter { it.g == id } else Lib.vis(id); if (m.q.isEmpty() || (id != "fav" && id != "*" && hit(t))) return l; val q = fold(m.q); return l.filter { it.norm.contains(q) || it.fold.contains(q) } }
    private fun listCats(): List<Group> {
        val out = ArrayList<Group>(); val k = type; val tv = k == "itv"
        if (m.off) { val hi = Lib.hid(k, "items"); val hc = Lib.hid(k, "cats"); val one = hi.count { hit(it.value.toString()) }; if (one > 0) out.add(Group("_items", tx(W.single), one)); val all = Lib.arrangedCats(k).filter { it.id in hc }.map { it.id to it.t }.toMutableList(); val known = all.mapTo(HashSet()) { it.first }; for ((i, t) in hc) if (i !in known) all.add(i to clean(t).ifEmpty { tx("Category {n}", "n" to i) }); val c = count ?: (if (tv) Lib.channels.groupingBy { it.g }.eachCount() else emptyMap()).also { count = it }; for ((i, t) in all) if (hit(t) || (tv && m.q.isNotEmpty() && channelsOf(i, t).isNotEmpty())) out.add(Group(i, t, if (tv) c[i] ?: 0 else -1)); return out }
        val fav = if (tv) Lib.vis("fav").size else Favs.items(k).size; if (fav > 0 && m.q.isEmpty()) out.add(Group("fav", tx("Favorites"), fav))
        if (tv) { val n = channelsOf("*", "").size; if (n > 0) out.add(Group("*", tx("All channels"), n)); for (g in Lib.visGenres()) { val c = channelsOf(g.id, g.t).size; if (c > 0) out.add(Group(g.id, g.t, c)) }; return out }
        if (m.q.isNotEmpty()) out.add(Group("*", tx("In all categories"))); for (c in Lib.visCats(k)) if (hit(c.t)) out.add(Group(c.id, c.t)); return out
    }
    private fun open(keep: String? = null, at: Int = -1) {
        val t = m.t; if (type != "itv" && Lib.cats[type] == null) { cats = emptyList(); items = emptyList(); g1.set(0); g2.set(0); busy = true; msg = ""; Ui.host.redraw(); val s = Lib.source ?: return; val k = type; Ui.work({ s.cats(k) }, { if (t == m.t) { busy = false; msg = explain(it); Ui.host.redraw() } }) { if (!dead && Lib.source === s) { Lib.cats[k] = it; if (t == m.t) open(keep, at) } }; return }
        val go = p; p = null; val want = if (go == null) keep else go.cat.ifEmpty { go.g.ifEmpty { Lib.byId[go.ch]?.g ?: "" } }; cats = listCats(); var i = cats.indexOfFirst { it.id == want }; val had = i >= 0; if (i < 0) i = if (at >= 0) minOf(at, cats.size - 1) else maxOf(0, cats.indexOfFirst { real(it) }); g1.set(cats.size, maxOf(0, i)); shown = ""; busy = false
        if (cats.isEmpty()) { items = emptyList(); g2.set(0); msg = if (m.q.isNotEmpty()) tx("Nothing matches the filter “{q}”.", "q" to m.q) else if (m.off) tx("You have not hidden anything here.") else tx("All categories are hidden."); if (z > 1) { z = 0 }; active(on); Ui.host.redraw(); return }
        load { if (go != null && go.ch.isNotEmpty()) { val k = items.indexOfFirst { id(it) == go.ch }; if (k >= 0) { g2.set(items.size, k); z = 3; lift('i') } } else if (go != null && go.cat.isNotEmpty() && had) { z = 2; lift('c') }; active(on) }
    }
    private fun later() { if (mv == null) soon.go { load() } }
    private fun load(at: Int = 0, then: () -> Unit = {}) {
        val c = cat ?: return; val key = type + m.off + c.id + m.q; if (shown == key) return then(); shown = key; pg = null; busy = false; fun fill(l: List<Any>) { items = l; msg = if (l.isEmpty()) tx("There is nothing left here.") else ""; g2.set(l.size, at); then(); Ui.host.redraw() }; val k = type
        if (c.id == "_items") return fill(Lib.hid(k, "items").filter { hit(it.value.toString()) }.map { (i, t) -> (if (k == "itv") Lib.byId[i] else null) ?: Item(i, k, t.toString()) }); if (k == "itv") return fill(channelsOf(c.id, c.t)); if (c.id == "fav") return fill(Favs.items(k))
        val word = if (m.q.isNotEmpty() && !(real(c) && hit(c.t))) m.q else ""; val x = Catalog(k, c.id, clean(Store.obj("shelf")[k]).ifEmpty { "added" }, word, m.off); pg = x; items = emptyList(); g2.set(0); busy = true; msg = ""; Ui.host.redraw(); x.more(20) { if (!dead && pg === x) { busy = false; if (x.error != null) { msg = explain(x.error!!); Ui.host.redraw() } else fill(x.items) } }
    }
    private fun more() { val x = pg ?: return; if (x.done || x.busy) return; x.more(28) { if (pg === x) { items = x.items; g2.grow(items.size); Ui.host.redraw() } } }

    /* ---------- εικόνα ---------- */
    override fun draw(g: Pen) {
        val k = type; var x = 24f; val off = Lib.hid(k, "cats").size + Lib.hid(k, "items").size; for ((i, t) in TYPES.withIndex()) x += g.tab(x, 30f, tx(t.t), "", i == m.t, on && z == 0 && a == i, 26f, 22f, C.p3) { z = 0; a = i; pick(i); active(true) } + 6
        val act = if (k == "itv") "${Lib.vis().size}" else if (Lib.cats[k] != null) "${Lib.visCats(k).size}" else ""; val w1 = 44 + g.width(tx("Active"), 26f) + if (act.isEmpty()) 0f else 12 + g.width(act, 22f); val w2 = 44 + g.width(tx("Hidden"), 26f) + 12 + g.width("$off", 22f); x = 1416 - w1 - w2 - 6; g.rect(x, 30f, w1 + w2 + 6, 62f, C.p1, 6f); g.tab(x, 30f, tx("Active"), act, !m.off, on && z == 0 && a == 3, 26f, 22f, C.p3) { z = 0; a = 3; pick(3); active(true) }; g.tab(x + w1 + 6, 30f, tx("Hidden"), "$off", m.off, on && z == 0 && a == 4, 26f, 22f, C.p3) { z = 0; a = 4; pick(4); active(true) }
        tools = if (m.off) listOf("filter", "eye") else listOf("sort", "filter", "eyeoff"); x = 24f; for ((i, t) in tools.withIndex()) x += g.btn(x, 118f, when (t) { "filter" -> if (m.q.isEmpty()) tx("Filter") else tx("Filter: {q}", "q" to m.q); "eye" -> tx("Restore…"); "sort" -> tx("Sort"); else -> tx("In bulk…") }, t, on && z == 1 && b == i, true, 58f, 25f, 22f, t == "filter" && m.q.isNotEmpty()) { z = 1; b = i; tool() } + 10; hints(g)
        g1.draw(g, 24f, 204f, 640f, { i -> if (mv == null) { z = 2; g1.go(i); active(true) } }) { i, lx, y, w, f -> line(g, 'c', i, lx, y, w, f) }; g2.draw(g, 704f, 204f, 1052f, { i -> if (mv == null) { z = 3; g2.go(i); active(true); key("enter") } }) { i, lx, y, w, f -> line(g, 'i', i, lx, y, w, f) }
        if (busy) g.say(tx("Loading"), 724f, 280f, true) else if (msg.isNotEmpty()) g.say(msg, 724f, 280f)
    }
    private fun line(g: Pen, col: Char, i: Int, x0: Float, y: Float, w: Float, foc: Boolean) {
        val up = mv?.let { it.col == col && it.i == i } == true; var x = x0 + if (up) 14 else 0; val cur = i == (if (col == 'c') g1 else g2).i; if (up) g.rect(x, y, w - 14, 76f, C.tx, 6f) else if (foc) g.rect(x, y, w, 76f, C.ac, 6f) else if (cur) g.rect(x, y, w, 76f, C.p1, 6f); val c = if (up) C.ink else if (foc) C.w else C.tx; val d = if (up) C.ink else if (foc) C.w else C.di; x += 22; if (up) { g.icon("move", x, y + 21, 34f, c); x += 56 }; val r = x0 + w - 22
        if (col == 'c') { val n = cats.getOrNull(i) ?: return; val nw = if (n.n >= 0) g.text("${n.n}", r, y + 38, 22f, d, align = 2) + 20 else 0f; g.text(n.t, x, y + 38, 27f, c, max = r - x - nw); return }
        val o = items.getOrNull(i) ?: return; val t = if (o is Channel) "${Lib.num(o)}" else (o as Item).y; if (o is Channel) g.logo(o, x, y + 10, 84f, 56f, load = g2.still, size = 15f) else if (o is Item && o.img.isNotEmpty()) g.pic(thumb(o.img), x + 23, y + 10, 38f, 56f, 1, 0f, g2.still); x += 106; val nw = if (t.isEmpty()) 0f else g.text(t, r, y + 38, 22f, d, align = 2) + 20; g.text(nm(o), x, y + 38, 27f, c, max = r - x - nw)
    }
    private fun hints(g: Pen) {
        val c = cat; val l = ArrayList<Pair<String, String>>(); val hold = tx("Hold OK"); if (mv != null) { l.add("▲▼" to tx("Move")); l.add("OK" to tx("Leave it here")); l.add(tx("Back") to tx("Cancel")) } else if (z < 2 || c == null) return else if (m.off) l.add(if (z == 2 && c.id == "_items") tx("Right") to tx("View") else "OK" to tx("Restore")) else if (z == 2) { if (real(c)) { l.add("OK" to tx("Hide")); if (movable('c')) l.add(hold to tx("Move")) } else l.add(tx("Right") to tx("View")) } else { l.add("OK" to if (c.id == "fav") tx("Remove from favorites") else tx("Hide")); if (movable('i')) l.add(hold to tx("Move")) }
        var w = -26f; for ((k, t) in l) w += 26 + (if (k == "▲▼") 44f else g.width(k, 20f, 600)) + 34 + g.width(t, 22f); var x = 1756 - w; for ((k, t) in l) x += g.hint(x, 147f, k, t, if (k == "▲▼") listOf("up", "down") else emptyList()) + 26
    }
    override fun active(v: Boolean) { super.active(v); if (!v && mv != null) put(false); g1.active(v && z == 2); g2.active(v && z == 3) }
    private fun zone(n: Int) { if (mv != null) return; z = n; active(true) }; override fun refresh() = open(cat?.id, g1.i)
    override fun library() { count = null }

    /* ---------- ενεργοποίηση, απενεργοποίηση ---------- */
    // Ό,τι αλλάζει κατάσταση φεύγει από αυτή τη λίστα και η εστίαση μένει στο επόμενο.
    private fun after(whole: Boolean = false) { val i = g1.i; val k = g2.i; val c = cat?.id; count = null; if (whole) return open(null, i); val l = listCats(); val j = l.indexOfFirst { it.id == c }; if (j < 0) { z = 2; return open(null, i) }; cats = l; g1.set(l.size, j); val x = pg; if (x != null) { x.filter(); items = x.items; g2.set(items.size, k); if (items.isEmpty()) more() } else { shown = ""; load(k) }; active(on) }
    private fun act() {
        val k = type; val c = cat ?: return; val off = m.off; val x = items.getOrNull(g2.i); val ic = if (off) "eye" else "eyeoff"; fun said(n: String) = if (off) tx("{name}: active again", "name" to n) else tx("{name}: now under Hidden", "name" to n)
        if (z == 2) { if (!real(c)) return zone(3); Lib.hide(k, "cats", listOf(c.id to c.t), !off); toast(said(c.t), ic, 2400, true); return after(true) }; if (x == null) return; if (c.id == "fav") { Favs.toggle(k, id(x)); return after() }
        if (off && c.id != "_items") {
            if (k != "itv") return toast(tx("Restore the category first, with OK on the left.")); return menu(nm(x), listOf(Opt(tx("Restore only this"), 1, icon = "eye"), Opt(tx("Restore the whole category"), 2, txn(c.n, "{n} channel", "{n} channels"), "eye")), tx("It belongs to the hidden category “{name}”.", "name" to c.t)) { v -> if (v != null) { if (v == 1) { Lib.hide(k, "items", Lib.channels.filter { it.g == c.id && it.id != id(x) }.map { it.id to it.n }, true); Lib.hide(k, "items", listOf(id(x) to ""), false) }; Lib.hide(k, "cats", listOf(c.id to ""), false); after(true) } }
        }
        Lib.hide(k, "items", listOf(id(x) to nm(x)), !off); toast(said(nm(x)), ic, 2000, true); after()
    }

    /* ---------- μετακίνηση ---------- */
    private fun movable(col: Char): Boolean { val c = cat; if (m.off || m.q.isNotEmpty() || c == null) return false; return if (col == 'c') real(c) else type == "itv" || c.id == "fav" }
    private fun floor(col: Char) = if (col == 'c') cats.count { !real(it) } else 0
    private fun lift(col: Char) { if (!movable(col)) return toast(if (m.q.isNotEmpty()) tx("Clear the filter first to change the order.") else tx("Titles come in the provider’s order. Only categories and favorites can be ordered by hand."), ms = 4500); val g = if (col == 'c') g1 else g2; mv = Mv(col, g.i, g.i, if (col == 'c') cats else items) }
    private fun slideTo(n: Int) { val v = mv ?: return; val l = (if (v.col == 'c') cats else items).toMutableList(); val to = n.coerceIn(floor(v.col), l.size - 1); if (to == v.i) return; l.add(to, l.removeAt(v.i)); @Suppress("UNCHECKED_CAST") if (v.col == 'c') cats = l as List<Group> else items = l; v.i = to; (if (v.col == 'c') g1 else g2).go(to) }
    private fun put(keep: Boolean) { val v = mv ?: return; mv = null; if (keep && v.i != v.at) return store(v.col); @Suppress("UNCHECKED_CAST") if (v.col == 'c') cats = v.was as List<Group> else items = v.was; (if (v.col == 'c') g1 else g2).set(v.was.size, v.at) }
    private fun store(col: Char) { val k = type; val c = cat ?: return; if (col == 'c') Lib.manual(k, "cats", cats.filter { real(it) }.map { it.id }, Lib.arrangedCats(k).map { it.id }) else if (c.id == "fav") Favs.arrange(k, items.map { id(it) }) else Lib.manual(k, c.id, items.map { id(it) }, Lib.arrangedItems(c.id).map { it.id }) }
    private fun hold() {
        val col = if (z == 2) 'c' else 'i'; val c = cat ?: return; val x: Any = if (col == 'c') c else items.getOrNull(g2.i) ?: return; if (col == 'c' && !real(c)) return zone(3); if (m.off) return act(); val k = type; val can = movable(col); val fav = col == 'i' && Favs.has(k, id(x))
        menu(nm(x), listOf(if (can) Opt(tx("Move"), "move", tx("With the arrows, anywhere you want"), "move") else null, if (can) Opt(tx("To the top"), "top") else null, if (can) Opt(tx("To the end"), "end") else null, if (can) Opt(tx("To a specific position"), "num") else null, if (col == 'i') Opt(if (fav) tx("Remove from favorites") else tx("Add to favorites"), "fav", icon = if (fav) "staron" else "star") else null, if (col == 'i' && c.id == "fav") null else Opt(tx("Hide"), "off", icon = "eyeoff")), side = true) { v ->
            when (v) { "move" -> lift(col); "top", "end" -> { lift(col); slideTo(if (v == "top") 0 else Int.MAX_VALUE); put(true) }; "num" -> { val f = floor(col); ask(tx("Which position?"), tx("From 1 to {n}.", "n" to (if (col == 'c') cats else items).size - f), hint = "1", ok = tx("Move")) { r -> r?.toIntOrNull()?.let { if (it > 0) { lift(col); slideTo(f + it - 1); put(true) } } } }; "fav" -> { Favs.toggle(k, id(x), x as? Item); after() }; "off" -> act() }
        }
    }

    /* ---------- ταξινόμηση, φίλτρο, μαζικά ---------- */
    private fun tool() = when (tools[b]) { "sort" -> sort(); "filter" -> filter(); else -> bulk() }
    private fun choose(title: String, keys: List<String>, on: String, lab: (String) -> String = { mode(it) }, f: (String) -> Unit) = menu(title, keys.map { Opt(lab(it), it, if (it == "manual") tx("Starts from the order you see now") else "", on = it == on) }) { if (it != null) f(it as String) }
    private fun sort() {
        val k = type; val c = cat; val tv = k == "itv"; val cm = Lib.order(k, "cats"); val g = c?.id ?: ""; val star = g == "*"; val im = if (tv && c != null && g != "fav") Lib.order(k, g) else null; val sh = clean(Store.obj("shelf")[k]).ifEmpty { "added" }; val ml = { x: String -> if (x == "prov" && star && Lib.ordered(k)) tx("Follows my categories") else mode(x) }
        menu(tx("Sort"), listOf(Opt(tx("Categories"), "cats", mode(cm), "sort"), if (g == "fav") Opt(tx("Favorites"), "fav", tx("In the order you added them"), "star") else null, if (im != null) Opt(if (star) tx("All channels") else tx("Channels in “{name}”", "name" to c!!.t), "items", ml(im), "live") else null, if (tv) Opt(tx("Channels in every category"), "each", tx("Same order everywhere"), "live") else null, if (tv) Opt(tx("Channel numbers"), "num", if (Settings.b("renum")) tx("1, 2, 3 in my order") else tx("From the provider"), "list") else null, if (!tv) Opt(tx("Titles inside categories"), "titles", tx(SORT.first { it.first == sh }.second), "movie") else null)) { v ->
            when (v) {
                "num" -> { Settings.set("renum", !Settings.b("renum")); Lib.drop(); Lib.changed.emit(); toast(if (Settings.b("renum")) tx("Channels are now numbered 1, 2, 3 in your order") else tx("The provider’s numbers are back"), "check") }
                "titles" -> menu(tx("Order of titles"), SORT.map { Opt(tx(it.second), it.first, on = it.first == sh) }) { r -> if (r != null) { Store.set("shelf", Store.obj("shelf") + (k to r)); App.shelf[k]?.sort = r as String; shown = ""; load() } }
                "fav" -> choose(tx("Favorites"), listOf("manual", "name"), "manual") { r -> if (r == "name") { val az = Collator.getInstance(Locale(lang)); Favs.arrange(k, items.sortedWith { p, q -> az.compare(bare(nm(p)), bare(nm(q))) }.map { id(it) }); shown = ""; load() } else zone(3) }
                "cats" -> choose(tx("Categories"), listOf("prov", "manual", "greek", "name"), cm) { r -> if (r == "manual") { if (cm != "manual") store('c'); zone(2); toast(tx("Hold OK on a category to move it."), ms = 4500) } else { Lib.setOrder(k, listOf("cats"), r); open(g) } }
                "each" -> choose(tx("Channels in every category"), listOf("prov", "name", "res", "seen"), "") { r -> Lib.setOrder(k, Lib.genres.map { it.id }, r); shown = ""; load(); toast(tx("Applied to every category"), "check") }
                "items" -> choose(if (star) tx("All channels") else c!!.t, listOf("prov", "manual", "name", "res", "seen"), im!!, ml) { r -> if (r == "manual") { if (im != "manual") store('i'); zone(3); toast(tx("Hold OK on a channel to move it."), ms = 4500) } else { Lib.setOrder(k, listOf(g), r); shown = ""; load() } }
            }
        }
    }
    private fun filter() { fun type() = ask(tx("Filter"), tx("Shows only categories and titles that contain what you type."), m.q, tx("e.g. sport"), tx("Apply")) { if (it != null) { m.q = it; z = 2; open() } }
        if (m.q.isEmpty()) type() else menu(tx("Filter: {q}", "q" to m.q), listOf(Opt(tx("Clear"), "x", icon = "filter"), Opt(tx("Another filter"), "n"))) { if (it == "x") { m.q = ""; open() } else if (it == "n") type() } }
    private fun bulk() {
        val k = type; val q = m.q; val mine = cats.filter { real(it) }; fun n(c: Int) = txn(c, W.one, W.many)
        if (m.off) { val ids = Lib.hid(k, "items").filter { hit(it.value.toString()) }.keys.toList(); if (mine.isEmpty() && ids.isEmpty()) return toast(tx("There is nothing to restore.")); return confirm(if (q.isNotEmpty()) tx("Restore everything that matches “{q}”?", "q" to q) else tx("Restore everything?"), tx("These will appear again: {list}.", "list" to listOfNotNull(if (mine.isNotEmpty()) catsN(mine.size) else null, if (ids.isNotEmpty()) n(ids.size) else null).joinToString(", ")), tx("Restore")) { Lib.hide(k, "cats", mine.map { it.id to "" }, false); Lib.hide(k, "items", ids.map { it to "" }, false); after(true) } }
        val found: List<Any> = if (q.isEmpty()) emptyList() else if (k == "itv") channelsOf("*", "") else items; val all = if (k == "itv") Lib.visGenres() else Lib.visCats(k)
        menu(tx("In bulk"), listOf(if (found.isNotEmpty()) Opt(tx("Hide everything the filter shows"), "found", n(found.size), "eyeoff") else null, if (q.isNotEmpty() && mine.isNotEmpty()) Opt(tx("Hide these categories"), "these", catsN(mine.size), "eyeoff") else null, Opt(tx("Keep only categories that contain…"), "keep", tx("The rest go under Hidden"), "filter"), Opt(tx("Hide all categories"), "all", tx("Then restore only the few you want"), "eyeoff"))) { v ->
            when (v) {
                "found" -> confirm(tx("Hide {name}?", "name" to n(found.size)), some(found, 5), tx("Hide")) { Lib.hide(k, "items", found.map { id(it) to nm(it) }, true); m.q = ""; after(true) }; "these" -> confirm(tx("Hide {name}?", "name" to catsN(mine.size)), some(mine, 5), tx("Hide")) { Lib.hide(k, "cats", mine.map { it.id to it.t }, true); m.q = ""; after(true) }
                "keep" -> ask(tx("Keep only categories that contain"), tx("Type one or more words separated by commas, e.g. UK, News, Sport."), hint = tx("UK, News"), ok = tx("Continue")) { r -> val w = (r ?: "").split(",").map { fold(it.trim()) }.filter { it.isNotEmpty() }; if (w.isNotEmpty()) { val keep = all.filter { c -> w.any { fold(c.t).contains(it) } }; if (keep.isEmpty()) toast(tx("No category contains “{q}”", "q" to r!!)) else confirm(tx("Keep {name}?", "name" to catsN(keep.size)), some(keep.map { Group(it.id, it.t) }, 6) + " " + tx("The other {n} will be hidden.", "n" to nf(all.size - keep.size)), tx("Keep these")) { Lib.hide(k, "cats", all.filter { it !in keep }.map { it.id to it.t }, true); after(true) } } }
                "all" -> confirm(tx("Hide all categories?"), tx("You will find them under Hidden. Press OK on any you want back."), tx("Hide all")) { Lib.hide(k, "cats", all.map { it.id to it.t }, true); m.off = true; after(true) }
            }
        }
    }
    private fun pick(n: Int) { if (n < 3) { if (n == m.t) return; m.t = n } else { if (m.off == (n == 4)) return; m.off = n == 4 }; m.q = ""; count = null; cats = emptyList(); open() }
    override fun key(k: String): Boolean {
        mv?.let { v -> when (k) { "up" -> slideTo(v.i - 1); "down" -> slideTo(v.i + 1); "chup" -> slideTo(v.i - 8); "chdown" -> slideTo(v.i + 8); "enter", "hold" -> put(true); "back" -> put(false) }; return true }
        if (z == 0) { when (k) { "left" -> { if (a == 0) return false; a-- }; "right" -> a = minOf(4, a + 1); "down" -> { b = 0; zone(1) }; "enter" -> pick(a); "up" -> {}; else -> return false }; return true }
        if (z == 1) { when (k) { "left" -> { if (b == 0) return false; b-- }; "right" -> b = minOf(tools.size - 1, b + 1); "up" -> { a = if (m.off) 4 else 3; zone(0) }; "down" -> if (cats.isNotEmpty()) zone(2); "enter" -> tool(); else -> return false }; return true }
        val g = if (z == 2) g1 else g2; when (k) { "up" -> if (!g.move(k)) { b = 0; zone(1) }; "down" -> g.move(k); "chup", "chdown" -> g.page(if (k == "chup") -1 else 1); "right" -> if (z == 2) { soon.stop(); load { if (items.isNotEmpty() && z == 2 && on) zone(3) } }; "left" -> { if (z != 3) return false; zone(2) }; "enter" -> act(); "hold", "menu" -> hold(); else -> return false }; return true
    }
}
