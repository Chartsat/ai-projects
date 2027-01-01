// Πρόγραμμα καναλιών. Ενώνει ό,τι δίνει ο πάροχος (μαζικά, ανά κανάλι, ανά ημέρα) με προαιρετικό
// XMLTV, το καθαρίζει από επικαλύψεις και το κρατά στην τηλεόραση ώστε να φαίνεται αμέσως.
import { Bus, Pool, now, dayStart, dateStr } from './util.js';
import { tx } from './i18n.js';
import { S, get, put, settings } from './store.js';
import { lib, visibleChannels, bus } from './library.js';
import { nameKeys } from './shared/match.js';
import { Index } from './shared/find.js';

export const ebus = new Bus();
let gen = 0;
const data = new Map(); // κανάλι -> [[s,e,t,d,id,a]]
const from = new Map(); // κανάλι -> 'provider' | 'xmltv'
let memo = new Map();
let asked = new Map(); let days = new Set();
const pool = new Pool(3);
export const stat = { bulk: 'idle', bulkCount: 0, bulkAt: 0, xml: 'idle', xmlInfo: null, xmlError: null, short: 0 };

let covered = null; let catchUp = null;
bus.on('library', () => {
  gen++; if (!covered || !lib.source) return; clearTimeout(catchUp);
  catchUp = setTimeout(() => { const n = visibleChannels('*').filter((c) => !covered.has(c.id)).length; if (n > 15) loadBulk(); }, 9000);
});
let soon = null;
function changed() { gen++; memo = new Map(); if (!soon) soon = setTimeout(() => { soon = null; ebus.emit('change'); }, 120); }

// Ταξινόμηση, χωρίς διπλά και χωρίς εκπομπές που πατά η μία την άλλη.
export function tidy(list) {
  const l = list.filter((p) => p && p[0]).sort((a, b) => a[0] - b[0] || (b[1] || 0) - (a[1] || 0));
  const out = [];
  for (const p of l) {
    const q = out[out.length - 1];
    if (q && q[0] === p[0]) { if (!q[3] && p[3]) q[3] = p[3]; if (!q[4] && p[4]) { q[4] = p[4]; q[5] = p[5]; } if (!q[1]) q[1] = p[1]; continue; }
    if (q && p[2] === q[2] && p[0] < q[1] && Math.abs(p[0] - q[0]) < 300) continue;
    if (q && (!q[1] || q[1] > p[0])) q[1] = p[0];
    out.push(p.slice());
  }
  const last = out[out.length - 1]; if (last && (!last[1] || last[1] <= last[0])) last[1] = last[0] + 3600;
  return out.filter((p) => p[1] > p[0]);
}
// Το νέο αντικαθιστά το παλιό στο διάστημα που καλύπτει.
export function merge(old, fresh) {
  if (!old || !old.length) return tidy(fresh);
  if (!fresh.length) return old;
  const f = tidy(fresh); if (!f.length) return old; const a = f[0][0]; const b = f[f.length - 1][1];
  return tidy(old.filter((p) => p[1] <= a || p[0] >= b).concat(f));
}
function shiftOf(id) { return ((S.get('shift', {})[id] || 0) + Number(settings.shift || 0)) * 3600; }
export function setShift(id, h) { const m = { ...S.get('shift', {}) }; if (h) m[id] = h; else delete m[id]; S.set('shift', m); changed(); }
export const getShift = (id) => S.get('shift', {})[id] || 0;
export function reshift() { changed(); }

export function programs(id) {
  let m = memo.get(id);
  if (!m) {
    const s = shiftOf(id);
    m = (data.get(id) || []).map((p) => ({ s: p[0] + s, e: p[1] + s, t: p[2] || tx('Untitled'), d: p[3], id: p[4], a: p[5], ch: id }));
    memo.set(id, m);
  }
  return m;
}
export function at(id, t = now()) {
  const l = programs(id); let a = 0; let b = l.length - 1; let hit = -1;
  while (a <= b) { const m = (a + b) >> 1; if (l[m].s <= t) { hit = m; a = m + 1; } else b = m - 1; }
  return { cur: hit >= 0 && l[hit].e > t ? l[hit] : null, next: l[hit + 1] || null, i: hit, list: l };
}
export function between(id, a, b) { return programs(id).filter((p) => p.e > a && p.s < b); }

