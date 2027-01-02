package tv.kyma

// Το κέλυφος: μενού αριστερά, οθόνες, πλήκτρα και σειρά εκκίνησης.
abstract class Screen {
    var on = false; var dead = false
    open fun active(v: Boolean) { on = v }; abstract fun draw(g: Pen); abstract fun key(k: String): Boolean; open fun refresh() {}; open fun tick() {}; open fun library() {}; open fun epg() {}; open fun status() {}; open fun show() {}; open fun blur() {}; open fun drop() { dead = true }
}
object App {
    const val VERSION = "1.0.0"; const val RAIL = 104f
    private val MENU = listOf(Triple("home", "Home", "home"), Triple("live", "Channels", "live"), Triple("guide", "Guide", "guide"), Triple("movies", "Movies", "movie"), Triple("series", "Series", "series"), Triple("search", "Search", "search"), Triple("tidy", "Organize", "tidy"), Triple("settings", "Settings", "settings"))
    var name = ""; private set; var cur: Screen? = null; private set; private class Back(val name: String, val scr: Screen); private val stack = ArrayList<Back>(); var rail = false; private set; private var at = 0; private val slide = Anim(160f)
    var ready = false; private set; private var splash: String? = ""; var conf: Conf? = null; private set
    var catLive = "*"; var chLive: String? = null; var guideCat = "*"; val shelf = HashMap<String, Shelf.Mem>(); val tidy = Tidy.Mem(); var setAt = 0; val found = Search.Mem()
    private var wired = false; private lateinit var dicts: (String) -> String?

    private fun make(n: String, p: Any?): Screen = when (n) { "live" -> Live(); "guide" -> Guide(p as? String); "movies" -> Shelf("vod"); "series" -> Shelf("series"); "search" -> Search(p as? Search.Ask ?: Search.Ask()); "tidy" -> Tidy(p as? Tidy.Go); "settings" -> Sets(); "detail" -> (p as Pair<*, *>).let { Detail(it.first as Item, it.second as? Cont) }; else -> Home() }
    fun go(n: String, p: Any? = null) {
        if (Play.behind && n != "live" && n != "guide") Play.stop(); val c = cur
        if (c != null && n == "detail") { c.active(false); c.blur(); stack.add(Back(name, c)) } else if (c != null) { for (s in stack) s.scr.drop(); stack.clear(); c.blur(); c.drop() }
        name = n; val s = make(n, p); cur = s; setRail(false); MENU.indexOfFirst { it.first == n }.let { if (it >= 0) at = it }; s.show(); s.active(true); Ui.host.redraw()
    }
    // Άλλη έκδοση του ίδιου τίτλου: παίρνει τη θέση της ίδιας σελίδας.
    fun swap(it: Item) { cur?.drop(); cur = Detail(it, null).also { s -> s.show(); s.active(true) }; Ui.host.redraw() }
    fun back() { val s = stack.removeLastOrNull() ?: return setRail(true); cur?.blur(); cur?.drop(); cur = s.scr; name = s.name; s.scr.refresh(); s.scr.active(true); Ui.host.redraw() }
    fun resume() { cur?.let { it.refresh(); if (!rail) it.active(true) }; Ui.host.redraw() }
    fun setRail(v: Boolean) { rail = v; slide.to(if (v) 1f else 0f); cur?.let { it.active(!v); if (v) it.blur() }; if (v) { val n = stack.firstOrNull()?.name ?: name; MENU.indexOfFirst { it.first == n }.let { if (it >= 0) at = it } }; Ui.host.redraw() }
    private fun railKey(k: String) { when (k) { "up" -> at = maxOf(0, at - 1); "down" -> at = minOf(MENU.size - 1, at + 1); "enter", "right" -> MENU[at].first.let { if (it == name) setRail(false) else go(it) }; "back" -> if (name != "home") go("home") else exit() } }
    fun exit() = menu(tx("Exit Kyma TV?"), listOf(Opt(tx("Exit"), true), Opt(tx("Stay"), false))) { if (it == true) { Play.stop(); Store.flush(); Ui.host.exit() } }

