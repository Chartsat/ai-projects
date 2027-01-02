package tv.kyma

import java.text.Collator
import java.util.Locale

// Ό,τι βλέπει ο χρήστης: κανάλια, κατηγορίες, αφαιρέσεις, σειρά, αγαπημένα, συνέχεια προβολής.
private val ADULT = Regex("(^|[^a-z])(xxx|adult|adults|porn|18\\+|\\+18|ενηλικ)")
private val MINE = mapOf("el" to "(^|[^a-z])(gr|gre|el|greek|greece|hellas)([^a-z]|$)|ελλ", "en" to "(^|[^a-z])(uk|us|usa|en|eng|english|ca|au|ie)([^a-z]|$)", "de" to "(^|[^a-z])(de|ger|german|germany|deutsch\\w*|at|ch)([^a-z]|$)", "es" to "(^|[^a-z])(es|esp|spa|spain|spanish|espan\\w*|lat|latino|mx|ar)([^a-z]|$)", "fr" to "(^|[^a-z])(fr|fre|fra|france|french|francais\\w*|be|qc)([^a-z]|$)", "it" to "(^|[^a-z])(it|ita|italy|italian\\w*|italia)([^a-z]|$)", "pt" to "(^|[^a-z])(pt|por|portugal|portugu\\w*|br|bra|brasil|brazil)([^a-z]|$)", "tr" to "(^|[^a-z])(tr|tur|turk\\w*|turkey)([^a-z]|$)")
fun isAdult(c: Cat) = c.cen || ADULT.containsMatchIn(fold(c.t))
class Group(val id: String, val t: String, val n: Int = -1)

object Lib {
    var source: Source? = null; var genres: List<Cat> = emptyList(); var channels: List<Channel> = emptyList(); var byId: Map<String, Channel> = emptyMap()
    val cats = HashMap<String, List<Cat>?>(); val changed = Signal(); val starred = Signal()
    private var vg: List<Cat>? = null; private var all: List<Channel>? = null; private var by: Map<String, List<Channel>> = emptyMap(); private var pos: Map<String, Int>? = null; private var versions: Map<String, List<Channel>>? = null
    fun drop() { vg = null; all = null; pos = null; versions = null }
    private fun touch() { drop(); changed.emit() }

    fun setChannels(g: List<Cat>, l: List<Channel>) { genres = g; val s = l.sortedBy { if (it.num > 0) it.num else 1000000 }; val used = HashSet<Int>(); s.forEachIndexed { i, c -> if (c.num <= 0) c.num = i + 1; used.add(c.num) }; channels = s; byId = s.associateBy { it.id }; touch() }

    /* ---------- απενεργοποιημένα ---------- */
    fun hid(type: String, kind: String): Map<String, Any?> = map(map(Store.obj("hidden")[type])[kind])
    fun hideN(): Pair<Int, Int> { var c = 0; var i = 0; for (t in Store.obj("hidden").keys) { c += hid(t, "cats").size; i += hid(t, "items").size }; return c to i }
    fun hide(type: String, kind: String, e: List<Pair<String, String>>, on: Boolean) { val m = LinkedHashMap(hid(type, kind)); for ((id, t) in e) if (on) m[id] = t else m.remove(id); Store.set("hidden", Store.obj("hidden") + (type to (map(Store.obj("hidden")[type]) + (kind to m)))); touch() }

