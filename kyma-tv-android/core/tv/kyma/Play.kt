package tv.kyma

import java.util.Locale

// Αναπαραγωγή: ζωντανά κανάλια, replay από το αρχείο του παρόχου, ταινίες και επεισόδια.
class Trouble(val text: String, val detail: String, var auto: Boolean = false)
object Play : Listener {
    var mode = ""; private set; var full = false; private set; var ch: Channel? = null; private set; var prog: Show? = null; private set; var it: Item? = null; private set; var ep: Ep? = null; private set; var season: Season? = null; private set; private var seasons: List<Season>? = null; var genre = "*"; private set; var state = "idle"; private set
    val behind get() = mode == "live" && !full
    private const val VLC = "VLC/3.0.20 LibVLC/3.0.20"; private val WAIT = longArrayOf(400, 1000, 2000, 3000, 5000); private val BUF = intArrayOf(1500, 4000, 8000); private val BUSY = setOf(403, 429, 456, 458, 509)
    private var be: Engine? = null; private var sys = false; private var seq = 0; private var sid = 0; private var attempt = 0; private var drops = 0; private var good = false; private var counted = false; private var reconnecting = false; private var buffering = false; private var err: Trouble? = null; private var info: Info? = null; private var subOn: String? = null
    private var lastUrl = ""; private var lastUa = ""; private var lastStop = 0L; private var prev: Channel? = null; private var startPos = 0.0; private var savedAt = 0.0; private var hits = ArrayList<Pair<String, Double>>(); private var digits = ""; private var seekTo = -1.0; private var seekN = 0; private var asleep = -1.0
    private val steady = Later(12000); private val again = Later(); private val tuneSoon = Later(260); private val osdT = Later(); private val digT = Later(1500); private val commit = Later(550); private val slowBuf = Later(450)
    private val osdA = Anim(200f); private val listA = Anim(180f); private var osd = false; private val cover = Anim(250f)
    // Τι έμαθε η εφαρμογή για κάθε κανάλι: ποιος τρόπος παίζει, πόσο απόθεμα θέλει, ποια εικόνα διάλεξες.
    private fun know(id: String) = map(Store.obj("tune")[id]); private fun learn(id: String, vararg p: Pair<String, Any?>) { val m = LinkedHashMap(know(id)); for ((k, v) in p) if (v == null) m.remove(k) else m[k] = v; Store.set("tune", if (m.isEmpty()) Store.obj("tune") - id else Store.obj("tune") + (id to m)) }
    private val mine get() = ch?.id ?: it?.let { "v" + it.type + it.id } ?: "x"

    /* ---------- player ---------- */
    private fun engine(): Engine { val c = App.conf; val want = if (c?.demo == true) "demo" else if (sys || Settings.s("engine") == "system") "sys" else "exo"; if (be != null && beKey == want) return be!!; be?.listen(null); be?.stop(); val e = if (want == "demo") Sample() else Ui.host.engine(want == "sys"); e.listen(this); e.subSize(Settings.s("subSize")); be = e; beKey = want; return e }
    private var beKey = ""
    fun fresh() { if (mode.isEmpty()) { be?.listen(null); be?.stop(); be = null; beKey = "" } }
    // Η οθόνη του Android ξαναφτιάχτηκε: ο player πρέπει να δεθεί με την καινούργια.
    fun detach() { be?.listen(null); be = null; beKey = "" }
    fun report() = be?.report() ?: emptyList()
    override fun state(s: String) { if (s == "playing" && state != "playing" && state != "paused") Ui.host.log("playing $mode ${be?.name}"); state = s; if (s == "playing") { err = null; reconnecting = false; slowBuf.stop(); buffering = false; cover.to(1f); steady.go { settled() }; Ui.host.awake(true) } else if (s == "paused") Ui.host.awake(false); Ui.host.redraw() }
    override fun buffer(on: Boolean) { if (!on) { slowBuf.stop(); buffering = false; Ui.host.redraw() } else if (state != "idle" && !slowBuf.busy) slowBuf.go { buffering = true; Ui.host.redraw() } }
    override fun info(i: Info) { info = i; Ui.host.redraw() }
    override fun time() { val b = be ?: return; if (mode == "live" || state != "playing") return; if (b.pos > 1) startPos = b.pos; if (Math.abs(now - savedAt) > 10) savePos(); if (osd) Ui.host.redraw() }
    // Δώδεκα δευτερόλεπτα χωρίς πρόβλημα: αυτός ο τρόπος δουλεύει, κράτησέ τον.
    private fun settled() { good = true; drops = 0; val c = ch; if (mode != "live" || c == null) return; if (!counted) { counted = true; Lib.watched(c.id) }; if (Lib.source?.worked() == true) App.save(); val k = know(c.id); val way = (k["way"] as? Number)?.toInt() ?: -1; val sure = if (attempt == first()) -1 else attempt; if (way != sure || (k["sys"] == true) != sys) learn(c.id, "way" to if (sure < 0) null else sure, "sys" to if (sys) true else null) }
    private fun first() = Lib.source?.first(Settings.s("format")) ?: 0
    private fun begin(c: Channel) { val k = know(c.id); attempt = (k["way"] as? Number)?.toInt() ?: first(); sys = k["sys"] == true }
    private fun facts(): List<String> { val i = info ?: return emptyList(); return listOf(quality(i.w, i.h), if (i.fps >= 47) "${Math.round(i.fps)} fps" else "", i.hdr, i.vc, if (i.ac.isEmpty()) "" else i.ac + if (i.ch == 6) " 5.1" else if (i.ch == 8) " 7.1" else "").filter { it.isNotEmpty() } }
    // Πάροχοι με μία σύνδεση χρειάζονται μια ανάσα για να δουν ότι έκλεισε το προηγούμενο κανάλι.
    private fun breathe(me: Int, f: () -> Unit) { val w = (if (Lib.source?.single == true) 450 else 100) - (Ui.host.uptime() - lastStop); if (w > 0 && lastStop > 0) Ui.host.later(w) { if (me == seq) f() } else f() }
    private fun full(v: Boolean) { full = v; if (!v) { closeList(); hideOsd() }; Ui.host.redraw() }
    private fun halt() { be?.let { if (it.state != "idle") { it.stop(); lastStop = Ui.host.uptime() } } }
    private fun reset() { seq++; sid++; again.stop(); steady.stop(); tuneSoon.stop(); commit.stop(); slowBuf.stop(); attempt = 0; drops = 0; good = false; reconnecting = false; info = null; subOn = null; err = null; seekTo = -1.0; seekN = 0; sys = false; cover.to(0f, true); halt(); state = "idle" }