    // Επιστρέφει false μόνο όταν το πλήκτρο δεν αφορά την εφαρμογή.
    fun key(k: String): Boolean {
        Ui.host.redraw(); if (Modal.key(k)) return true; val c = cur; if (c == null) { if (k == "back") Ui.host.exit(); return true }; if (!ready) { c.key(k); return true }; if (Play.full) { Play.key(k); return true }
        if (k == "guide" && name != "guide") { go("guide"); return true }; if (k == "list" && name != "live") { go("live"); return true }; if (rail) { railKey(k); return true }; if (c.key(k)) return true
        when (k) { "left" -> setRail(true); "back" -> back(); "stop" -> if (Play.mode.isNotEmpty()) Play.stop(); "menu" -> setRail(true) }; return true
    }
    // Άγγιγμα ή κλικ: ζωγραφίζει μία φορά χωρίς οθόνη, μόνο για να μάθει τι υπάρχει σε εκείνο το σημείο.
    fun tap(b: tv.kyma.Back, x: Float, y: Float) { val g = Pen(b); g.spots = ArrayList(); draw(g); val s = g.spots!!.lastOrNull { x >= it.x && x < it.x + it.w && y >= it.y && y < it.y + it.h }; if (s != null) s.f() else if (Play.full && !Modal.open) Play.key(if (Play.mode == "live") "info" else "enter"); Ui.host.redraw() }

    fun draw(g: Pen) {
        val sp = splash; if (sp != null) { g.rect(0f, 0f, 1920f, 1080f, C.b); g.mark(875f, 350f, 170f); g.text("Kyma TV", 960f, 530f, 64f, C.tx, 700, align = 1); g.text(sp, 960f, 600f, 28f, C.mu, align = 1); g.rect(800f, 660f, 320f, 5f, C.p2); val p = (Motion.time % 2600).toFloat() / 1300f; val q = if (p > 1) 2 - p else p; g.clip(800f, 660f, 320f, 5f) { g.rect(800 + 320 * (q * q * (3 - 2 * q) * .9f - .15f), 660f, 128f, 5f, C.ac) }; Motion.busy = true; return }
        if (Play.mode.isNotEmpty()) Play.under(g)
        if (!Play.full) {
            g.rect(0f, 0f, 1920f, 1080f, if (Play.behind) 0xD6000000.toInt() else C.b); val c = cur; if (c != null) { if (ready) g.at(RAIL, 0f) { c.draw(g) } else c.draw(g) }
            if (ready) { val w = g.text(longDate(now), 1860f, 52f, 24f, C.mu, align = 2); g.text(hm(now), 1860 - w - 18, 51f, 30f, C.tx, 650, align = 2); side(g) }
        } else Play.draw(g)
        Modal.draw(g)
    }
    private fun side(g: Pen) {
        val p = slide.v; if (p > 0) g.fade(p) { g.rect(0f, 0f, 320f, 1080f, 0xFF0E0D10.toInt()); g.grad(320f, 0f, 90f, 1080f, 0xFF0E0D10.toInt(), 0x000E0D10, false) }; g.mark(30f, 40f, 46f); val here = stack.firstOrNull()?.name ?: name
        for ((i, r) in MENU.withIndex()) { val y = 210f + i * 84; val foc = rail && i == at; val sel = r.first == here; if (sel) g.rect(0f, y + 18, 5f, 40f, C.ac); if (foc) g.rect(16f, y, 328f, 76f, C.ac, 6f); val c = if (foc) C.w else if (sel) C.tx else C.mu; g.icon(r.third, 36f, y + 21, 34f, c); if (p > 0) g.fade(p) { g.text(tx(r.second), 100f, y + 38, 30f, c) }; g.spot(0f, y, if (rail) 344f else RAIL, 76f) { at = i; railKey("enter") } }
    }

