package desk

import tv.kyma.*
import java.io.File

// Πόσο αντέχει με τεράστιους καταλόγους: χρόνοι και μνήμη.
private fun mem(): Long { repeat(3) { System.gc(); Thread.sleep(60) }; val r = Runtime.getRuntime(); return (r.totalMemory() - r.freeMemory()) / 1048576 }
fun main(a: Array<String>) {
    val d = File("/tmp/kyma-big"); d.deleteRecursively(); d.mkdirs(); File(d, "conf.json").writeText(Json.write(Conf("xtream", "http://127.0.0.1:${a[0]}", "nikos", "Te\$t/12+3").json())); var t = System.nanoTime(); fun ms() = ((System.nanoTime() - t) / 1000000).also { t = System.nanoTime() }
    Desk.start(d); check(Desk.wait(60000) { App.ready }) { "not ready" }; println("connect ${ms()} ms, ${Lib.channels.size} channels, ${mem()} MB"); t = System.nanoTime(); Desk.wait(120000) { Epg.bulk != "busy" && Epg.bulk != "idle" }; println("guide ${Epg.bulk} ${ms()} ms, ${Epg.coverage()}, ${mem()} MB"); Desk.run(500)
    for (s in listOf("live", "guide", "movies", "tidy")) { t = System.nanoTime(); App.go(s); val open = ms(); Desk.wait(60000) { s != "movies" || Lib.cats["vod"] != null }; Desk.run(1500); Desk.slowest = 0.0; repeat(30) { Desk.key("down") }; println("$s opens in $open ms, slowest key ${"%.1f".format(Desk.slowest)} ms, frame ${"%.1f".format(Desk.cost())} ms") }
    t = System.nanoTime(); val n = Lib.source!!.list("vod", "*", 1).total; println("catalogue $n in ${ms()} ms, ${mem()} MB"); t = System.nanoTime(); Lib.source!!.find("vod", "tainia 1234", null); println("index and first search ${ms()} ms, ${mem()} MB"); repeat(3) { Lib.source!!.find("vod", "tainia 55$it", null) }; println("three more searches ${ms()} ms"); Desk.run(8000); App.forget(); Store.set("conf", Store.obj("draft")); Store.flush(); t = System.nanoTime(); Desk.start(d); Desk.wait(20000) { App.ready }; println("second start ${ms()} ms"); Desk.wait(20000) { Epg.bulk == "ok" }; println("guide from disk ${ms()} ms, ${File(d, "epg.bin").length() / 1048576} MB file"); System.exit(0)
}
