package tv.kyma

import java.io.File
import java.util.concurrent.ConcurrentHashMap

// Ό,τι θυμάται η εφαρμογή: ένα μικρό αρχείο JSON ανά κλειδί, γραμμένο έξω από το νήμα της οθόνης.
object Store {
    var dir: File? = null
    private val mem = ConcurrentHashMap<String, Any>(); private val dirty = HashSet<String>()
    private val keys = listOf("conf", "draft", "last", "settings", "hidden", "favs", "progress", "recent", "reminders", "shift", "tune", "searches", "order", "seen", "shelf")
    fun load(d: File) { dir = d; d.mkdirs(); mem.clear(); for (k in keys) try { val f = File(d, "$k.json"); if (f.exists()) Json.parse(f.readText())?.let { mem[k] = it } } catch (e: Exception) { /* χαλασμένο αρχείο: ξεκινά από την αρχή */ } }
    fun get(k: String): Any? = mem[k]
    fun obj(k: String): Map<String, Any?> = map(mem[k])
    fun arr(k: String): List<Any?> = mem[k] as? List<*> ?: emptyList<Any?>()
    fun set(k: String, v: Any?) { if (v == null) mem.remove(k) else mem[k] = v; val first = synchronized(dirty) { dirty.isEmpty().also { dirty.add(k) } }; if (first) Ui.host.bg { Thread.sleep(250); flush() } }
    @Synchronized fun flush() { val l = synchronized(dirty) { dirty.toList().also { dirty.clear() } }; for (k in l) try { val f = File(dir!!, "$k.json"); val v = mem[k]; if (v == null) f.delete() else { val t = File(dir!!, "$k.tmp"); t.writeText(Json.write(v)); t.renameTo(f) } } catch (e: Exception) { } }
}
object Settings {
    private val def = mapOf<String, Any>("accent" to "fuchsia", "adult" to false, "shift" to 0, "xmltv" to "", "epgFirst" to "provider", "epgEvery" to 24, "format" to "auto", "buffer" to 0, "aspect" to "auto", "audioLang" to "auto", "subLang" to "auto", "lang" to "auto", "hours" to "auto", "subSize" to "m", "maxH" to 0, "renum" to false, "insecure" to true, "autoplay" to true, "resumeLive" to false, "match" to true, "tunnel" to false, "pass" to true, "engine" to "auto")
    private fun v(k: String): Any = Store.obj("settings")[k] ?: def[k]!!
    fun s(k: String) = v(k).toString(); fun b(k: String) = v(k) as? Boolean ?: false; fun i(k: String) = num(v(k)).toInt()
    fun set(k: String, x: Any) = Store.set("settings", Store.obj("settings") + (k to x))
}
// Ειδοποιήσεις ανάμεσα στα κομμάτια της εφαρμογής. Όλες τρέχουν στο νήμα της οθόνης.
class Signal { private val l = ArrayList<() -> Unit>(); fun on(f: () -> Unit): () -> Unit { l.add(f); return { l.remove(f) } }; fun emit() { for (f in l.toList()) f() } }
