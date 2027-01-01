package tv.kyma

import java.text.Normalizer

// Κανονικοποίηση ονομάτων και αναζήτηση, με τους ίδιους κανόνες όπως στην έκδοση για Samsung.
private val MARKS = Regex("[\u0300-\u036f]")
fun fold(s: String?): String {
    val t = (s ?: "").lowercase(); var plain = true; for (c in t) if (c.code > 0x7f) { plain = false; break }
    return if (plain) t else MARKS.replace(Normalizer.normalize(t, Normalizer.Form.NFD), "").replace('ς', 'σ')
}
private val GR = mapOf('α' to "a", 'β' to "v", 'γ' to "g", 'δ' to "d", 'ε' to "e", 'ζ' to "z", 'η' to "i", 'θ' to "th", 'ι' to "i", 'κ' to "k", 'λ' to "l", 'μ' to "m", 'ν' to "n", 'ξ' to "x", 'ο' to "o", 'π' to "p", 'ρ' to "r", 'σ' to "s", 'τ' to "t", 'υ' to "y", 'φ' to "f", 'χ' to "x", 'ψ' to "ps", 'ω' to "o")
private val PREFIX = Regex("^[\\s|\\[(]*[a-z]{2,3}[\\s]*[|:\\])•-]+\\s*"); private val PAREN = Regex("\\([^)]*\\)|\\[[^\\]]*\\]"); private val DECO = Regex("[ᴴᴰ⁴ᵏᵁ◉●★✦]")
private val OTHER = Regex("[^a-z0-9\u0400-\u04ff\u0600-\u06ff]+"); private val JUNK = Regex("\\b(hd|fhd|uhd|sd|4k|8k|hevc|h ?26[45]|raw|vip|backup|low|hq|full ?hd|ultra ?hd|\\d{3,4}p|\\d{2}fps)\\b"); private val SPACE = Regex("\\s+"); private val TAIL = Regex("(tv|channel|gr)$")
fun normName(s: String): String { val b = StringBuilder(); for (c in fold(s)) b.append(GR[c] ?: c); var t = PREFIX.replaceFirst(b.toString(), ""); t = PAREN.replace(t, " "); t = DECO.replace(t, " ").replace("+", " plus "); t = OTHER.replace(t, " "); return SPACE.replace(JUNK.replace(t, " "), "") }
fun nameKeys(s: String): List<String> { val a = normName(s); val out = ArrayList<String>(2); if (a.isNotEmpty()) out.add(a); val b = TAIL.replace(a, ""); if (b.length > 2 && b != a) out.add(b); return out }

// Τι ανάλυση δηλώνει το όνομα ενός καναλιού ή μιας ταινίας.
private class Tok(re: String, val t: String, val r: Int) { val re = Regex(re, RegexOption.IGNORE_CASE) }
private val TOK = listOf(Tok("(^|[^a-z0-9])(8k|4320p?)(?![a-z0-9])", "8K", 6), Tok("(^|[^a-z0-9])(4k|uhd|2160p?)(?![a-z0-9])", "4K", 5), Tok("(^|[^a-z0-9])(fhd|full ?hd|1080[pi]?)(?![a-z0-9])", "1080p", 4), Tok("(^|[^a-z0-9])720p?(?![a-z0-9])", "720p", 3), Tok("(^|[^a-z0-9])(hd|hq)(?![a-z0-9])", "HD", 3), Tok("(^|[^a-z0-9])(sd|lq|low|576p?|480p?|360p?)(?![a-z0-9])", "SD", 1))
private val EXTRA = listOf(Tok("hevc|h\\.?265|x265", "HEVC", 0), Tok("(^|[^a-z])raw([^a-z]|$)", "RAW", 0), Tok("50 ?fps|60 ?fps", "50fps", 0), Tok("backup|(^|[^a-z])bk([^a-z]|$)", "backup", 0))
fun label(name: String): Pair<String, Int> { val t = TOK.firstOrNull { it.re.containsMatchIn(name) }; val e = EXTRA.filter { it.re.containsMatchIn(name) }; return (listOf(t?.t ?: tx("Standard")) + e.map { if (it.t == "backup") tx("backup") else it.t }).joinToString(" ") to (t?.r ?: 2) * 10 - e.size }
private val BARE = Regex("^[\\s|\\[(]*[A-Za-z]{2,3}\\s*[|:\\])•-]+\\s*")
fun bare(n: String): String = BARE.replaceFirst(n, "").trim().ifEmpty { n }
private val CAPS = Regex("^[\\s|\\[(]*[A-Z]{2,3}\\s*[|:\\])-]+\\s*"); private val BRACK = Regex("[\\[(][^\\])]*[\\])]"); private val DASH = Regex("\\s*[-–|:]\\s*$")
private val QW = Regex("(^|[^a-z0-9])(8k|4k|uhd|fhd|full ?hd|hd|sd|hq|hevc|x26[45]|h\\.?26[45]|\\d{3,4}p|hdr(10)?\\+?|multi|dual|web-?dl|blu-?ray|bdrip|webrip)(?![a-z0-9])", RegexOption.IGNORE_CASE)
fun bareTitle(t: String): String = SPACE.replace(DASH.replace(QW.replace(BRACK.replace(CAPS.replaceFirst(t, ""), " "), " "), ""), " ").trim()
private val KEYCH = Regex("[^a-z0-9\u0370-\u03ff\u0400-\u04ff]+")
fun titleKey(t: String) = KEYCH.replace(fold(bareTitle(t)), "")
private val TMDB = Regex("(image\\.tmdb\\.org/t/p/)(original|w\\d+(_and_h\\d+[a-z_0-9]*)?)/")
fun thumb(u: String): String = TMDB.replace(u, "$1w342/")

