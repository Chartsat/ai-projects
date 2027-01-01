package tv.kyma

import java.net.URL
import java.util.Calendar
import java.util.TimeZone

// Λίστες M3U: διαβάζονται γραμμή γραμμή και χωρίζονται σε κανάλια, ταινίες και σειρές.
private val VIDEO = Regex("\\.(mp4|mkv|avi|mov|wmv|m4v|webm|mpe?g|flv|divx)$", RegexOption.IGNORE_CASE)
private val EPISODE = Regex("^(.*?)[\\s._\\-–|:(\\[]*\\bS(\\d{1,3})\\s*[._\\- ]?\\s*E(\\d{1,4})\\b[\\s._\\-–:)\\]]*(.*)$", RegexOption.IGNORE_CASE)
private val ATTR = Regex("([\\w-]+)\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)')"); private val YEAR = Regex("[(\\[]((?:19|20)\\d\\d)[)\\]]"); private val SCHEME = Regex("^[a-zA-Z][\\w+.-]*:"); private val SINGLE = Regex("^#EXT-X-(TARGETDURATION|STREAM-INF|MEDIA-SEQUENCE)", RegexOption.IGNORE_CASE); private val UAGENT = Regex("user-agent=([^&]+)", RegexOption.IGNORE_CASE); private val EDGE = Regex("\\s+")
fun yearOf(t: String) = YEAR.find(t)?.groupValues?.get(1) ?: ""

class M3u(private val base: String) {
    val live = ArrayList<Channel>(); val vod = ArrayList<Item>(); val series = ArrayList<Item>(); val cats = mapOf("live" to ArrayList<Cat>(), "vod" to ArrayList(), "series" to ArrayList())
    var epg = ""; var ok = false; var single = false
    private var head: Map<String, String> = emptyMap(); private val ids = HashMap<String, Int>(); private val groups = HashMap<String, String>(); private val shows = HashMap<String, Item>(); private val eps = HashMap<String, ArrayList<Triple<Int, Int, Ep>>>()
    private var a: Map<String, String>? = null; private var title = ""; private var sec = 0.0; private var grp = ""; private var ua = ""
    // Σταθερό id από το όνομα και την κατηγορία: η διεύθυνση συχνά αλλάζει σε κάθε ανανέωση της λίστας.
    private fun hash(s: String): String { var x = 0xdeadbeefL.toInt(); var y = 0x41c6ce57; for (c in s) { x = (x xor c.code) * 2654435761L.toInt(); y = (y xor c.code) * 1597334677 }; x = ((x xor (x ushr 16)) * 2246822507L.toInt()) xor ((y xor (y ushr 13)) * 3266489909L.toInt()); y = ((y xor (y ushr 16)) * 2246822507L.toInt()) xor ((x xor (x ushr 13)) * 3266489909L.toInt()); return (((y.toLong() and 0x1fffff) shl 32) or (x.toLong() and 0xffffffffL)).toString(36) }
    private fun id(s: String): String { val h = hash(s); val n = ids[h] ?: 0; ids[h] = n + 1; return if (n > 0) "$h-$n" else h }
    private fun group(kind: String, t: String): String = groups.getOrPut("$kind|$t") { (if (t.isEmpty()) "-" else hash(t)).also { cats[kind]!!.add(Cat(it, t)) } }
    private fun attrs(s: String): Pair<Map<String, String>, Int> { val o = HashMap<String, String>(); var end = 0; for (m in ATTR.findAll(s)) { o[m.groupValues[1].lowercase()] = (m.groupValues[2].ifEmpty { m.groupValues[3] }).trim(); end = m.range.last + 1 }; return o to end }