    /* ---------- σύνδεση ---------- */
    private fun source(c: Conf): Source = when (c.type) { "m3u" -> Playlist(c); "demo" -> DemoSource(c); else -> Xtream(c) }
    private fun keyOf(c: Conf) = if (c.demo) "demo-" + (if (lang == "el") "el" else "en") else if (c.type == "m3u") "m3u|" + c.url else c.url + "|" + c.login
    fun save() { conf?.let { Store.set("conf", it.json()) } }
    private fun use(c: Conf, s: Source) { conf = c; save(); Lib.source = s; Lib.cats.clear(); Play.fresh() }
    // Δοκιμάζει τους τρόπους με τη σειρά. Ό,τι συνδεθεί πρώτο κρατιέται.
    fun connect(tries: List<Conf>, step: (Int, Int) -> Unit, fail: (Exception) -> Unit, ok: (Int) -> Unit) {
        val c = tries[0]; val s = source(c); s.step = { a, b -> Ui.host.post { step(a, b) } }
        Ui.work({ s.connect() }, { if (tries.size > 1 && it.kind != "blocked") connect(tries.drop(1), step, fail, ok) else fail(it) }) { use(c, s); load(fail, ok) }
    }
    fun load(fail: (Exception) -> Unit = {}, ok: (Int) -> Unit = {}) { val s = Lib.source ?: return; Ui.work({ val g = s.cats("live"); g to s.channels() }, { if (Lib.source === s) fail(it) }) { (g, l) -> if (Lib.source === s) { Lib.setChannels(g, l); save(); snap(g, l); ok(l.size) } } }
    // Η λίστα των καναλιών μένει στη συσκευή: την επόμενη φορά ανοίγει αμέσως και ανανεώνεται από πίσω.
    private val snapFile get() = Store.dir?.let { java.io.File(it, "channels.json") }
    private fun snap(g: List<Cat>, l: List<Channel>) { val c = conf ?: return; if (c.demo || l.isEmpty()) return; val k = keyOf(c); val f = snapFile ?: return; Ui.host.later(4000) { Ui.host.bg { try { val t = java.io.File(f.path + ".tmp"); t.writeText(Json.write(mapOf("key" to k, "g" to g.map { listOf(it.id, it.t, it.cen) }, "l" to l.map { listOf(it.id, it.n, it.num, it.cmd, it.logo, it.g, it.a, it.x, it.cen, it.n2, it.ua, it.cu, it.cuSrc) }))); t.renameTo(f) } catch (e: Exception) { } } } }
    private fun unsnap(c: Conf): Pair<List<Cat>, List<Channel>>? { val f = snapFile; if (f == null || !f.exists()) return null; return try { f.reader().buffered().use { val m = map(JsonReader(it).value()); if (m["key"] != keyOf(c)) return null; list(m["g"]).map { x -> val a = list(x); Cat(a[0].toString(), a[1].toString(), a[2] == true) } to list(m["l"]).map { x -> val a = list(x); Channel(a[0].toString(), a[1].toString(), num(a[2]).toInt(), a[3].toString(), a[4].toString(), a[5].toString(), num(a[6]).toInt(), a[7].toString(), a[8] == true, a[9].toString(), a[10].toString(), a[11].toString(), a[12].toString()) } } } catch (e: Exception) { null } }

    fun enter() {
        splash = null; ready = true; Ui.host.log("enter ${Lib.channels.size} channels"); Epg.start(keyOf(conf!!)); val s = Lib.source; Ui.host.later(7000) { if (s != null && s === Lib.source) Ui.host.bg { s.warm() } }; go("home")
        if (Settings.b("resumeLive")) Lib.byId[clean(Store.obj("last")["ch"])]?.let { Play.live(it, clean(Store.obj("last")["genre"])) }
    }
    fun forget() { Play.stop(); Modal.closeAll(); Epg.halt(); Lib.source?.forget(false); Lib.source = null; conf?.let { if (!it.demo) Store.set("draft", it.json()) }; conf = null; Store.set("conf", null); ready = false; for (s in stack) s.scr.drop(); stack.clear(); cur?.drop(); setup("") }
    private fun setup(err: String) { splash = null; name = "setup"; rail = false; cur?.drop(); cur = Setup(err).also { it.active(true) }; Ui.host.redraw() }
    fun speak() { setLang(Settings.s("lang"), Settings.s("hours"), Ui.host.locale(), dicts); Pen.forget() }
    // Αλλαγή γλώσσας ή μορφής ώρας χωρίς επανεκκίνηση: η οθόνη ξαναχτίζεται στο ίδιο σημείο.
    fun relang() { speak(); if (!ready) { Ui.host.redraw(); return }; val c = conf!!; val n = name; val i = (cur as? Sets)?.i ?: 0; fun again() { go(n); (cur as? Sets)?.let { it.z = 1; it.i = i } }; if (c.demo) { val s = source(Conf("demo")); Ui.work({ s.connect(); s.cats("live") to s.channels() }) { (g, l) -> use(Conf("demo"), s); Lib.setChannels(g, l); Epg.start(keyOf(conf!!)); again() } } else { Lib.cats.clear(); Lib.source?.forget(false); again() } }

