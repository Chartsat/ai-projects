package tv.kyma

import java.io.Reader

// Διαβάζει πρόγραμμα XMLTV καθώς κατεβαίνει. Αρχεία εκατοντάδων MB δεν μπαίνουν ποτέ ολόκληρα στη μνήμη.
class Want(val id: String, val x: String, val keys: List<String>)
class Xmltv(want: List<Want>, private val from: Double, private val to: Double) {
    val out = HashMap<String, ArrayList<Prog>>(); var channels = 0; val matched = HashSet<String>(); var count = 0; private var saw = false
    private val byId = HashMap<String, ArrayList<String>>(); private val byName = HashMap<String, ArrayList<String>>(); private val target = HashMap<String, List<String>>(); private val same = HashMap<String, String>()
    init { for (w in want) { if (w.x.isNotEmpty()) byId.getOrPut(w.x.lowercase()) { ArrayList() }.add(w.id); for (k in w.keys) byName.getOrPut(k) { ArrayList() }.add(w.id) } }

    private fun unxml(s: String): String {
        var t = s; if (t.contains("<![CDATA[")) t = t.replace("<![CDATA[", "").replace("]]>", ""); if (t.indexOf('&') < 0) return clean(t)
        val b = StringBuilder(t.length); var i = 0
        while (i < t.length) { val c = t[i]; if (c != '&') { b.append(c); i++; continue }; val e = t.indexOf(';', i); if (e < 0 || e - i > 10) { b.append(c); i++; continue }; val k = t.substring(i + 1, e)
            val r = when { k == "amp" -> "&"; k == "lt" -> "<"; k == "gt" -> ">"; k == "quot" -> "\""; k == "apos" -> "'"; k.startsWith("#") -> { val n = if (k.length > 1 && (k[1] == 'x' || k[1] == 'X')) k.substring(2).toIntOrNull(16) else k.substring(1).toIntOrNull(); if (n != null && n in 1..0x10ffff) String(Character.toChars(n)) else "" }; else -> null }
            if (r == null) { b.append(c); i++ } else { b.append(r); i = e + 1 } }
        return WSP.replace(b, " ").trim()
    }
    private fun attr(tag: String, name: String): String { var i = 0; while (true) { i = tag.indexOf(name, i); if (i < 0) return ""; var j = i + name.length; val before = i == 0 || tag[i - 1].isWhitespace(); while (j < tag.length && tag[j].isWhitespace()) j++; if (!before || j >= tag.length || tag[j] != '=') { i += name.length; continue }; j++; while (j < tag.length && tag[j].isWhitespace()) j++; if (j >= tag.length) return ""; val q = tag[j]; if (q != '"' && q != '\'') return ""; val e = tag.indexOf(q, j + 1); return if (e < 0) "" else unxml(tag.substring(j + 1, e)) } }
    private fun inner(x: String, name: String): String { var i = x.indexOf("<$name"); while (i >= 0 && i + name.length + 1 < x.length && x[i + name.length + 1] !in " >\t\n\r/") i = x.indexOf("<$name", i + 1); if (i < 0) return ""; val a = x.indexOf('>', i); val b = x.indexOf("</$name>", i); return if (a < 0 || b < a) "" else unxml(x.substring(a + 1, b)) }
    private fun time(s: String): Double {
        if (s.length < 12) return 0.0; fun n(a: Int, b: Int): Int { var v = 0; for (i in a until b) { val d = s[i] - '0'; if (d !in 0..9) return -1; v = v * 10 + d }; return v }
        val y = n(0, 4); val mo = n(4, 6); val d = n(6, 8); val h = n(8, 10); val mi = n(10, 12); if (y < 0 || mo < 1 || d < 1 || h < 0 || mi < 0) return 0.0; var p = 12; var sec = 0; if (s.length >= 14 && s[12].isDigit()) { sec = n(12, 14); p = 14 }
        while (p < s.length && s[p] == ' ') p++; var off = 0; if (p + 5 <= s.length && (s[p] == '+' || s[p] == '-')) off = (if (s[p] == '-') -1 else 1) * (n(p + 1, p + 3) * 60 + n(p + 3, p + 5))
        // Ημέρες από το 1970 χωρίς Calendar: γίνεται εκατοντάδες χιλιάδες φορές.
        val yy = if (mo <= 2) y - 1 else y; val era = yy / 400; val yoe = yy - era * 400; val doy = (153 * (mo + (if (mo > 2) -3 else 9)) + 2) / 5 + d - 1; val days = era * 146097L + yoe * 365 + yoe / 4 - yoe / 100 + doy - 719468
        return days * 86400.0 + h * 3600 + mi * 60 + sec - off * 60
    }
    private fun resolve(id: String, names: List<String>) { val first = byId[id.lowercase()]; var hit: List<String>? = null; search@ for (d in names + Regex("\\.[a-z]{2,3}$", RegexOption.IGNORE_CASE).replace(id, "")) for (k in nameKeys(d)) { val h = byName[k]; if (h != null) { hit = h; break@search } }; val l = (first ?: emptyList<String>()) + (hit ?: emptyList<String>()).filter { it !in matched && first?.contains(it) != true }; if (l.isNotEmpty()) { target[id] = l; matched.addAll(l) } }
    private fun take(kind: Char, x: String) {
        val tag = x.substring(0, x.indexOf('>').let { if (it < 0) x.length else it })
        if (kind == 'c') { channels++; val n = ArrayList<String>(); var i = x.indexOf("<display-name"); while (i >= 0) { val a = x.indexOf('>', i); val b = x.indexOf("</display-name>", i); if (a < 0 || b < a) break; n.add(unxml(x.substring(a + 1, b))); i = x.indexOf("<display-name", b) }; resolve(attr(tag, "id"), n); return }
        val id = attr(tag, "channel"); if (channels == 0 && id !in target) { target[id] = emptyList(); resolve(id, emptyList()) }; val hit = target[id]; if (hit.isNullOrEmpty()) return
        val s = time(attr(tag, "start")); val e = time(attr(tag, "stop")); if (s == 0.0 || (e > 0 && e < from) || s > to) return; count++
        // Οι ίδιες περιγραφές επαναλαμβάνονται συνέχεια: κρατιέται ένα αντίγραφο.
        val t = inner(x, "title"); val d = inner(x, "desc").take(500); for (h in hit) out.getOrPut(h) { ArrayList() }.add(Prog(s.toInt(), e.toInt(), same.getOrPut(t) { t }, same.getOrPut(d) { d }, "", false))
    }
    fun read(r: Reader): Xmltv {
        val buf = CharArray(65536); val b = StringBuilder(); var pos = 0
        while (true) {
            val n = r.read(buf); if (n < 0) break; b.append(buf, 0, n)
            while (true) {
                var i = b.indexOf("<", pos); var kind = ' '; while (i >= 0) { if (b.startsWith("<programme", i) && i + 10 < b.length && b[i + 10] in " >\t\n\r") { kind = 'p'; break }; if (b.startsWith("<channel", i) && i + 8 < b.length && b[i + 8] in " >\t\n\r") { kind = 'c'; break }; if (b.length - i < 12) break; i = b.indexOf("<", i + 1) }
                if (i < 0) { b.setLength(0); pos = 0; break }; if (kind == ' ') { b.delete(0, i); pos = 0; break }
                saw = true; val close = if (kind == 'p') "</programme>" else "</channel>"; val e = b.indexOf(close, i); if (e < 0) { b.delete(0, i); pos = 0; if (b.length > 2_000_000) b.setLength(0); break }; take(kind, b.substring(i, e)); pos = e + close.length
            }
        }
        if (!saw) throw Fail("not-xmltv"); same.clear(); return this
    }
    companion object {
        private val WSP = Regex("\\s+")
        // Σε τεράστιες λίστες κρατά λιγότερες ώρες για όλα τα κανάλια αντί για όλες τις ώρες σε λίγα.
        fun limit(m: HashMap<String, ArrayList<Prog>>, max: Int): HashMap<String, ArrayList<Prog>> {
            if (m.values.sumOf { it.size } <= max) return m; val hours = java.util.TreeMap<Int, Int>(); for (l in m.values) for (p in l) { val h = p.s / 3600; hours[h] = (hours[h] ?: 0) + 1 }; var sum = 0; var cut = Int.MAX_VALUE; for ((h, n) in hours) { sum += n; if (sum > max) { cut = h * 3600; break } }
            val it = m.entries.iterator(); while (it.hasNext()) { val e = it.next(); val k = e.value.filterTo(ArrayList()) { p -> p.s < cut }; if (k.isEmpty()) it.remove() else e.setValue(k) }; return m
        }
    }
}
private fun StringBuilder.startsWith(s: String, at: Int): Boolean { if (at + s.length > length) return false; for (i in s.indices) if (this[at + i] != s[i]) return false; return true }
