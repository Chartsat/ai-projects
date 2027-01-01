package tv.kyma

import java.io.BufferedInputStream
import java.io.BufferedOutputStream
import java.io.BufferedReader
import java.io.DataInputStream
import java.io.DataOutputStream
import java.io.File
import java.io.InputStreamReader
import java.net.URL
import java.net.URLEncoder
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone

fun enc(s: String): String = URLEncoder.encode(s, "UTF-8").replace("+", "%20")
class XUrl(val base: String, val typed: Boolean, val user: String, val pass: String)
fun parseXtream(raw: String): XUrl? {
    var s = raw.trim(); if (s.isEmpty()) return null; val typed = Regex("^https?://", RegexOption.IGNORE_CASE).containsMatchIn(s); if (!typed) s = "http://$s"; val u = try { URL(s) } catch (e: Exception) { return null }; if (u.host.isNullOrEmpty() || ' ' in u.host) return null
    val path = u.path.replace(Regex("/(get|player_api|xmltv|panel_api|portal)\\.php.*$", RegexOption.IGNORE_CASE), "").replace(Regex("/(c|live|movie|series)?/*$", RegexOption.IGNORE_CASE), "").trimEnd('/')
    val q = (u.query ?: "").split('&').mapNotNull { val i = it.indexOf('='); if (i < 0) null else it.substring(0, i) to try { java.net.URLDecoder.decode(it.substring(i + 1), "UTF-8") } catch (e: Exception) { it.substring(i + 1) } }.toMap()
    return XUrl(u.protocol.lowercase() + "://" + u.authority + path, typed, q["username"] ?: "", q["password"] ?: "")
}
fun listUrl(raw: String): String { var s = raw.trim(); if (s.isEmpty()) return ""; if (!Regex("^https?://", RegexOption.IGNORE_CASE).containsMatchIn(s)) s = "http://$s"; return try { if (URL(s).host.isNullOrEmpty()) "" else s } catch (e: Exception) { "" } }

// Ό,τι χρειάζεται η εφαρμογή από έναν πάροχο. Όλες οι συναρτήσεις τρέχουν έξω από το νήμα της οθόνης.
abstract class Source(val conf: Conf) {
    abstract val kind: String
    var single = false; var ends = ""; var allows = ""; var step: (Int, Int) -> Unit = { _, _ -> }
    abstract fun connect()
    abstract fun cats(type: String): List<Cat>
    abstract fun channels(): List<Channel>
    protected abstract fun fetch(type: String): List<Item>
    open fun details(it: Item) { it.full = true }
    abstract fun seasons(it: Item): List<Season>
    open fun first(pref: String) = 0
    abstract fun liveLink(c: Channel, attempt: Int): String
    abstract fun vodLink(it: Item, ep: Ep?, attempt: Int): String
    abstract fun archiveLink(p: Show, attempt: Int): String
    open fun worked(): Boolean = false
    abstract fun epgBulk(hours: Int, chans: List<Channel>): HashMap<String, ArrayList<Prog>>
    open fun epgShort(id: String): List<Prog> = emptyList()
    open fun epgTable(id: String): List<Prog> = emptyList()
    protected fun tidyCats(l: List<Cat>) = l.map { if (it.t.isEmpty()) Cat(it.id, tx("No category"), it.cen) else it }