/* ---------- φόρτωση ---------- */
function absorb(map, src) {
  let n = 0;
  Object.keys(map || {}).forEach((id) => {
    const rows = map[id]; if (!rows.length) return;
    const other = from.get(id); const first = settings.epgFirst === 'xmltv' ? 'xmltv' : 'provider';
    // Η προτιμώμενη πηγή κερδίζει, η άλλη συμπληρώνει μόνο τα κενά κανάλια.
    if (other && other !== src && other === first) { const l = data.get(id) || []; if (l.length && l[l.length - 1][1] > now() + 3 * 3600) return; }
    if (other && other !== src && src === first) data.set(id, tidy(rows)); else data.set(id, merge(data.get(id), rows));
    from.set(id, src); n += rows.length;
  });
  changed(); return n;
}
const idle = (ms = 60) => new Promise((r) => (window.requestIdleCallback ? requestIdleCallback(r, { timeout: 400 }) : setTimeout(r, ms)));
// Διαβάζει και γράφει λίγα κανάλια τη φορά: η οθόνη μένει ομαλή ακόμη και με χιλιάδες.
export async function restore(key) {
  const c = await get('epg'); if (!c || c.key !== key || !c.n) return false; const cut = now() - 7 * 86400;
  for (let i = 0; i < c.n; i++) { const d = await get('epg:' + i); if (!d || d.v !== c.v) continue; Object.keys(d.data).forEach((id) => { data.set(id, d.data[id].filter((p) => p[1] > cut)); from.set(id, d.from[id] === 'xmltv' ? 'xmltv' : 'provider'); }); await idle(); }
  stat.bulkAt = c.at || 0; stat.bulkCount = data.size; changed(); return data.size > 0;
}
let key = null; let writing = 0;
async function persist() {
  const me = ++writing; await new Promise((r) => setTimeout(r, 6000)); if (me !== writing) return; const cut = now() - 7 * 86400; const end = now() + 8 * 86400; const ids = [...data.keys()]; const v = Math.floor(now()); let n = 0;
  for (let i = 0; i < ids.length; i += 200) { const d = {}; const f = {}; ids.slice(i, i + 200).forEach((id) => { const x = (data.get(id) || []).filter((p) => p[1] > cut && p[0] < end); if (x.length) { d[id] = x; f[id] = from.get(id); } }); await idle(); if (me !== writing) return; await put('epg:' + n++, { v, data: d, from: f }); }
  await put('epg', { key, v, n, at: stat.bulkAt });
}
// Μια μαζική απάντηση έρχεται ολόκληρη ή σε κομμάτια από την υπηρεσία.
async function take(r, src) {
  if (!r || !r.parts) { absorb(r, src); return Object.keys(r || {}).length; } let n = 0;
  for (let i = 0; i < r.parts; i++) { const m = await lib.source.call('/part', { id: r.id, i }, 30000); n += Object.keys(m).length; absorb(m, src); await idle(); } return n;
}

/* ---------- αναζήτηση στο πρόγραμμα ---------- */
// Κάθε τίτλος μπαίνει μία φορά στο ευρετήριο, με τις επόμενες μεταδόσεις του.
let titles = null; let titlesFor = -1; let titleJob = null;
export function indexTitles() {
  if (titles && titlesFor === gen) return Promise.resolve(titles); if (titleJob) return titleJob;
  titleJob = (async () => { const g = gen; const m = new Map(); const t = now(); let i = 0; for (const c of visibleChannels('*')) { for (const p of programs(c.id)) { if (p.e <= t) continue; const x = m.get(p.t); if (!x) m.set(p.t, { t: p.t, on: [p] }); else if (x.on.length < 6) x.on.push(p); } if (++i % 150 === 0) await idle(); } const ix = new Index([...m.values()], (x) => x.t, (x) => -x.on[0].s); await ix.build(800); titles = ix; titlesFor = g; titleJob = null; return ix; })();
  titleJob.catch(() => { titleJob = null; }); return titleJob;
}
export async function search(q, limit = 30) { const ix = await indexTitles(); const t = now(); return ix.find(q, limit).items.map((x) => { const p = x.on.filter((y) => y.e > t && lib.byId.has(y.ch)).sort((a, b) => a.s - b.s)[0]; return p ? { c: lib.byId.get(p.ch), p } : null; }).filter(Boolean); }

