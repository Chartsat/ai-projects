package tv.kyma

import java.io.BufferedInputStream
import java.io.BufferedOutputStream
import java.io.DataInputStream
import java.io.DataOutputStream
import java.io.File

// Πρόγραμμα καναλιών. Ενώνει ό,τι δίνει ο πάροχος (μαζικά, ανά κανάλι) με προαιρετικό XMLTV, το καθαρίζει
// από επικαλύψεις και το κρατά στη συσκευή ώστε να φαίνεται αμέσως.
class Show(val s: Double, val e: Double, val t: String, val d: String, val id: String, val a: Boolean, val ch: String, val gap: Boolean = false)
class At(val cur: Show?, val next: Show?, val i: Int, val list: List<Show>)
class Hit(val c: Channel, val p: Show)

object Epg {
    val EVERY = listOf(0, 6, 12, 24, 48, 72, 168, -1); val changed = Signal(); val status = Signal()
    var bulk = "idle"; private set; var bulkAt = 0.0; private set; var xml = "idle"; private set; var xmlAt = 0.0; private set; var xmlError: Exception? = null; private set; var xmlHit = -1; private set
    private var data = HashMap<String, List<Prog>>(); private val from = HashMap<String, Char>(); private val memo = HashMap<String, List<Show>>(); private val asked = HashMap<String, Double>(); private val days = HashSet<String>()
    private val pool = Pool(3); private var gen = 0; private var covered: Set<String>? = null; private var share = 0.0; private var key = ""; private var run = 0
    private val soon = Later(120); private val catchUp = Later(9000); private val saver = Later(6000); private var timer: (() -> Unit)? = null; private var tried = 0.0
    private fun touch() { gen++; memo.clear(); if (!soon.busy) soon.go { changed.emit() } }
    fun library() { gen++; newcomers() }
    // Κανάλια που επανέφερες ή πρόσθεσε ο πάροχος μετά την τελευταία λήψη. Για λίγα ρωτά ένα ένα.
    private fun newcomers() { if (covered == null || Lib.source == null) return; catchUp.go { val c = covered; val s = Lib.source; if (c != null && s != null && Lib.vis().count { it.id !in c } > (if (s.kind == "m3u") 0 else 15)) refreshAll() } }

    // Ταξινόμηση, χωρίς διπλά και χωρίς εκπομπές που πατά η μία την άλλη.
    fun tidy(list: List<Prog>): List<Prog> {
        val l = list.sortedWith { a, b -> if (a.s != b.s) a.s.compareTo(b.s) else b.e.compareTo(a.e) }; val out = ArrayList<Prog>(l.size)
        for (p in l) {
            if (p.s == 0) continue; val n = out.size - 1; val q = if (n >= 0) out[n] else null
            if (q != null && q.s == p.s) { if ((q.d.isEmpty() && p.d.isNotEmpty()) || (q.id.isEmpty() && p.id.isNotEmpty()) || q.e == 0) out[n] = Prog(q.s, if (q.e == 0) p.e else q.e, q.t, q.d.ifEmpty { p.d }, q.id.ifEmpty { p.id }, if (q.id.isEmpty()) p.a else q.a); continue }
            if (q != null && p.t == q.t && p.s < q.e && p.s - q.s < 300) continue
            if (q != null && (q.e == 0 || q.e > p.s)) out[n] = Prog(q.s, p.s, q.t, q.d, q.id, q.a); out.add(p)
        }
        if (out.isNotEmpty()) { val q = out[out.size - 1]; if (q.e <= q.s) out[out.size - 1] = Prog(q.s, q.s + 3600, q.t, q.d, q.id, q.a) }; var ok = true; for (p in out) if (p.e <= p.s) ok = false; if (!ok) out.removeAll { it.e <= it.s }; out.trimToSize(); return out
    }
    // Το νέο αντικαθιστά το παλιό στο διάστημα που καλύπτει.
    fun merge(old: List<Prog>?, fresh: List<Prog>): List<Prog> { if (old.isNullOrEmpty()) return tidy(fresh); val f = tidy(fresh); if (f.isEmpty()) return old; val a = f[0].s; val b = f[f.size - 1].e; val keep = old.filter { it.e <= a || it.s >= b }; return if (keep.isEmpty()) f else tidy(keep + f) }
    private fun shift(id: String) = (num(Store.obj("shift")[id]) + Settings.i("shift")) * 3600
    fun getShift(id: String) = num(Store.obj("shift")[id]).toInt()
    fun setShift(id: String, h: Int) { Store.set("shift", if (h != 0) Store.obj("shift") + (id to h) else Store.obj("shift") - id); touch() }
    fun reshift() = touch()

