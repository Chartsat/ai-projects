// Ένα κοινό περιβάλλον για το AVPlay της Samsung και για το <video> του υπολογιστή (δοκιμές).
import { label } from './tracks.js';
import { lang, tx } from './i18n.js';
import { Bus, isTizen, h } from './util.js';
import { settings } from './store.js';
import { langCode } from './quality.js';

export const UAS = {
  vlc: 'VLC/3.0.20 LibVLC/3.0.20', tv: '',
};
const AVERR = {
  PLAYER_ERROR_CONNECTION_FAILED: 'network', PLAYER_ERROR_INVALID_URI: 'network', PLAYER_ERROR_NO_SUCH_FILE: 'missing', PLAYER_ERROR_NOT_SUPPORTED_FILE: 'format', PLAYER_ERROR_NOT_SUPPORTED_FORMAT: 'format',
};
const MODES = { fit: 'PLAYER_DISPLAY_MODE_LETTER_BOX', fill: 'PLAYER_DISPLAY_MODE_FULL_SCREEN', auto: 'PLAYER_DISPLAY_MODE_AUTO_ASPECT_RATIO' };

export function codec(f) {
  const x = String(f || '').toLowerCase(); if (!x || x === 'none') return '';
  if (/hev|hvc|h\.?265/.test(x)) return 'HEVC'; if (/avc|h\.?264/.test(x)) return 'H.264'; if (/av01|av1/.test(x)) return 'AV1'; if (/vp0?9/.test(x)) return 'VP9'; if (/mpg2|mpeg-?2|mp2v|mpgv/.test(x)) return 'MPEG-2';
  if (/dts|dca/.test(x)) return 'DTS'; if (/ec-?3|eac-?3|ddp/.test(x)) return 'Dolby Digital+'; if (/ac-?3/.test(x)) return 'Dolby Digital'; if (/ac-?4/.test(x)) return 'Dolby AC-4'; if (/truehd|mlp/.test(x)) return 'TrueHD'; if (/aac|mp4a/.test(x)) return 'AAC'; if (/mp3|mpga|mp2|mpeg/.test(x)) return 'MPEG'; if (/opus/.test(x)) return 'Opus'; return String(f).toUpperCase().slice(0, 8);
}
export const isLang = (l, want) => langCode(l) === want;

