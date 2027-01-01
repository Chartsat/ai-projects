package tv.kyma

import java.io.IOException
import java.io.Reader

// Μικρός αναγνώστης JSON. Διαβάζει μία μία τις εγγραφές μιας λίστας, ώστε ένας κατάλογος με 120.000
// ταινίες να μη χρειαστεί ποτέ ολόκληρος στη μνήμη ως κείμενο.
class JsonReader(private val r: Reader) {
    private val buf = CharArray(16384); private var n = 0; private var p = 0
    private val sb = StringBuilder()
    private fun peek(): Int { if (p == n) { n = r.read(buf, 0, buf.size); p = 0; if (n <= 0) { n = 0; return -1 } }; return buf[p].code }
    private fun next(): Int { val c = peek(); if (c >= 0) p++; return c }
    private fun skip(): Int { while (true) { val c = peek(); if (c == 32 || c == 10 || c == 13 || c == 9 || c == 0xFEFF) p++ else return c } }
    private fun bad(): Nothing = throw IOException("bad json")
    private fun expect(c: Char) { if (skip() != c.code) bad(); p++ }

    fun value(): Any? = when (val c = skip()) {
        '{'.code -> obj(); '['.code -> { val l = ArrayList<Any?>(); each { l.add(value()) }; l }
        '"'.code -> str(); 't'.code -> { word("true"); true }; 'f'.code -> { word("false"); false }; 'n'.code -> { word("null"); null }
        else -> if (c == '-'.code || c in 48..57) num() else bad()
    }
    private fun word(w: String) { for (ch in w) if (next() != ch.code) bad() }
    private fun num(): Any { sb.setLength(0); while (true) { val c = peek(); if (c in 48..57 || c == 45 || c == 43 || c == 46 || c == 101 || c == 69) { sb.append(c.toChar()); p++ } else break }; val s = sb.toString(); return s.toLongOrNull() ?: s.toDoubleOrNull() ?: bad() }
    fun obj(): HashMap<String, Any?> {
        expect('{'); val m = LinkedHashMap<String, Any?>(); if (skip() == '}'.code) { p++; return m }
        while (true) { if (skip() != '"'.code) bad(); val k = str(); expect(':'); m[k] = value(); val c = skip(); p++; if (c == '}'.code) return m; if (c != ','.code) bad() }
    }
    // Καλεί το f για κάθε στοιχείο της λίστας. Το f πρέπει να διαβάσει ακριβώς μία τιμή.
    fun each(f: () -> Unit) { expect('['); if (skip() == ']'.code) { p++; return }; while (true) { f(); val c = skip(); p++; if (c == ']'.code) return; if (c != ','.code) bad() } }
    fun isArray() = skip() == '['.code
    private fun str(): String {
        expect('"'); sb.setLength(0)
        while (true) {
            val c = next(); if (c < 0) bad(); if (c == 34) return sb.toString()
            if (c != 92) { sb.append(c.toChar()); continue }
            when (val e = next()) { 'n'.code -> sb.append('\n'); 't'.code -> sb.append('\t'); 'r'.code -> sb.append('\r'); 'b'.code -> sb.append('\b'); 'f'.code -> sb.append('\u000c')
                'u'.code -> { var v = 0; repeat(4) { val d = Character.digit(next(), 16); if (d < 0) bad(); v = v * 16 + d }; sb.append(v.toChar()) }; else -> if (e < 0) bad() else sb.append(e.toChar()) }
        }
    }
}

object Json {
    fun parse(s: String): Any? = JsonReader(s.reader()).value()
    fun write(v: Any?): String = StringBuilder().also { put(it, v) }.toString()
    private fun put(o: StringBuilder, v: Any?) { when (v) {
        null -> o.append("null"); is String -> quote(o, v); is Number, is Boolean -> o.append(v.toString())
        is Map<*, *> -> { o.append('{'); var first = true; for ((k, x) in v) { if (!first) o.append(','); first = false; quote(o, k.toString()); o.append(':'); put(o, x) }; o.append('}') }
        is Iterable<*> -> { o.append('['); var first = true; for (x in v) { if (!first) o.append(','); first = false; put(o, x) }; o.append(']') }
        else -> quote(o, v.toString()) } }
    private fun quote(o: StringBuilder, s: String) { o.append('"'); for (c in s) when { c == '"' -> o.append("\\\""); c == '\\' -> o.append("\\\\"); c == '\n' -> o.append("\\n"); c < ' ' -> o.append("\\u%04x".format(c.code)); else -> o.append(c) }; o.append('"') }
}

// Οι πάροχοι δίνουν τα ίδια πεδία άλλοτε ως κείμενο και άλλοτε ως αριθμό.
private val TAG = Regex("<[^>]*>"); private val WS = Regex("\\s+")
fun clean(v: Any?): String { if (v == null || v is Map<*, *> || v is List<*>) return ""; var s = if (v is Double && v == Math.floor(v) && Math.abs(v) < 1e15) v.toLong().toString() else v.toString(); if (s.indexOf('<') >= 0) s = TAG.replace(s, " "); return if (s.indexOf("  ") >= 0 || s.indexOf('\n') >= 0 || s.indexOf('\t') >= 0 || s.startsWith(" ") || s.endsWith(" ")) WS.replace(s, " ").trim() else s }
fun num(v: Any?): Double = when (v) { is Number -> v.toDouble(); is String -> v.trim().toDoubleOrNull() ?: 0.0; is Boolean -> if (v) 1.0 else 0.0; else -> 0.0 }
@Suppress("UNCHECKED_CAST") fun map(v: Any?): Map<String, Any?> = v as? Map<String, Any?> ?: emptyMap()
fun list(v: Any?): List<Any?> = when (v) { is List<*> -> v; is Map<*, *> -> v.values.toList(); else -> emptyList() }