    fun line(raw: String) {
        val s = raw.trim().trimStart('\uFEFF'); if (s.isEmpty()) return
        if (s[0] != '#') { if (a != null) add(s); return }
        when {
            s.startsWith("#EXTINF", true) -> { val (m, end) = attrs(s); val c = s.indexOf(',', if (end > 0) end else 8); a = m; title = if (c < 0) "" else EDGE.replace(s.substring(c + 1), " ").trim(); sec = s.drop(8).takeWhile { it.isDigit() || it == '.' || it == '-' }.toDoubleOrNull() ?: 0.0; ok = true }
            s.startsWith("#EXTM3U", true) -> { head = attrs(s).first; ok = true; epg = (head["url-tvg"] ?: head["x-tvg-url"] ?: head["tvg-url"] ?: "").split(',', ' ').firstOrNull { it.startsWith("http", true) } ?: "" }
            s.startsWith("#EXTGRP:", true) -> grp = s.substring(8).trim(); s.startsWith("#EXTVLCOPT:http-user-agent=", true) -> ua = s.substring(s.indexOf('=') + 1).trim(); SINGLE.containsMatchIn(s) -> single = true
        }
    }
    private fun add(raw: String) {
        val a = this.a!!; var agent = ua.ifEmpty { a["user-agent"] ?: "" }; val cut = raw.indexOf('|'); var url = raw; val g = (a["group-title"] ?: grp).split(';')[0].trim(); val t = title; val len = sec; this.a = null; grp = ""; ua = ""
        if (cut > 0) { url = raw.substring(0, cut); UAGENT.find(raw.substring(cut))?.let { agent = try { java.net.URLDecoder.decode(it.groupValues[1], "UTF-8") } catch (e: Exception) { it.groupValues[1] } } }
        if (!SCHEME.containsMatchIn(url)) url = try { URL(URL(base), url).toString() } catch (e: Exception) { return }
        val path = url.substringBefore('?').substringBefore('#'); val name = t.ifEmpty { a["tvg-name"] ?: path.substringAfterLast('/') }; val img = a["tvg-logo"] ?: a["logo"] ?: ""
        val inSeries = path.contains("/series/", true); val film = path.contains("/movie/", true) || VIDEO.containsMatchIn(path); val ep = if (film || inSeries) EPISODE.find(name) else null
        if (ep != null || inSeries) {
            val st = ep?.groupValues?.get(1)?.trim()?.ifEmpty { null } ?: name; val key = st.lowercase() + "|" + g
            val s = shows.getOrPut(key) { Item(id("s|$key"), "series", st, yearOf(st), img, cat = group("series", g), at = -series.size.toDouble()).also { series.add(it); eps[it.id] = ArrayList() } }; if (s.img.isEmpty()) s.img = img
            val l = eps[s.id]!!; val n = ep?.groupValues?.get(3)?.toInt() ?: l.size + 1; l.add(Triple(ep?.groupValues?.get(2)?.toInt() ?: 1, n, Ep(n, ep?.groupValues?.get(4)?.trim() ?: "", url)))
        } else if (film) vod.add(Item(id("v|$name|$g"), "vod", name, yearOf(name), img, cmd = url, cat = group("vod", g), at = -vod.size.toDouble(), dur = if (len > 60) Math.round(len / 60).toInt() else 0, ua = agent))
        else {
            val cu = (a["catchup"] ?: a["catchup-type"] ?: head["catchup"] ?: "").lowercase(); val src = a["catchup-source"] ?: head["catchup-source"] ?: ""; val d = num(a["catchup-days"] ?: a["tvg-rec"] ?: a["timeshift"] ?: head["catchup-days"]).toInt(); val n2 = a["tvg-name"] ?: ""
            live.add(Channel(id("l|$name|$g"), name, num(a["tvg-chno"] ?: a["channel-number"]).toInt(), url, img, group("live", g), if (cu.isNotEmpty() || src.isNotEmpty() || num(a["tvg-rec"]) > 0) (if (d > 0) d else 3) * 24 else 0, a["tvg-id"] ?: "", false, if (n2 != name) n2 else "", agent, if (cu.isEmpty() && src.isNotEmpty()) "default" else cu, src))
        }
    }
    fun end(): M3u { if (single && live.isEmpty() && vod.isEmpty()) { ok = true; a = emptyMap(); title = ""; add(base) }; return this }
    fun seasons(id: String): List<Season> = (eps[id] ?: emptyList<Triple<Int, Int, Ep>>()).groupBy { it.first }.toSortedMap().map { (s, l) -> Season(s, "", l.sortedBy { it.second }.map { it.third }) }
}

// Διεύθυνση για εκπομπή που πέρασε, με όποιον τρόπο δηλώνει η λίστα.
private val XC = Regex("^(https?://[^/]+)/(?:live/)?([^/]+)/([^/]+)/(\\d+)(?:\\.\\w+)?$")
fun catchup(c: Channel, from: Double, to: Double, at: Double): String {
    val s = from.toLong(); val e = to.toLong(); val n = at.toLong(); val len = e - s; val cal = Calendar.getInstance(TimeZone.getTimeZone("UTC")); cal.timeInMillis = s * 1000; fun p(f: Int, add: Int = 0) = "%02d".format(cal.get(f) + add)
    val y = cal.get(Calendar.YEAR).toString(); val mo = p(Calendar.MONTH, 1); val d = p(Calendar.DAY_OF_MONTH); val h = p(Calendar.HOUR_OF_DAY); val mi = p(Calendar.MINUTE)
    fun fill(x: String): String { var r = x.replace("$", "\u0001"); for ((k, v) in listOf("utc" to s, "start" to s, "timestamp" to s, "utcend" to e, "end" to e, "lutc" to n, "now" to n, "offset" to n - s, "duration" to len)) r = r.replace("\u0001{$k}", "$v").replace("{$k}", "$v"); r = Regex("\u0001?\\{offset:\\d+\\}").replace(r, "${n - s}"); r = Regex("\u0001?\\{duration:(\\d+)\\}").replace(r) { "${Math.ceil(len.toDouble() / it.groupValues[1].toInt()).toLong()}" }; return r.replace("{Y}", y).replace("{m}", mo).replace("{d}", d).replace("{H}", h).replace("{M}", mi).replace("{S}", p(Calendar.SECOND)).replace("\u0001", "$") }
    val u = c.cmd; if (c.cuSrc.isNotEmpty()) return if (c.cuSrc.startsWith("http", true) && c.cu != "append") fill(c.cuSrc) else u + fill(c.cuSrc)
    val x = XC.find(u); if (x != null && c.cu in setOf("xc", "default", "")) return "${x.groupValues[1]}/timeshift/${x.groupValues[2]}/${x.groupValues[3]}/${Math.ceil(len / 60.0 + 2).toInt()}/$y-$mo-$d:$h-$mi/${x.groupValues[4]}.ts"
    if (c.cu.startsWith("flussonic") || c.cu == "fs") return Regex("/(?:index|video|mono|playlist)?\\.?m3u8|/mpegts(?=$|\\?)", RegexOption.IGNORE_CASE).replaceFirst(u, "/archive-$s-$len.m3u8")
    return u + (if ('?' in u) "&" else "?") + "utc=$s&lutc=$n"
}
