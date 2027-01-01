package desk

import tv.kyma.*
import java.awt.image.BufferedImage
import java.io.File
import javax.imageio.ImageIO

// Η πινακίδα και το εικονίδιο της εφαρμογής, με το ίδιο σχέδιο που έχει και μέσα.
private fun make(f: String, w: Int, h: Int, k: Float, draw: (Pen) -> Any?) { val i = BufferedImage(w, h, BufferedImage.TYPE_INT_ARGB); val g = i.createGraphics(); g.scale(k.toDouble(), k.toDouble()); draw(Pen(Java2D(g))); val o = File(Desk.root, "app/src/main/res/$f.png"); o.parentFile.mkdirs(); ImageIO.write(i, "png", o) }
fun main() {
    val banner = { g: Pen -> g.rect(0f, 0f, 320f, 180f, C.b); g.mark(34f, 62f, 84f); g.text("Kyma TV", 136f, 90f, 38f, C.tx, 700) }
    make("drawable-xhdpi/banner", 320, 180, 1f, banner); make("drawable-xxxhdpi/banner", 640, 360, 2f, banner)
    make("mipmap-xxxhdpi/wave", 432, 432, 4f) { g -> g.mark(27f, 36f, 54f) }; make("mipmap-xxxhdpi/icon", 192, 192, 4f) { g -> g.rect(0f, 0f, 48f, 48f, C.b, 9f); g.mark(8f, 13.5f, 32f) }; make("mipmap-xhdpi/icon", 96, 96, 2f) { g -> g.rect(0f, 0f, 48f, 48f, C.b, 9f); g.mark(8f, 13.5f, 32f) }
}