    fun boot(dir: java.io.File) {
        ready = false; rail = false; for (s in stack) s.scr.drop(); stack.clear(); cur?.drop(); cur = null; Modal.stack.clear(); Store.load(dir); dicts = { l -> val a = Ui.host.asset("lang/$l.json"); val b = Ui.host.asset("more/$l.json"); if (a == null) b else if (b == null) a else Json.write(map(Json.parse(a)) + map(Json.parse(b))) }; Http.trust(Settings.b("insecure")); Ui.host.log("boot $VERSION"); speak(); accent(); if (!wired) { wired = true; Lib.changed.on { Epg.library(); cur?.library(); for (s in stack) s.scr.library(); Ui.host.redraw() }; Epg.changed.on { cur?.epg(); Play.epg(); Ui.host.redraw() }; Epg.status.on { cur?.status(); Ui.host.redraw() }; ticker() }
        val saved = Store.obj("conf"); val c = if (saved.isEmpty()) null else Conf.from(saved); if (c == null || (c.type == "xtream" && (c.login.isEmpty() || c.password.isEmpty()))) return setup("")
        splash = if (c.demo) tx("Loading the sample") else tx("Connecting"); Ui.host.redraw(); val s = source(c)
        Ui.work({ unsnap(c) }) { sn ->
            if (sn != null) {
                // Ξεκινά αμέσως με ό,τι ήταν αποθηκευμένο και ανανεώνει από πίσω.
                conf = c; Lib.source = s; Lib.cats.clear(); Lib.setChannels(sn.first, sn.second); enter()
                fun again(n: Int) { Ui.work({ s.connect() }, { e -> if (Lib.source === s) { if (e.kind in setOf("auth", "blocked")) { if (Play.mode.isEmpty()) { forget(); (cur as? Setup)?.err = explain(e) } else toast(explain(e), ms = 7000) } else { if (n == 0) toast(explain(e), ms = 7000); if (n < 30) Ui.host.later(20000) { if (Lib.source === s) again(n + 1) } } } }) { if (Lib.source === s) { save(); load() } } }; again(0)
            } else connect(listOf(c), { _, _ -> }, { setup(explain(it)) }) { enter() }
        }
    }
    private fun ticker() { Ui.host.later(15000) { tick(); ticker() } }
    fun tick() {
        if (ready) for ((r, p) in Reminders.due()) { val c = Lib.byId[r.ch] ?: continue; if (Play.mode == "live" && Play.ch?.id == c.id) continue; menu(r.t, listOf(Opt(tx("Watch"), true, icon = "play"), Opt(tx("Not now"), false)), if (p.s > now) tx("Starting now on {name}", "name" to c.n) else tx("Started at {time} on {name}", "time" to hm(p.s), "name" to c.n)) { if (it == true) Play.live(c, "*") } }
        if (!Play.full) cur?.tick(); Ui.host.redraw()
    }
    fun hide() { Play.hide(); Store.flush() }
    fun shown() { Play.shown(); tick(); if (ready) Ui.host.later(8000) { Epg.check() } }
    fun lowMemory() { if (name != "search") Lib.source?.forget(false) }
}
