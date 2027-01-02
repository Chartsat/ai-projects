package tv.kyma.android

import android.os.SystemClock
import androidx.annotation.OptIn
import androidx.media3.common.AudioAttributes
import androidx.media3.common.C as M
import androidx.media3.common.Format
import androidx.media3.common.MediaItem
import androidx.media3.common.MimeTypes
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.common.TrackSelectionOverride
import androidx.media3.common.VideoSize
import androidx.media3.common.text.CueGroup
import androidx.media3.common.util.UnstableApi
import androidx.media3.datasource.DataSource
import androidx.media3.datasource.DataSpec
import androidx.media3.datasource.DefaultDataSource
import androidx.media3.datasource.DefaultHttpDataSource
import androidx.media3.datasource.HttpDataSource
import androidx.media3.datasource.TransferListener
import androidx.media3.exoplayer.DefaultLoadControl
import androidx.media3.exoplayer.DefaultRenderersFactory
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.LoadControl
import androidx.media3.exoplayer.analytics.AnalyticsListener
import androidx.media3.exoplayer.analytics.PlayerId
import androidx.media3.exoplayer.audio.AudioCapabilities
import androidx.media3.exoplayer.audio.AudioSink
import androidx.media3.exoplayer.audio.DefaultAudioSink
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory
import androidx.media3.exoplayer.source.TrackGroupArray
import androidx.media3.exoplayer.source.UnrecognizedInputFormatException
import androidx.media3.exoplayer.trackselection.DefaultTrackSelector
import androidx.media3.exoplayer.trackselection.ExoTrackSelection
import androidx.media3.exoplayer.upstream.BandwidthMeter
import androidx.media3.exoplayer.upstream.DefaultBandwidthMeter
import androidx.media3.exoplayer.upstream.DefaultLoadErrorHandlingPolicy
import androidx.media3.exoplayer.upstream.LoadErrorHandlingPolicy
import androidx.media3.extractor.DefaultExtractorsFactory
import androidx.media3.extractor.ts.DefaultTsPayloadReaderFactory
import androidx.media3.common.Tracks as MTracks
import tv.kyma.*

// Player πάνω στο Media3 της Google. Την εικόνα την αποκωδικοποιεί το ίδιο το κουτί (MediaCodec) και τον ήχο επίσης.
// Μόνο όσους ήχους δεν ξέρει η συσκευή, π.χ. DTS, τους αποκωδικοποιεί το FFmpeg που είναι μέσα στην εφαρμογή.
@OptIn(markerClass = [UnstableApi::class]) class ExoEngine(private val a: Main) : Engine, Player.Listener, AnalyticsListener {
    override val name = "Media3"; override var state = "idle"; private var l: Listener? = null; private var s: Stream? = null; private val video = a.video
    private val http = DefaultHttpDataSource.Factory().setAllowCrossProtocolRedirects(true).setConnectTimeoutMs(10000).setReadTimeoutMs(15000)
    private val select = DefaultTrackSelector(a); private val load = Load(); private val speed = Speed(a); private val retry = Retry()
    private var p = build()
    private fun build(): ExoPlayer = ExoPlayer.Builder(a, Parts(a, !Settings.b("pass") || pcm).setEnableDecoderFallback(true).setExtensionRendererMode(DefaultRenderersFactory.EXTENSION_RENDERER_MODE_ON)).setTrackSelector(select).setLoadControl(load).setBandwidthMeter(speed)
        .setMediaSourceFactory(DefaultMediaSourceFactory(DefaultDataSource.Factory(a, http), DefaultExtractorsFactory().setTsExtractorFlags(DefaultTsPayloadReaderFactory.FLAG_ALLOW_NON_IDR_KEYFRAMES or DefaultTsPayloadReaderFactory.FLAG_DETECT_ACCESS_UNITS or DefaultTsPayloadReaderFactory.FLAG_ENABLE_HDMV_DTS_AUDIO_STREAMS).setConstantBitrateSeekingEnabled(true)).setLoadErrorHandlingPolicy(retry))
        .setAudioAttributes(AudioAttributes.Builder().setUsage(M.USAGE_MEDIA).setContentType(M.AUDIO_CONTENT_TYPE_MOVIE).build(), true).setHandleAudioBecomingNoisy(false).setReleaseTimeoutMs(2500).build().also { x -> x.addListener(this); x.addAnalyticsListener(this); x.setVideoChangeFrameRateStrategy(M.VIDEO_CHANGE_FRAME_RATE_STRATEGY_OFF); x.setVideoFrameMetadataListener { t, _, f, _ -> beat(t, f) }; x.setVideoSurfaceHolder(video.holder) }
    private fun drop() { p.removeListener(this); p.removeAnalyticsListener(this); p.release() }
    private var hls = false; private var swapped = false; private var shown = false; private var chosen = false; private var vf: Format? = null; private var af: Format? = null; private var vdec = ""; private var adec = ""; private var dropped = 0; private var fps = 0f; private var matched = false; private var stuckAt = 0L; private var lastPos = -1L; private var lastBuf = -1L; private var size = VideoSize.UNKNOWN; private var initFails = 0; private var switchedAt = -60000L
    private val watch = Later(1000); private val resume = Later(); private val rest = Later(900)
    override val pos get() = maxOf(0L, p.currentPosition) / 1000.0; override val length get() = if (s?.live == true || p.duration == M.TIME_UNSET || p.isCurrentMediaItemDynamic) 0.0 else p.duration / 1000.0
    override fun listen(l: Listener?) { this.l = l; if (l == null) { watch.stop(); resume.stop(); rest.stop(); drop(); video.on(false); a.rate.rest() } }