    /* ---------- ζωντανά ---------- */
    fun live(c: Channel, g: String? = null, soft: Boolean = false) {
        if (!g.isNullOrEmpty()) genre = g; if (mode == "live" && ch?.id == c.id && state != "error" && state != "idle") { full(true); osd(4500); return }
        savePos(true); if (mode == "live" && ch != null && ch!!.id != c.id) prev = ch; reset(); mode = "live"; ch = c; prog = null; it = null; ep = null; season = null; seasons = null; full(true); buffering = true; Epg.need(listOf(c.id)); osd(6000); Recent.add(c.id); Store.set("last", mapOf("ch" to c.id, "genre" to genre)); counted = false; begin(c); if (soft) tuneSoon.go { tune() } else tune()
    }
    private fun stream(url: String, live: Boolean, start: Double, length: Double, t: String): Stream { val k = know(mine); val vlc = attempt % 4 >= 2; lastUrl = url; lastUa = (ch?.ua ?: it?.ua ?: "").ifEmpty { if (vlc) VLC else Http.agent }; val sl = Settings.s("subLang"); val b = Settings.i("buffer"); return Stream(url, live, start, lastUa, clean(k["al"]).ifEmpty { Settings.s("audioLang") }, clean(k["sl"]).ifEmpty { if (sl == "auto") lang else sl }, num(k["q"]).toInt(), Settings.i("maxH"), clean(k["asp"]).ifEmpty { Settings.s("aspect") }, if (b > 0) b * 1000 else if (live) BUF[num(k["buf"]).toInt().coerceIn(0, 2)] else 2500, length, t) }
    private fun tune() { val me = ++seq; val c = ch ?: return; val s = Lib.source ?: return; breathe(me) { try { engine().open(stream(s.liveLink(c, attempt), true, 0.0, 0.0, c.n)) } catch (e: Exception) { error(PlayError("source", text = explain(e), fatal = true)) } } }
    fun zap(d: Int) { val c = ch ?: return; var l = Lib.vis(genre); if (l.none { it.id == c.id }) { genre = "*"; l = Lib.vis() }; if (l.size < 2) return; val i = l.indexOfFirst { it.id == c.id }; live(l[(i + d + l.size) % l.size], soft = true) }

