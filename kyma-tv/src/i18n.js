// Γλώσσες. Κλειδί κάθε μηνύματος είναι το αγγλικό κείμενο, οι μεταφράσεις είναι στον φάκελο lang/.
// Φορτώνεται μόνο η γλώσσα που χρειάζεται. Ό,τι λείπει από μια μετάφραση εμφανίζεται στα αγγλικά.
// Ένα «|» στο τέλος του κλειδιού ξεχωρίζει ίδιες λέξεις με άλλη σημασία και δεν εμφανίζεται ποτέ.
export const LANGS = { en: 'English', el: 'Ελληνικά', de: 'Deutsch', es: 'Español', fr: 'Français', it: 'Italiano', pt: 'Português', tr: 'Türkçe' };
const THREE = { eng: 'en', ell: 'el', gre: 'el', deu: 'de', ger: 'de', spa: 'es', fra: 'fr', fre: 'fr', ita: 'it', por: 'pt', tur: 'tr' };
let dict = {}; let hours12 = false;
export let lang = 'en'; export let locale = 'en';

export function tx(key, v) { const s = dict[key] || key.replace(/\|.*$/, ''); return v ? s.replace(/\{(\w+)\}/g, (m, k) => (v[k] === undefined ? m : v[k])) : s; }
// Δηλώνει ένα κλειδί που μεταφράζεται αργότερα, εκεί που εμφανίζεται.
export const txk = (key) => key;
export const nf = (n) => Number(n).toLocaleString(locale);
export function txn(n, one, many, v) { return tx(n === 1 || (n === 0 && (lang === 'fr' || lang === 'pt')) ? one : many, { n: nf(n), ...v }); }

const code = (s) => { const a = String(s || '').toLowerCase().split(/[-_]/)[0]; return THREE[a] || a; };
const wanted = () => (navigator.languages && navigator.languages.length ? [...navigator.languages] : [navigator.language]).filter(Boolean);
// Η γλώσσα του μενού της τηλεόρασης. Το Tizen τη δίνει και ξεχωριστά από τον browser.
function tvLocale() {
  return new Promise((res) => { setTimeout(res, 400, ''); try { window.tizen.systeminfo.getPropertyValue('LOCALE', (x) => res(x.language || ''), () => res('')); } catch (e) { res(''); } });
}
function load(l) {
  if (l === 'en') return Promise.resolve({}); if (window.KYMA_LANGS) return Promise.resolve(window.KYMA_LANGS[l] || {});
  return new Promise((res) => { const s = document.createElement('script'); s.src = 'lang/' + l + '.js'; s.charset = 'utf-8'; s.onload = () => { const d = window.KYMA_LANG || {}; window.KYMA_LANG = null; s.remove(); res(d); }; s.onerror = () => res({}); document.head.appendChild(s); });
}
export async function setLang(pick = 'auto', clock = 'auto') {
  const from = pick in LANGS ? [pick] : [await tvLocale()].concat(wanted()); const l = from.map(code).find((x) => x in LANGS) || 'en';
  dict = await load(l); lang = l; locale = wanted().find((x) => code(x) === l) || l; document.documentElement.lang = l;
  hours12 = clock === '12' || (clock === 'auto' && /^en[-_](us|ca|au|in|ph)/i.test(locale)); days = null;
}
export const is12 = () => hours12;

/* ---------- ώρα και ημερομηνία ---------- */
let days = null;
const fmt = () => days || (days = new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'short' }));
export const longDate = (d = new Date()) => { const s = fmt().format(d); return s.charAt(0).toUpperCase() + s.slice(1); };
export function hm(sec) { const d = new Date(sec * 1000); const a = d.getHours(); const m = String(d.getMinutes()).padStart(2, '0'); return hours12 ? ((a + 11) % 12) + 1 + ':' + m + (a < 12 ? ' AM' : ' PM') : String(a).padStart(2, '0') + ':' + m; }
export const span = (p) => hm(p.s) + ' – ' + hm(p.e);

let names = null; let namesFor = '';
// Όνομα γλώσσας από τον κωδικό της, στη γλώσσα της εφαρμογής.
export function langTitle(c) {
  try { if (namesFor !== lang) { names = new Intl.DisplayNames([lang], { type: 'language' }); namesFor = lang; } const n = names.of(c); if (n && n !== c) return n.charAt(0).toLocaleUpperCase(lang) + n.slice(1); } catch (e) { /* παλιός browser ή άγνωστος κωδικός */ }
  return LANGS[c] || c.toUpperCase();
}
