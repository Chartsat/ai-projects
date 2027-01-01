// Ανάλυση και γλώσσα: τι προσφέρει μια ροή, και ποιες άλλες εκδόσεις του ίδιου τίτλου έχει ο πάροχος.
import { fold } from './shared/match.js';
import { normName } from './shared/match.js';
import { variants } from './shared/hls.js';
import { label } from './shared/label.js';
import { lib, visibleChannels, shown, loadCats, bus } from './library.js';

export { label };

/* ---------- κανάλια: «ΕΡΤ1 FHD», «ΕΡΤ1 HD», «ΕΡΤ1 SD» ---------- */
let index = null; bus.on('library', () => { index = null; });
const land = (c) => { const m = /^[\s|[(]*([A-Za-z]{2,3})\s*[|:\])•-]/.exec(c.n); if (m) return m[1].toUpperCase(); const g = lib.genres.find((x) => x.id === c.g); const k = g && /^[\s|[(]*([A-Za-z]{2,3})\s*[|:\])•-]/.exec(g.t); return k ? k[1].toUpperCase() : ''; };
const keyOf = (c) => land(c) + '|' + normName(c.n);
export function channelVersions(ch) {
  if (!index) { index = new Map(); visibleChannels('*').forEach((c) => { const k = normName(c.n); if (k.length > 1) { const q = keyOf(c); if (!index.has(q)) index.set(q, []); index.get(q).push(c); } }); }
  const l = index.get(keyOf(ch)) || []; return l.length > 1 ? l.slice().sort((a, b) => label(b.n).r - label(a.n).r) : [];
}
/* ---------- ταινίες και σειρές ---------- */
const QW = /(^|[^a-z0-9])(8k|4k|uhd|fhd|full ?hd|hd|sd|hq|hevc|x26[45]|h\.?26[45]|\d{3,4}p|hdr(10)?\+?|multi|dual|web-?dl|blu-?ray|bdrip|webrip)(?![a-z0-9])/gi;
export function bareTitle(t) { return String(t).replace(/^[\s|[(]*[A-Z]{2,3}\s*[|:\])-]+\s*/, '').replace(/[[(][^\])]*[\])]/g, ' ').replace(QW, ' ').replace(/\s*[-–|:]\s*$/, '').replace(/\s+/g, ' ').trim(); }
const tkey = (t) => fold(bareTitle(t)).replace(/[^a-z0-9\u0370-\u03ff\u0400-\u04ff]+/g, '');
const cache = new WeakMap();
export function titleVersions(it) {
  let p = cache.get(it); if (p) return p; const k = tkey(it.t); const type = it.ser ? 'series' : 'vod'; if (k.length < 2) return Promise.resolve([]);
  p = loadCats(type).then(() => lib.portal.list(it.type, { cat: '*', search: bareTitle(it.t) })).then((r) => { const seen = new Set(); const l = r.items.filter((x) => { if (it.ser) { x.type = it.type; x.ser = 1; } if (seen.has(x.id) || tkey(x.t) !== k || (x.y && it.y && Math.abs(x.y - it.y) > 1) || (!!x.ser) !== (!!it.ser) || !shown(type, x)) return false; seen.add(x.id); return true; }); return l.length > 1 && seen.has(it.id) ? l.sort((a, b) => label(b.t).r - label(a.t).r) : []; }, () => []);
  cache.set(it, p); return p;
}
/* ---------- αναλύσεις μέσα στην ίδια ροή ---------- */
export async function streamLevels(url, h) {
  if (!/\.m3u8|extension=m3u8/i.test(url)) return { audio: false, list: [] };
  try { return await lib.portal.call('/variants', { url, headers: h }, 9000); } catch (e) {
    if (e.kind !== 'service') return { audio: false, list: [] };
    return new Promise((res) => { const x = new XMLHttpRequest(); x.open('GET', url, true); x.timeout = 7000; x.onload = () => res(variants(x.responseText, x.responseURL || url)); x.onerror = x.ontimeout = () => res({ audio: false, list: [] }); x.send(); });
  }
}
export const level = (v) => (!v.h ? (v.bw / 1e6).toFixed(1).replace('.', ',') + ' Mbps' : v.w >= 7000 ? '8K' : v.w >= 3200 ? '4K' : v.h + 'p');
// want: ύψος που διάλεξες, cap: το ανώτατο από τις Ρυθμίσεις.
export function choose(levels, want, cap) { const l = levels.list; if (l.length < 2) return null; if (want) return l.find((v) => (v.h || v.bw) === want) || l.find((v) => v.h && v.h <= want) || null; if (cap) return l.find((v) => v.h && v.h <= cap) || l[l.length - 1]; return null; }

/* ---------- γλώσσες ---------- */
const OLD = { gre: 'el', ell: 'el', ger: 'de', deu: 'de', fre: 'fr', fra: 'fr', dut: 'nl', rum: 'ro', cze: 'cs', slo: 'sk', alb: 'sq', chi: 'zh', per: 'fa', ice: 'is', mac: 'mk', may: 'ms', arm: 'hy', geo: 'ka', wel: 'cy', baq: 'eu', bur: 'my', tib: 'bo', eng: 'en', ita: 'it', spa: 'es', tur: 'tr', rus: 'ru', por: 'pt', ara: 'ar', bul: 'bg', srp: 'sr', hrv: 'hr', pol: 'pl' };
export function langCode(l) { const x = String(l || '').trim().toLowerCase(); if (!x || /^(und|unk|mul|zxx|qaa|none|null)/.test(x)) return ''; if (/^(greek|ελλ)/.test(x)) return 'el'; if (/^english/.test(x)) return 'en'; const a = x.split(/[-_]/)[0]; return OLD[a] || a; }
let names = null;
export function langName(l) { const c = langCode(l); if (!c) return ''; try { names = names || new Intl.DisplayNames(['el'], { type: 'language' }); const n = names.of(c); if (n && n !== c) return n.charAt(0).toUpperCase() + n.slice(1); } catch (e) { /* άγνωστος κωδικός */ } return c.toUpperCase(); }