    /* ---------- αρχείο, ταινίες, επεισόδια ---------- */
    fun archive(p: Show) { savePos(true); reset(); mode = "archive"; ch = Lib.byId[p.ch]; prog = p; it = null; ep = null; season = null; seasons = null; full(true); startVod(0.0) }
    fun vod(x: Item, e: Ep? = null, s: Season? = null, all: List<Season>? = null, start: Double = 0.0) { savePos(true); reset(); mode = "vod"; it = x; ep = e; season = s; seasons = all; ch = null; prog = null; full(true); startVod(start) }
    private fun startVod(start: Double) { val me = ++seq; startPos = start; buffering = true; osd(6000); val s = Lib.source ?: return; val p = prog; breathe(me) { try { engine().open(if (mode == "archive") stream(s.archiveLink(p!!, attempt), false, start, p.e - p.s, p.t) else stream(s.vodLink(it!!, ep, attempt), false, start, 0.0, it!!.t)) } catch (e: Exception) { error(PlayError("source", text = explain(e), fatal = true)) } } }
    private fun total(): Double { be?.length?.let { if (it > 0) return it }; prog?.let { return it.e - it.s }; ep?.let { if (it.dur > 0) return it.dur.toDouble() }; return (it?.dur ?: 0) * 60.0 }
    private fun savePos(end: Boolean = false) { val b = be ?: return; val x = it ?: return; if (mode != "vod" || b.pos < 5 || (state != "playing" && state != "paused")) return; savedAt = now; Progress.save(Progress.key(x, ep, season?.s ?: 1), b.pos, total(), x, ep, season?.s ?: 0); if (end) Ui.host.bg { Store.flush() } }
    private fun nextEp(): Pair<Ep, Season>? { val e = ep ?: return null; val s = season ?: return null; val l = seasons ?: return null; val i = s.eps.indexOfFirst { it.n == e.n }; s.eps.getOrNull(i + 1)?.let { return it to s }; val s2 = l.getOrNull(l.indexOf(s) + 1); return s2?.eps?.firstOrNull()?.let { it to s2 } }
    override fun end() {
        if (mode == "live") return error(PlayError("end", "end")); if (mode == "vod") { val x = it!!; Progress.save(Progress.key(x, ep, season?.s ?: 1), 1.0, 1.0, x, ep, season?.s ?: 0); val n = nextEp(); if (n != null && Settings.b("autoplay")) { toast(tx("Next: {name}", "name" to n.first.t), "next"); state = "idle"; return vod(x, n.first, n.second, seasons) } }; state = "idle"; stop()
    }

    /* ---------- όταν κάτι πάει στραβά ---------- */
    override fun error(e: PlayError) {
        val me = seq; if (mode.isEmpty()) return; steady.stop(); Ui.host.log("state error ${e.kind} ${e.http} ${e.detail}"); val live = mode == "live"; val c = ch; lastStop = Ui.host.uptime(); state = "error"; buffering = true; fun retry(ms: Long) { Ui.host.redraw(); again.go(ms) { if (me == seq) { if (live) tune() else startVod(maxOf(startPos, 0.0)) } } }
        if (live && c != null && good && e.kind in setOf("stall", "network", "end", "timeout", "unknown")) { hits.removeAll { it.first != c.id || now - it.second > 360 }; hits.add(c.id to now); if (hits.size >= 2) { learn(c.id, "buf" to minOf(2, num(know(c.id)["buf"]).toInt() + 1)); hits.clear() } }
        // Έπαιζε κανονικά και κόπηκε: ίδιος τρόπος ξανά, με υπομονή. Στις ταινίες συνεχίζει από το ίδιο σημείο.
        if (good && !e.fatal && drops < 14) { val w = WAIT[minOf(drops, 4)]; drops++; if (drops == 7) attempt++; if (drops > 1) { reconnecting = true; osd(6000) }; return retry(w) }
        // Άγνωστη μορφή: δοκιμάζει και τον βασικό player της συσκευής, πριν αλλάξει τρόπο σύνδεσης.
        if (e.kind == "format" && !sys && !e.fatal && Settings.s("engine") == "auto" && App.conf?.demo != true) { sys = true; drops++; return retry(150) }; if (sys) sys = false
        attempt++; drops++; if (!e.fatal && drops < 6) return retry(if (e.http in BUSY) 2500 else 300L + drops * 300)
        buffering = false; if (e.text.isNotEmpty()) return show(e, e.text, live); val def = if (e.kind == "format") tx("This device does not support the format of this stream.") else tx("The stream did not start. It may be down for the moment."); err = Trouble(def, e.detail); Ui.host.redraw(); val u = lastUrl; val a = lastUa
        Ui.work({ Http.open(u, a, 12000).use { it.status } }, { x -> if (me == seq) show(e, if (x.kind == "timeout" || x.kind == "network") tx("The stream’s server is not responding right now.") else def, live) }) { s -> if (me == seq) show(e, probe(s, def), live) }
    }
    // Ένα κανάλι που επιστρέφει παίζει μόνο του, χωρίς να πατήσεις τίποτα.
    private fun show(e: PlayError, text: String, live: Boolean) { val me = seq; err = Trouble(text, e.detail); if (live && e.kind != "format" && !e.fatal) { err!!.auto = true; again.go(20000) { if (me == seq && mode == "live" && err != null) { drops = 4; begin(ch!!); tune() } } }; Ui.host.redraw() }
    private fun probe(s: Int, def: String) = when { s == 456 || s == 458 || s == 429 || s == 509 -> tx("The subscription is already playing on another device and does not allow a second connection ({code}).", "code" to s); s == 401 || s == 403 -> tx("The server refused the stream ({code}). It may not be part of your subscription.", "code" to s); s == 404 || s == 410 -> tx("This stream no longer exists on the server ({code}).", "code" to s); s >= 500 -> tx("The stream’s server has a problem ({code}). Try again in a little while.", "code" to s); s < 300 -> tx("The stream responds, but this device cannot play it."); else -> def }
    private fun retry() { val p = if (mode == "vod") maxOf(startPos, 0.0) else 0.0; reset(); buffering = true; if (mode == "live") { begin(ch!!); tune() } else startVod(p) }
    fun stop() { savePos(true); reset(); val was = mode; mode = ""; ch = null; prog = null; it = null; ep = null; full(false); Ui.host.awake(false); if (was.isNotEmpty()) App.resume() }
    private fun leave() { if (mode == "live" && state != "error" && App.name in setOf("live", "guide")) { full(false); App.resume() } else stop() }
    fun hide() { if (mode.isEmpty()) return; savePos(true); asleep = be?.pos ?: 0.0; seq++; again.stop(); steady.stop(); halt(); state = "idle" }
    fun shown() { val p = asleep; asleep = -1.0; if (p < 0 || mode.isEmpty()) return; buffering = true; if (mode == "live") tune() else startVod(if (mode == "vod") p else 0.0) }
    fun epg() {}

