import { fold } from './shared/match.js';
export { fold };
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
export function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
export function h(html) { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; }
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const now = () => Date.now() / 1000;
export const pad = (n) => String(n).padStart(2, '0');
export function hm(sec) { const d = new Date(sec * 1000); return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
export function dur(sec) { sec = Math.max(0, Math.round(sec)); const a = Math.floor(sec / 3600); const m = Math.floor((sec % 3600) / 60); const s = sec % 60; return (a ? a + ':' + pad(m) : m) + ':' + pad(s); }
export function mins(m) { m = Math.round(m); if (m < 60) return m + ' λεπτά'; const r = m % 60; return Math.floor(m / 60) + ' ώ.' + (r ? ' ' + r + ' λ.' : ''); }
export function dayStart(sec) { const d = new Date(sec * 1000); d.setHours(0, 0, 0, 0); return d.getTime() / 1000; }
export function addDays(sec, n) { const d = new Date(sec * 1000); d.setDate(d.getDate() + n); return d.getTime() / 1000; }
const DAYS = ['Κυριακή', 'Δευτέρα', 'Τρίτη', 'Τετάρτη', 'Πέμπτη', 'Παρασκευή', 'Σάββατο'];
const MON = ['Ιαν', 'Φεβ', 'Μαρ', 'Απρ', 'Μαΐ', 'Ιουν', 'Ιουλ', 'Αυγ', 'Σεπ', 'Οκτ', 'Νοε', 'Δεκ'];
export function dayName(sec) {
  const diff = Math.round((dayStart(sec) - dayStart(now())) / 86400);
  if (diff === 0) return 'Σήμερα'; if (diff === 1) return 'Αύριο'; if (diff === -1) return 'Χθες';
  const d = new Date(sec * 1000); return DAYS[d.getDay()] + ' ' + d.getDate() + ' ' + MON[d.getMonth()];
}
export function dateStr(sec) { const d = new Date(sec * 1000); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
export function longDate(d = new Date()) { return DAYS[d.getDay()] + ' ' + d.getDate() + ' ' + MON[d.getMonth()]; }
export function debounce(fn, ms) { let t; const f = (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; f.cancel = () => clearTimeout(t); return f; }
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const plural = (n, one, many) => n.toLocaleString('el-GR') + ' ' + (n === 1 ? one : many);

// Απλός πομπός γεγονότων.
export class Bus {
  constructor() { this.m = {}; }
  on(k, f) { (this.m[k] = this.m[k] || new Set()).add(f); return () => this.m[k].delete(f); }
  emit(k, v) { (this.m[k] ? [...this.m[k]] : []).forEach((f) => { try { f(v); } catch (e) { console.error(e); } }); }
}
// Ουρά με όριο παράλληλων εργασιών.
export class Pool {
  constructor(n) { this.n = n; this.run = 0; this.q = []; }
  add(fn, front) { return new Promise((res, rej) => { const job = { fn, res, rej }; if (front) this.q.unshift(job); else this.q.push(job); this._next(); }); }
  _next() { while (this.run < this.n && this.q.length) { const j = this.q.shift(); this.run++; Promise.resolve().then(j.fn).then(j.res, j.rej).then(() => { this.run--; this._next(); }); } }
  clear() { this.q.length = 0; }
}
// Οι αφίσες του TMDB έρχονται συχνά σε τεράστιο μέγεθος: στο πλέγμα αρκεί η μικρή.
export const thumb = (u) => String(u || '').replace(/(image\.tmdb\.org\/t\/p\/)(original|w\d+(_and_h\d+[a-z_0-9]*)?)\//, '$1w342/');
export const lazy = (u, extra = '') => `<img data-src="${esc(u)}" alt="" decoding="async" ${extra}>`;
export function wake(root) { root.querySelectorAll('img[data-src]').forEach((i) => { i.src = i.dataset.src; i.removeAttribute('data-src'); }); }
export const isTizen = typeof window !== 'undefined' && !!window.tizen;

const P = {
  home: '<path d="M4 11.5 12 4l8 7.5"/><path d="M6 10v10h12V10"/>',
  live: '<rect x="3" y="5" width="18" height="12" rx="1.5"/><path d="M8 21h8"/>',
  guide: '<path d="M4 6h10M4 12h16M4 18h7M17 6h3M14 18h6"/>',
  movie: '<rect x="3" y="5" width="18" height="14" rx="1.5"/><path d="M7.5 5v14M16.5 5v14M3 9.7h4.5M3 14.3h4.5M16.5 9.7H21M16.5 14.3H21"/>',
  series: '<rect x="3" y="8" width="18" height="12" rx="1.5"/><path d="M6 5h12M8.5 2.5h7"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/>',
  tidy: '<path d="M4 7h9M4 12h6M4 17h9"/><path d="m16 9 5 6M21 9l-5 6"/>',
  settings: '<path d="M4 7h7M16 7h4M4 17h4M13 17h7"/><circle cx="13.5" cy="7" r="2.5"/><circle cx="10.500" cy="17" r="2.5"/>',
  play: '<path d="M7 4.500v15l12-7.500z" fill="currentColor" stroke="none"/>',
  pause: '<path d="M7 5h3.600v14H7zM13.400 5H17v14h-3.600z" fill="currentColor" stroke="none"/>',
  replay: '<path d="M5 12a7 7 0 1 0 2.200-5.100"/><path d="M4 4v4.500h4.500"/>',
  star: '<path d="m12 3.500 2.600 5.400 5.900.8-4.300 4.100 1 5.900-5.200-2.800-5.200 2.800 1-5.900-4.300-4.100 5.900-.8z"/>',
  staron: '<path fill="currentColor" d="m12 3.500 2.600 5.400 5.900.8-4.300 4.100 1 5.900-5.200-2.800-5.200 2.800 1-5.900-4.300-4.100 5.900-.8z"/>',
  bell: '<path d="M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 1.500h-15z"/><path d="M10 20.500h4"/>',
  eye: '<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeoff: '<path d="M4.500 8.500C3.200 10.200 2.500 12 2.500 12S6 18.500 12 18.500c1.500 0 2.900-.4 4-1M9 5.900A9 9 0 0 1 12 5.500c6 0 9.500 6.500 9.500 6.500s-.8 1.500-2.300 3.100"/><path d="m4 3 16.500 18"/>',
  down: '<path d="m6 9.500 6 6 6-6"/>', right: '<path d="m9.500 6 6 6-6 6"/>', left: '<path d="m14.500 6-6 6 6 6"/>',
  filter: '<path d="M4 6h16M7 12h10M10 18h4"/>', check: '<path d="m5 12.500 4.500 4.500L19 7"/>', info: '<circle cx="12" cy="12" r="8.500"/><path d="M12 11v5.500M12 7.500v.2"/>',
  list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.1M4 12h.1M4 18h.1"/>', subs: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M6.500 14.500h6M15 14.500h2.500M6.500 11h3M12 11h5.500"/>',
  move: '<path d="M12 3.500v17M8 7.500l4-4 4 4M8 16.500l4 4 4-4"/>', sort: '<path d="M4 7h10M4 12h7M4 17h4M18 5.500v13M14.500 15l3.500 3.500 3.500-3.500"/>', list2: '<path d="M5 6h14M5 12h14M5 18h14"/>',
  sound: '<path d="M4 9.500v5h3.500L12 19V5L7.500 9.500z"/><path d="M15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/>',
  next: '<path d="M6 5v14l9-7z" fill="currentColor" stroke="none"/><path d="M18 5v14"/>',
};
export function ico(n, cls = '') { return `<svg class="ico ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || ''}</svg>`; }