    /* ---------- σειρά εμφάνισης ---------- */
    fun order(type: String, group: String): String = clean(map(map(Store.obj("order")[type])[group])["m"]).ifEmpty { "prov" }
    private fun anyOrder(type: String) = map(Store.obj("order")[type]).isNotEmpty(); fun ordered(type: String) = anyOrder(type)
    fun setOrder(type: String, groups: List<String>, m: String, ids: List<String>? = null) { val t = LinkedHashMap(map(Store.obj("order")[type])); for (g in groups) if (m == "prov") t.remove(g) else t[g] = if (ids != null) mapOf("m" to m, "ids" to ids) else mapOf("m" to m); Store.set("order", Store.obj("order") + (type to t)); touch() }
    // Όσα είναι απενεργοποιημένα κρατούν τη θέση τους δίπλα στον προηγούμενό τους.
    fun manual(type: String, group: String, shown: List<String>, full: List<String>) { val vis = HashSet(shown); val after = HashMap<String, ArrayList<String>>(); var prev = ""; for (id in full) if (id in vis) prev = id else after.getOrPut(prev) { ArrayList() }.add(id); val out = ArrayList(after[""] ?: emptyList()); for (id in shown) { out.add(id); after[id]?.let { out.addAll(it) } }; setOrder(type, listOf(group), "manual", out) }
    private fun az(): Comparator<String> { val c = Collator.getInstance(Locale(lang)); c.strength = Collator.PRIMARY; val d = Regex("\\d+"); return Comparator { a, b -> val x = d.replace(a) { it.value.padStart(6, '0') }; val y = d.replace(b) { it.value.padStart(6, '0') }; c.compare(x, y) } }
    private fun <T> arrange(type: String, group: String, l: List<T>, id: (T) -> String, name: (T) -> String): List<T> = when (val m = order(type, group)) {
        "prov" -> l; "manual" -> { val p = HashMap<String, Int>(); list(map(map(Store.obj("order")[type])[group])["ids"]).forEachIndexed { i, x -> p[clean(x)] = i }; l.withIndex().sortedBy { p[id(it.value)] ?: (p.size + it.index) }.map { it.value } }
        "name" -> { val c = az(); l.sortedWith { a, b -> c.compare(bare(name(a)), bare(name(b))) } }; "res" -> { val c = az(); val r = l.associateWith { label(name(it)).second }; l.sortedWith { a, b -> if (r[a] != r[b]) r[b]!! - r[a]!! else c.compare(bare(name(a)), bare(name(b))) } }
        "seen" -> { val n = Store.obj("seen"); l.sortedByDescending { num(n[id(it)]) } }; "greek" -> { val re = Regex(MINE[lang] ?: MINE["en"]!!); l.sortedBy { if (re.containsMatchIn(fold(name(it)))) 0 else 1 } }; else -> { m.length; l }
    }
    fun arrangedCats(type: String): List<Cat> = arrange(type, "cats", if (type == "itv") genres else cats[type] ?: emptyList(), { it.id }, { it.t })
    private fun arrangedIn(g: String, l: List<Channel>) = arrange("itv", g, l, { it.id }, { it.n })
    fun arrangedItems(g: String): List<Channel> = if (g == "*") everything() else arrangedIn(g, channels.filter { it.g == g })
    // «Όλα τα κανάλια»: αν δεν έχει δική του σειρά, ακολουθεί τις κατηγορίες και τα κανάλια όπως τα έβαλες εσύ.
    private fun everything(): List<Channel> { if (order("itv", "*") != "prov" || !anyOrder("itv")) return arrangedIn("*", channels); val m = channels.groupByTo(LinkedHashMap()) { it.g }; val out = ArrayList<Channel>(channels.size); for (g in arrangedCats("itv")) m.remove(g.id)?.let { out.addAll(arrangedIn(g.id, it)) }; m.values.forEach { out.addAll(it) }; return out }