// Το AVPlay είναι ο player της ίδιας της Samsung: αποκωδικοποίηση από το hardware και εικόνα που
// περνά από τον επεξεργαστή της τηλεόρασης, άρα και από το 4K upscaling της.
class AV extends Bus {
  constructor() { super(); this.av = webapis.avplay; this.seq = 0; this.state = 'idle'; this.pos = 0; this.length = 0; this.http = 0; setInterval(() => this._watch(), 1000); }
  _close() { try { this.av.stop(); } catch (e) { /* δεν έπαιζε */ } try { this.av.close(); } catch (e) { /* ήδη κλειστό */ } }
  _json(t) { try { return JSON.parse(t || '{}') || {}; } catch (e) { return {}; } }
  // Ροή που πάγωσε χωρίς να πει τίποτα: ο χρόνος σταμάτησε ή η φόρτωση δεν τελειώνει.
  _watch() {
    if (this.state !== 'playing') return; const t = Date.now(); const max = this.o.live ? 11000 : 25000;
    if ((this.ticks > 3 && t - this.tickAt > max) || (this.bufAt && t - this.bufAt > max + 5000)) this.bad('stall', 'stall');
  }
  open(url, o = {}) {
    const id = ++this.seq; const av = this.av; const live = !!o.live; this.o = o; this.http = 0; this.ticks = 0; this.tickAt = 0; this.bufAt = 0;
    clearTimeout(this.guard); this._close(); this.pos = 0; this.length = 0; this.state = 'opening'; this.emit('state', 'opening');
    const bad = this.bad = (kind, detail) => { if (id !== this.seq) return; clearTimeout(this.guard); this.seq++; this._close(); this.state = 'error'; this.emit('error', { kind, detail, http: this.http }); };
    const e2 = (e) => String((e && (e.name || e.message)) || e);
    const set = (k, v) => { try { av.setStreamingProperty(k, v); } catch (e) { /* δεν υποστηρίζεται σε αυτή τη ροή */ } };
    try {
      av.open(url);
      av.setListener({
        onbufferingstart: () => { if (id === this.seq) { this.bufAt = Date.now(); this.emit('buffer', true); } },
        onbufferingprogress: () => {},
        onbufferingcomplete: () => { if (id === this.seq) { this.bufAt = 0; this.tickAt = Date.now(); this.emit('buffer', false); } },
        oncurrentplaytime: (ms) => { if (id !== this.seq) return; if (ms / 1000 !== this.pos) { this.ticks++; this.tickAt = Date.now(); } this.pos = ms / 1000; this.emit('time', this.pos); },
        onstreamcompleted: () => { if (id === this.seq) this.emit('end'); },
        onerror: (e) => bad(AVERR[e2(e)] || 'unknown', e2(e)),
        onerrormsg: () => {},
        onevent: (e, d) => { if (id !== this.seq) return; if (/HTTP_ERROR/.test(e)) this.http = Number((String(d).match(/[1-5]\d\d/) || [])[0]) || 0; if (/RESOLUTION|BITRATE/.test(e)) setTimeout(() => this.inspect(id), 600); },
        onsubtitlechange: (d, text) => { if (id === this.seq) this.emit('sub', { ms: Number(d) || 3000, text: String(text || '') }); },
      });
      av.setDisplayRect(0, 0, 1920, 1080);
      this.aspect(o.aspect || settings.aspect);
      if (o.ua) set('USER_AGENT', o.ua);
      // Στο HLS ξεκινά από την καλύτερη ποιότητα. Αν το όνομα λέει 4K, δεσμεύεται εξαρχής αποκωδικοποιητής 4K.
      if (/\.m3u8|extension=m3u8|\.mpd/i.test(url)) set('ADAPTIVE_INFO', (o.rate ? 'BITRATES=' + o.rate + '|STARTBITRATE=' + o.rate + '|SKIPBITRATE=' + o.rate : 'STARTBITRATE=HIGHEST|SKIPBITRATE=LOWEST') + (o.uhd ? '|FIXED_MAX_RESOLUTION=3840X2160' : ''));
      const first = Math.max(4, o.buffer || 4);
      try { av.setBufferingParam('PLAYER_BUFFER_FOR_PLAY', 'PLAYER_BUFFER_SIZE_IN_SECOND', first); av.setBufferingParam('PLAYER_BUFFER_FOR_RESUME', 'PLAYER_BUFFER_SIZE_IN_SECOND', Math.max(6, first)); } catch (e) { /* προαιρετικό */ }
      try { av.setTimeoutForBuffering(live ? 10 : 15); } catch (e) { /* προαιρετικό */ }
      this.guard = setTimeout(() => bad('timeout', 'prepare'), 20000 + first * 1000);
      av.prepareAsync(() => {
        if (id !== this.seq) return;
        clearTimeout(this.guard);
        try { this.length = live ? 0 : av.getDuration() / 1000; } catch (e) { this.length = 0; }
        const go = () => { if (id !== this.seq) return; try { av.play(); this.state = 'playing'; this.bufAt = 0; this.emit('state', 'playing'); this.emit('buffer', false); setTimeout(() => this.inspect(id, true), 700); } catch (e) { bad('unknown', e2(e)); } };
        if (o.start > 5) { try { av.seekTo(Math.floor(o.start * 1000), go, go); } catch (e) { go(); } } else go();
      }, (e) => bad(AVERR[e2(e)] || 'network', e2(e)));
    } catch (e) { bad(AVERR[e2(e)] || 'unknown', e2(e)); }
  }
  // Διαβάζει τι είναι στ’ αλήθεια η ροή και διαλέγει κομμάτι ήχου που παίζει η τηλεόραση.
  inspect(id, first) {
    if (id !== this.seq || (this.state !== 'playing' && this.state !== 'paused')) return; const out = {}; let cur = [];
    try { cur = this.av.getCurrentStreamInfo() || []; } catch (e) { return; }
    cur.forEach((t) => { const x = this._json(t.extra_info); if (t.type === 'VIDEO') { out.w = Number(x.Width) || 0; out.h = Number(x.Height) || 0; out.vc = codec(x.fourCC); } if (t.type === 'AUDIO') { out.ac = codec(x.fourCC); out.ch = Number(x.channels) || 0; out.lang = x.language || ''; } });
    if (first) {
      const tr = this.tracks(); const on = tr.audio.find((t) => t.on); const fine = tr.audio.filter((t) => !/DTS|TrueHD/.test(t.note)); let pick = null; const want = this.o.audioLang || settings.audioLang;
      if (want !== 'auto') pick = fine.find((t) => isLang(t.lang, want)); if (!pick && on && /DTS|TrueHD/.test(on.note)) pick = fine.find((t) => t.lang === on.lang) || fine[0];
      if (pick && (!on || pick.i !== on.i) && this.select('audio', pick.i)) { out.ac = pick.note; out.lang = pick.lang; if (on && /DTS|TrueHD/.test(on.note)) out.swapped = on.note; }
      const cur_ = pick || on; if (cur_ && langCode(cur_.lang)) out.lang = cur_.lang;
      if (!fine.length && tr.audio.length) out.mute = tr.audio[0].note;
      const sl = this.o.subLang || (settings.subLang === 'auto' ? lang : settings.subLang); const sub = sl !== 'off' && (this.o.subLang || !isLang(out.lang, sl)) ? tr.text.find((t) => isLang(t.lang, sl) && !t.forced && !t.com) || tr.text.find((t) => isLang(t.lang, sl)) : null; if (tr.text.length) { this.select('text', sub ? sub.i : null); out.sub = sub ? sub.i : null; }
    }
    this.emit('info', out);
  }
  // Πόσες αναλύσεις ξέρει ο player ότι έχει η ροή.
  rates() { try { return String(this.av.getStreamingProperty('AVAILABLE_BITRATE') || '').split(/[|,;\s]+/).map(Number).filter((n) => n > 0); } catch (e) { return []; } }
  pause() { try { this.av.pause(); this.state = 'paused'; this.emit('state', 'paused'); } catch (e) { /* ζωντανή ροή */ } }
  play() { try { this.av.play(); this.tickAt = Date.now(); this.state = 'playing'; this.emit('state', 'playing'); } catch (e) { /* όχι έτοιμο */ } }
  seek(sec) { return new Promise((r) => { this.tickAt = Date.now() + 15000; try { this.av.seekTo(Math.floor(Math.max(0, sec) * 1000), () => { this.pos = sec; this.tickAt = Date.now(); r(true); }, () => r(false)); } catch (e) { r(false); } }); }
  aspect(m) { try { this.av.setDisplayMethod(MODES[m] || MODES.auto); } catch (e) { try { this.av.setDisplayMethod(MODES.fit); } catch (x) { /* πριν το open */ } } }
  tracks() {
    const out = { audio: [], text: [] };
    try {
      const cur = {}; (this.av.getCurrentStreamInfo() || []).forEach((t) => { cur[t.type] = t.index; });
      (this.av.getTotalTrackInfo() || []).forEach((t) => {
        const x = this._json(t.extra_info); const k = t.type === 'AUDIO' ? 'audio' : t.type === 'TEXT' ? 'text' : null;
        if (k) out[k].push({ i: t.index, lang: [x.track_lang, x.language].map((l) => String(l || '').trim()).find((l) => langCode(l)) || '', note: k === 'audio' ? codec(x.fourCC) : '', ch: Number(x.channels) || 0, on: cur[t.type] === t.index });
      });
    } catch (e) { /* δεν παίζει */ }
    return label(out, this.o && this.o.file);
  }
  select(kind, i) { try { if (kind === 'text') this.av.setSilentSubtitle(i === null); if (i !== null) this.av.setSelectTrack(kind === 'audio' ? 'AUDIO' : 'TEXT', i); return true; } catch (e) { return false; } }
  stop() { this.seq++; clearTimeout(this.guard); this._close(); this.state = 'idle'; this.emit('state', 'idle'); }
}