    /* ---------- ολόκληρος ο κατάλογος στη μνήμη ---------- */
    private class Whole(val at: Double, val items: List<Item>) { var index: Index<Item>? = null; val sorted = HashMap<String, List<Item>>() }
    private val whole = HashMap<String, Whole>(); private val locks = mapOf("vod" to Any(), "series" to Any())
    // Ο κατάλογος μένει και στον δίσκο: η δεύτερη φορά ανοίγει αμέσως, χωρίς να κατέβουν ξανά όλα.
    private fun file(type: String) = Store.dir?.let { File(it, "$type-${Integer.toHexString((conf.type + conf.url + conf.login).hashCode())}.bin") }
    private fun get(type: String): Whole = synchronized(locks[type]!!) {
        whole[type]?.let { if (now - it.at < 12 * 3600) return it }; val f = if (conf.demo) null else file(type)
        if (f != null && f.exists() && now - f.lastModified() / 1000.0 < 12 * 3600) try { DataInputStream(BufferedInputStream(f.inputStream(), 65536)).use { i -> if (i.readInt() == FORMAT) { val n = i.readInt(); val l = ArrayList<Item>(n); repeat(n) { l.add(Item.read(i, type)) }; return Whole(f.lastModified() / 1000.0, l).also { whole[type] = it } } } } catch (e: Exception) { f.delete() }
        val l = fetch(type); val w = Whole(now, l); whole[type] = w
        if (f != null) try { val t = File(f.path + ".tmp"); DataOutputStream(BufferedOutputStream(t.outputStream(), 65536)).use { o -> o.writeInt(FORMAT); o.writeInt(l.size); for (x in l) x.write(o) }; t.renameTo(f) } catch (e: Exception) { /* γεμάτος δίσκος: μένει μόνο στη μνήμη */ }
        return w
    }
    fun forget(disk: Boolean) { whole.clear(); if (disk) for (t in listOf("vod", "series")) file(t)?.delete() }
    private fun index(w: Whole) = synchronized(w) { w.index ?: Index(w.items, { it.t }, { it.at }).build().also { w.index = it } }
    fun warm() { for (t in listOf("vod", "series")) try { index(get(t)) } catch (e: Exception) { /* ο πάροχος δεν έχει αυτή την ενότητα */ } }
    fun list(type: String, cat: String, page: Int, search: String = "", sort: String = "added", only: Set<String>? = null): Page {
        val w = get(type); if (search.isNotEmpty()) { val r = index(w).find(search, 120) { x -> if (cat != "*") x.cat == cat else only == null || x.cat in only || x.cat.isEmpty() }; return Page(r.items.size, 120, if (page > 1) emptyList() else r.items) }
        val all = synchronized(w.sorted) { w.sorted.getOrPut(sort) { when (sort) { "name" -> { val k = HashMap<Item, String>(); for (x in w.items) k[x] = fold(x.t); w.items.sortedBy { k[it] } }; "rating" -> w.items.sortedByDescending { it.r }; else -> w.items.sortedByDescending { it.at } } } }
        val l = if (cat != "*") all.filter { it.cat == cat } else if (only != null) all.filter { it.cat in only || it.cat.isEmpty() } else all; return Page(l.size, 60, l.subList(minOf(l.size, (page - 1) * 60), minOf(l.size, page * 60)))
    }
    fun find(type: String, q: String, only: Set<String>?): List<Item> = index(get(type)).find(q, 60) { only == null || it.cat in only || it.cat.isEmpty() }.items
    companion object { const val FORMAT = 2 }
}

/* ---------- Xtream ---------- */
private val SE = Regex("^.*?S\\d+\\s*E\\d+\\s*[-–:.]*\\s*", RegexOption.IGNORE_CASE); private val SE2 = Regex("S\\d+\\s*E\\d+", RegexOption.IGNORE_CASE); private val PLAIN = Regex("^(episode|επεισόδιο)?\\s*\\d+$", RegexOption.IGNORE_CASE); private val PLAINS = Regex("^(season|σεζόν|stagione|staffel)\\s*\\d+$", RegexOption.IGNORE_CASE); private val Y4 = Regex("(19|20)\\d\\d")
open class Xtream(conf: Conf) : Source(conf) {
    override val kind get() = "xtream"
    private var alt = ""; private var zone = ""; private var offset = 0.0; private var last = ""
    private val say = mapOf("auth" to "The server did not accept the username or password. Check capitals and spaces.", "not-xtream" to "No server that uses a username and password replied at this address. Check the host and port, e.g. http://address:8080", "network" to "The server was not found. Check the host and the device’s internet connection.", "timeout" to "The server took too long to reply. Try again in a little while.", "reply" to "The server sent a reply that cannot be read. Try again in a little while.")
    protected fun words(e: Exception): Exception = say[e.kind]?.let { Say(e.kind, tx(it)) } ?: e
    protected fun api(base: String, action: String, vararg q: Pair<String, String>) = "$base/player_api.php?username=${enc(conf.login)}&password=${enc(conf.password)}" + (if (action.isEmpty()) "" else "&action=$action") + q.joinToString("") { "&${it.first}=${enc(it.second)}" }
    protected open fun <T> read(url: String, timeout: Int, f: (JsonReader) -> T): T { Http.open(url, null, timeout).use { b -> if (b.status == 401 || b.status == 403) throw Fail("auth"); try { return f(JsonReader(InputStreamReader(b.stream, Charsets.UTF_8))) } catch (e: java.net.SocketTimeoutException) { throw Fail("timeout") } catch (e: java.io.IOException) { throw Fail(if (b.status >= 500) "reply" else "not-xtream") } } }
    protected fun <T> ask(action: String, vararg q: Pair<String, String>, timeout: Int = 40000, f: (JsonReader) -> T): T = try { read(api(conf.endpoint, action, *q), timeout, f) } catch (e: Exception) { throw words(e) }