    /* ---------- κανάλια ---------- */
    fun visGenres(): List<Cat> = vg ?: run { val h = hid("itv", "cats"); val ad = Settings.b("adult"); arrangedCats("itv").filter { it.id !in h && (ad || !isAdult(it)) }.also { vg = it } }
    fun vis(g: String = "*"): List<Channel> {
        if (all == null) { val ok = visGenres().mapTo(HashSet()) { it.id }; val known = genres.mapTo(HashSet()) { it.id }; val h = hid("itv", "items"); val ad = Settings.b("adult"); val l = everything().filter { (it.g in ok || it.g !in known) && it.id !in h && (ad || !it.cen) }; all = l
            // Αν το «Όλα» έχει δική του σειρά, οι κατηγορίες κρατούν τη δική τους.
            val star = order("itv", "*") != "prov"; val m = (if (star) l.sortedBy { it.num } else l).groupBy { it.g }; by = if (star) m.mapValues { arrangedIn(it.key, it.value) } else m }
        return when (g) { "*", "" -> all!!; "fav" -> { val h = hid("itv", "items"); Favs.ids("itv").mapNotNull { byId[it] }.filter { it.id !in h } }; else -> by[g] ?: emptyList() }
    }
    fun genreTitle(id: String) = if (id == "*") tx("All channels") else if (id == "fav") tx("Favorites") else genres.firstOrNull { it.id == id }?.t ?: ""
    fun liveMenu(): List<Group> { val out = ArrayList<Group>(); vis("fav").let { if (it.isNotEmpty()) out.add(Group("fav", tx("Favorites"), it.size)) }; out.add(Group("*", tx("All channels"), vis().size)); for (g in visGenres()) { val n = vis(g.id).size; if (n > 0) out.add(Group(g.id, g.t, n)) }; return out }
    fun num(c: Channel): Int { if (!Settings.b("renum")) return c.num; val p = pos ?: vis().withIndex().associate { it.value.id to it.index + 1 }.also { pos = it }; return p[c.id] ?: c.num }
    fun byNumber(n: Int): Channel? = if (Settings.b("renum")) vis().getOrNull(n - 1) else vis().firstOrNull { it.num == n }
    fun watched(id: String) = Store.set("seen", Store.obj("seen") + (id to tv.kyma.num(Store.obj("seen")[id]).toInt() + 1))
    private val LAND = Regex("^[\\s|\\[(]*([A-Za-z]{2,3})\\s*[|:\\])•-]")
    private fun key(c: Channel): String { val l = LAND.find(c.n) ?: genres.firstOrNull { it.id == c.g }?.let { LAND.find(it.t) }; return (l?.groupValues?.get(1)?.uppercase() ?: "") + "|" + c.norm }
    fun channelVersions(c: Channel): List<Channel> { val m = versions ?: vis().filter { it.norm.length > 1 }.groupBy { key(it) }.also { versions = it }; val l = m[key(c)] ?: emptyList(); return if (l.size > 1) l.sortedByDescending { label(it.n).second } else emptyList() }