    override fun open(s: Stream) { rest.stop(); this.s = s; swapped = false; initFails = 0; begin(s, Regex("\\.m3u8|=m3u8|=hls|/hls/", RegexOption.IGNORE_CASE).containsMatchIn(s.url), s.start) }
    private fun begin(s: Stream, asHls: Boolean, start: Double) {
        hls = asHls; speed.on = asHls; shown = false; chosen = false; vf = null; af = null; vdec = ""; adec = ""; dropped = 0; fps = 0f; matched = false; stuckAt = 0; lastPos = -1; lastBuf = -1; times.clear(); size = VideoSize.UNKNOWN; load.first = s.buffer * 1000L; load.live = s.live; retry.live = s.live; http.setUserAgent(s.ua); set("opening")
        var q = select.buildUponParameters().clearOverrides().setTunnelingEnabled(Settings.b("tunnel")).setTrackTypeDisabled(M.TRACK_TYPE_TEXT, true).setMaxVideoSize(Int.MAX_VALUE, if (s.maxH > 0 && s.quality == 0) s.maxH else Int.MAX_VALUE).setPreferredAudioLanguages(*(if (s.audioLang == "auto") emptyArray() else arrayOf(s.audioLang))); q = q.setExceedRendererCapabilitiesIfNecessary(true); select.setParameters(q)
        val m = MediaItem.Builder().setUri(s.url); if (asHls) m.setMimeType(MimeTypes.APPLICATION_M3U8); if (s.live && !asHls) m.setLiveConfiguration(MediaItem.LiveConfiguration.UNSET); video.mode(s.aspect); video.on(true); p.setMediaItem(m.build(), if (start > 0) (start * 1000).toLong() else M.TIME_UNSET); p.playWhenReady = true; p.prepare(); tick()
    }
    private fun set(x: String) { if (state != x) { state = x; l?.state(x) } }
    override fun play() { if (p.playbackState == Player.STATE_IDLE) return; resume.stop(); p.play(); stuckAt = 0 }; override fun pause() { resume.stop(); p.pause() }
    override fun seek(sec: Double) { stuckAt = 0; p.seekTo((sec * 1000).toLong()) }
    override fun stop() { watch.stop(); resume.stop(); s = null; p.stop(); p.clearMediaItems(); video.cues(emptyList()); state = "idle"; rest.go { video.on(false); a.rate.rest() } }
    override fun aspect(m: String) = video.mode(m); override fun subSize(m: String) = video.textSize(m); override fun lift(px: Float) = video.lift(px)