class Html extends Bus {
  constructor() {
    super(); this.v = document.createElement('video'); this.v.id = 'hv'; this.v.playsInline = true; document.body.prepend(this.v); this.seq = 0; this.state = 'idle'; const v = this.v;
    v.addEventListener('playing', () => { if (this.state === 'idle') return; this.state = 'playing'; this.emit('state', 'playing'); this.emit('buffer', false); });
    v.addEventListener('waiting', () => this.emit('buffer', true)); v.addEventListener('timeupdate', () => this.emit('time', v.currentTime));
    v.addEventListener('ended', () => this.emit('end')); v.addEventListener('loadedmetadata', () => this.emit('info', { w: v.videoWidth, h: v.videoHeight })); v.addEventListener('error', () => { if (this.state !== 'idle' && v.getAttribute('src') && v.error) { this.state = 'error'; this.emit('error', { kind: 'network', detail: 'html' + (v.error ? v.error.code : '') }); } });
  }
  get pos() { return this.v.currentTime; } get length() { return isFinite(this.v.duration) ? this.v.duration : 0; }
  open(url, o = {}) { this.state = 'opening'; this.emit('state', 'opening'); this.v.src = url; if (o.start) this.v.currentTime = o.start; const p = this.v.play(); if (p) p.catch(() => { this.v.muted = true; this.v.play().catch(() => {}); }); }
  pause() { this.v.pause(); this.state = 'paused'; this.emit('state', 'paused'); } play() { this.v.play(); }
  seek(s) { this.v.currentTime = s; return Promise.resolve(true); } aspect(m) { this.v.style.objectFit = m === 'fill' ? 'fill' : 'contain'; }
  rates() { return [1, 2]; } tracks() { return { audio: [['el', 'AAC'], ['en', 'Dolby Digital']].map(([lang, note], i) => ({ i, lang, note, ch: i ? 6 : 2, on: (this.aT || 0) === i })), text: [['el'], ['en'], ['fr']].map(([lang], i) => ({ i: i + 2, lang, note: '', on: this.sT === i + 2 })) }; } select(k, i) { if (k === 'audio') this.aT = i; else this.sT = i; return true; }
  stop() { this.state = 'idle'; this.v.pause(); this.v.removeAttribute('src'); this.v.load(); this.emit('state', 'idle'); }
}
// Για τη «Δοκιμή με δείγμα»: καμία ροή, μόνο κινούμενη κάρτα και ρολόι.
class Sample extends Bus {
  constructor() { super(); this.state = 'idle'; this.pos = 0; this.length = 0; }
  open(url, o = {}) {
    this.stop(); this.state = 'opening'; this.emit('state', 'opening'); this.pos = o.start || 0; this.length = o.live ? 0 : (o.length || 5400);
    this.el = h(`<div class="sample"><i></i><i></i><i></i><b>${tx('Sample without video')}</b></div>`); document.body.prepend(this.el);
    this.w = setTimeout(() => { this.play(); this.emit('buffer', false); }, 500);
  }
  play() { clearInterval(this.t); this.state = 'playing'; this.emit('state', 'playing'); this.t = setInterval(() => { this.pos += 0.5; this.emit('time', this.pos); if (this.length && this.pos >= this.length) { clearInterval(this.t); this.emit('end'); } }, 500); }
  pause() { clearInterval(this.t); this.state = 'paused'; this.emit('state', 'paused'); } seek(s) { this.pos = s; this.emit('time', s); return Promise.resolve(true); } aspect() {}
  rates() { return [1, 2]; } tracks() { return { audio: [['el', 'AAC'], ['en', 'Dolby Digital']].map(([lang, note], i) => ({ i, lang, note, ch: i ? 6 : 2, on: (this.aT || 0) === i })), text: [['el'], ['en'], ['fr']].map(([lang], i) => ({ i: i + 2, lang, note: '', on: this.sT === i + 2 })) }; } select(k, i) { if (k === 'audio') this.aT = i; else this.sT = i; return true; }
  stop() { clearInterval(this.t); clearTimeout(this.w); if (this.el) this.el.remove(); this.el = null; this.state = 'idle'; this.emit('state', 'idle'); }
}
let real = null; let sample = null;
export function backend(demo) {
  if (demo) return sample || (sample = new Sample());
  return real || (real = isTizen && window.webapis && webapis.avplay ? new AV() : new Html());
}
export function screensaver(allow) { try { webapis.appcommon.setScreenSaver(allow ? webapis.appcommon.AppCommonScreenSaverState.SCREEN_SAVER_ON : webapis.appcommon.AppCommonScreenSaverState.SCREEN_SAVER_OFF); } catch (e) { /* υπολογιστής */ } }