/* ---------- αναζήτηση ---------- */
private val DI = listOf("ου" to "ou", "αι" to "e", "ει" to "i", "οι" to "i", "υι" to "i", "μπ" to "b", "ντ" to "d", "γκ" to "g", "γγ" to "g", "αυ" to "av", "ευ" to "ev")
private val ONE = mapOf('α' to "a", 'β' to "v", 'γ' to "g", 'δ' to "d", 'ε' to "e", 'ζ' to "z", 'η' to "i", 'θ' to "th", 'ι' to "i", 'κ' to "k", 'λ' to "l", 'μ' to "m", 'ν' to "n", 'ξ' to "ks", 'ο' to "o", 'π' to "p", 'ρ' to "r", 'σ' to "s", 'τ' to "t", 'υ' to "i", 'φ' to "f", 'χ' to "h", 'ψ' to "ps", 'ω' to "o")
// Ίδιο με το ευρετήριο της έκδοσης Samsung, αλλά χωρίς regex: με δεκάδες χιλιάδες τίτλους μετρά.
fun words(s: String): String { val t = fold(s); val b = StringBuilder(t.length); var gap = false; for (c in t) { val ok = c in 'a'..'z' || c in '0'..'9' || c in 'α'..'ω' || c in '\u0400'..'\u04ff' || c in '\u0600'..'\u06ff' || c in '\u3040'..'\u9fff'; if (ok) { if (gap && b.isNotEmpty()) b.append(' '); gap = false; b.append(c) } else gap = true }; return b.toString() }
fun phon(w: String): String {
    val a = StringBuilder(w.length + 4); var i = 0
    while (i < w.length) { val c = w[i]; if (c in 'α'..'ω') { val d = if (i + 1 < w.length) DI.firstOrNull { it.first[0] == c && it.first[1] == w[i + 1] } else null; if (d != null) { a.append(d.second); i += 2; continue }; a.append(ONE[c] ?: c) } else a.append(if (c == 'w') 'o' else c); i++ }
    var s = a.toString(); var any = false; for (c in s) if (c in 'a'..'z') { any = true; break }; if (!any) return s
    s = s.rep("ph", "f").rep("ch", "h").rep("ou", "w"); val b = StringBuilder(s.length)
    i = 0; while (i < s.length) { val c = s[i]; if ((c == 'a' || c == 'e') && i + 1 < s.length && s[i + 1] in "vuyf") { b.append(c).append('f'); i += 2 } else { b.append(c); i++ } }
    s = b.toString().rep("w", "u").rep("ai", "e").rep("ei", "i").rep("oi", "i").rep("mp", "b").rep("nt", "d").rep("gk", "g").rep("ck", "k").rep("c", "k").rep("q", "k").rep("y", "i").rep("x", "ks")
    b.setLength(0); for (c in s) if (b.isEmpty() || c !in 'a'..'z' || b[b.length - 1] != c) b.append(c); return b.toString()
}
private fun String.rep(a: String, b: String) = if (indexOf(a) >= 0) replace(a, b) else this
private val LAT = Regex("^[a-z0-9]+$")
private fun variants(t: String): List<String> {
    val out = LinkedHashSet<String>(); out.add(phon(t)); if (!LAT.matches(t)) return out.toList(); fun add(a: String, b: String) { for (w in out.toList() + t) if (w.contains(a)) out.add(phon(w.replace(a, b))) }
    if ('x' in t) out.add(phon(t.replace("x", "h"))); if ('h' in t && !Regex("[tcps]h").containsMatchIn(t)) out.add(phon(t.replace("h", "i"))); if ('b' in t) add("b", "v"); if (Regex("[a-z]8|8[a-z]").containsMatchIn(t)) out.add(phon(t.replace("8", "th"))); if (Regex("[a-z]3|3[a-z]").containsMatchIn(t)) out.add(phon(t.replace("3", "ks"))); if ('u' in t) add("u", "i"); if ('d' in t) add("d", "nt")
    return out.take(8)
}
class Found<T>(val total: Int, val items: List<T>)
class Index<T>(val items: List<T>, private val text: (T) -> String, private val tie: (T) -> Double = { 0.0 }) {
    private class Q(val t: String, val v: List<String>) { var near: List<String>? = null }
    private val a = arrayOfNulls<String>(items.size); private val b = arrayOfNulls<String>(items.size); private var vocab: List<String>? = null; private var ready = false
    @Synchronized fun build(): Index<T> { if (!ready) { for (i in items.indices) { val w = words(text(items[i])); val p = phon(w); a[i] = " $w "; b[i] = if (p == w) a[i] else " $p " }; ready = true }; return this }
    private fun score(i: Int, q: List<Q>, whole: String): Double {
        val x = a[i]!!; val y = b[i]!!; var s = 0.0
        for (w in q) {
            var p = 0; val at = x.indexOf(" " + w.t); if (at >= 0) p = if (x[at + 1 + w.t.length] == ' ' || x.contains(" " + w.t + " ")) 30 else 22 else if (w.t.length > 2 && x.contains(w.t)) p = 9
            if (p < 14) for (v in w.v) { if (v.length > 1 && y.contains(" $v")) { p = maxOf(p, 14); break }; if (v.length > 3 && y.contains(v)) p = maxOf(p, 5) }
            if (p == 0) w.near?.let { l -> for (v in l) if (y.contains(" $v ")) { p = 3; break } }
            if (p == 0) return 0.0; s += p
        }
        if (x == " $whole ") s += 90 else if (x.startsWith(" $whole")) s += 40 else if (q.size > 1 && x.contains(" $whole")) s += 25
        return s + maxOf(0.0, 6 - x.length / 16.0)
    }
    private fun run(q: List<Q>, whole: String, limit: Int, ok: ((T) -> Boolean)?): Found<T> { val out = ArrayList<Pair<Int, Int>>(); for (i in items.indices) { val s = score(i, q, whole); if (s > 0 && (ok == null || ok(items[i]))) out.add(Math.round(s).toInt() to i) }; out.sortWith { m, n -> if (m.first != n.first) n.first - m.first else tie(items[n.second]).compareTo(tie(items[m.second])) }; return Found(out.size, out.take(limit).map { items[it.second] }) }
    fun find(text: String, limit: Int = 40, ok: ((T) -> Boolean)? = null): Found<T> {
        build(); val whole = words(text); if (whole.isEmpty()) return Found(0, emptyList()); val q = whole.split(" ").take(6).map { Q(it, variants(it)) }; val r = run(q, whole, limit, ok); val digit = Regex("\\d")
        if (r.total > 2 || q.none { it.t.length > 4 && !digit.containsMatchIn(it.t) }) return r
        val voc = vocab ?: HashSet<String>().also { v -> for (k in b) for (w in k!!.split(" ")) if (w.length > 3) v.add(w) }.toList().also { vocab = it }
        for (w in q) { if (w.t.length < 5 || digit.containsMatchIn(w.t)) continue; val v = w.v[0]; val max = if (v.length > 7) 2 else 1; w.near = voc.asSequence().filter { close(v, it, max) }.take(12).toList() }
        val f = run(q, whole, limit, ok); val have = HashSet(r.items); return Found(f.total, (r.items + f.items.filter { it !in have }).take(limit))
    }
}
// Έως ένα λάθος σε μεσαίες λέξεις, δύο σε μεγάλες (και αντιμετάθεση γραμμάτων).
private fun close(a: String, b: String, max: Int): Boolean {
    val n = a.length; val m = b.length; if (Math.abs(n - m) > max) return false; var p2: IntArray? = null; var p = IntArray(m + 1) { it }
    for (i in 1..n) { val c = IntArray(m + 1); c[0] = i; var low = i; for (j in 1..m) { var v = minOf(p[j] + 1, c[j - 1] + 1, p[j - 1] + if (a[i - 1] == b[j - 1]) 0 else 1); val q = p2; if (q != null && j > 1 && a[i - 1] == b[j - 2] && a[i - 2] == b[j - 1]) v = minOf(v, q[j - 2] + 1); c[j] = v; if (v < low) low = v }; if (low > max) return false; p2 = p; p = c }
    return p[m] <= max
}