    /* ---------- τι συμβαίνει ---------- */
    override fun onPlaybackStateChanged(x: Int) { if (s == null) return; when (x) { Player.STATE_BUFFERING -> l?.buffer(true); Player.STATE_READY -> { stuckAt = 0; l?.buffer(false); if (!p.currentTracks.isTypeSelected(M.TRACK_TYPE_VIDEO)) started() else if (shown) set(if (p.playWhenReady) "playing" else "paused") }; Player.STATE_ENDED -> { val x0 = s; if (x0 != null) { state = "idle"; l?.end() } } } }
    override fun onPlayWhenReadyChanged(on: Boolean, why: Int) { if (s != null && shown && p.playbackState != Player.STATE_IDLE) set(if (on) "playing" else "paused") }
    override fun onRenderedFirstFrame() { started() }
    private fun started() { if (s == null) return; if (!shown) { shown = true; l?.buffer(false); tell(); a.log("picture $vdec ${size.width}x${size.height} ${vf?.let { mime(it) }}, sound $adec") }; set(if (p.playWhenReady) "playing" else "paused") }
    override fun onVideoSizeChanged(v: VideoSize) { if (v.width > 0) { size = v; video.aspect(v.width, v.height, v.pixelWidthHeightRatio); tell() } }
    override fun onCues(c: CueGroup) = video.cues(c.cues)
    override fun onTracksChanged(t: MTracks) { if (s == null || t.groups.isEmpty()) return; if (!chosen) { chosen = true; first(t) }; tell() }
    // Υπότιτλοι μόνοι τους όταν ο ήχος είναι σε άλλη γλώσσα, και η ανάλυση που διάλεξες για αυτό το κανάλι.
    private fun first(t: MTracks) { val x = s!!; if (x.quality > 0) level(x.quality); if (x.subLang == "off") return; val k = tracks(); val au = k.audio.firstOrNull { it.on }?.lang ?: ""; val fit = k.text.filter { langCode(it.lang).ifEmpty { nameLang(it.title) } == x.subLang && it.ok }; if (fit.isEmpty()) return; val same = langCode(au) == x.subLang; val c = if (same) fit.firstOrNull { it.forced } else fit.firstOrNull { !it.forced && !it.com } ?: fit[0]; if (c != null) { select(true, c.i); a.log("subs ${c.lang}") } }
    override fun onPlayerError(e: PlaybackException) {
        val x = s ?: return; var t: Throwable? = e; var code = 0; var odd = false; while (t != null) { if (t is HttpDataSource.InvalidResponseCodeException) code = t.responseCode; if (t is UnrecognizedInputFormatException) odd = true; t = t.cause }; val c = e.errorCode
        if (c == PlaybackException.ERROR_CODE_BEHIND_LIVE_WINDOW) { p.seekToDefaultPosition(); p.prepare(); return }
        // Άλλη συσκευασία από αυτή που λέει η διεύθυνση: TS που είναι στην πραγματικότητα HLS, ή το αντίθετο.
        if (!swapped && (odd || c == PlaybackException.ERROR_CODE_PARSING_MANIFEST_MALFORMED || c == PlaybackException.ERROR_CODE_PARSING_CONTAINER_UNSUPPORTED || (c == PlaybackException.ERROR_CODE_PARSING_CONTAINER_MALFORMED && !shown))) { swapped = true; return begin(x, !hls, x.start) }
        // Ο αποκωδικοποιητής αργεί καμιά φορά να ελευθερωθεί από το προηγούμενο κανάλι: μία ακόμη προσπάθεια πριν θεωρηθεί πρόβλημα.
        if ((c == PlaybackException.ERROR_CODE_DECODER_INIT_FAILED || c == PlaybackException.ERROR_CODE_DECODING_RESOURCES_RECLAIMED || c == PlaybackException.ERROR_CODE_AUDIO_TRACK_INIT_FAILED || c == PlaybackException.ERROR_CODE_AUDIO_TRACK_WRITE_FAILED) && initFails++ < 1) { val at = pos; resume.go(350) { if (s === x) { if (x.live) p.seekToDefaultPosition() else p.seekTo((at * 1000).toLong()); p.prepare() } }; return }
        // Όταν η τηλεόραση αλλάζει Hz, το HDMI κλείνει για λίγο και μαζί του ο ήχος. Δεν είναι βλάβη: ξαναπιάνει αμέσως μετά.
        val sound = c == PlaybackException.ERROR_CODE_AUDIO_TRACK_INIT_FAILED || c == PlaybackException.ERROR_CODE_AUDIO_TRACK_WRITE_FAILED
        if (sound && SystemClock.elapsedRealtime() - switchedAt < 8000) { val at = pos; resume.go(900) { if (s === x) { if (x.live) p.seekToDefaultPosition() else p.seekTo((at * 1000).toLong()); p.prepare(); p.play() } }; return }
        // Η τηλεόραση λέει ότι δέχεται Dolby ή DTS αλλά δεν το παίζει: από εδώ και πέρα ο ήχος αποκωδικοποιείται στο κουτί.
        if (sound && !pcm && Settings.b("pass")) { pcm = true; val at = pos; drop(); p = build(); return begin(x, hls, if (x.live) 0.0 else at) }
        watch.stop(); state = "error"; l?.error(PlayError(when { code > 0 -> "network"; c == PlaybackException.ERROR_CODE_IO_NETWORK_CONNECTION_TIMEOUT || c == PlaybackException.ERROR_CODE_TIMEOUT -> "timeout"; c in 2000..2999 -> "network"; c in 3000..3999 || c in 4000..4999 -> "format"; else -> "unknown" }, e.errorCodeName.removePrefix("ERROR_CODE_").lowercase().replace('_', ' ') + (e.cause?.message?.let { ": " + Regex("\\w+://\\S+").replace(it, "…").take(80) } ?: ""), code))
    }
    // Ροή που πάγωσε χωρίς να πει τίποτα: ούτε παίζει ούτε κατεβαίνει κάτι καινούργιο.
    private fun tick() { watch.go { val x = s; if (x != null) { l?.time(); val t = SystemClock.elapsedRealtime(); val b = p.bufferedPosition; val q = p.currentPosition; val dead = (p.playbackState == Player.STATE_BUFFERING || (p.playbackState == Player.STATE_READY && p.playWhenReady)) && q == lastPos && b == lastBuf; if (!dead) stuckAt = 0 else if (stuckAt == 0L) stuckAt = t; lastPos = q; lastBuf = b; if (stuckAt > 0 && t - stuckAt > (if (x.live) 11000 else 25000)) { p.stop(); state = "error"; l?.error(PlayError("stall", "stall")) } else tick() } } }