    fun programs(id: String): List<Show> = memo.getOrPut(id) { val s = shift(id); val l = data[id] ?: return@getOrPut emptyList(); val o = ArrayList<Show>(l.size); for (p in l) o.add(Show(p.s + s, p.e + s, p.t.ifEmpty { tx("Untitled") }, p.d, p.id, p.a, id)); o }
    private fun seek(l: List<Show>, t: Double): Int { var a = 0; var b = l.size - 1; var hit = -1; while (a <= b) { val m = (a + b) ushr 1; if (l[m].s <= t) { hit = m; a = m + 1 } else b = m - 1 }; return hit }
    fun at(id: String, t: Double = now): At { val l = programs(id); val i = seek(l, t); return At(if (i >= 0 && l[i].e > t) l[i] else null, l.getOrNull(i + 1), i, l) }
    fun between(id: String, a: Double, b: Double): List<Show> { val l = programs(id); if (l.isEmpty()) return l; var i = maxOf(0, seek(l, a)); if (l[i].e <= a) i++; var j = i; while (j < l.size && l[j].s < b) j++; return if (i < j) l.subList(i, j) else emptyList() }

    /* ---------- φόρτωση ---------- */
    // Η προτιμώμενη πηγή κερδίζει, η άλλη συμπληρώνει μόνο τα κενά κανάλια. Η βαριά δουλειά γίνεται έξω από την οθόνη.
    private fun join(map: Map<String, List<Prog>>, src: Char, old: Map<String, List<Prog>>, who: Map<String, Char>, t: Double): HashMap<String, List<Prog>> {
        val first = if (Settings.s("epgFirst") == "xmltv") 'x' else 'p'; val out = HashMap<String, List<Prog>>()
        for ((id, rows) in map) { if (rows.isEmpty()) continue; val o = who[id]; val l = old[id]; if (o != null && o != src && o == first && !l.isNullOrEmpty() && l[l.size - 1].e > t + 3 * 3600) continue; out[id] = if (o != null && o != src && src == first) tidy(rows) else merge(l, rows) }; return out
    }
    private fun put(m: Map<String, List<Prog>>, src: Char) { for ((id, l) in m) { data[id] = l; from[id] = src }; if (m.isNotEmpty()) touch() }
    private fun few(id: String, rows: List<Prog>) { if (rows.isNotEmpty()) put(join(mapOf(id to rows), 'p', data, from, now), 'p') }