    /* ---------- ό,τι φαίνεται πάνω στο βίντεο ---------- */
    private fun osd(ms: Long = 5000) { osd = true; osdA.to(1f); be?.lift(250f); osdT.go(ms) { if (state == "paused" || err != null) osd(ms) else hideOsd() }; Ui.host.redraw() }
    private fun hideOsd() { osd = false; osdA.to(0f); be?.lift(0f); osdT.stop(); Ui.host.redraw() }
    fun under(g: Pen) { if (App.conf?.demo != true || state == "idle") { if (full && cover.v < 1f) g.fade(1 - cover.v) { g.rect(0f, 0f, 1920f, 1080f, C.b) }; return }
        g.rect(0f, 0f, 1920f, 1080f, 0xFF0C1E29.toInt()); val t = Motion.time / 1000; for ((i, w) in listOf(0xFF16415A to .52f, 0xFF1D6079 to .64f, 0xFF2C8893 to .76f).withIndex()) { val dx = (Math.sin(t / (1.6 + i * .5) + i) * 70).toFloat(); g.rect(-400 + dx - i * 60, 1080 * w.second, 2700f, 2400f, w.first.toInt(), 1200f) }; g.text(tx("Sample without video"), 80f, 79f, 28f, 0xA6FFFFFF.toInt(), 650); if (state == "playing" && full) Motion.busy = true }
    fun draw(g: Pen) {
        val e = err; if (e != null) { g.rect(0f, 0f, 1920f, 1080f, C.b); val x = if (list != null) 800f else 200f; val w = 1000f; var y = 360f; y += g.para(if (mode == "live") tx("{name} is not playing", "name" to (ch?.n ?: "")) else tx("The video is not playing"), x, y, 50f, 1.2f, w, 2, C.tx, 650) + 20; y += g.para(e.text, x, y, 30f, 1.35f, w, 4, C.mu) + 16; val s = if (e.auto) tx("It will keep trying on its own every 20 seconds.") else e.detail; if (s.isNotEmpty()) y += g.para(s, x, y, 22f, 1.35f, w, 2, C.di) + 36; g.btn(x, y, tx("Try again"), "", true) { retry() } }
        else if (buffering) g.spin(920f, 500f, 80f, 8f, 0x26FFFFFF)
        val a = osdA.v; if (a > 0 && list == null && e == null) g.fade(a) { g.grad(0f, 560f, 1920f, 420f, 0, 0xF0000000.toInt(), true); g.rect(0f, 980f, 1920f, 100f, 0xF0000000.toInt()); g.at(0f, 20 * (1 - a)) { if (mode == "live") liveOsd(g) else vodOsd(g) } }
        val ta = if (list != null) listA.v else a; if (ta > 0) g.fade(ta) { var x = 1860f - g.text(hm(now), 1860f, 62f, 34f, C.tx, 650, align = 2) - 20; val l = if (reconnecting) listOf(tx("Reconnecting")) else facts(); for (s in l.asReversed()) { val w = g.width(s, 23f, 600) + 28; x -= w; g.rect(x, 40f, w, 44f, if (reconnecting) C.ac else 0x8C000000.toInt(), 4f); g.text(s, x + 14, 62f, 23f, C.w, 600); x -= 12 } }
        if (list != null) list(g); if (digits.isNotEmpty()) g.text(digits, 1840f, 170f, 96f, C.tx, 700, align = 2)
    }
    private fun liveOsd(g: Pen) {
        val c = ch ?: return; val x = Epg.at(c.id); val p = x.cur; g.logo(c, 80f, 798f, 220f, 100f, true, size = 28f); val nw = g.text("${Lib.num(c)}", 80f, 929f, 26f, C.mu); val fav = Favs.has("itv", c.id); val w = g.text(c.n, 94 + nw, 929f, 27f, C.tx, 650, 286 - nw - if (fav) 36 else 0); if (fav) g.icon("staron", 104 + nw + w, 916f, 26f, C.ac)
        g.text(p?.t ?: tx("No program information"), 436f, if (p != null) 834f else 873f, 50f, C.tx, 650, 1404f); if (p != null) { g.bar(436f, 883f, 1404f, (now - p.s) / (p.e - p.s), 6f); val a = g.text(span(p.s, p.e), 436f, 923f, 27f, C.tx, 650); x.next?.let { g.text(tx("Next: {name}", "name" to hm(it.s) + " " + it.t), 476 + a, 923f, 27f, C.mu, max = 1364 - a) } }
        var k = 80f; k += g.hint(k, 1001f, "OK", tx("Channels")) + 40; k += g.hint(k, 1001f, "", tx("Options"), listOf("right")) + 40; g.hint(k, 1001f, "", tx("Next channel"), listOf("down")); g.spot(0f, 780f, 420f, 220f) { openList() }; g.spot(420f, 780f, 1500f, 300f) { options() }
    }
    private fun vodOsd(g: Pen) {
        val p = prog; val x = it; val e = ep; val sub = if (p != null) (ch?.n ?: "") + ", " + hm(p.s) else if (e != null) (if ((seasons?.size ?: 0) > 1) (season?.n ?: "") + ", " else "") + e.t else listOf(x?.y ?: "", x?.g ?: "").filter { it.isNotEmpty() }.joinToString(", "); g.text(p?.t ?: x?.t ?: "", 80f, 817f, 50f, C.tx, 650, 1760f); g.text(sub, 80f, 864f, 27f, C.mu, max = 1760f); val paused = state == "paused"
        g.icon(if (paused) "play" else "pause", 80f, 906f, 42f); val t = total(); val at = if (seekTo >= 0) seekTo else maxOf(be?.pos ?: 0.0, if (state == "playing" || paused) 0.0 else startPos); val w0 = maxOf(110f, g.width(dur(at), 28f, 650)); g.text(dur(at), 146f, 927f, 28f, C.tx, 650); val w1 = if (t > 0) g.text(dur(t), 1840f, 927f, 28f, C.tx, 650, align = 2) + 24 else 0f; val bx = 170 + w0; val bw = 1840 - w1 - bx; val k = if (t > 0) (at / t).coerceIn(0.0, 1.0) else 0.0; g.bar(bx, 923f, bw, k, 8f); g.rect(bx + bw * k.toFloat() - 11, 916f, 22f, 22f, C.w, 11f)
        if (t > 0) for (n in 0 until 40) g.spot(bx + bw * n / 40, 890f, bw / 40, 74f) { seekTo = t * (n + .5) / 40; osd(); commit.go { jump() } }; g.spot(60f, 890f, 90f, 80f) { key("enter") }
        var h = 80f; h += g.hint(h, 1001f, "OK", if (paused) tx("Resume") else tx("Pause")) + 40; h += g.hint(h, 1001f, "", tx("Skip|seek"), listOf("left", "right")) + 40; val o = if (nextEp() != null) tx("Audio, subtitles, next") else tx("Audio, subtitles"); g.hint(h, 1001f, "", o, listOf("down")); g.spot(h, 976f, 500f, 60f) { options() }
    }
    private fun jump() { val t = seekTo; if (t < 0) return; buffering = true; startPos = t; be?.seek(t); seekTo = -1.0; seekN = 0; Ui.host.redraw() }
    private fun seekBy(d: Int) { val b = be ?: return; if (state == "opening" || state == "idle") return; seekN++; val step = if (seekN < 4) 10 else if (seekN < 10) 30 else if (seekN < 20) 60 else 180; val t = total(); seekTo = ((if (seekTo >= 0) seekTo else b.pos) + d * step).coerceIn(0.0, if (t > 5) t - 5 else 1e9); osd(); commit.go { jump() } }