/* ---------- μαζική φόρτωση ---------- */
export async function loadBulk() {
  if (stat.bulk === 'busy') return;
  stat.bulk = 'busy'; ebus.emit('status');
  const chans = visibleChannels('*'); const want = chans.map((c) => c.id); covered = new Set(want);
  try {
    let n = 0;
    const plan = want.length > 1500 ? [30, 6] : [168, 24];
    for (const hours of plan) {
      try { const r = await lib.source.epgBulk(hours, want, chans); n = await take(r && r.programs ? r.programs : r, 'provider'); if (n) break; } catch (e) { if (hours === plan[1]) throw e; }
    }
    stat.bulk = n ? 'ok' : 'none'; stat.bulkCount = n; if (n) stat.bulkAt = now();
  } catch (e) { stat.bulk = 'fail'; stat.bulkError = e; }
  ebus.emit('status'); persist();
}
export async function loadXmltv() {
  const url = (settings.xmltv || '').trim(); if (!url || stat.xml === 'busy') return;
  stat.xml = 'busy'; stat.xmlError = null; ebus.emit('status');
  const want = visibleChannels('*').map((c) => ({ id: c.id, x: c.x || '', n: nameKeys(c.n) }));
  try {
    const r = await lib.source.call('/xmltv', { url, want, from: now() - 86400, to: now() + 7 * 86400, insecure: settings.insecure, split: 1 }, 260000);
    await take(r.programs, 'xmltv'); stat.xml = 'ok'; stat.xmlInfo = { matched: r.matched, channels: r.channels, of: want.length };
  } catch (e) { stat.xml = 'fail'; stat.xmlError = e; }
  ebus.emit('status'); persist();
}
// Για τα κανάλια που φαίνονται τώρα και δεν έχουν πρόγραμμα για αυτή τη στιγμή.
export function need(ids) {
  const t = now();
  ids.forEach((id) => {
    if (!id || stat.bulk === 'busy') return;
    const x = at(id); if (x.cur && x.next) return;
    if (asked.get(id) > t - 900) return;
    asked.set(id, t);
    pool.add(() => lib.source.epgShort(id, 20).then((rows) => { stat.short++; if (rows.length) absorb({ [id]: rows }, 'provider'); }, () => {}), true);
  });
}
// Ολόκληρη ημέρα για κανάλια με αρχείο, όταν κοιτάς προς τα πίσω.
export function needDay(ids, t) {
  const d = dateStr(t); const today = dayStart(now()) === dayStart(t);
  ids.forEach((id) => {
    const c = lib.byId.get(id); if (!c || (!c.a && t < dayStart(now()))) return;
    const k = id + d; if (days.has(k)) return;
    if (today && between(id, t, now()).length > 2) return;
    if (t > now() && between(id, dayStart(t), dayStart(t) + 86400).length > 2) return;
    days.add(k);
    pool.add(() => lib.source.epgDay(id, d).then((rows) => { if (rows.length) absorb({ [id]: rows }, 'provider'); }, () => { days.delete(k); }), true);
  });
}
let timer = null;
export async function startEpg(k) {
  key = k; data.clear(); from.clear(); asked = new Map(); days = new Set(); memo = new Map(); stat.bulk = 'idle'; stat.bulkCount = 0; stat.bulkAt = 0;
  await restore(k);
  const run = async () => { await loadBulk(); await loadXmltv(); };
  if (now() - stat.bulkAt > 2 * 3600) run(); else { stat.bulk = 'ok'; ebus.emit('status'); loadXmltv(); }
  clearInterval(timer); timer = setInterval(run, 4 * 3600 * 1000);
}
export async function refreshAll() { asked = new Map(); days = new Set(); await loadBulk(); await loadXmltv(); }
export function coverage() { const l = visibleChannels('*'); let n = 0; l.forEach((c) => { if (at(c.id).cur) n++; }); return { with: n, of: l.length }; }

/* ---------- υπενθυμίσεις ---------- */
export const reminders = {
  list: () => S.get('reminders', []),
  has: (p) => reminders.list().some((r) => r.ch === p.ch && Math.abs(r.s - p.s) < 120),
  toggle(p) {
    const l = reminders.list(); const had = reminders.has(p);
    S.set('reminders', had ? l.filter((r) => !(r.ch === p.ch && Math.abs(r.s - p.s) < 120)) : l.concat({ ch: p.ch, s: p.s, e: p.e, t: p.t }).sort((a, b) => a.s - b.s));
    ebus.emit('change'); return !had;
  },
  drop(r) { S.set('reminders', reminders.list().filter((x) => x !== r && !(x.ch === r.ch && x.s === r.s))); },
};
