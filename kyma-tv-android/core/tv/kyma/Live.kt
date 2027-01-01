package tv.kyma

// Κανάλια: κατηγορίες, λίστα με το τώρα, και δεξιά το πρόγραμμα του επιλεγμένου καναλιού.
class Live : Screen() {
    private var cats: List<Group> = emptyList(); private var l: List<Channel> = emptyList(); private var col = 1; private val g1 = VList(940f, 72f, mid = true); private val g2 = VList(912f, 110f, mid = true); private val peek = Later(220); private val want = Later(140)
    init { if (Play.mode == "live" && Play.ch != null) { App.catLive = Play.genre; App.chLive = Play.ch!!.id }; g2.focus = { i -> App.chLive = l.getOrNull(i)?.id; want.go { need() } }; fill() }
    private fun need() { val a = maxOf(0, g2.i - 5); Epg.need(l.subList(a, minOf(l.size, a + 11)).map { it.id }) }
    private fun fill() { cats = Lib.liveMenu(); if (cats.none { it.id == App.catLive }) App.catLive = "*"; g1.set(cats.size, cats.indexOfFirst { it.id == App.catLive }); chans() }
    private fun chans() { l = Lib.vis(App.catLive); g2.set(l.size, maxOf(0, l.indexOfFirst { it.id == App.chLive })); want.go { need() } }
    private fun col(c: Int) { col = c; if (c == 1) cats.getOrNull(g1.i)?.let { if (it.id != App.catLive) { App.catLive = it.id; App.chLive = null; chans() } }; active(true) }
    override fun active(v: Boolean) { super.active(v); g1.active(v && col == 0); g2.active(v && col == 1) }
    override fun refresh() { if (Play.ch != null && Play.mode == "live") { App.catLive = Play.genre; App.chLive = Play.ch!!.id }; fill() }; override fun library() { fill(); active(on) }; override fun drop() { super.drop(); peek.stop(); want.stop() }
    override fun draw(g: Pen) {
        g1.draw(g, 24f, 100f, 370f, { i -> col = 0; g1.go(i); col(1) }) { i, x, y, w, f -> g.catRow(cats[i].t, cats[i].n, x, y, w, 72f, cats[i].id == App.catLive, f) }
        val fw = g.findW(); val tw = g.text(Lib.genreTitle(App.catLive), 440f, 72f, 38f, C.tx, 650, 560 - fw); g.text(txn(l.size, "{n} channel", "{n} channels"), 460 + tw, 76f, 26f, C.mu, max = 700 - fw - tw); g.find(1162 - fw, 38f, fw, on && col == 2) { find() }
        val now = if (Play.mode == "live") Play.ch?.id else null; val still = g2.still; g2.draw(g, 416f, 128f, 760f, { i -> col = 1; active(true); g2.go(i); key("enter") }) { i, x, y, w, f -> g.chanRow(l[i], x, y, w, 110f, i == g2.i, l[i].id == now, f, load = still) }; side(g)
    }
    private fun side(g: Pen) {
        val c = l.getOrNull(g2.i); val x = 1220f; val w = 536f; if (c == null) { g.text(tx("No channels left here"), 1250f, 230f, 39f, C.tx, 650); g.text(tx("Restore channels from Organize."), 1250f, 280f, 26f, C.mu); return }; val a = Epg.at(c.id); val p = a.cur; var y = 128f; g.logo(c, x, y, 190f, 92f, true, size = 28f); y += 118; y += g.para(p?.t ?: c.n, x, y, 42f, 1.15f, w, 3, C.tx, 650) + 18
        if (p != null) { g.times(x, y + 17, w, p); y += 54; y += g.para(p.d, x, y, 26f, 1.35f, w, 4, C.mu) + 30 } else { y += g.para(tx("There is no guide for this channel. You can add an XMLTV source in Settings."), x, y + 20, 26f, 1.35f, w, 4, C.mu) + 50 }; g.rect(x, y, w, 2f, C.p2); y += 22; val tw = if (hours12) 126f else 76f; var day = tx("Today")
        for (i in a.i + 1 until minOf(a.list.size, a.i + 7)) { val n = a.list[i]; if (y > 930) break; val d = dayName(n.s); if (d != day) { day = d; g.text(d, x, y + 28, 22f, C.di); y += 46; if (y > 930) break }; g.text(hm(n.s), x, y + 18, 26f, C.mu, 650); g.text(n.t, x + tw + 24, y + 18, 26f, max = w - tw - 24); y += 46 }
        val hx = x + g.hint(x, 998f, "OK", tx("Watch")) + 32; g.hint(hx, 998f, tx("Hold OK"), tx("Options"))
    }
    private fun find() = App.go("search", Search.Ask(true, "ch"))
    override fun key(k: String): Boolean {
        if (col == 2) { when (k) { "enter" -> find(); "down" -> col(1); "left" -> col(0); "back" -> return false }; return true }; val g = if (col == 1) g2 else g1
        when (k) { "up", "down" -> { if (!g.move(k) && k == "up" && col == 1) { col = 2; active(true) }; if (col == 0) peek.go { if (col == 0) cats.getOrNull(g1.i)?.let { App.catLive = it.id; App.chLive = null; chans(); Ui.host.redraw() } }; return true }; "chup", "chdown" -> { g.page(if (k == "chup") -1 else 1); return true }; "left" -> { if (col == 1) { col(0); return true }; return false }; "right" -> { if (col == 0) col(1); return true }; "enter" -> if (col == 0) { col(1); return true } }
        val c = l.getOrNull(g2.i) ?: return false; if (col == 0) return false
        when (k) { "enter", "play", "playpause" -> Play.live(c, App.catLive); "hold", "menu" -> Play.channelMenu(c, App.catLive) { fill(); active(on) }; "info" -> Epg.at(c.id).cur?.let { program(it, App.catLive) }; else -> return false }; return true
    }
}