    override fun connect() {
        val u = parseXtream(conf.url) ?: throw Say("bad-url", tx("The host address is not valid.")); val other = if (u.base.startsWith("https:")) "http:" + u.base.substring(6) else "https:" + u.base.substring(5); var l = listOf(u.base); if (!u.typed || conf.endpoint == other) l = l + other; if (conf.endpoint in l) l = listOf(conf.endpoint) + (l - conf.endpoint)
        var best: Exception? = null
        for ((i, b) in l.withIndex()) { step(i + 1, l.size); try { val r = map(read(api(b, ""), 20000) { it.value() }); val ui = r["user_info"] as? Map<*, *> ?: throw Fail("not-xtream"); if (ui.containsKey("auth") && num(ui["auth"]) == 0.0) throw Fail("auth"); conf.endpoint = b; adopt(map(ui), map(r["server_info"])); return } catch (e: Exception) { if (e is Say || e.kind == "auth" || e.kind == "tls") throw words(e); if (best == null || best.kind == "network") best = e } }
        throw words(best!!)
    }
    private fun adopt(u: Map<String, Any?>, s: Map<String, Any?>) {
        val exp = num(u["exp_date"]); val day = if (exp > 0) SimpleDateFormat("d/M/yyyy", Locale.ROOT).format(Date((exp * 1000).toLong())) else ""; val st = clean(u["status"])
        if (st.contains("expired", true) || (exp > 0 && exp < now)) throw Say("blocked", if (day.isNotEmpty()) tx("The subscription expired on {day}. Renew it with your provider.", "day" to day) else tx("The subscription has expired. Renew it with your provider.")); if (st.contains("banned", true) || st.contains("disabled", true)) throw Say("blocked", tx("The provider has disabled this account."))
        val max = num(u["max_connections"]).toInt(); single = max == 1; ends = day.ifEmpty { tx("Never") }; allows = if (max > 0) txn(max, "{n} connection at a time", "{n} connections at a time") else ""; conf.formats = list(u["allowed_output_formats"]).map { clean(it) }.filter { it == "ts" || it == "m3u8" }; zone = clean(s["timezone"])
        offset = try { val f = SimpleDateFormat("yyyy-MM-dd HH:mm:ss", Locale.ROOT); f.timeZone = TimeZone.getTimeZone("UTC"); val t = f.parse(clean(s["time_now"]))!!.time / 1000.0; val n = num(s["timestamp_now"]); if (n > 0) Math.round((t - n) / 900) * 900.0 else 0.0 } catch (e: Exception) { 0.0 }
        // Ο ίδιος ο διακομιστής λέει αν οι ροές βγαίνουν από άλλη διεύθυνση. Κρατιέται ως εναλλακτική.
        alt = ""; val h = clean(s["url"]).replace(Regex("^https?://"), "").substringBefore('/').substringBefore(':'); if (h.isNotEmpty()) { val tls = clean(s["server_protocol"]) == "https"; val port = clean(if (tls) s["https_port"] else s["port"]).ifEmpty { if (tls) "443" else "80" }; val a = (if (tls) "https://" else "http://") + h + (if (port == (if (tls) "443" else "80")) "" else ":$port"); if (a != conf.endpoint) alt = a }
    }
    override fun cats(type: String): List<Cat> = tidyCats(ask(mapOf("live" to "get_live_categories", "vod" to "get_vod_categories", "series" to "get_series_categories")[type]!!) { j -> list(j.value()).mapNotNull { x -> val m = map(x); if (m["category_id"] == null) null else Cat(clean(m["category_id"]), clean(m["category_name"])) } })
    override fun channels(): List<Channel> = ask("get_live_streams", timeout = 120000) { j ->
        if (!j.isArray()) throw Fail("reply"); val out = ArrayList<Channel>(); val seen = HashSet<String>()
        j.each { val m = map(j.value()); val id = clean(m["stream_id"]); if (id.isNotEmpty() && seen.add(id)) out.add(Channel(id, clean(m["name"]).ifEmpty { "#$id" }, num(m["num"]).toInt(), id, clean(m["stream_icon"]), clean(m["category_id"]), if (num(m["tv_archive"]) > 0) maxOf(1, num(m["tv_archive_duration"]).toInt()) * 24 else 0, clean(m["epg_channel_id"]), num(m["is_adult"]) > 0)) }; out
    }
    private fun year(m: Map<String, Any?>): String { for (k in arrayOf("year", "releaseDate", "release_date", "releasedate")) Y4.find(clean(m[k]))?.let { return it.value }; return yearOf(clean(m["name"])) }
    override fun fetch(type: String): List<Item> = ask(if (type == "vod") "get_vod_streams" else "get_series", timeout = 150000) { j ->
        if (!j.isArray()) throw Fail("reply"); val out = ArrayList<Item>(); val seen = HashSet<String>(); val vod = type == "vod"; val key = if (vod) "stream_id" else "series_id"
        j.each { val m = map(j.value()); val id = clean(m[key]); if (id.isNotEmpty() && seen.add(id)) { val r = num(m["rating"]).let { if (it > 0) it else num(m["rating_5based"]) * 2 }
            out.add(Item(id, type, clean(m["name"] ?: m["title"]).ifEmpty { tx("Untitled") }, year(m), art(clean(if (vod) m["stream_icon"] ?: m["cover"] else m["cover"] ?: m["stream_icon"])), r, clean(m["plot"]), clean(m["genre"]), clean(m["director"]), clean(m["cast"]), if (vod) clean(m["container_extension"]).ifEmpty { "mp4" } else "", clean(m["category_id"]), num(if (vod) m["added"] else m["last_modified"] ?: m["added"]))) } }; out
    }
    private fun art(u: String) = if (u.isEmpty() || u.startsWith("http") || u.startsWith("demo:")) u else try { URL(URL(conf.endpoint + "/"), u).toString() } catch (e: Exception) { "" }
    override fun details(it: Item) {
        if (it.ser || it.full) return; val r = map(ask("get_vod_info", "vod_id" to it.id, timeout = 25000) { j -> j.value() }); val i = map(r["info"] as? Map<*, *> ?: emptyMap<String, Any?>()); fun v(a: String, vararg k: String) = k.map { x -> clean(i[x]) }.firstOrNull { x -> x.isNotEmpty() } ?: a
        it.d = v(it.d, "plot", "description"); it.dir = v(it.dir, "director"); it.act = v(it.act, "cast", "actors"); it.g = v(it.g, "genre"); if (it.y.isEmpty()) it.y = year(i); num(i["duration_secs"]).let { s -> if (s > 0) it.dur = Math.round(s / 60).toInt() }; num(i["rating"]).let { s -> if (s > 0) it.r = s }; if (it.img.isEmpty()) it.img = art(v("", "movie_image", "cover_big")); clean(map(r["movie_data"] as? Map<*, *>)["container_extension"]).let { s -> if (s.isNotEmpty()) it.cmd = s }
        val vd = map((i["video"] as? List<*>)?.firstOrNull() ?: i["video"]); val ad = map((i["audio"] as? List<*>)?.firstOrNull() ?: i["audio"]); val w = num(vd["width"]).toInt(); if (w > 0) it.tech = listOf(if (w >= 3200) "4K" else if (w >= 1800) "1080p" else if (w >= 1200) "720p" else "${num(vd["height"]).toInt()}p", codec(clean(vd["codec_name"])), codec(clean(ad["codec_name"]))).filter { x -> x.isNotEmpty() }.joinToString(", "); it.full = true
    }
    override fun seasons(it: Item): List<Season> {
        val r = map(ask("get_series_info", "series_id" to it.id) { j -> j.value() }); val i = map(r["info"] as? Map<*, *>); if (it.d.isEmpty()) it.d = clean(i["plot"]); if (it.dir.isEmpty()) it.dir = clean(i["director"]); if (it.act.isEmpty()) it.act = clean(i["cast"]); if (it.g.isEmpty()) it.g = clean(i["genre"]); it.full = true
        val names = HashMap<Int, String>(); for (s in list(r["seasons"])) { val m = map(s); names[num(m["season_number"]).toInt()] = clean(m["name"]) }; val by = java.util.TreeMap<Int, ArrayList<Ep>>()
        fun add(x: Any?, s0: Int) { val m = map(x); val id = clean(m["id"]); if (id.isEmpty()) return; val s = if (m["season"] == null) s0 else num(m["season"]).toInt(); val l = by.getOrPut(s) { ArrayList() }; val n = num(m["episode_num"]).toInt().let { v -> if (v > 0) v else l.size + 1 }; val t = clean(m["title"]); var c = SE.replaceFirst(t, "").trim(); if (c.isEmpty() && !SE2.containsMatchIn(t)) c = t; if (c.isEmpty() || PLAIN.matches(c) || c == it.t) c = tx("Episode {n}", "n" to n); l.add(Ep(n, c, id + "." + clean(m["container_extension"]).ifEmpty { "mp4" }, num(map(m["info"] as? Map<*, *>)["duration_secs"]).toInt())) }
        when (val e = r["episodes"]) { is Map<*, *> -> for ((k, l) in e) for (x in list(l)) add(x, k.toString().toIntOrNull() ?: 1); is List<*> -> e.forEachIndexed { n, l -> if (l is List<*>) l.forEach { x -> add(x, n + 1) } else add(l, 1) } }
        return seasonNames(by.map { (s, l) -> Season(s, names[s] ?: "", l.sortedBy { x -> x.n }) })
    }
    protected fun seasonNames(l: List<Season>) = l.map { s -> Season(s.s, if (s.n.isEmpty() || PLAINS.matches(s.n)) (if (s.s > 0) tx("Season {n}", "n" to s.s) else tx("Extras")) else s.n, s.eps) }.sortedBy { if (it.s == 0) 999 else it.s }

