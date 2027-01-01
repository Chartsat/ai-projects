package tv.kyma

// Δείγμα με επινοημένα κανάλια, ταινίες και σειρές, για να δοκιμάσεις την εφαρμογή χωρίς πάροχο.
class DemoSource(conf: Conf) : Source(conf) {
    override val kind get() = "demo"
    private class Rng(seed: Long) { private var s = if (seed and 0xffffffffL == 0L) 1L else seed and 0xffffffffL; fun next(): Double { s = (s * 1664525L + 1013904223L) and 0xffffffffL; return s / 4294967296.0 } }
    private val d: Map<String, Any?> = map(map(Json.parse(Ui.host.asset("demo.json")!!))[if (lang == "el") "el" else "en"])
    private fun rows(k: String) = list(d[k]).map { list(it).map { x -> clean(x) } }; private fun strs(k: String) = list(d[k]).map { clean(it) }; private fun by(k: String, g: String) = list(map(d[k])[g]).map { clean(it) }; private val x = map(d["X"])
    private val desc = strs("DESC"); private val chans: List<Channel> by lazy { val out = ArrayList<Channel>(); var id = 100; var n = 1; for (g in rows("GENRES")) by("NAMES", g[0]).forEachIndexed { i, t -> out.add(Channel("$id", (if (g[0].toInt() < 8) "" else g[1].take(2) + ": ") + t + if (i % 3 == 0 && g[0] != "99") " HD" else "", n++, "$id", if (id % 9 == 4) "" else "demo:logo:$id:" + t.replace(Regex(" (FHD|SD)$"), ""), g[0], if (g[0] in setOf("1", "2", "4")) 72 else 0, if (g[0] == "7") "" else "ch$id", g[0] == "99")); id++ }; out }
    override fun connect() { ends = ""; conf.endpoint = "demo" }
    override fun cats(type: String) = rows(mapOf("live" to "GENRES", "vod" to "VCAT", "series" to "SCAT")[type]!!).map { Cat(it[0], it[1], it.size > 2) }
    override fun channels() = chans
    override fun fetch(type: String): List<Item> {
        val cast = clean(x["cast"]); val best = clean(x["best"]); if (type == "vod") { val r = Rng(5); val t = strs("VT"); val c = rows("VCAT"); val out = ArrayList<Item>(); for (i in 0 until 168) { val name = if (i == 30) "$best 4K" else if (i == 61) "$best 720p" else t[i % t.size] + if (i >= t.size) " ${1 + i / t.size}" else ""; val y = if (i == 30 || i == 61) out[0].y else "${2026 - (r.next() * 30).toInt()}"; val len = 84 + (r.next() * 60).toInt(); val rate = Math.round((5.5 + r.next() * 3.4) * 10) / 10.0; out.add(Item("${5000 + i}", "vod", name, y, "demo:poster:$i:$name", rate, desc[i % 4] + " " + desc[(i + 2) % 4], c[i % 7][1], clean(x["dir"]), cast, "mkv", c[i % 7][0], 1e9 - i, len).also { it.full = true }) }; return out }
        val r = Rng(9); val t = strs("ST"); val c = rows("SCAT"); return (0 until 36).map { i -> val name = t[i % t.size] + if (i >= t.size) " ${1 + i / t.size}" else ""; val y = "${2012 + (r.next() * 14).toInt()}"; Item("${8000 + i}", "series", name, y, "demo:poster:${i + 40}:$name", Math.round((6 + r.next() * 3) * 10) / 10.0, desc[(i + 1) % 4], c[i % 4][1], "", cast, "", c[i % 4][0], 1e9 - i) }
    }
    override fun seasons(it: Item): List<Season> { val n = it.id.toInt(); it.full = true; return (1..1 + n % 3).map { s -> Season(s, tx("Season {n}", "n" to s), (1..6 + (n + s) % 5).map { e -> Ep(e, if (e == 2) clean(x["ep"]) else tx("Episode {n}", "n" to e), "$n-$s-$e.mkv", 2700) }) } }
    override fun liveLink(c: Channel, attempt: Int) = "demo://live/${c.id}"
    override fun vodLink(it: Item, ep: Ep?, attempt: Int) = "demo://vod/${ep?.cmd ?: it.id}"
    override fun archiveLink(p: Show, attempt: Int) = "demo://archive/${p.ch}"
    private fun schedule(c: Channel, from: Double, to: Double): ArrayList<Prog> {
        val out = ArrayList<Prog>(); val shows = by("SHOWS", c.g); var day = Math.floor((from - 86400) / 86400).toLong() * 86400
        while (day < to) { val r = Rng(c.id.toLong() * 97 + day / 86400); var t = day; var k = (r.next() * shows.size).toInt(); while (t < day + 86400) { val e = minOf(day + 86400, t + intArrayOf(25, 30, 45, 60, 60, 90, 120)[(r.next() * 7).toInt()] * 60); if (e > from && t < to) out.add(Prog(t.toInt(), e.toInt(), shows[k % shows.size], desc[(k + c.id.toInt()) % desc.size], c.id + t, c.a > 0 && e < now && t > now - 72 * 3600)); t = e; k += 1 + (r.next() * 3).toInt() }; day += 86400 }; return out
    }
    override fun epgBulk(hours: Int, chans: List<Channel>) = HashMap<String, ArrayList<Prog>>().also { m -> for (c in chans) if (c.g != "6") m[c.id] = schedule(c, now - 48 * 3600, now + hours * 3600.0) }
    override fun epgShort(id: String): List<Prog> = chans.firstOrNull { it.id == id }?.let { schedule(it, now, now + 86400) } ?: emptyList()
}