    /* ---------- καρέ ανά δευτερόλεπτο ---------- */
    private val times = java.util.TreeSet<Long>()
    private fun beat(t: Long, f: Format) { if (matched) return; if (f.frameRate > 10) { matched = true; val r = f.frameRate; Ui.host.post { rate(r) }; return }; times.add(t); if (times.size < 42) return; matched = true; val t = times.toLongArray(); times.clear(); val r = frameRate(t); Ui.host.post { rate(r) } }
    private fun rate(r: Float) { val x = s ?: return; fps = r; val go = a.rate.match(r); if (go) switchedAt = SystemClock.elapsedRealtime(); a.log("rate $r, ${a.rate.last}, $vdec"); tell()
        // Η τηλεόραση μένει μαύρη για λίγο όταν αλλάζει Hz. Οι ταινίες περιμένουν, για να μη χαθεί η αρχή.
        if (go && !x.live && p.playWhenReady) { p.pause(); resume.go(2000) { if (s === x) p.play() } } }

    /* ---------- κομμάτια ήχου, υπότιτλοι, αναλύσεις ---------- */
    private fun mime(f: Format) = codec(f.sampleMimeType ?: "").ifEmpty { codec(f.codecs ?: "") }
    override fun tracks(): Tracks { val au = ArrayList<Track>(); val tx = ArrayList<Track>(); for ((gi, g) in p.currentTracks.groups.withIndex()) { val text = g.type == M.TRACK_TYPE_TEXT; if (!text && g.type != M.TRACK_TYPE_AUDIO) continue; for (i in 0 until g.length) { val f = g.getTrackFormat(i); val t = f.label ?: ""; val lg = f.language?.takeIf { langCode(it).isNotEmpty() } ?: nameLang(t); val k = Track("$gi:$i", lg, if (text) "" else mime(f), maxOf(0, f.channelCount), g.isTrackSelected(i), t, f.selectionFlags and M.SELECTION_FLAG_FORCED != 0 || t.contains("forced", true), f.roleFlags and (M.ROLE_FLAG_CAPTION or M.ROLE_FLAG_DESCRIBES_MUSIC_AND_SOUND) != 0 || Regex("\\b(sdh|cc)\\b", RegexOption.IGNORE_CASE).containsMatchIn(t), f.roleFlags and M.ROLE_FLAG_COMMENTARY != 0 || t.contains("comment", true), g.isTrackSupported(i, true)); if (text) { if (f.sampleMimeType != MimeTypes.APPLICATION_CEA608 && f.sampleMimeType != MimeTypes.APPLICATION_CEA708 || k.on || lg.isNotEmpty()) tx.add(k) } else au.add(k) } }; return Tracks(au, tx) }
    override fun select(text: Boolean, id: String?): Boolean { val type = if (text) M.TRACK_TYPE_TEXT else M.TRACK_TYPE_AUDIO; val b = p.trackSelectionParameters.buildUpon().clearOverridesOfType(type); if (id == null) b.setTrackTypeDisabled(type, true) else { val (g, i) = id.split(":").map { it.toInt() }; val x = p.currentTracks.groups.getOrNull(g) ?: return false; if (!x.isTrackSupported(i, true)) return false; b.setTrackTypeDisabled(type, false).setOverrideForType(TrackSelectionOverride(x.mediaTrackGroup, i)) }; p.trackSelectionParameters = b.build(); if (text && id == null) video.cues(emptyList()); return true }
    private fun videos() = p.currentTracks.groups.filter { it.type == M.TRACK_TYPE_VIDEO }
    override fun levels(): List<Level> = videos().flatMap { g -> (0 until g.length).filter { g.isTrackSupported(it, true) }.map { g.getTrackFormat(it) } }.filter { it.height > 0 || it.bitrate > 0 }.map { Level(maxOf(0, it.width), maxOf(0, it.height), maxOf(0, it.bitrate)) }.sortedByDescending { it.h * 1e9 + it.bw }.distinctBy { it.id }.let { if (it.size > 1) it else emptyList() }
    override fun level(id: Int) { val b = p.trackSelectionParameters.buildUpon().clearOverridesOfType(M.TRACK_TYPE_VIDEO); if (id > 0) videos().firstOrNull()?.let { g -> val l = (0 until g.length).filter { val f = g.getTrackFormat(it); (if (f.height > 0) f.height else f.bitrate) == id && g.isTrackSupported(it, true) }; if (l.isNotEmpty()) b.setOverrideForType(TrackSelectionOverride(g.mediaTrackGroup, l)) }; p.trackSelectionParameters = b.build() }
    override fun onVideoInputFormatChanged(t: AnalyticsListener.EventTime, f: Format, r: androidx.media3.exoplayer.DecoderReuseEvaluation?) { vf = f; tell() }
    override fun onAudioInputFormatChanged(t: AnalyticsListener.EventTime, f: Format, r: androidx.media3.exoplayer.DecoderReuseEvaluation?) { af = f; tell() }
    override fun onVideoDecoderInitialized(t: AnalyticsListener.EventTime, n: String, at: Long, d: Long) { vdec = n; tell() }
    override fun onAudioDecoderInitialized(t: AnalyticsListener.EventTime, n: String, at: Long, d: Long) { adec = n; a.log("sound $n") }
    override fun onDroppedVideoFrames(t: AnalyticsListener.EventTime, n: Int, ms: Long) { dropped += n }
    private fun tell() { val v = vf; val c = v?.colorInfo; l?.info(Info(if (size.width > 0) size.width else maxOf(0, v?.width ?: 0), if (size.height > 0) size.height else maxOf(0, v?.height ?: 0), fps, v?.let { mime(it) } ?: "", af?.let { mime(it) } ?: "", maxOf(0, af?.channelCount ?: 0), if (v?.sampleMimeType == MimeTypes.VIDEO_DOLBY_VISION) "Dolby Vision" else if (c?.colorTransfer == M.COLOR_TRANSFER_ST2084) "HDR10" else if (c?.colorTransfer == M.COLOR_TRANSFER_HLG) "HLG" else "", !Main.soft(vdec), a.rate.hz)) }
    override fun report(): List<Pair<String, String>> { if (vdec.isEmpty() && adec.isEmpty() && vf == null) return listOf("Player" to "Media3"); val v = vf; return listOf("Player" to "Media3", "Last video" to listOf("${size.width}×${size.height}", v?.let { mime(it) } ?: "", if (fps > 0) a.rate.last.ifEmpty { "$fps fps" } else "").filter { it.isNotEmpty() }.joinToString(", "), "Picture decoder" to vdec + if (vdec.isEmpty()) "" else if (Main.soft(vdec)) " (software)" else " (hardware)", "Sound decoder" to adec.ifEmpty { "passthrough" }, "Dropped frames" to "$dropped") }

