package desk

import tv.kyma.*
import java.awt.*
import java.awt.font.TextAttribute
import java.awt.geom.*
import java.awt.image.BufferedImage
import java.io.File
import java.util.Locale
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.Executors
import java.util.concurrent.LinkedBlockingQueue
import java.util.concurrent.TimeUnit
import javax.imageio.ImageIO

// Η ίδια εφαρμογή στον υπολογιστή, χωρίς οθόνη: για γρήγορους ελέγχους και εικόνες.
object Desk : Host {
    val root = File(System.getProperty("kyma.root", ".")); private val pool = Executors.newFixedThreadPool(4) { Thread(it).apply { isDaemon = true } }; private val timers = Executors.newSingleThreadScheduledExecutor { Thread(it).apply { isDaemon = true } }; private val q = LinkedBlockingQueue<() -> Unit>(); val t0 = System.nanoTime(); var dirty = true; var slowest = 0.0; var ext: Engine? = null; var exits = 0; var loc: Locale = Locale("el", "GR")
    override fun bg(f: () -> Unit) { pool.execute { try { f() } catch (e: Throwable) { e.printStackTrace() } } }
    override fun post(f: () -> Unit) { q.add(f) }
    override fun later(ms: Long, f: () -> Unit): () -> Unit { var off = false; timers.schedule({ q.add { if (!off) f() } }, ms, TimeUnit.MILLISECONDS); return { off = true } }
    override fun uptime() = (System.nanoTime() - t0) / 1000000 + 100000
    override fun asset(name: String): String? { val f = if (name == "demo.json") File(root, "core/assets/demo.json") else if (name.startsWith("lang/")) File(root, "../kyma-tv/$name") else File(root, "core/assets/$name"); return if (f.exists()) f.readText() else null }
    override fun redraw() { dirty = true }
    class Ed(val f: Field) : Editor { var t = f.text; var open = true; override fun text() = t; override fun close() { open = false; if (ed === this) ed = null } }
    var ed: Ed? = null
    override fun edit(f: Field): Editor = Ed(f).also { ed = it }
    override fun engine(system: Boolean): Engine = ext ?: Sample(); override fun device() = listOf("Device" to "Desktop"); override fun locale() = loc; override fun awake(on: Boolean) {}; override fun exit() { exits++ }; override fun log(s: String) {}

