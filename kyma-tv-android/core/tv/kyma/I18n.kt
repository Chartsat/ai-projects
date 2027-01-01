package tv.kyma

import java.text.NumberFormat
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale

// Γλώσσες. Κλειδί είναι το αγγλικό κείμενο, με τα ίδια αρχεία μετάφρασης όπως στην έκδοση για Samsung.
val LANGS = linkedMapOf("en" to "English", "el" to "Ελληνικά", "de" to "Deutsch", "es" to "Español", "fr" to "Français", "it" to "Italiano", "pt" to "Português", "tr" to "Türkçe")
private val OLD = mapOf("gre" to "el", "ell" to "el", "ger" to "de", "deu" to "de", "fre" to "fr", "fra" to "fr", "dut" to "nl", "nld" to "nl", "rum" to "ro", "ron" to "ro", "cze" to "cs", "ces" to "cs", "slo" to "sk", "slk" to "sk", "slv" to "sl", "alb" to "sq", "sqi" to "sq", "chi" to "zh", "zho" to "zh", "per" to "fa", "fas" to "fa", "ice" to "is", "mac" to "mk", "mkd" to "mk", "may" to "ms", "eng" to "en", "ita" to "it", "spa" to "es", "tur" to "tr", "rus" to "ru", "por" to "pt", "ara" to "ar", "bul" to "bg", "srp" to "sr", "hrv" to "hr", "pol" to "pl", "ukr" to "uk", "hun" to "hu", "swe" to "sv", "nor" to "no", "nob" to "no", "dan" to "da", "fin" to "fi", "heb" to "he", "iw" to "he", "hin" to "hi", "jpn" to "ja", "kor" to "ko", "vie" to "vi", "tha" to "th", "ind" to "id", "in" to "id", "cat" to "ca", "bos" to "bs", "est" to "et", "lav" to "lv", "lit" to "lt")
private var dict: Map<String, Any?> = emptyMap(); private var locale: Locale = Locale.ENGLISH; private var day: SimpleDateFormat? = null; private var nums: NumberFormat = NumberFormat.getInstance(Locale.ENGLISH)
var lang = "en"; private set
var hours12 = false; private set

fun tx(key: String, vararg v: Pair<String, Any>): String { var s = dict[key] as? String ?: key.substringBefore('|'); for ((k, x) in v) s = s.replace("{$k}", x.toString()); return s }
fun txn(n: Int, one: String, many: String): String = tx(if (n == 1 || (n == 0 && (lang == "fr" || lang == "pt"))) one else many, "n" to nf(n))
fun nf(n: Number): String = nums.format(n)

// dicts: διαβάζει το αρχείο μιας γλώσσας. Ό,τι λείπει εμφανίζεται στα αγγλικά.
fun setLang(pick: String, clock: String, device: Locale, dicts: (String) -> String?) {
    val dev = OLD[device.language] ?: device.language; lang = if (pick in LANGS) pick else if (dev in LANGS) dev else "en"
    dict = if (lang == "en") emptyMap() else dicts(lang)?.let { map(Json.parse(it)) } ?: emptyMap()
    locale = if (dev == lang) device else Locale(lang); hours12 = clock == "12" || (clock == "auto" && lang == "en" && device.country in setOf("US", "CA", "AU", "IN", "PH")); day = null; nums = NumberFormat.getInstance(locale); nums.maximumFractionDigits = 1
}
fun langCode(l: String?): String { val x = (l ?: "").trim().lowercase(); if (x.isEmpty() || x.startsWith("un") || x in setOf("mul", "zxx", "qaa", "none", "null", "notset", "?")) return ""; val a = x.split('-', '_')[0]; return OLD[a] ?: a }
private fun cap(s: String) = s.replaceFirstChar { it.titlecase(locale) }
// «Ελληνικά», ή «Πορτογαλικά Βραζιλίας» όταν δηλώνεται και χώρα.
fun langName(l: String?): String { val c = langCode(l); if (c.isEmpty()) return ""; val n = Locale(c).getDisplayLanguage(Locale(lang)); val base = if (n.isEmpty() || n == c) LANGS[c] ?: c.uppercase() else cap(n); val m = Regex("^[a-zA-Z]{2,3}[-_]([a-zA-Z]{2})$").find((l ?: "").trim()) ?: return base; val land = Locale("", m.groupValues[1].uppercase()).getDisplayCountry(Locale(lang)); return if (land.isEmpty()) base else "$base ($land)" }

/* ---------- ώρα και ημερομηνία ---------- */
val now: Double get() = clock()
var clock: () -> Double = { System.currentTimeMillis() / 1000.0 }
private val cal = object : ThreadLocal<Calendar>() { override fun initialValue() = Calendar.getInstance() }
private fun at(sec: Double): Calendar { val c = cal.get()!!; c.timeInMillis = (sec * 1000).toLong(); return c }
private fun p2(n: Int) = if (n < 10) "0$n" else "$n"
fun hm(sec: Double): String { val c = at(sec); val h = c.get(Calendar.HOUR_OF_DAY); val m = p2(c.get(Calendar.MINUTE)); return if (hours12) "${(h + 11) % 12 + 1}:$m ${if (h < 12) "AM" else "PM"}" else "${p2(h)}:$m" }
fun span(s: Double, e: Double) = hm(s) + " – " + hm(e)
fun dayStart(sec: Double): Double { val c = at(sec); c.set(Calendar.HOUR_OF_DAY, 0); c.set(Calendar.MINUTE, 0); c.set(Calendar.SECOND, 0); c.set(Calendar.MILLISECOND, 0); return c.timeInMillis / 1000.0 }
fun addDays(sec: Double, n: Int): Double { val c = at(sec); c.add(Calendar.DAY_OF_MONTH, n); return c.timeInMillis / 1000.0 }
fun longDate(sec: Double): String {
    val f = day ?: SimpleDateFormat(when (lang) { "en" -> if (locale.country == "US") "EEEE, MMM d" else "EEEE d MMM"; "de" -> "EEEE, d. MMM"; "pt" -> "EEEE, d 'de' MMM"; "tr" -> "d MMM EEEE"; else -> "EEEE d MMM" }, locale).also { day = it }
    return synchronized(f) { cap(f.format(Date((sec * 1000).toLong()))) }
}
fun dayName(sec: Double): String = when (Math.round((dayStart(sec) - dayStart(now)) / 86400).toInt()) { 0 -> tx("Today"); 1 -> tx("Tomorrow"); -1 -> tx("Yesterday"); else -> longDate(sec) }
fun dur(sec: Double): String { val s = Math.max(0, Math.round(sec).toInt()); val h = s / 3600; val m = s % 3600 / 60; return (if (h > 0) "$h:${p2(m)}" else "$m") + ":" + p2(s % 60) }
fun mins(x: Double): String { val m = Math.round(x).toInt(); if (m < 60) return tx("{m} min", "m" to m); val r = m % 60; return if (r > 0) tx("{h} h {m} min", "h" to m / 60, "m" to r) else tx("{h} h", "h" to m / 60) }