    /* ---------- απόθεμα και επαναλήψεις ---------- */
    // Λίγο απόθεμα για γρήγορη αλλαγή καναλιού, περισσότερο αν χρειαστεί να ξαναγεμίσει. Το μέγεθος μένει μέσα στη μνήμη του κουτιού.
    private inner class Load : LoadControl {
        @Volatile var first = 1_500_000L; @Volatile var live = true; private val mb = (Runtime.getRuntime().maxMemory() / 5).coerceIn(32L shl 20, 110L shl 20).toInt()
        private val d = DefaultLoadControl.Builder().setBufferDurationsMs(30000, 60000, 1500, 4000).setTargetBufferBytes(mb).setPrioritizeTimeOverSizeThresholds(false).build()
        override fun onPrepared(i: PlayerId) = d.onPrepared(i); override fun onTracksSelected(q: LoadControl.Parameters, g: TrackGroupArray, t: Array<out ExoTrackSelection?>) = d.onTracksSelected(q, g, t); override fun onStopped(i: PlayerId) = d.onStopped(i); override fun onReleased(i: PlayerId) = d.onReleased(i); override fun getAllocator(i: PlayerId) = d.getAllocator(i); override fun getBackBufferDurationUs(i: PlayerId) = d.getBackBufferDurationUs(i); override fun retainBackBufferFromKeyframe(i: PlayerId) = d.retainBackBufferFromKeyframe(i); override fun shouldContinueLoading(q: LoadControl.Parameters) = d.shouldContinueLoading(q)
        override fun shouldStartPlayback(q: LoadControl.Parameters): Boolean { val need = if (q.rebuffering) maxOf(first, 4_000_000L) else first; return q.bufferedDurationUs >= need || d.getAllocator(q.playerId).totalBytesAllocated >= mb * 9 / 10 }
    }
    // Ο ήχος πάει αυτούσιος στην τηλεόραση όταν εκείνη τον δέχεται, εκτός αν ζητήθηκε να αποκωδικοποιείται εδώ.
    private class Parts(c: android.content.Context, private val pcm: Boolean) : DefaultRenderersFactory(c) { @Suppress("DEPRECATION") override fun buildAudioSink(c: android.content.Context, f: Boolean, q: Boolean): AudioSink? = if (pcm) DefaultAudioSink.Builder().setAudioCapabilities(AudioCapabilities.DEFAULT_AUDIO_CAPABILITIES).setEnableFloatOutput(f).setEnableAudioOutputPlaybackParameters(q).build() else super.buildAudioSink(c, f, q) }
    private companion object { var pcm = false }
    // Πόσο γρήγορο είναι το internet. Οι ζωντανές ροές TS έρχονται όσο γρήγορα παίζουν, όχι όσο αντέχει η γραμμή: δεν μετράνε,
    // αλλιώς το επόμενο κανάλι με πολλές αναλύσεις θα ξεκινούσε από τη χαμηλή.
    private class Speed(c: android.content.Context) : BandwidthMeter, TransferListener {
        @Volatile var on = false; private val d = DefaultBandwidthMeter.Builder(c).setInitialBitrateEstimate(40_000_000).build(); override fun getBitrateEstimate() = d.bitrateEstimate; override fun getTimeToFirstByteEstimateUs() = d.timeToFirstByteEstimateUs; override fun getTransferListener(): TransferListener = this; override fun addEventListener(h: android.os.Handler, l: BandwidthMeter.EventListener) = d.addEventListener(h, l); override fun removeEventListener(l: BandwidthMeter.EventListener) = d.removeEventListener(l)
        private val counted = java.util.Collections.newSetFromMap(java.util.concurrent.ConcurrentHashMap<DataSource, Boolean>()); override fun onTransferInitializing(s: DataSource, p: DataSpec, n: Boolean) {}; override fun onTransferStart(s: DataSource, p: DataSpec, n: Boolean) { if (on && counted.add(s)) d.onTransferStart(s, p, n) }; override fun onBytesTransferred(s: DataSource, p: DataSpec, n: Boolean, b: Int) { if (s in counted) d.onBytesTransferred(s, p, n, b) }; override fun onTransferEnd(s: DataSource, p: DataSpec, n: Boolean) { if (counted.remove(s)) d.onTransferEnd(s, p, n) }
    }
    private class Retry : DefaultLoadErrorHandlingPolicy() { @Volatile var live = true; override fun getMinimumLoadableRetryCount(t: Int) = if (live) 2 else 4; override fun getRetryDelayMsFor(i: LoadErrorHandlingPolicy.LoadErrorInfo): Long { val e = i.exception; if (e is HttpDataSource.InvalidResponseCodeException && e.responseCode in 400..499 && (i.errorCount > 1 || live)) return M.TIME_UNSET; return super.getRetryDelayMsFor(i) } }
}