    private val cred get() = enc(conf.login) + "/" + enc(conf.password) + "/"
    private fun from(attempt: Int) = if (attempt > 1 && alt.isNotEmpty()) alt else conf.endpoint
    // Στο Android το σκέτο TS ξεκινά πιο γρήγορα από το HLS και δίνει όλα τα κομμάτια ήχου: δοκιμάζεται πρώτο.
    // Ζυγή προσπάθεια TS, μονή HLS: έτσι ό,τι θυμάται ένα κανάλι ισχύει και όταν αλλάξει η γενική προτίμηση.
    override fun first(pref: String) = if ((if (pref != "auto") pref else conf.fmt.ifEmpty { if (conf.formats.isEmpty() || "ts" in conf.formats) "ts" else "m3u8" }) == "ts") 0 else 1
    override fun liveLink(c: Channel, attempt: Int): String { last = if (attempt % 2 == 0) "ts" else "m3u8"; return from(attempt) + "/live/" + cred + c.cmd + "." + last }
    // Η γενική προτίμηση αλλάζει μόνο αν δύο κανάλια στη σειρά έπαιξαν με την άλλη μορφή, όχι επειδή ένα κανάλι δίνει μόνο HLS.
    private var other = 0
    override fun worked(): Boolean { if (last.isEmpty()) return false; val usual = if (first("auto") == 0) "ts" else "m3u8"; if (last == usual) { other = 0; if (conf.fmt.isEmpty()) { conf.fmt = last; return true }; return false }; if (++other < 2) return false; other = 0; conf.fmt = last; return true }
    override fun vodLink(it: Item, ep: Ep?, attempt: Int) = from(attempt) + if (ep != null) "/series/" + cred + ep.cmd else "/movie/" + cred + it.id + "." + it.cmd.ifEmpty { "mp4" }
    private fun stamp(sec: Double): String { val f = SimpleDateFormat("yyyy-MM-dd:HH-mm", Locale.ROOT); val known = zone.isNotEmpty() && (zone == "UTC" || zone == "GMT" || TimeZone.getTimeZone(zone).id != "GMT"); f.timeZone = TimeZone.getTimeZone(if (known) zone else "UTC"); return f.format(Date(((sec + if (known) 0.0 else offset) * 1000).toLong())) }
    override fun archiveLink(p: Show, attempt: Int) = from(attempt) + "/timeshift/" + cred + Math.ceil((p.e - p.s) / 60 + 2).toInt() + "/" + stamp(p.s) + "/" + p.ch + (if (attempt % 2 == 1) ".m3u8" else ".ts")

