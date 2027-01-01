package tv.kyma

// Ό,τι δίνει η συσκευή στην κοινή εφαρμογή: νήματα, χρονόμετρα, αρχεία, πληκτρολόγηση, βίντεο.
interface Host {
    fun bg(f: () -> Unit)
    fun post(f: () -> Unit)
    fun later(ms: Long, f: () -> Unit): () -> Unit
    fun uptime(): Long
    fun asset(name: String): String?
    fun redraw()
    fun edit(f: Field): Editor
    fun engine(system: Boolean): Engine
    fun device(): List<Pair<String, String>>
    fun locale(): java.util.Locale
    fun awake(on: Boolean)
    fun exit()
    // Γραμμή στο ημερολόγιο της συσκευής. Ποτέ διευθύνσεις ή κωδικοί.
    fun log(s: String)
}
// Πεδίο κειμένου. Όσο γράφεις, το δείχνει η συσκευή με το δικό της πληκτρολόγιο. Τον υπόλοιπο χρόνο το ζωγραφίζει η εφαρμογή.
class Field(val text: String, val hint: String, val secret: Boolean, val web: Boolean, val x: Float, val y: Float, val w: Float, val h: Float, val size: Float, val change: (String) -> Unit, val done: (String) -> Unit)
interface Editor { fun text(): String; fun close() }

object Ui {
    lateinit var host: Host
    // Κάνει μια δουλειά έξω από το νήμα της οθόνης και φέρνει το αποτέλεσμα πίσω.
    fun <T> work(job: () -> T, fail: (Exception) -> Unit = {}, ok: (T) -> Unit = {}) = host.bg { try { val r = job(); host.post { ok(r) } } catch (e: Exception) { host.post { fail(e) } } catch (e: OutOfMemoryError) { host.post { fail(Fail("memory")) } } }
}
// Κάνει κάτι λίγο αργότερα. Αν ξαναζητηθεί πριν γίνει, ξεκινά από την αρχή.
class Later(private val ms: Long = 0) { private var c: (() -> Unit)? = null; val busy get() = c != null; fun go(wait: Long = ms, f: () -> Unit) { stop(); c = Ui.host.later(wait) { c = null; f() } }; fun stop() { c?.invoke(); c = null } }
// Λίγες εργασίες τη φορά: πρώτα ό,τι ζητήθηκε τελευταίο, δηλαδή ό,τι βλέπεις τώρα.
class Pool(private val n: Int) {
    private var run = 0; private val q = ArrayDeque<() -> Unit>()
    fun <T> add(job: () -> T, fail: (Exception) -> Unit = {}, ok: (T) -> Unit) { q.addFirst { Ui.work(job, { end(); fail(it) }) { end(); ok(it) } }; next() }
    private fun end() { run--; next() }
    private fun next() { while (run < n && q.isNotEmpty()) { run++; q.removeFirst()() } }
    fun clear() = q.clear()
}