    /* ---------- λίστα καναλιών πάνω από το βίντεο ---------- */
    private class Over(val cats: Boolean, val chans: List<Channel>, val groups: List<Group>, val g: VList); private var list: Over? = null; private val want = Later(200)
    private fun openList(cats: Boolean = false) {
        if (list == null) { listA.to(0f, true); listA.to(1f) }; val c = ch ?: return
        if (!cats) { val l = Lib.vis(genre); val v = VList(924f, 100f, mid = true); v.set(l.size, maxOf(0, l.indexOfFirst { it.id == c.id })); v.on = true; val ask = { want.go { val a = maxOf(0, v.i - 5); Epg.need(l.subList(minOf(a, l.size), minOf(l.size, a + 11)).map { it.id }) } }; v.focus = { ask() }; ask(); list = Over(false, l, emptyList(), v) } else { val l = Lib.liveMenu(); val v = VList(924f, 76f, mid = true); v.set(l.size, maxOf(0, l.indexOfFirst { it.id == genre })); v.on = true; list = Over(true, emptyList(), l, v) }; osd = false; osdA.to(0f, true); be?.lift(0f); Ui.host.redraw()
    }
    private fun closeList() { if (list != null) { list = null; listA.to(0f, true); Ui.host.redraw() } }
    private fun list(g: Pen) {
        val o = list ?: return; g.fade(listA.v) { g.at(-60 * (1 - listA.v), 0f) { g.rect(-60f, 0f, 650f, 1080f, 0xF2000000.toInt()); g.grad(590f, 0f, 130f, 1080f, 0xF2000000.toInt(), 0, false); if (o.cats) g.text(tx("Categories"), 40f, 78f, 32f, C.tx, 650) else { g.icon("left", 40f, 58f, 40f, C.mu); val w = g.text(Lib.genreTitle(genre), 98f, 78f, 32f, C.tx, 650, 430f); g.text("${o.chans.size}", 116 + w, 78f, 32f, C.mu); g.spot(20f, 40f, 600f, 76f) { openList(true) } }
            o.g.draw(g, 40f, 120f, 610f, { i -> o.g.go(i); listKey("enter") }) { i, x, y, w, f -> if (o.cats) g.catRow(o.groups[i].t, o.groups[i].n, x, y, w, 76f, o.groups[i].id == genre, f) else { val c = o.chans[i]; g.chanRow(c, x, y, w, 100f, i == o.g.i, c.id == ch?.id, f, 56f, 104f, 60f, o.g.still) } } } }
    }
    private fun listKey(k: String) {
        val o = list ?: return; val i = o.g.i
        when (k) { "up", "down" -> o.g.move(k); "chup" -> o.g.page(-1); "chdown" -> o.g.page(1); "enter" -> if (o.cats) { genre = o.groups[i].id; openList() } else o.chans.getOrNull(i)?.let { if (it.id == ch?.id) { closeList(); osd() } else { live(it); hideOsd() } }; "left" -> if (!o.cats) openList(true); "right" -> if (o.cats) { genre = o.groups[i].id; openList() } else closeList(); "hold", "menu" -> if (!o.cats) o.chans.getOrNull(i)?.let { channelMenu(it) { if (list != null) openList() } }; "back" -> closeList() }
    }

