package desk

import tv.kyma.*
import java.io.File

// Μια βόλτα στο δείγμα, με εικόνες από κάθε οθόνη.
fun main() {
    val d = File("/tmp/kyma-look"); d.deleteRecursively(); Desk.start(d); Desk.run(200); Desk.shot("01-setup"); Desk.key("down", "down", "down", "right", "enter"); check(Desk.wait { App.ready }) { "not ready" }; Desk.wait { Epg.bulk == "ok" }; Desk.run(1500); Desk.shot("02-home")
    Desk.key("right"); Desk.shot("03-home-movie"); Desk.key("down", "down", "down"); Desk.shot("04-home-rows"); Desk.key("back"); Desk.shot("05-rail"); Desk.key("down", "enter"); Desk.run(300); Desk.shot("06-live"); Desk.key("down", "down", "hold"); Desk.shot("07-menu"); Desk.key("back", "enter"); Desk.run(900); Desk.shot("08-osd"); Desk.run(200); Desk.key("enter"); Desk.shot("09-list"); Desk.key("left"); Desk.shot("10-list-cats"); Desk.key("back"); Desk.key("right"); Desk.shot("11-options"); Desk.key("down", "down", "enter"); Desk.shot("12-subs"); Desk.key("back", "back"); Desk.run(300); Desk.key("guide"); Desk.run(300); Desk.shot("13-guide"); Desk.key("right", "down", "info"); Desk.shot("14-program"); Desk.key("back")
    App.go("movies"); Desk.run(600); Desk.shot("15-movies"); Desk.key("right", "down", "enter"); Desk.run(500); Desk.shot("16-detail"); Desk.key("back"); App.go("series"); Desk.run(500); Desk.key("enter"); Desk.run(600); Desk.shot("17-series"); Desk.key("down", "down", "enter"); Desk.run(800); Desk.shot("18-vod"); Desk.key("back", "back"); Desk.run(300)
    App.go("search", Search.Ask(true)); Desk.run(300); Desk.type("αλ"); Desk.run(900); Desk.key("enter"); Desk.run(300); Desk.shot("19-search"); App.go("tidy"); Desk.run(500); Desk.shot("20-tidy"); Desk.key("hold", "enter", "down", "down"); Desk.shot("21-move"); Desk.key("enter", "enter"); Desk.key("up", "up", "right", "enter"); Desk.run(300); Desk.shot("22-hidden")
    App.go("settings"); Desk.run(200); for (i in 0..4) { Desk.shot("23-settings-$i"); Desk.key("down") }; App.setAt = 2; App.go("settings"); Desk.key("enter"); Desk.shot("24-set"); toast("Μήνυμα δοκιμής"); Desk.shot("25-toast"); Desk.key("back", "back", "back"); Desk.run(200); Desk.key("back"); Desk.shot("26-exit")
    println("slowest key ${"%.1f".format(Desk.slowest)} ms")
}
