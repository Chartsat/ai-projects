// Γλώσσες και τίτλοι για τον ήχο και τους υπότιτλους. Το AVPlay συχνά δίνει μόνο «κομμάτι 3» χωρίς γλώσσα,
// οπότε διαβάζεται η αρχή του ίδιου του αρχείου πριν ξεκινήσει η ταινία.
import { lib } from './library.js';
import { settings } from './store.js';
import { fold } from './shared/match.js';
import { readTracks } from './shared/tracks.js';
import { langCode } from './quality.js';
import { langTitle, tx } from './i18n.js';

const FILE = /\.(mkv|webm|mp4|m4v|mov)(\?|$)/i; const LIMIT = 3500; const seen = new Map();
const pageRead = (url) => (from, len) => new Promise((res, rej) => { const x = new XMLHttpRequest(); x.open('GET', url, true); x.responseType = 'arraybuffer'; x.timeout = LIMIT; x.setRequestHeader('Range', 'bytes=' + from + '-' + (from + len - 1)); x.onreadystatechange = () => { if (x.readyState === 2 && x.status !== 206) { x.abort(); rej(new Error('no range')); } }; x.onload = () => res(new Uint8Array(x.response)); x.onerror = x.ontimeout = () => rej(new Error('network')); x.send(); });
export const readable = (url) => FILE.test(url) && !seen.has(url);
// Ό,τι κι αν συμβεί, η ταινία ξεκινά: χωρίς απάντηση σε λίγα δευτερόλεπτα συνεχίζει με ό,τι ξέρει η τηλεόραση.
export async function fileTracks(url, ua) {
  if (!FILE.test(url)) return null; if (seen.has(url)) return seen.get(url); let r = null;
  const ask = (async () => { try { return (await lib.source.call('/tracks', { url, headers: { 'User-Agent': ua || navigator.userAgent }, limit: LIMIT, insecure: settings.insecure }, LIMIT + 1000)).tracks || null; } catch (e) { return e.kind === 'service' ? (await readTracks(pageRead(url))).tracks : null; } })();
  try { r = await Promise.race([ask, new Promise((res) => setTimeout(res, LIMIT + 300, null))]); } catch (e) { r = null; }
  if (seen.size > 60) seen.clear(); seen.set(url, r && r.length ? r : null); return seen.get(url);
}

/* ---------- γλώσσα από τον τίτλο ---------- */
const CODES = ['el', 'en', 'de', 'es', 'fr', 'it', 'pt', 'tr', 'nl', 'pl', 'ro', 'bg', 'sq', 'sr', 'hr', 'bs', 'sl', 'mk', 'hu', 'cs', 'sk', 'sv', 'no', 'da', 'fi', 'is', 'et', 'lv', 'lt', 'ru', 'uk', 'ar', 'he', 'fa', 'hi', 'zh', 'ja', 'ko', 'vi', 'th', 'id', 'ms', 'ca', 'eu', 'gl'];
let words = null;
export function nameLang(name) {
  const t = fold(name).replace(/[^\p{L}]+/gu, ' ').trim(); if (!t) return '';
  if (!words) { words = new Map(); CODES.forEach((c) => ['en', c, 'el'].forEach((l) => { try { const w = fold(new Intl.DisplayNames([l], { type: 'language' }).of(c)); if (w.length > 3 && !words.has(w)) words.set(w, c); } catch (e) { /* παλιός browser */ } })); words.set('greek', 'el'); words.set('ελληνικοι', 'el'); words.set('αγγλικοι', 'en'); words.set('english', 'en'); }
  const w = t.split(' ').find((x) => words.has(x)); if (w) return words.get(w); const c = t.length === 3 || t.length === 2 ? langCode(t) : ''; return CODES.includes(c) ? c : '';
}

/* ---------- ένωση με όσα λέει η τηλεόραση ---------- */
const SUBS = /^(S_TEXT|S_ASS|S_SSA|tx3g|wvtt|stpp|text)/i;
export function label(out, file) {
  if (file) ['audio', 'text'].forEach((k) => {
    const A = out[k]; const H = file.filter((x) => x.type === k); if (!A.length) return; let m = H.length === A.length ? H : null;
    if (!m && k === 'text') { const s = H.filter((x) => SUBS.test(x.codec)); if (s.length === A.length) m = s; }
    // Η τηλεόραση δίνει το πολύ 32 κομμάτια μαζί με την εικόνα: λείπουν μόνο τα τελευταία.
    if (!m && H.length > A.length && out.audio.length + out.text.length >= 31) m = H; if (!m) return;
    const L = m.map((h) => (langCode(h.lang) && !h.guess ? h.lang : nameLang(h.name) || h.lang));
    if (A.some((t, i) => langCode(t.lang) && langCode(L[i]) && !m[i].guess && langCode(t.lang) !== langCode(L[i]))) return; // άλλη σειρά: καλύτερα χωρίς όνομα παρά λάθος
    A.forEach((t, i) => { const h = m[i]; if (!langCode(t.lang) || /^..-/.test(L[i])) t.lang = L[i]; t.title = h.name; t.forced = !!h.forced || /forc|foreign/i.test(h.name); t.sdh = !!h.sdh || /\b(sdh|cc)\b|hearing/i.test(h.name); t.com = !!h.com || /comment/i.test(h.name); });
  });
  return out;
}
// «Πορτογαλικά Βραζιλίας» όταν το αρχείο δηλώνει και χώρα.
function langFull(l) { const c = langCode(l); if (!c) return ''; const m = /^[a-z]{2,3}[-_]([a-z]{2}|[a-z]{4}|\d{3})$/i.exec(String(l).trim()); if (m) { const a = m[1].length === 2 ? m[1].toUpperCase() : m[1]; const t = langTitle(c + '-' + a); if (t && !t.startsWith(c.toUpperCase())) return t; } return langTitle(c); }
// Όνομα για το μενού, και από κάτω ο τίτλος του αρχείου όταν λέει κάτι παραπάνω.
export function trackName(t, i, what) {
  return [langFull(t.lang) || what + ' ' + (i + 1), t.forced && tx('foreign parts only'), t.sdh && 'SDH', t.com && tx('commentary'), t.note && t.note + (t.ch === 6 ? ' 5.1' : t.ch === 8 ? ' 7.1' : '') + (/DTS|TrueHD/.test(t.note) ? ' (' + tx('not supported') + ')' : '')].filter(Boolean).join(', ');
}
export function trackTitle(t) {
  if (!t.title) return ''; const left = fold(t.title).replace(/[^\p{L}\d]+/gu, ' ').split(' ').filter((w) => w && !(words && words.has(w)) && !/^(sdh|cc|forced|full|subs?|subtitles?|srt|ass|pgs|stereo|surround|audio|\d|..|...)$/.test(w));
  return left.length ? t.title.slice(0, 60) : '';
}
// Δύο ίδια ονόματα στη σειρά δεν ξεχωρίζουν: παίρνουν αριθμό.
export function trackItems(list, what) {
  const n = {}; const names = list.map((t, i) => trackName(t, i, what)); const total = {}; names.forEach((x) => { total[x] = (total[x] || 0) + 1; });
  return list.map((t, i) => { const a = names[i]; n[a] = (n[a] || 0) + 1; return { t: total[a] > 1 ? a + ' (' + n[a] + ')' : a, sub: trackTitle(t), v: t.i }; });
}