    private fun loadBulk(then: () -> Unit = {}) {
        val s = Lib.source; if (bulk == "busy" || s == null) return then(); bulk = "busy"; status.emit(); val me = run; val chans = Lib.vis().toList(); covered = chans.mapTo(HashSet()) { it.id }; val old = HashMap(data); val who = HashMap(from); val t = now
        // Όσο λιγότερα κανάλια, τόσο περισσότερες ημέρες χωρούν στη μνήμη.
        val plan = if (chans.size > 1500) listOf((100000 / chans.size).coerceIn(30, 72), 6) else listOf(168, 24)
        Ui.work({ var r = HashMap<String, List<Prog>>(); for (h in plan) try { r = join(s.epgBulk(h, chans), 'p', old, who, t); if (r.isNotEmpty()) break } catch (e: Exception) { if (h == plan[1]) throw e }; r }, { if (me == run) { bulk = "fail"; status.emit(); persist(); then() } }) { r -> if (me == run) { put(r, 'p'); bulk = if (r.isEmpty()) "none" else "ok"; bulkAt = now; share = soonShare(); Ui.host.log("guide $bulk, ${r.size} channels"); status.emit(); persist(); then() } }
    }
    fun loadXmltv(then: () -> Unit = {}) {
        val u = Settings.s("xmltv").trim(); if (u.isEmpty() || xml == "busy" || Lib.source == null) return then(); xml = "busy"; xmlError = null; status.emit(); val me = run; val chans = Lib.vis().toList(); val old = HashMap(data); val who = HashMap(from); val t = now
        Ui.work({ val m = Source.xmltv(u, chans, 168, true); m.size to join(m, 'x', old, who, t) }, { if (me == run) { xml = "fail"; xmlError = it; status.emit(); persist(); then() } }) { (n, r) -> if (me == run) { put(r, 'x'); xml = "ok"; xmlAt = now; xmlHit = n; share = soonShare(); status.emit(); persist(); then() } }
    }
    // Για τα κανάλια που φαίνονται τώρα και δεν έχουν πρόγραμμα για αυτή τη στιγμή.
    fun need(ids: List<String>) { val s = Lib.source ?: return; if (s.kind == "m3u" || bulk == "busy") return; val t = now; val me = run; for (id in ids) { val x = at(id); if (x.cur != null && x.next != null) continue; if ((asked[id] ?: 0.0) > t - 900) continue; asked[id] = t; pool.add({ s.epgShort(id) }) { if (me == run) few(id, it) } } }
    // Ολόκληρη ημέρα για κανάλια με αρχείο, όταν κοιτάς προς τα πίσω.
    fun needDay(ids: List<String>, t: Double) {
        val s = Lib.source ?: return; if (s.kind != "xtream") return; val me = run; val d = dayStart(t)
        for (id in ids) { val c = Lib.byId[id] ?: continue; if (c.a == 0 && t < dayStart(now)) continue; val k = "$id|${d.toLong()}"; if (k in days) continue; if (dayStart(now) == d && between(id, t, now).size > 2) continue; if (t > now && between(id, d, d + 86400).size > 2) continue; days.add(k); pool.add({ s.epgTable(id) }, { days.remove(k) }) { if (me == run) few(id, it) } }
    }

    /* ---------- αναζήτηση στο πρόγραμμα ---------- */
    private class Title(val t: String, val at: Double) { val on = ArrayList<Pair<String, Prog>>(2) }
    private var titles: Index<Title>? = null; private var titlesFor = -1; private var building = false; private val waiting = ArrayList<(Index<Title>) -> Unit>()
    fun indexTitles(then: (Any) -> Unit = {}) = index { then(it) }
    private fun index(then: (Index<Title>) -> Unit) {
        titles?.let { if (titlesFor == gen) return then(it) }; waiting.add(then); if (building) return; building = true; val g = gen; val snap = HashMap(data); val ids = Lib.vis().map { it.id }; val t = now
        Ui.work({ val m = HashMap<String, Title>(); for (id in ids) for (p in snap[id] ?: continue) { if (p.e <= t) continue; val x = m.getOrPut(p.t) { Title(p.t, p.s.toDouble()) }; if (x.on.size < 6) x.on.add(id to p) }; Index(m.values.toList(), { it.t }, { -it.at }).build() }, { building = false; waiting.clear() }) { building = false; titles = it; titlesFor = g; val w = waiting.toList(); waiting.clear(); for (f in w) f(it) }
    }
    fun search(q: String, limit: Int, then: (List<Hit>) -> Unit) = index { ix -> val t = now; Ui.work({ ix.find(q, limit).items }) { l -> then(l.mapNotNull { x -> x.on.filter { it.second.e > t && it.first in Lib.byId }.minByOrNull { it.second.s }?.let { (id, p) -> val s = shift(id); Hit(Lib.byId[id]!!, Show(p.s + s, p.e + s, p.t, p.d, p.id, p.a, id)) } }) } }

