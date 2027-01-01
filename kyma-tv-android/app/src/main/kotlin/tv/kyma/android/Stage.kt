package tv.kyma.android

import android.annotation.SuppressLint
import android.graphics.Canvas
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Path
import android.graphics.Shader
import android.view.MotionEvent
import android.view.View
import tv.kyma.*

// Η επιφάνεια όπου ζωγραφίζει η εφαρμογή. Ξαναζωγραφίζεται μόνο όταν κάτι άλλαξε, στον ρυθμό της οθόνης και από την κάρτα γραφικών.
@SuppressLint("ViewConstructor") class Stage(private val a: Main) : View(a), Back {
    var k = 1f; private set; var dx = 0f; private set; var dy = 0f; private set; private val pen = Pen(this); private lateinit var c: Canvas; private var blind = false
    private val fill = Paint(Paint.ANTI_ALIAS_FLAG); private val line = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE }; private val round = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE; strokeCap = Paint.Cap.ROUND; strokeJoin = Paint.Join.ROUND }; private val shade = Paint(); private val pic = Paint(Paint.FILTER_BITMAP_FLAG)
    private val fonts = HashMap<Int, Paint>(); private fun font(w: Int) = fonts.getOrPut(w) { Paint(Paint.ANTI_ALIAS_FLAG or Paint.SUBPIXEL_TEXT_FLAG).apply { typeface = a.type(w); hinting = Paint.HINTING_OFF } }
    private var frames = 0; private var slow = 0; private var worst = 0L; private var total = 0L
    fun pace() = if (frames == 0) "–" else "%.1f ms, %d%% > 12 ms, max %d ms".format(java.util.Locale.ROOT, total / 1e6 / frames, slow * 100 / frames, worst / 1000000)
    init { isFocusable = true; isFocusableInTouchMode = true; if (android.os.Build.VERSION.SDK_INT >= 26) defaultFocusHighlightEnabled = false }
    override fun onSizeChanged(w: Int, h: Int, ow: Int, oh: Int) { k = minOf(w / 1920f, h / 1080f); dx = (w - 1920 * k) / 2; dy = (h - 1080 * k) / 2; Pictures.scale = k }
    override fun onDraw(canvas: Canvas) {
        val t = System.nanoTime(); Motion.time = a.uptime().toDouble(); Motion.busy = false; c = canvas; Pictures.frame++; val s = canvas.save(); canvas.translate(dx, dy); canvas.scale(k, k); App.draw(pen); canvas.restoreToCount(s); if (dx > 0 && !Play.full) { canvas.drawRect(0f, 0f, dx, height.toFloat(), black); canvas.drawRect(width - dx, 0f, width.toFloat(), height.toFloat(), black) }; if (Motion.busy) postInvalidateOnAnimation()
        val d = System.nanoTime() - t; frames++; total += d; if (d > 12_000_000) slow++; if (d > worst) worst = d
    }
    private val black = Paint().apply { color = C.b }
    @SuppressLint("ClickableViewAccessibility") override fun onTouchEvent(e: MotionEvent): Boolean { if (e.action == MotionEvent.ACTION_UP) { blind = true; try { App.tap(this, (e.x - dx) / k, (e.y - dy) / k) } finally { blind = false } }; return true }

    override fun rect(x: Float, y: Float, w: Float, h: Float, r: Float, c: Int) { if (blind) return; fill.color = c; if (r > 0) this.c.drawRoundRect(x, y, x + w, y + h, minOf(r, w / 2), minOf(r, h / 2), fill) else this.c.drawRect(x, y, x + w, y + h, fill) }
    override fun ring(x: Float, y: Float, w: Float, h: Float, r: Float, t: Float, c: Int) { if (blind) return; line.color = c; line.strokeWidth = t; val q = t / 2; this.c.drawRoundRect(x + q, y + q, x + w - q, y + h - q, minOf(r, h / 2), minOf(r, h / 2), line) }
    // Οι διαβαθμίσεις είναι λίγες και ίδιες: φτιάχνονται μία φορά.
    private val grads = HashMap<Long, LinearGradient>()
    override fun grad(x: Float, y: Float, w: Float, h: Float, a: Int, b: Int, down: Boolean) { if (blind) return; val key = ((a.toLong() shl 32) or (b.toLong() and 0xffffffffL)) * 2 + if (down) 1 else 0; if (grads.size > 200) grads.clear(); shade.shader = grads.getOrPut(key) { if (down) LinearGradient(0f, 0f, 0f, 100f, a, b, Shader.TileMode.CLAMP) else LinearGradient(0f, 0f, 100f, 0f, a, b, Shader.TileMode.CLAMP) }; c.save(); c.translate(x, y); c.scale(w / 100f, h / 100f); c.drawRect(0f, 0f, 100f, 100f, shade); c.restore() }
    override fun text(s: String, x: Float, base: Float, size: Float, weight: Int, c: Int) { if (blind) return; val p = font(weight); p.textSize = size; p.color = c; this.c.drawText(s, x, base, p) }
    override fun width(s: String, size: Float, weight: Int): Float { val p = font(weight); p.textSize = size; return p.measureText(s) }
    override fun pic(url: String, x: Float, y: Float, w: Float, h: Float, mode: Int, r: Float, alpha: Float, load: Boolean): Boolean {
        val b = Pictures.get(url, w, h, mode, r, load) ?: return false; if (blind) return true; var q = (Motion.time - b.at).toFloat() / 160f; if (q < 1f) Motion.busy = true else q = 1f; pic.alpha = (255 * alpha * q.coerceIn(0f, 1f)).toInt(); val bw = b.bmp.width / b.k; val bh = b.bmp.height / b.k; c.save(); c.translate(if (mode == 0) x + (w - bw) / 2 else x, if (mode == 0 || mode == 3) y + (h - bh) / 2 else y); c.scale(1 / b.k, 1 / b.k); c.drawBitmap(b.bmp, 0f, 0f, pic); c.restore(); return true
    }
    override fun shape(s: Shape, x: Float, y: Float, k: Float, stroke: Float, c: Int) { if (blind) return; val p = s.native as? Path ?: Path().also { p -> var i = 0; val v = s.p; for (o in s.ops) when (o.toInt()) { 0 -> { p.moveTo(v[i], v[i + 1]); i += 2 }; 1 -> { p.lineTo(v[i], v[i + 1]); i += 2 }; 2 -> { p.cubicTo(v[i], v[i + 1], v[i + 2], v[i + 3], v[i + 4], v[i + 5]); i += 6 }; else -> p.close() }; s.native = p }; this.c.save(); this.c.translate(x, y); this.c.scale(k, k); if (s.fill) { fill.color = c; this.c.drawPath(p, fill) } else { round.color = c; round.strokeWidth = stroke; this.c.drawPath(p, round) }; this.c.restore() }
    override fun arc(x: Float, y: Float, r: Float, t: Float, from: Float, sweep: Float, c: Int) { if (blind) return; line.color = c; line.strokeWidth = t; if (sweep >= 360f) this.c.drawCircle(x, y, r, line) else this.c.drawArc(x - r, y - r, x + r, y + r, from, sweep, false, line) }
    override fun clip(x: Float, y: Float, w: Float, h: Float) { if (blind) return; c.save(); c.clipRect(x, y, x + w, y + h) }
    override fun unclip() { if (!blind) c.restore() }
}
