package desk

import tv.kyma.*
import java.io.File
import java.util.Random

// Τυχαία πλήκτρα σε όλες τις οθόνες: τίποτα δεν πρέπει να σπάει, ούτε να μένει κολλημένο.
fun main(a: Array<String>) {
    val seeds = a.getOrElse(0) { "1" }.toLong()..a.getOrElse(1) { "4" }.toLong(); val n = a.getOrElse(2) { "1500" }.toInt(); var bad = 0; val keys = listOf("up", "down", "left", "right", "up", "down", "left", "right", "down", "right", "enter", "enter", "enter", "hold", "back", "back", "play", "pause", "playpause", "ff", "rw", "chup", "chdown", "guide", "info", "menu", "list", "prev", "next", "stop", "d1", "d3", "d0")
    for (s in seeds) {
        val r = Random(s); val d = File("/tmp/kyma-monkey$s"); d.deleteRecursively(); d.mkdirs(); File(d, "conf.json").writeText(Json.write(Conf("demo").json())); File(d, "settings.json").writeText(Json.write(mapOf("lang" to listOf("el", "en", "de", "tr")[(s % 4).toInt()]))); Desk.start(d); Desk.wait(8000) { App.ready }; Desk.run(300); val past = ArrayDeque<String>()
        for (i in 0 until n) {
            val k = keys[r.nextInt(keys.size)]; past.add(k); if (past.size > 14) past.removeFirst()
            try { val e = Desk.ed; if (e != null && r.nextInt(3) == 0) Desk.type(listOf("ka", "ορι", "", "3", "news, gr")[r.nextInt(5)]); if (r.nextInt(60) == 0) Desk.tap(r.nextFloat() * 1920, r.nextFloat() * 1080) else Desk.key(k); if (r.nextInt(25) == 0) Desk.run(r.nextInt(600).toLong()); if (!App.ready) { if (App.cur !is Setup) error("lost screen"); if (r.nextInt(6) == 0) { App.boot(d.also { Store.set("conf", Conf("demo").json()); Store.flush() }); Desk.wait(5000) { App.ready } } } }
            catch (e: Throwable) { bad++; println("seed $s key $i $past in ${App.name}: $e"); e.stackTrace.filter { it.className.startsWith("tv.kyma") }.take(5).forEach { println("    $it") }; if (bad > 6) { println("$bad problems"); System.exit(1) }; Modal.stack.clear(); break }
        }
        println("seed $s done, ends in ${App.name}")
    }
    println("$bad problems, slowest key ${"%.0f".format(Desk.slowest)} ms"); System.exit(if (bad > 0) 1 else 0)
}