    /* ---------- αποθήκευση ---------- */
    private class Saved(val data: HashMap<String, List<Prog>>, val from: HashMap<String, Char>, val at: Double, val xmlAt: Double, val hit: Int, val none: Boolean, val share: Double, val ids: HashSet<String>)
    private val file get() = Store.dir?.let { File(it, "epg.bin") }
    private fun persist() = saver.go { val f = file ?: return@go; val d = HashMap(data); val w = HashMap(from); val k = key; val h = Saved(d, w, bulkAt, xmlAt, xmlHit, bulk == "none", share, HashSet(covered ?: emptySet())); Ui.host.bg { try { write(f, k, h) } catch (e: Exception) { f.delete() } } }
    private fun DataOutputStream.str(s: String) { val b = s.toByteArray(); writeInt(b.size); write(b) }
    private fun DataInputStream.str(): String { val n = readInt(); if (n < 0 || n > 100000) throw java.io.IOException("bad cache"); val b = ByteArray(n); readFully(b); return String(b) }
    // Κάθε κείμενο γράφεται μία φορά: οι ίδιοι τίτλοι και περιγραφές επαναλαμβάνονται σε όλη την εβδομάδα.
    @Synchronized private fun write(f: File, k: String, h: Saved) {
        val lo = now - 7 * 86400; val hi = now + 8 * 86400; val t = File(f.path + ".tmp"); val words = LinkedHashMap<String, Int>(); fun w(s: String) = words.getOrPut(s) { words.size }
        for (l in h.data.values) for (p in l) if (p.e > lo && p.s < hi) { w(p.t); w(p.d) }
        DataOutputStream(BufferedOutputStream(t.outputStream(), 65536)).use { o ->
            o.writeInt(FORMAT); o.str(k); o.writeDouble(h.at); o.writeDouble(h.xmlAt); o.writeInt(h.hit); o.writeBoolean(h.none); o.writeDouble(h.share); o.writeInt(h.ids.size); for (i in h.ids) o.str(i); o.writeInt(words.size); for (x in words.keys) o.str(x); o.writeInt(h.data.size)
            for ((id, all) in h.data) { val l = all.filter { it.e > lo && it.s < hi }; o.str(id); o.writeByte((h.from[id] ?: 'p').code); o.writeInt(l.size); for (p in l) { o.writeInt(p.s); o.writeInt(p.e); o.writeInt(words[p.t]!!); o.writeInt(words[p.d]!!); o.str(p.id); o.writeBoolean(p.a) } }
        }; t.renameTo(f)
    }
    private fun read(f: File, k: String): Saved? = DataInputStream(BufferedInputStream(f.inputStream(), 65536)).use { i ->
        if (i.readInt() != FORMAT || i.str() != k) return null; val at = i.readDouble(); val xa = i.readDouble(); val hit = i.readInt(); val none = i.readBoolean(); val sh = i.readDouble(); val ids = HashSet<String>(); repeat(i.readInt()) { ids.add(i.str()) }; val w = Array(i.readInt()) { i.str() }; val d = HashMap<String, List<Prog>>(); val fr = HashMap<String, Char>(); val cut = now - 7 * 86400
        repeat(i.readInt()) { val id = i.str(); fr[id] = i.readByte().toInt().toChar(); val n = i.readInt(); val l = ArrayList<Prog>(n); repeat(n) { val p = Prog(i.readInt(), i.readInt(), w[i.readInt()], w[i.readInt()], i.str(), i.readBoolean()); if (p.e > cut) l.add(p) }; d[id] = l }; Saved(d, fr, at, xa, hit, none, sh, ids)
    }