/* ---------- πλέγμα προγράμματος ---------- */
// Κανάλια κάτω, ώρες δεξιά, γραμμή στο «τώρα».
class Guide(ch0: String?) : Screen() {
    private val ROW = 98f; private val ROWS = 7; private val CH = 250f; private val W = 1920 - 104 - 250f; private val SPAN = 9000.0; private val STEP = 1800.0; private val PX = W / SPAN
    private fun floor(t: Double) = Math.floor(t / STEP) * STEP
    private var zone = 1; private var tb = 0; private var row = 0; private val top = Anim(200f); private var t = now; private var win = floor(now - 900); private var l: List<Channel> = emptyList(); private val fetch = Later(180)
    init { var ch = ch0; if (Play.mode == "live" && Play.ch != null) { if (ch == null) ch = Play.ch!!.id; App.guideCat = Play.genre }; list(ch); need() }
    private fun list(ch: String?) { if (Lib.liveMenu().none { it.id == App.guideCat }) App.guideCat = "*"; l = Lib.vis(App.guideCat); val i = l.indexOfFirst { it.id == ch }; row = if (i >= 0) i else row.coerceIn(0, maxOf(0, l.size - 1)); scroll(true) }
    private fun first() = (row - 3).coerceIn(0, maxOf(0, l.size - ROWS)); private fun scroll(jump: Boolean = false) = top.to(first() * ROW, jump)
    // Τα κελιά μιας σειράς στο παράθυρο ώρας, μαζί με κενά όπου δεν υπάρχει πρόγραμμα.
    private fun cells(id: String, a: Double = win, b: Double = win + SPAN): List<Show> { val out = ArrayList<Show>(); var at = a; for (p in Epg.between(id, a, b)) { if (p.s - at > 60) out.add(Show(at, p.s, "", "", "", false, id, true)); out.add(p); at = p.e }; if (b - at > 60) out.add(Show(at, b, "", "", "", false, id, true)); return out }
    private fun focus(): Show? { val c = l.getOrNull(row) ?: return null; val x = cells(c.id); return x.firstOrNull { it.s <= t && it.e > t } ?: x.firstOrNull { it.e > t } ?: x.lastOrNull() }
    private fun need() = fetch.go { val a = first(); val ids = l.subList(minOf(a, l.size), minOf(l.size, a + ROWS)).map { it.id }; if (Math.abs(win - now) < 4 * 3600) Epg.need(ids); if (win < now - 1800) Epg.needDay(ids, win); if (win + SPAN > now + 20 * 3600) Epg.needDay(ids, win + SPAN) }
    private fun jump(x: Double) { t = x; win = floor(x - 900); need(); Ui.host.redraw() }
    override fun refresh() { list(if (Play.mode == "live") Play.ch?.id else l.getOrNull(row)?.id) }; override fun library() { list(l.getOrNull(row)?.id) }; override fun drop() { super.drop(); fetch.stop() }
    override fun draw(g: Pen) {
        val f = focus(); val n = now; info(g, f); tools(g); var x = Math.ceil(win / STEP) * STEP; while (x < win + SPAN) { g.text(hm(x), CH + 4 + ((x - win) * PX).toFloat(), 342f, 26f, C.mu); x += STEP }
        if (l.isEmpty()) { g.text(tx("There are no channels here"), 30f, 482f, 39f, C.tx, 650); g.text(tx("Choose another category or restore channels from Organize."), 30f, 536f, 26f, C.mu); return }
        val y0 = 372f; val tp = top.v; val seen = Play.behind; g.clip(0f, y0, 1816f, ROW * ROWS) { val a = maxOf(0, (tp / ROW).toInt()); val b = minOf(l.size, ((tp + ROW * ROWS) / ROW).toInt() + 1); for (i in a until b) { val c = l[i]; val y = y0 + i * ROW - tp; g.text("${Lib.num(c)}", 70f, y + 49, 23f, C.di, align = 2); g.logo(c, 88f, y + 16, 130f, 66f); for (p in cells(c.id)) cell(g, p, y, n, on && zone == 1 && i == row && f != null && p.s == f.s, seen, i) } }
        if (n >= win && n < win + SPAN) { val nx = CH + ((n - win) * PX).toFloat(); g.rect(nx, 322f, 3f, 736f, C.ac); val w = g.width(tx("Now"), 22f, 650) + 36; g.rect(nx + 1.5f - w / 2, 322f, w, 38f, C.ac, 4f); g.text(tx("Now"), nx + 1.5f, 341f, 22f, C.w, 650, align = 1) }
    }
    private fun cell(g: Pen, p: Show, y: Float, n: Double, foc: Boolean, seen: Boolean, i: Int) {
        val x = CH + (maxOf(0.0, p.s - win) * PX).toFloat(); val w = ((minOf(p.e, win + SPAN) - maxOf(p.s, win)) * PX).toFloat() - 4; if (w < 3) return; val live = p.s <= n && p.e > n
        g.rect(x, y + 2, w, ROW - 4, if (foc) C.ac else if (p.gap) (if (seen) 0x99141316.toInt() else 0xFF0B0A0C.toInt()) else if (live) (if (seen) 0xE6403C46.toInt() else C.p3) else if (seen) 0xCC26242A.toInt() else C.p1, 3f); g.spot(x, y + 2, w, ROW - 4) { zone = 1; row = i; t = maxOf(p.s, win) + 1; scroll(); key("enter") }
        if (p.gap) { if (w > 200) g.text(tx("No guide data"), x + 18, y + 49, 23f, if (foc) C.w else C.di, max = w - 36); return }; if (w <= 46) return; val two = w > 130; g.text(p.t, x + 18, y + if (two) 34 else 49, 26f, if (foc) C.w else if (p.e <= n) C.mu else C.tx, 650, w - 36)
        if (two) { val c = if (foc) C.w else C.mu; var a = x + 18 + g.text(span(p.s, p.e), x + 18, y + 66, 22f, c, max = w - 36) + 12; if (w > 230) { if (p.s > n && Reminders.has(p)) { g.icon("bell", a, y + 55, 22f, c); a += 34 }; if (canReplay(p)) g.icon("replay", a, y + 55, 22f, c) } }
    }
    private fun info(g: Pen, p: Show?) {
        val c = l.getOrNull(row) ?: return; if (p == null || p.gap) { g.text(c.n, 24f, 56f, 44f, C.tx, 650, 1300f); g.text(tx("There is no guide data for this time."), 24f, 107f, 26f, C.mu); return }; val n = now
        val st = if (p.s <= n && p.e > n) tx("On now, ends in {time}", "time" to mins(maxOf(1.0, (p.e - n) / 60))) else if (p.s > n) (if (p.s - n < 6 * 3600) tx("Starts in {time}", "time" to mins(maxOf(1.0, (p.s - n) / 60))) else "") else if (canReplay(p)) tx("Available to replay") else tx("Ended")
        g.text(p.t, 24f, 56f, 44f, C.tx, 650, 1300f); var x = 24f; x += g.text(dayName(p.s) + ", " + span(p.s, p.e), x, 107f, 26f, C.tx, 650) + 26; x += g.text(c.n, x, 107f, 26f, C.mu, max = 500f) + 26; g.text(st, x, 107f, 26f, C.mu); g.para(p.d, 24f, 136f, 25f, 1.35f, 1180f, 2, C.mu)
    }
    private fun tools(g: Pen) {
        val m = win + SPAN / 2; val d = if (dayStart(m) == dayStart(now) && Math.abs(win - floor(now - 900)) < 3 * 3600) tx("Today") else dayName(m); val a = on && zone == 0 && tb == 0; val b = on && zone == 0 && tb == 1; val w = maxOf(250f, g.width(d, 26f, 600) + 48 + 50)
        if (a) g.rect(24f, 232f, w, 62f, C.ac, 6f) else g.ring(24f, 232f, w, 62f, C.p3); g.text(d, 48f, 263f, 26f, if (a) C.w else C.tx, 600); g.icon("down", w - 32, 247f, 32f, if (a) C.w else C.tx); g.spot(24f, 232f, w, 62f) { zone = 0; tb = 0; day() }
        val t = g.cut(Lib.genreTitle(App.guideCat), 26f, 600, 560f); val x = w + 42; val bw = g.width(t, 26f, 600) + 98; if (b) g.rect(x, 232f, bw, 62f, C.ac, 6f) else g.ring(x, 232f, bw, 62f, C.p3); g.icon("filter", x + 24, 247f, 32f, if (b) C.w else C.tx); g.text(t, x + 74, 263f, 26f, if (b) C.w else C.tx, 600); g.spot(x, 232f, bw, 62f) { zone = 0; tb = 1; genre() }
        val sx = x + bw + 32; if (Epg.bulk == "busy" || Epg.xml == "busy") { g.spin(sx, 252f, 22f); g.text(tx("Updating the guide"), sx + 38, 263f, 23f, C.mu) } else if (Epg.bulk == "fail" && Epg.xml != "ok") g.text(tx("The guide was not updated"), sx, 263f, 23f, C.mu)
    }
    override fun key(k: String): Boolean {
        if (zone == 0) { when (k) { "left" -> { if (tb == 0) return false; tb-- }; "right" -> tb = 1; "down" -> zone = 1; "enter" -> if (tb == 1) genre() else day(); "up" -> {}; else -> return false }; return true }
        val f = focus(); val c = l.getOrNull(row)
        when (k) { "up" -> { if (row > 0) { row--; scroll(); need() } else zone = 0; return true }; "down" -> { if (row < l.size - 1) { row++; scroll(); need() }; return true }; "chup", "chdown" -> { row = (row + if (k == "chup") -ROWS else ROWS).coerceIn(0, maxOf(0, l.size - 1)); scroll(); need(); return true }; "guide", "d0" -> { jump(now); return true } }
        if (f == null || c == null) return false; val lo = now - (if (c.a > 0) minOf(168, c.a) else 0) * 3600 - 1; val hi = dayStart(addDays(now, 7)) + 86400
        when (k) {
            "right", "ff" -> { if (f.e >= hi) return true; if (f.gap && f.e >= win + SPAN - 60) { win += 2 * STEP; t = win + STEP } else { t = f.e + 1; if (f.e > win + SPAN - 1500) win = floor(f.e - 1800) }; need() }
            "left", "rw" -> { if (f.s <= lo || (f.s <= now && c.a == 0)) return false; if (f.s <= win && !f.gap) win = maxOf(floor(lo), floor(f.s - 3600)) else if (f.gap && f.s <= win) win -= 2 * STEP; val p = cells(c.id, win - 4 * 3600, f.s + 1).lastOrNull { it.e <= f.s + 1 }; t = if (p != null) maxOf(p.s + 1, if (p.gap) f.s - 1800 else p.s + 1) else f.s - 60; if (t < win) win = floor(t); need() }
            "enter", "play", "playpause" -> if (f.gap || (f.s <= now && f.e > now)) Play.live(c, App.guideCat) else if (canReplay(f)) Play.archive(f) else program(f, App.guideCat); "info" -> if (!f.gap) program(f, App.guideCat); "hold", "menu" -> Play.channelMenu(c, App.guideCat) {}; else -> return false
        }; return true
    }
    private fun day() { val items = arrayListOf(now to Opt(tx("Now"), now, icon = "live"), (dayStart(now) + 21 * 3600).let { it to Opt(tx("Tonight at {time}", "time" to hm(it)), it) }); for (i in -2..6) if (i != 0) { val d = dayStart(addDays(now, i)) + 20 * 3600; items.add(d to Opt(dayName(d), d)) }; val s = items.sortedBy { it.first }.map { it.second }; menu(tx("Go to"), s, at = s.indexOfFirst { it.icon == "live" }) { if (it != null) { zone = 1; jump(it as Double) } } }
    private fun genre() = menu(tx("Which channels?"), Lib.liveMenu().map { Opt(it.t, it.id, txn(it.n, "{n} channel", "{n} channels"), on = it.id == App.guideCat) }) { if (it != null) { App.guideCat = it as String; row = 0; zone = 1; list(null); need() } }
}