    override fun epgBulk(hours: Int, chans: List<Channel>) = Source.xmltv(conf.endpoint + "/xmltv.php?username=" + enc(conf.login) + "&password=" + enc(conf.password), chans, hours, false)
    private fun rows(j: JsonReader): List<Prog> = list(map(j.value())["epg_listings"]).mapNotNull { val m = map(it); val s = num(m["start_timestamp"]).toInt(); if (s == 0) null else { val e = num(m["stop_timestamp"]).toInt(); Prog(s, if (e > 0) e else s + 1800, Http.unb64(clean(m["title"])), Http.unb64(clean(m["description"])).take(500), clean(m["id"]), num(m["has_archive"]) > 0) } }
    override fun epgShort(id: String) = ask("get_short_epg", "stream_id" to id, "limit" to "20", timeout = 20000) { rows(it) }
    override fun epgTable(id: String) = ask("get_simple_data_table", "stream_id" to id, timeout = 30000) { rows(it) }
}
fun Source.Companion.xmltv(url: String, chans: List<Channel>, hours: Int, byName: Boolean): HashMap<String, ArrayList<Prog>> {
    val w = chans.map { Want(it.id, it.x, if (!byName && it.x.isNotEmpty()) emptyList() else nameKeys(it.n) + if (it.n2.isNotEmpty()) nameKeys(it.n2) else emptyList()) }
    Http.open(url, null, 60000).use { b -> if (b.status >= 400) throw Fail("http", "HTTP ${b.status}"); return Xmltv.limit(Xmltv(w, now - (if (chans.size > 1500) 2 else 48) * 3600, now + hours * 3600.0).read(BufferedReader(InputStreamReader(b.stream, Charsets.UTF_8), 65536)).out, 90000) }
}