    /* ---------- μενού ---------- */
    // Το ίδιο μενού παντού όπου υπάρχει κανάλι: αγαπημένο, αφαίρεση, διόρθωση ώρας.
    fun channelMenu(c: Channel, g: String? = null, done: () -> Unit = {}) {
        val p = Epg.at(c.id).cur; val sh = Epg.getShift(c.id); val fav = Favs.has("itv", c.id)
        menu(c.n, listOf(if (p != null) Opt(tx("Program details"), "info", icon = "info") else null, if (p != null && c.a > 0) Opt(tx("Watch the program from the start"), "restart", icon = "replay") else null, Opt(if (fav) tx("Remove from favorites") else tx("Add to favorites"), "fav", icon = if (fav) "staron" else "star"), Opt(tx("Move in the list"), "move", icon = "move"), Opt(tx("Hide channel"), "hide", icon = "eyeoff", danger = true), if (Lib.genreTitle(c.g).isEmpty()) null else Opt(tx("Hide the whole category"), "cat", Lib.genreTitle(c.g), "eyeoff", danger = true), Opt(tx("Correct the guide time"), "shift", shiftText(sh, tx("Time is correct")), "guide")), side = true) { v ->
            when (v) {
                "info" -> program(p!!, g); "restart" -> archive(p!!); "fav" -> { toast(if (Favs.toggle("itv", c.id)) tx("Added to favorites") else tx("Removed from favorites"), "star"); done() }
                "move" -> { val to = g ?: if (mode == "live") genre else c.g; if (full) leave(); App.go("tidy", Tidy.Go(ch = c.id, g = to)) }
                "hide" -> { if (mode == "live" && ch?.id == c.id) { if (Lib.vis(genre).size > 1) { val f = full; zap(1); if (!f) full(false) } else stop() }; Lib.hide("itv", "items", listOf(c.id to c.n), true); toast(tx("{name} is now under Hidden, in Organize.", "name" to c.n), "eyeoff", 4200); done() }
                "cat" -> confirm(tx("Hide the category “{name}”?", "name" to Lib.genreTitle(c.g)), txn(Lib.vis(c.g).size, "{n} channel will leave every list. You will find it in Organize, under Hidden.", "{n} channels will leave every list. You will find them in Organize, under Hidden."), tx("Hide")) { if (mode == "live" && ch?.g == c.g) stop(); Lib.hide("itv", "cats", listOf(c.g to Lib.genreTitle(c.g)), true); if (genre == c.g) genre = "*"; done() }
                "shift" -> menu(tx("Guide time"), (-4..4).map { Opt(shiftText(it, tx("Time is correct")), it, on = it == sh) }, tx("If programs on {name} appear earlier or later than they should, move them.", "name" to c.n)) { if (it != null) { Epg.setShift(c.id, it as Int); done() } }
            }
        }
    }
    private fun guard(f: (Any?) -> Unit): (Any?) -> Unit { val s = sid; return { if (it != null && s == sid) f(it) } }
    private fun options() {
        val b = be ?: return; val live = mode == "live"; val n = nextEp(); val t = b.tracks(); val a = t.audio.firstOrNull { it.on } ?: t.audio.firstOrNull(); val s = t.text.firstOrNull { it.on }; val asp = (if (live) clean(know(ch!!.id)["asp"]) else "").ifEmpty { Settings.s("aspect") }; hideOsd()
        menu(ch?.takeIf { live }?.n ?: it?.t ?: prog?.t ?: "", listOf(if (n != null) Opt(tx("Next episode"), "next", n.first.t, "next") else null, Opt(tx("Audio language"), "audio", if (a != null) trackName(a, t.audio.indexOf(a), tx("Audio")) + (if (t.audio.size > 1) ", " + tx("{n} available", "n" to t.audio.size) else "") else tx("As the stream provides it"), "sound"), Opt(tx("Subtitles"), "text", if (t.text.isEmpty()) tx("None here") else if (s != null) trackName(s, t.text.indexOf(s), tx("Subtitles")) else tx("Off, {n} available", "n" to t.text.size), "subs"), Opt(tx("Resolution"), "quality", facts().take(3).joinToString(", ").ifEmpty { tx("Whatever the provider gives") }, "settings"), Opt(tx("Picture"), "aspect", tx(PIC[asp] ?: PIC["auto"]!!), "live"),
            if (!live) Opt(tx("From the start"), "zero", icon = "replay") else null, if (live) Opt(tx("Guide for all channels"), "guide", icon = "guide") else null, if (live) Opt(tx("Channel options"), "chan", tx("Favorite, order, hide"), "star") else null), side = true, done = guard { v ->
            when (v) { "chan" -> channelMenu(ch!!); "next" -> if (n != null) vod(it!!, n.first, n.second, seasons); "zero" -> { startPos = 0.0; b.seek(0.0); osd() }; "guide" -> { full(false); App.go("guide", ch?.id) }; "audio" -> pickAudio(); "text" -> pickSubs(); "quality" -> pickQuality(); "aspect" -> menu(tx("Picture"), PIC.map { Opt(tx(it.value), it.key, on = it.key == asp) }, if (live) tx("Applies to this channel only.") else "", true, done = guard { r -> if (live) learn(ch!!.id, "asp" to r) else Settings.set("aspect", r!!); b.aspect(r as String) }) }
        })
    }
    private fun pickAudio() { val b = be ?: return; val l = b.tracks().audio; if (l.size < 2) return toast(if (l.size == 1) tx("The stream has only one audio track: {name}", "name" to trackName(l[0], 0, tx("Audio"))) else tx("The stream does not say which audio tracks it has.")); menu(tx("Audio language"), trackItems(l, tx("Audio")), side = true, done = guard { v -> val t = l.first { it.i == v }; if (b.select(false, t.i)) { learn(mine, "al" to langCode(t.lang).ifEmpty { null }); toast(tx("Audio: {name}", "name" to trackName(t, l.indexOf(t), tx("Audio"))), "check") } else toast(tx("The device did not accept this audio track.")) }) }
    private fun pickSubs() {
        val b = be ?: return; val l = b.tracks().text; if (l.isEmpty()) return toast(tx("This stream has no subtitles."))
        menu(tx("Subtitles"), listOf(Opt(tx("No subtitles"), "off", on = l.none { it.on })) + trackItems(l, tx("Subtitles")) + Opt(tx("Size"), "size", tx(SIZE[Settings.s("subSize")]!!), "subs"), side = true, done = guard { v -> if (v == "size") menu(tx("Subtitle size"), SIZE.map { Opt(tx(it.value), it.key, on = it.key == Settings.s("subSize")) }, side = true) { if (it != null) { Settings.set("subSize", it); b.subSize(it as String) } } else { val t = l.firstOrNull { it.i == v }; b.select(true, t?.i); learn(mine, "sl" to if (t == null) "off" else langCode(t.lang).ifEmpty { null }); toast(if (t == null) tx("Subtitles off") else tx("Subtitles: {name}", "name" to trackName(t, l.indexOf(t), tx("Subtitles"))), "check") } })
    }
    private fun pickQuality() {
        val b = be ?: return; val live = mode == "live"; val me = sid; val cur = info?.let { quality(it.w, it.h) } ?: ""; val x = it; val c = ch
        fun show(vs: List<Any>) {
            if (me != sid) return; val lv = b.levels(); val want = num(know(mine)["q"]).toInt(); val o = ArrayList<Opt>(); if (lv.size > 1) { o.add(Opt(tx("Automatic, the best"), 0, if (cur.isNotEmpty() && want == 0) tx("Now {name}", "name" to cur) else "", on = want == 0)); for (v in lv) o.add(Opt(v.name, v.id, if (v.h > 0 && v.bw > 0) nf(Math.round(v.bw / 1e5) / 10.0) + " Mbps" else "", on = want == v.id)) }
            for (v in vs) { val n = (v as? Channel)?.n ?: (v as Item).t; o.add(Opt(label(n).first, v, n, if (live) "live" else "movie", on = lv.size < 2 && (v === c || (v as? Item)?.id == x?.id && x != null))) }; if (o.size < 2) return toast(if (cur.isNotEmpty()) tx("There is only one resolution, {name}. The provider offers no other.", "name" to cur) else tx("There is only one resolution. The provider offers no other."), ms = 4500)
            menu(tx("Resolution"), o, side = true, done = guard { v -> val pos = b.pos; when (v) { is Int -> { learn(mine, "q" to if (v == 0) null else v); b.level(v) }; is Channel -> if (v.id != c?.id) live(v, genre); is Item -> if (v.id != x?.id) { val s = season; val e = ep; if (e == null || s == null) vod(v, start = pos) else Ui.work({ Lib.source!!.seasons(v) }, { toast(explain(it)) }) { ss -> if (me == sid) { val s2 = ss.firstOrNull { it.s == s.s }; val e2 = s2?.eps?.firstOrNull { it.n == e.n }; if (e2 != null) vod(v, e2, s2, ss, pos) else toast(tx("This version does not have the same episode.")) } } } } })
        }
        if (live && c != null) show(Lib.channelVersions(c)) else if (x != null) Ui.work({ Lib.titleVersions(x) }, { show(emptyList()) }) { show(it) } else show(emptyList())
    }
    private fun digit(d: Char) { digits = (digits + d).takeLast(5); digT.go { val n = digits.toInt(); digits = ""; val c = Lib.byNumber(n); if (c != null) { if (c !in Lib.vis(genre)) genre = "*"; live(c) } else toast(tx("There is no channel {n}", "n" to n)); Ui.host.redraw() } }

