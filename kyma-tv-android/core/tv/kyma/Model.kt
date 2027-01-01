package tv.kyma

import java.io.DataInputStream
import java.io.DataOutputStream

class Cat(val id: String, val t: String, val cen: Boolean = false)
class Channel(val id: String, val n: String, var num: Int, val cmd: String, val logo: String, val g: String, val a: Int, val x: String, val cen: Boolean, val n2: String = "", val ua: String = "", val cu: String = "", val cuSrc: String = "") {
    val fold by lazy(LazyThreadSafetyMode.NONE) { fold(n) }; val norm by lazy(LazyThreadSafetyMode.NONE) { normName(n) }
}
// Ταινία ή σειρά. Οι περιγραφές των ταινιών συμπληρώνονται όταν ανοίξει η σελίδα τους.
class Item(val id: String, val type: String, val t: String, var y: String = "", var img: String = "", var r: Double = 0.0, var d: String = "", var g: String = "", var dir: String = "", var act: String = "", var cmd: String = "", val cat: String = "", val at: Double = 0.0, var dur: Int = 0, val ua: String = "") {
    val ser get() = type == "series"; var full = false; var tech = ""
    fun write(o: DataOutputStream) { for (s in arrayOf(id, t, y, img, d.take(600), g, dir, act.take(200), cmd, cat, ua)) { val b = s.toByteArray(); o.writeInt(b.size); o.write(b) }; o.writeDouble(r); o.writeDouble(at); o.writeInt(dur) }
    fun json(): Map<String, Any?> = mapOf("id" to id, "type" to type, "t" to t, "y" to y, "img" to img, "r" to r, "d" to d.take(300), "g" to g, "cmd" to cmd, "cat" to cat, "dur" to dur, "ua" to ua)
    companion object {
        fun read(i: DataInputStream, type: String): Item { fun s(): String { val n = i.readInt(); if (n == 0) return ""; val b = ByteArray(n); i.readFully(b); return String(b) }; val f = Array(11) { s() }; return Item(f[0], type, f[1], f[2], f[3], i.readDouble(), f[4], f[5], f[6], f[7], f[8], f[9], i.readDouble(), i.readInt(), f[10]) }
        fun from(m: Map<String, Any?>) = Item(clean(m["id"]), clean(m["type"]), clean(m["t"]), clean(m["y"]), clean(m["img"]), num(m["r"]), clean(m["d"]), clean(m["g"]), "", "", clean(m["cmd"]), clean(m["cat"]), 0.0, num(m["dur"]).toInt(), clean(m["ua"]))
    }
}
class Ep(val n: Int, val t: String, val cmd: String, val dur: Int = 0)
class Season(val s: Int, val n: String, val eps: List<Ep>)
class Page(val total: Int, val per: Int, val items: List<Item>)
class Conf(val type: String, var url: String = "", val login: String = "", val password: String = "", val epg: String = "", var endpoint: String = "", var fmt: String = "", var formats: List<String> = emptyList(), var found: String = "") {
    val demo get() = type == "demo"
    fun json(): Map<String, Any?> = mapOf("type" to type, "url" to url, "login" to login, "password" to password, "epg" to epg, "endpoint" to endpoint, "fmt" to fmt, "formats" to formats, "found" to found)
    companion object { fun from(m: Map<String, Any?>) = Conf(clean(m["type"]), clean(m["url"]), clean(m["login"]), m["password"]?.toString() ?: "", clean(m["epg"]), clean(m["endpoint"]), clean(m["fmt"]), list(m["formats"]).map { clean(it) }, clean(m["found"])) }
}
// Μία εκπομπή. Οι ώρες είναι σε δευτερόλεπτα, όπως τις έδωσε ο πάροχος.
class Prog(val s: Int, var e: Int, val t: String, var d: String, var id: String, var a: Boolean)