    fun start(dir: File) { Ui.host = this; App.boot(dir) }
    // Τρέχει ό,τι έχει μπει στην ουρά για τόσα χιλιοστά.
    fun run(ms: Long) { val end = System.nanoTime() + ms * 1000000; while (true) { val left = end - System.nanoTime(); if (left <= 0) break; (q.poll(left, TimeUnit.NANOSECONDS) ?: break)() } }
    fun wait(ms: Long = 15000, what: () -> Boolean): Boolean { val end = System.nanoTime() + ms * 1000000; while (System.nanoTime() < end) { if (what()) return true; run(20) }; return what() }
    fun key(vararg k: String) { for (x in k) { if (ed != null) { if (x in setOf("back", "down", "up")) { ed!!.f.done(x); continue }; if (x == "enter") { ed!!.f.done("done"); continue } }; val t = System.nanoTime(); App.key(x); slowest = maxOf(slowest, (System.nanoTime() - t) / 1e6); run(12); frame() } }
    fun type(s: String) { val e = ed ?: error("no editor open"); e.t = s; e.f.change(s) }
    private val img = BufferedImage(1920, 1080, BufferedImage.TYPE_INT_ARGB)
    fun frame(): BufferedImage { val g = img.createGraphics(); g.composite = AlphaComposite.Src; g.color = Color(40, 60, 50); g.fillRect(0, 0, 1920, 1080); g.composite = AlphaComposite.SrcOver; Motion.time = uptime().toDouble(); Motion.busy = false; val b = Java2D(g); App.draw(Pen(b)); check(b.depth == 0) { "clip not closed" }; ed?.let { e -> val f = e.f; g.color = Color.WHITE; g.font = Java2D.font(f.size, 500); g.drawString(e.t + "|", f.x + 26, f.y + f.h / 2 + f.size * .35f) }; g.dispose(); dirty = false; return img }
    fun shot(name: String) { frame(); run(350); frame(); val f = File(System.getProperty("kyma.shots", "/tmp"), "$name.png"); f.parentFile.mkdirs(); ImageIO.write(frame(), "png", f) }
    // Πόσα χιλιοστά θέλει κατά μέσο όρο ένα καρέ της τρέχουσας οθόνης.
    fun cost(n: Int = 60): Double { repeat(20) { frame() }; val t = System.nanoTime(); repeat(n) { frame() }; return (System.nanoTime() - t) / 1e6 / n }
    fun tap(x: Float, y: Float) { App.tap(Java2D(img.createGraphics()), x, y); run(20); frame() }
}
class Java2D(val g: Graphics2D) : Back {
    var depth = 0; private val clips = ArrayList<java.awt.Shape?>(); private val r = Rectangle2D.Float(); private val rr = RoundRectangle2D.Float()
    init { g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON); g.setRenderingHint(RenderingHints.KEY_TEXT_ANTIALIASING, RenderingHints.VALUE_TEXT_ANTIALIAS_ON); g.setRenderingHint(RenderingHints.KEY_FRACTIONALMETRICS, RenderingHints.VALUE_FRACTIONALMETRICS_ON); g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BILINEAR) }
    override fun rect(x: Float, y: Float, w: Float, h: Float, r: Float, c: Int) { g.color = Color(c, true); if (r > 0) { rr.setRoundRect(x, y, w, h, minOf(r * 2, w, h), minOf(r * 2, w, h)); g.fill(rr) } else { this.r.setRect(x, y, w, h); g.fill(this.r) } }
    override fun ring(x: Float, y: Float, w: Float, h: Float, r: Float, t: Float, c: Int) { g.color = Color(c, true); g.stroke = BasicStroke(t); rr.setRoundRect(x + t / 2, y + t / 2, w - t, h - t, minOf(r * 2, h - t), minOf(r * 2, h - t)); g.draw(rr) }
    override fun grad(x: Float, y: Float, w: Float, h: Float, a: Int, b: Int, down: Boolean) { g.paint = GradientPaint(x, y, Color(a, true), if (down) x else x + w, if (down) y + h else y, Color(b, true)); r.setRect(x, y, w, h); g.fill(r) }
    override fun text(s: String, x: Float, base: Float, size: Float, weight: Int, c: Int) { g.color = Color(c, true); g.font = font(size, weight); g.drawString(s, x, base) }
    override fun width(s: String, size: Float, weight: Int) = font(size, weight).getStringBounds(s, frc).width.toFloat()
    override fun pic(url: String, x: Float, y: Float, w: Float, h: Float, mode: Int, r: Float, alpha: Float, load: Boolean): Boolean {
        val p = pics[url] ?: run { if (load && !Pics.failed(url) && busy.add(url)) Desk.bg { try { Http.open(url).use { b -> val i = if (b.status < 400) ImageIO.read(b.stream) else null; if (i == null) Pics.fail(url) else pics[url] = i } } catch (e: Exception) { Pics.fail(url) }; busy.remove(url); Desk.post { Desk.redraw() } }; return false }
        val k = if (mode == 0 || mode == 3) minOf(w / p.width, h / p.height) else if (mode == 2) w / p.width else maxOf(w / p.width, h / p.height); val iw = p.width * k; val ih = p.height * k; val ix = if (mode == 3) x else x + (w - iw) / 2; val iy = if (mode == 2) y - minOf(ih - h, ih * .2f) else y + (h - ih) / 2
        val o = g.clip; if (mode == 1 || mode == 2) { rr.setRoundRect(x, y, w, h, r * 2, r * 2); g.clip(rr) }; val c = g.composite; if (alpha < 1) g.composite = AlphaComposite.getInstance(AlphaComposite.SRC_OVER, alpha); g.drawImage(p, AffineTransform(k, 0f, 0f, k, ix, iy), null); g.composite = c; g.clip = o; return true
    }
    override fun shape(s: tv.kyma.Shape, x: Float, y: Float, k: Float, stroke: Float, c: Int) { val p = s.native as? Path2D.Float ?: Path2D.Float().also { p -> var i = 0; for (o in s.ops) when (o.toInt()) { 0 -> { p.moveTo(s.p[i], s.p[i + 1]); i += 2 }; 1 -> { p.lineTo(s.p[i], s.p[i + 1]); i += 2 }; 2 -> { p.curveTo(s.p[i], s.p[i + 1], s.p[i + 2], s.p[i + 3], s.p[i + 4], s.p[i + 5]); i += 6 }; else -> p.closePath() }; s.native = p }; g.color = Color(c, true); val t = g.transform; g.translate(x.toDouble(), y.toDouble()); g.scale(k.toDouble(), k.toDouble()); if (s.fill) g.fill(p) else { g.stroke = BasicStroke(stroke, BasicStroke.CAP_ROUND, BasicStroke.JOIN_ROUND); g.draw(p) }; g.transform = t }
    override fun arc(x: Float, y: Float, r: Float, t: Float, from: Float, sweep: Float, c: Int) { g.color = Color(c, true); g.stroke = BasicStroke(t); g.draw(Arc2D.Float(x - r, y - r, r * 2, r * 2, -from, -sweep, Arc2D.OPEN)) }
    override fun clip(x: Float, y: Float, w: Float, h: Float) { clips.add(g.clip); g.clip(Rectangle2D.Float(x, y, w, h)); depth++ }
    override fun unclip() { g.clip = clips.removeAt(clips.size - 1); depth-- }
    companion object {
        private val pics = ConcurrentHashMap<String, BufferedImage>(); private val busy = ConcurrentHashMap.newKeySet<String>(); private val frc = java.awt.font.FontRenderContext(null, true, true); private val base = listOf(400, 500, 600, 650, 700).associateWith { Font.createFont(Font.TRUETYPE_FONT, File(Desk.root, "app/src/main/res/font/w$it.ttf")).deriveFont(mapOf(TextAttribute.KERNING to TextAttribute.KERNING_ON)) }; private val fonts = HashMap<String, Font>()
        fun font(size: Float, w: Int) = fonts.getOrPut("$w|$size") { base[w]!!.deriveFont(size) }
    }
}
