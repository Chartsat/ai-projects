package tv.kyma

import java.io.ByteArrayInputStream
import java.io.Closeable
import java.io.InputStream
import java.io.PushbackInputStream
import java.net.ConnectException
import java.net.HttpURLConnection
import java.net.SocketTimeoutException
import java.net.URL
import java.security.cert.X509Certificate
import java.util.zip.GZIPInputStream
import javax.net.ssl.HttpsURLConnection
import javax.net.ssl.SSLContext
import javax.net.ssl.SSLException
import javax.net.ssl.TrustManager
import javax.net.ssl.X509TrustManager

class Fail(val kind: String, message: String = kind) : Exception(message)
// Σφάλμα με έτοιμο μήνυμα για την οθόνη.
class Say(val kind: String, message: String) : Exception(message)

object Http {
    var agent = "KymaTV/1.0 (Android TV)"
    var insecure = true
    private val lax by lazy { SSLContext.getInstance("TLS").also { it.init(null, arrayOf<TrustManager>(object : X509TrustManager { override fun checkClientTrusted(c: Array<X509Certificate>?, a: String?) {}; override fun checkServerTrusted(c: Array<X509Certificate>?, a: String?) {}; override fun getAcceptedIssuers() = arrayOf<X509Certificate>() }), null) }.socketFactory }
    private val strict = HttpsURLConnection.getDefaultSSLSocketFactory(); private val names = HttpsURLConnection.getDefaultHostnameVerifier()
    // Ισχύει και για τον player, που χρησιμοποιεί τις ίδιες προεπιλογές.
    fun trust(any: Boolean) { insecure = any; HttpsURLConnection.setDefaultSSLSocketFactory(if (any) lax else strict); HttpsURLConnection.setDefaultHostnameVerifier(if (any) javax.net.ssl.HostnameVerifier { _, _ -> true } else names) }

    class Body(val status: Int, val url: String, val stream: InputStream, private val c: HttpURLConnection) : Closeable { override fun close() { try { c.disconnect() } catch (e: Exception) { } } }
    fun open(address: String, ua: String? = null, timeout: Int = 20000): Body {
        var u = try { URL(address) } catch (e: Exception) { throw Fail("bad-url") }; if (u.protocol != "http" && u.protocol != "https") throw Fail("bad-url")
        try {
            repeat(7) {
                val c = u.openConnection() as HttpURLConnection; c.instanceFollowRedirects = false; c.connectTimeout = minOf(timeout, 12000); c.readTimeout = timeout; c.setRequestProperty("User-Agent", ua ?: agent); c.setRequestProperty("Accept", "*/*"); c.setRequestProperty("Accept-Encoding", "gzip")
                u.userInfo?.let { c.setRequestProperty("Authorization", "Basic " + b64(it)) }
                val s = c.responseCode; val to = c.getHeaderField("Location")
                if (s in 300..399 && to != null) { c.disconnect(); u = URL(u, to); return@repeat }
                val raw = (if (s >= 400) c.errorStream else c.inputStream) ?: ByteArrayInputStream(ByteArray(0))
                // Συμπιεσμένο είτε το δηλώνει η κεφαλίδα είτε το ίδιο το αρχείο (.xml.gz).
                val p = PushbackInputStream(raw, 2); val h = ByteArray(2); val n = p.read(h); if (n > 0) p.unread(h, 0, n); val gz = n == 2 && h[0] == 0x1f.toByte() && h[1] == 0x8b.toByte()
                return Body(s, u.toString(), if (gz) GZIPInputStream(p, 32768) else p, c)
            }
            throw Fail("network", "too many redirects")
        } catch (e: Fail) { throw e } catch (e: SocketTimeoutException) { throw Fail("timeout") } catch (e: SSLException) { throw Fail("tls", e.message ?: "tls") } catch (e: ConnectException) { throw Fail("network", e.message ?: "") } catch (e: java.io.IOException) { throw Fail("network", e.message ?: "") } catch (e: IllegalArgumentException) { throw Fail("bad-url") }
    }
    private const val A64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"
    private fun b64(s: String): String { val b = s.toByteArray(); val o = StringBuilder(); var i = 0; while (i < b.size) { val n = ((b[i].toInt() and 255) shl 16) or ((if (i + 1 < b.size) b[i + 1].toInt() and 255 else 0) shl 8) or (if (i + 2 < b.size) b[i + 2].toInt() and 255 else 0); for (k in 0..3) o.append(if (i * 8 + k * 6 < b.size * 8) A64[(n shr (18 - 6 * k)) and 63] else '='); i += 3 }; return o.toString() }
    // Οι τίτλοι του Xtream έρχονται σε base64, σε μερικά panel όμως σκέτοι.
    fun unb64(t: String): String {
        if (t.isEmpty() || t.length % 4 != 0) return t; val out = ByteArray(t.length / 4 * 3); var n = 0; var v = 0; var bits = 0; var end = t.length; while (end > 0 && t[end - 1] == '=') end--; if (t.length - end > 2) return t
        for (i in 0 until end) { val d = A64.indexOf(t[i]); if (d < 0) return t; v = (v shl 6) or d; bits += 6; if (bits >= 8) { bits -= 8; out[n++] = (v shr bits).toByte() } }
        val s = try { Charsets.UTF_8.newDecoder().decode(java.nio.ByteBuffer.wrap(out, 0, n)).toString() } catch (e: Exception) { return t }; for (c in s) if (c < ' ' && c != '\n' && c != '\r' && c != '\t') return t; return clean(s)
    }
}
val <T : Throwable> T.kind: String get() = when (this) { is Fail -> kind; is Say -> kind; else -> "" }
private val TEXT = mapOf("timeout" to "The server took too long to reply. Try again in a little while.", "network" to "The server was not found. Check the address and the device’s internet connection.", "tls" to "The server’s security certificate is not valid. You can allow it in Settings.", "bad-url" to "The address is not valid.")
fun explain(e: Throwable): String = if (e is Say) e.message!! else TEXT[e.kind]?.let { tx(it) } ?: tx("Something went wrong: {error}", "error" to (e.message ?: e.toString()))