    fun key(k: String) {
        if (list != null) return listKey(k); if (err != null && k in setOf("enter", "play", "playpause")) return retry(); if (k == "back" || k == "stop") return leave(); val c = ch
        if (mode == "live" && c != null) { when (k) { "up", "chdown" -> zap(-1); "down", "chup" -> zap(1); "enter", "left", "list" -> openList(); "right", "menu" -> options(); "hold" -> channelMenu(c); "info" -> if (osd) Epg.at(c.id).cur?.let { program(it) } else osd(8000); "guide" -> { full(false); App.go("guide", c.id) }; "prev" -> prev?.let { live(it) }; "playpause", "play", "pause" -> osd(); else -> if (k.length == 2 && k[0] == 'd') digit(k[1]) }; return }
        val b = be ?: return; when (k) { "enter", "playpause" -> { if (state == "paused") b.play() else if (state == "playing") b.pause(); osd() }; "play" -> { b.play(); osd() }; "pause" -> { b.pause(); osd() }; "left", "rw" -> seekBy(-1); "right", "ff" -> seekBy(1); "down", "hold", "up", "menu" -> options(); "info" -> osd(8000); "next" -> nextEp()?.let { n -> vod(it!!, n.first, n.second, seasons) } }
    }
}
// Για τη «Δοκιμή με δείγμα»: καμία ροή, μόνο κινούμενη κάρτα και ρολόι.
class Sample : Engine {
    override val name = "sample"; override var state = "idle"; override var pos = 0.0; override var length = 0.0; private var l: Listener? = null; private val t = Later(); private var a = "0"; private var s: String? = null; private var q = 0; override fun listen(l: Listener?) { this.l = l }
    override fun open(s: Stream) { stop(); state = "opening"; l?.state(state); pos = s.start; length = if (s.live) 0.0 else if (s.length > 0) s.length else 5400.0; t.go(500) { play(); l?.info(Info(1920, 1080, 50f, "H.264", "AAC", 2)) } }
    override fun play() { state = "playing"; l?.state(state); l?.buffer(false); tick() }; private fun tick() { t.go(500) { pos += .5; l?.time(); if (length > 0 && pos >= length) l?.end() else tick() } }; override fun pause() { t.stop(); state = "paused"; l?.state(state) }; override fun seek(sec: Double) { pos = sec; l?.buffer(false); l?.time() }; override fun stop() { t.stop(); state = "idle" }
    override fun aspect(m: String) {}; override fun subSize(m: String) {}; override fun lift(px: Float) {}; override fun levels() = listOf(Level(1920, 1080, 6000000), Level(1280, 720, 3000000)); override fun level(id: Int) { q = id }
    override fun tracks() = Tracks(listOf(Track("0", "el", "AAC", 2, a == "0"), Track("1", "en", "Dolby Digital", 6, a == "1")), listOf("el", "en", "fr").mapIndexed { i, x -> Track("t$i", x, on = s == "t$i") }); override fun select(text: Boolean, id: String?): Boolean { if (text) s = id else a = id ?: a; return true }
}