    /* ---------- ταινίες και σειρές ---------- */
    fun loadCats(type: String): List<Cat> = cats[type] ?: source!!.cats(type).also { cats[type] = it }
    fun visCats(type: String): List<Cat> { val h = hid(type, "cats"); val ad = Settings.b("adult"); return arrangedCats(type).filter { it.id !in h && (ad || !isAdult(it)) } }
    fun only(type: String): Set<String>? { val v = visCats(type); return if (v.size < (cats[type]?.size ?: 0)) v.mapTo(HashSet()) { it.id } else null }
    fun shown(it: Item): Boolean = it.id !in hid(it.type, "items") && (it.cat.isEmpty() || it.cat !in hid(it.type, "cats")) && (Settings.b("adult") || cats[it.type]?.any { c -> c.id == it.cat && isAdult(c) } != true)
    fun titleVersions(it: Item): List<Item> { val k = titleKey(it.t); if (k.length < 2) return emptyList(); loadCats(it.type); val l = source!!.list(it.type, "*", 1, bareTitle(it.t)).items.filter { x -> titleKey(x.t) == k && (x.y.isEmpty() || it.y.isEmpty() || Math.abs(tv.kyma.num(x.y) - tv.kyma.num(it.y)) <= 1) && shown(x) }; return if (l.size > 1 && l.any { x -> x.id == it.id }) l.sortedByDescending { x -> label(x.t).second } else emptyList() }
}
// Μια λίστα που φορτώνει σελίδες όσο προχωράς, χωρίς όσα έχεις αφαιρέσει.
class Catalog(val type: String, private val cat: String, private val sort: String = "added", private val search: String = "", private val all: Boolean = false, private val fixed: List<Item>? = null) {
    private val raw = ArrayList<Item>(); var items: List<Item> = fixed ?: emptyList(); var total = fixed?.size ?: -1; private var page = 0; var done = fixed != null; var busy = false; var error: Exception? = null
    fun filter() { if (fixed == null) items = if (all) raw.toList() else raw.filter { Lib.shown(it) } }
    fun more(want: Int, then: () -> Unit = {}) {
        if (done || busy) { if (done) then(); return }; busy = true; error = null; val only = if (all || cat != "*") null else Lib.only(type); val from = items.size; val src = Lib.source!!; val shown = if (all) null else Triple(Lib.hid(type, "items"), Lib.hid(type, "cats"), 0)
        Ui.work({ val got = ArrayList<Item>(); var p = page; var t = total; var end = false; var n = 0; var guard = 0; while (!end && n < want && guard++ < 12) { val r = src.list(type, cat, p + 1, search, sort, only); p++; t = r.total; got.addAll(r.items); n += if (shown == null) r.items.size else r.items.count { it.id !in shown.first && it.cat !in shown.second }; if (r.items.isEmpty() || p * r.per >= r.total) end = true }; listOf(got, p, t, end) }, { busy = false; error = it; then() }) { r -> @Suppress("UNCHECKED_CAST") raw.addAll(r[0] as List<Item>); page = r[1] as Int; total = r[2] as Int; done = r[3] as Boolean; busy = false; filter(); if (!done && items.size - from < minOf(want, 1)) more(want, then) else then() }
    }
}
object Favs {
    private fun raw(t: String): List<Any?> = list(Store.obj("favs")[t]); fun ids(t: String): List<String> = raw(t).map { if (it is Map<*, *>) clean(it["id"]) else clean(it) }; fun items(t: String): List<Item> = raw(t).filterIsInstance<Map<*, *>>().map { Item.from(map(it)) }; 
    // Ρωτιέται για κάθε γραμμή σε κάθε καρέ: το σύνολο φτιάχνεται ξανά μόνο όταν αλλάξει η λίστα.
    private val of = HashMap<String, Any?>(); private val sets = HashMap<String, Set<String>>()
    fun has(t: String, id: String): Boolean { val r = Store.obj("favs")[t] ?: return false; if (of[t] !== r) { of[t] = r; sets[t] = ids(t).toHashSet() }; return id in sets[t]!! }
    private fun put(t: String, l: List<Any?>) { Store.set("favs", Store.obj("favs") + (t to l)); Lib.drop(); Lib.starred.emit() }
    fun toggle(t: String, id: String, it: Item? = null): Boolean { val l = raw(t).toMutableList(); val i = ids(t).indexOf(id); if (i >= 0) l.removeAt(i) else l.add(0, it?.json() ?: id); put(t, l); return i < 0 }
    fun arrange(t: String, order: List<String>) { val m = LinkedHashMap<String, Any?>(); raw(t).forEachIndexed { i, x -> m[ids(t)[i]] = x }; val l = order.filter { it in m }.map { m[it] }; put(t, l + m.filterKeys { it !in order }.values) }
}
class Cont(val k: String, val it: Item, val ep: Int, val s: Int, val pos: Double, val dur: Double, val done: Boolean, val at: Double)
object Progress {
    fun key(it: Item, ep: Ep? = null, s: Int = 1) = it.type + ":" + it.id + if (ep != null) ":$s:${ep.n}" else ""
    private fun cont(k: String, x: Map<String, Any?>) = Cont(k, Item.from(map(x["it"])), num(x["ep"]).toInt(), num(x["s"]).toInt(), num(x["pos"]), num(x["dur"]), num(x["done"]) > 0, num(x["at"]))
    fun get(k: String): Cont? = (Store.obj("progress")[k] as? Map<*, *>)?.let { cont(k, map(it)) }
    fun save(k: String, pos: Double, dur: Double, it: Item, ep: Ep?, s: Int) { val done = dur > 0 && pos / dur > 0.94; var p = Store.obj("progress") + (k to mapOf("pos" to if (done) 0 else pos.toInt(), "dur" to dur.toInt(), "at" to now.toLong(), "done" to if (done) 1 else 0, "it" to it.json(), "ep" to (ep?.n ?: 0), "s" to s)); if (p.size > 400) p = p.entries.sortedByDescending { num(map(it.value)["at"]) }.take(360).associate { it.key to it.value }; Store.set("progress", p) }
    fun drop(k: String) = Store.set("progress", Store.obj("progress") - k)
    // Το πιο πρόσφατο ανά ταινία ή σειρά.
    fun recent(): List<Cont> = Store.obj("progress").map { cont(it.key, map(it.value)) }.sortedByDescending { it.at }.distinctBy { it.it.type + it.it.id }.filter { (!it.done || it.it.ser) && (it.done || it.pos > 30) && it.it.id !in Lib.hid(it.it.type, "items") }.take(20)
}
object Recent { fun add(id: String) = Store.set("recent", (listOf(id) + Store.arr("recent").map { clean(it) }.filter { it != id }).take(20)); fun list(): List<Channel> { val a = Lib.hid("itv", "items"); val b = Lib.hid("itv", "cats"); return Store.arr("recent").mapNotNull { Lib.byId[clean(it)] }.filter { it.id !in a && it.g !in b } } }