    /* ---------- κάθε πότε κατεβαίνει ---------- */
    // Ώρες ανάμεσα σε δύο λήψεις. 0: σε κάθε άνοιγμα της εφαρμογής, -1: μόνο με το «Ανανέωση τώρα».
    private fun every() = Settings.i("epgEvery").let { if (it in EVERY) it else 24 }
    // Από μία ημέρα και πάνω μετρά με ανοχή δύο ωρών, για να πέφτει η ανανέωση στην ώρα που ανοίγεις συνήθως.
    private fun old(at: Double, opening: Boolean): Boolean { if (at == 0.0) return true; val e = every(); if (e < 0) return false; val age = now - at; if (age < -3600) return true; return if (e > 0) age > (if (e >= 24) e - 2 else e) * 3600 else opening || age > 12 * 3600 }
    private fun covers(id: String, t: Double): Boolean { val l = data[id] ?: return false; var i = l.size - 1; while (i >= 0 && l[i].e > t) { if (l[i].s <= t) return true; i-- }; return false }
    // Πόσα από τα κανάλια έχουν πρόγραμμα σε δύο ώρες από τώρα, σε σύγκριση με την τελευταία λήψη.
    private fun soonShare(): Double { val l = Lib.vis(); val t = now + 7200; return if (l.isEmpty()) 0.0 else l.count { covers(it.id, t) }.toDouble() / l.size }
    private fun runsOut() = every() >= 0 && share > 0 && now - maxOf(bulkAt, xmlAt) > 4 * 3600 && soonShare() < share * 0.6
    // Έως πότε φτάνει το αποθηκευμένο πρόγραμμα για τα μισά τουλάχιστον κανάλια.
    fun until(): Double { val t = now; val l = ArrayList<Double>(); for (c in Lib.vis()) { val d = data[c.id]; if (!d.isNullOrEmpty() && d[d.size - 1].e > t) l.add(d[d.size - 1].e.toDouble()) }; return if (l.isEmpty()) 0.0 else l.sorted()[l.size / 2] }
    fun coverage(): Pair<Int, Int> { val l = Lib.vis(); val t = now; return l.count { covers(it.id, t) } to l.size }
    fun check(opening: Boolean = false) {
        if (key.isEmpty() || Lib.source == null || bulk == "busy" || xml == "busy" || (!opening && now - tried < 1800)) return
        // Αν την άλλη φορά ο πάροχος δεν έδωσε τίποτα, ξαναρωτά νωρίτερα από το διάστημα.
        val out = runsOut() || (bulk == "none" && every() >= 0 && now - bulkAt > 12 * 3600); val a = out || old(bulkAt, opening); val b = Settings.s("xmltv").isNotBlank() && (out || old(xmlAt, opening)); if (!a && !b) return; tried = now
        if (a) loadBulk { if (b) loadXmltv() } else loadXmltv()
    }
    fun start(k: String) {
        run++; key = k; data = HashMap(); from.clear(); asked.clear(); days.clear(); memo.clear(); pool.clear(); covered = null; share = 0.0; bulk = "idle"; bulkAt = 0.0; xml = "idle"; xmlAt = 0.0; xmlHit = -1; tried = 0.0; gen++; val me = run; val f = file; timer?.invoke()
        Ui.work({ if (f != null && f.exists()) try { read(f, k) } catch (e: Exception) { f.delete(); null } else null }) { r -> if (me == run) { if (r != null) { for ((id, l) in r.data) if (id !in data) { data[id] = l; from[id] = r.from[id]!! }; bulkAt = r.at; xmlAt = r.xmlAt; xmlHit = r.hit; share = r.share; bulk = if (r.none) "none" else if (r.at > 0) "ok" else "idle"; if (r.xmlAt > 0) xml = "ok"; covered = r.ids; touch() }; status.emit(); check(true); every10() } }
    }
    private fun every10() { timer = Ui.host.later(600000) { check(); every10() } }
    fun refreshAll() { asked.clear(); days.clear(); loadBulk { loadXmltv() } }
    fun halt() { run++; key = ""; timer?.invoke(); saver.stop(); catchUp.stop() }
    private const val FORMAT = 3
}
class Reminder(val ch: String, val s: Double, val e: Double, val t: String)
object Reminders {
    private var of: Any? = null; private var all: List<Reminder> = emptyList()
    fun list(): List<Reminder> { val r = Store.arr("reminders"); if (of !== r) { of = r; all = r.map { val m = map(it); Reminder(clean(m["ch"]), num(m["s"]), num(m["e"]), clean(m["t"])) } }; return all }
    private fun save(l: List<Reminder>) { Store.set("reminders", l.sortedBy { it.s }.map { mapOf("ch" to it.ch, "s" to it.s, "e" to it.e, "t" to it.t) }); Epg.changed.emit() }
    fun has(p: Show) = list().any { it.ch == p.ch && Math.abs(it.s - p.s) < 120 }
    fun toggle(p: Show): Boolean { val had = has(p); save(if (had) list().filter { !(it.ch == p.ch && Math.abs(it.s - p.s) < 120) } else list() + Reminder(p.ch, p.s, p.e, p.t)); return !had }
    fun drop(r: Reminder) = save(list().filter { !(it.ch == r.ch && it.s == r.s) })
    // Όσες ήρθε η ώρα τους. Αν το κανάλι μετακίνησε την εκπομπή, η υπενθύμιση την ακολουθεί.
    fun due(): List<Pair<Reminder, Show>> { val out = ArrayList<Pair<Reminder, Show>>(); for (r in list()) { var s = r.s; var e = r.e; val same = Epg.between(r.ch, r.s - 3 * 3600, r.s + 3 * 3600).filter { it.t == r.t }; if (same.isNotEmpty() && same.none { Math.abs(it.s - r.s) < 120 }) same.minByOrNull { Math.abs(it.s - r.s) }!!.let { s = it.s; e = it.e }; if (s - now > 45) continue; drop(r); if (e >= now) out.add(r to Show(s, e, r.t, "", "", false, r.ch)) }; return out }
}