/* ---------- M3U ---------- */
class Playlist(conf: Conf) : Source(conf) {
    override val kind get() = "m3u"
    private var data: M3u? = null; private var at = 0.0
    private val say = mapOf("not-m3u" to "This address does not return an M3U playlist. Check the link.", "empty" to "The playlist has no channels in it.", "auth" to "The server refused the playlist. The link may have expired.", "http" to "The playlist is not available right now. Try again in a little while.", "network" to "The server was not found. Check the link and the device’s internet connection.", "timeout" to "The server took too long to reply. Try again in a little while.")
    @Synchronized private fun load(fresh: Boolean = false): M3u {
        data?.let { if (!fresh && now - at < 6 * 3600) return it }
        try { Http.open(conf.url, null, 60000).use { b -> if (b.status == 401 || b.status == 403) throw Fail("auth"); if (b.status >= 400) throw Fail("http"); val l = M3u(conf.url); var n = 0; BufferedReader(InputStreamReader(b.stream, Charsets.UTF_8), 65536).useLines { s -> for (x in s) { l.line(x); if (++n == 200 && !l.ok && !l.single) throw Fail("not-m3u") } }; l.end(); if (!l.ok) throw Fail("not-m3u"); if (l.live.isEmpty() && l.vod.isEmpty() && l.series.isEmpty()) throw Fail("empty"); data = l; at = now; conf.found = l.epg; return l } } catch (e: java.net.SocketTimeoutException) { throw Say("timeout", tx(say["timeout"]!!)) } catch (e: Exception) { throw say[e.kind]?.let { Say(e.kind, tx(it)) } ?: e }
    }
    override fun connect() { val u = listUrl(conf.url); if (u.isEmpty()) throw Say("bad-url", tx("The address is not valid.")); conf.url = u; if (conf.endpoint != u) { step(1, 1); load(); conf.endpoint = u } }
    override fun cats(type: String) = tidyCats(load().cats[type]!!)
    override fun channels(): List<Channel> { val fresh = data != null && now - at > 60; return load(fresh).live }
    override fun fetch(type: String): List<Item> = load().let { if (type == "vod") it.vod else it.series }
    override fun seasons(it: Item) = load().seasons(it.id).map { s -> Season(s.s, if (s.s > 0) tx("Season {n}", "n" to s.s) else tx("Extras"), s.eps.map { e -> if (e.t.isEmpty()) Ep(e.n, tx("Episode {n}", "n" to e.n), e.cmd) else e }) }
    override fun liveLink(c: Channel, attempt: Int) = c.cmd
    override fun vodLink(it: Item, ep: Ep?, attempt: Int) = ep?.cmd ?: it.cmd
    override fun archiveLink(p: Show, attempt: Int) = catchup(Lib.byId[p.ch] ?: throw Fail("link"), p.s, p.e, now)
    override fun epgBulk(hours: Int, chans: List<Channel>): HashMap<String, ArrayList<Prog>> { val u = conf.epg.ifEmpty { conf.found }; return if (u.isEmpty()) HashMap() else Source.xmltv(u, chans, hours, true) }
}
fun codec(s: String): String { val c = s.lowercase(); return when { c.isEmpty() || c == "none" -> ""; Regex("hev|hvc|h\\.?265").containsMatchIn(c) -> "HEVC"; Regex("avc|h\\.?264").containsMatchIn(c) -> "H.264"; Regex("av01|av1").containsMatchIn(c) -> "AV1"; Regex("vp0?9").containsMatchIn(c) -> "VP9"; Regex("vp0?8").containsMatchIn(c) -> "VP8"; Regex("dvh|dolby-vision").containsMatchIn(c) -> "Dolby Vision"; Regex("mpg2|mpeg-?2|mp2v|mpgv|mpeg2").containsMatchIn(c) -> "MPEG-2"; Regex("dts|dca").containsMatchIn(c) -> "DTS"; Regex("true-?hd|mlp").containsMatchIn(c) -> "TrueHD"; Regex("ec-?3|eac-?3|ddp").containsMatchIn(c) -> "Dolby Digital+"; Regex("ac-?3").containsMatchIn(c) -> "Dolby Digital"; Regex("aac|mp4a").containsMatchIn(c) -> "AAC"; Regex("opus").containsMatchIn(c) -> "Opus"; Regex("vorbis").containsMatchIn(c) -> "Vorbis"; Regex("flac").containsMatchIn(c) -> "FLAC"; Regex("mp2|mpeg-l2|mpega").containsMatchIn(c) -> "MP2"; Regex("mp3|audio/mpeg").containsMatchIn(c) -> "MP3"; else -> "" } }
