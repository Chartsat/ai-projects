// Ό,τι βλέπει ο χρήστης: κανάλια, κατηγορίες, αφαιρέσεις, αγαπημένα, συνέχεια προβολής.
import { Bus, fold, now } from './util.js';
import { S, get, put, settings } from './store.js';
import { normName } from './shared/match.js';
import { label, bare } from './shared/label.js';

export const bus = new Bus();
export const lib = { portal: null, genres: [], channels: [], byId: new Map(), cats: { vod: null, series: null }, seriesFromVod: false };
const ADULT = /(^|[^a-z])(xxx|adult|adults|porn|18\+|\+18|ενηλικ)/;
export const isAdult = (c) => !!c.cen || ADULT.test(fold(c.t));

/* ---------- αφαιρέσεις ---------- */
// hidden[type] = { cats: { id: όνομα }, items: { id: όνομα } }, τύποι: itv, vod, series
function hid(type) { const all = S.get('hidden', {}); return all[type] || { cats: {}, items: {} }; }
export const hidden = {
  cat: (type, id) => id in hid(type).cats,
  item: (type, id) => id in hid(type).items,
  list: (type) => hid(type),
  count() { const a = S.get('hidden', {}); let c = 0; let i = 0; Object.values(a).forEach((x) => { c += Object.keys(x.cats).length; i += Object.keys(x.items).length; }); return { cats: c, items: i }; },
  set(type, kind, entries, hide) {
    const all = { ...S.get('hidden', {}) }; const cur = hid(type); const m = { ...cur[kind] };
    entries.forEach((e) => { if (hide) m[e.id] = e.t; else delete m[e.id]; });
    all[type] = { ...cur, [kind]: m };
    S.set('hidden', all); cache = {}; bus.emit('library');
  },
  clear() { S.set('hidden', {}); cache = {}; bus.emit('library'); },
};
let cache = {};
export function dropCache() { cache = {}; }

/* ---------- κανάλια ---------- */
export function setChannels(genres, channels) {
  lib.genres = genres; lib.channels = channels.slice().sort((a, b) => (a.num || 1e6) - (b.num || 1e6));
  const used = new Set();
  lib.channels.forEach((c, i) => { let n = c.num; if (!n || used.has(n)) n = c.num || i + 1; used.add(n); c.num = n; });
  lib.byId = new Map(lib.channels.map((c) => [c.id, c])); cache = {}; bus.emit('library');
}
/* ---------- σειρά εμφάνισης ---------- */
// order[type][ομάδα] = { m: τρόπος, ids }. Ομάδα: 'cats', '*' (όλα τα κανάλια) ή id κατηγορίας.
const ords = () => S.get('order', {});
const GREEK = /(^|[^a-z])(gr|gre|el|greek|greece|hellas)([^a-z]|$)|ελλ/;
const az = new Intl.Collator('el', { numeric: true, sensitivity: 'base' });
export const order = {
  get: (type, group) => (ords()[type] || {})[group] || { m: 'prov' },
  any: (type) => Object.keys(ords()[type] || {}).length > 0,
  set(type, group, m, ids) { const all = { ...ords() }; const t = { ...all[type] }; if (m === 'prov') delete t[group]; else t[group] = ids ? { m, ids } : { m }; all[type] = t; S.set('order', all); cache = {}; bus.emit('library'); },
  each(type, groups, m) { const all = { ...ords() }; const t = { ...all[type] }; groups.forEach((g) => { if (m === 'prov') delete t[g]; else t[g] = { m }; }); all[type] = t; S.set('order', all); cache = {}; bus.emit('library'); },
  // Τα ids σε νέα σειρά. Όσα είναι απενεργοποιημένα κρατούν τη θέση τους δίπλα στον προηγούμενό τους.
  manual(type, group, shown, full) {
    const vis = new Set(shown); const after = new Map(); let prev = ''; full.forEach((id) => { if (vis.has(id)) prev = id; else { if (!after.has(prev)) after.set(prev, []); after.get(prev).push(id); } });
    const out = (after.get('') || []).slice(); shown.forEach((id) => { out.push(id); if (after.has(id)) out.push(...after.get(id)); }); order.set(type, group, 'manual', out);
  },
};
function arrange(type, group, list) {
  const o = order.get(type, group); const name = (x) => bare(x.n || x.t); if (o.m === 'prov') return list; const l = list.slice();
  if (o.m === 'manual') { const pos = new Map((o.ids || []).map((id, i) => [id, i])); const end = pos.size; return l.map((x, i) => [pos.has(x.id) ? pos.get(x.id) : end + i, x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]); }
  if (o.m === 'name') return l.sort((a, b) => az.compare(name(a), name(b))); if (o.m === 'res') { const r = new Map(l.map((x) => [x, label(x.n || x.t).r])); return l.sort((a, b) => r.get(b) - r.get(a) || az.compare(name(a), name(b))); }
  if (o.m === 'seen') { const n = S.get('seen', {}); return l.sort((a, b) => (n[b.id] || 0) - (n[a.id] || 0)); } if (o.m === 'greek') { const g = new Map(l.map((x) => [x, GREEK.test(fold(x.t)) ? 0 : 1])); return l.sort((a, b) => g.get(a) - g.get(b)); } return l;
}
export const arranged = { cats: (type) => arrange(type, 'cats', type === 'itv' ? lib.genres : lib.cats[type] || []), items: (group) => (group === '*' ? everything() : arrange('itv', group, lib.channels.filter((c) => c.g === group))) };
// «Όλα τα κανάλια»: αν δεν έχει δική του σειρά, ακολουθεί τις κατηγορίες και τα κανάλια όπως τα έβαλες εσύ.
function everything() {
  if (order.get('itv', '*').m !== 'prov' || !order.any('itv')) return arrange('itv', '*', lib.channels); const by = new Map(); lib.channels.forEach((c) => { if (!by.has(c.g)) by.set(c.g, []); by.get(c.g).push(c); });
  const out = []; arrange('itv', 'cats', lib.genres).forEach((g) => { if (by.has(g.id)) { out.push(...arrange('itv', g.id, by.get(g.id))); by.delete(g.id); } }); by.forEach((l) => out.push(...l)); return out;
}
export const watched = (id) => { const n = { ...S.get('seen', {}) }; n[id] = (n[id] || 0) + 1; S.set('seen', n); };

export function visibleGenres() {
  return cache.g || (cache.g = arrange('itv', 'cats', lib.genres).filter((g) => !hidden.cat('itv', g.id) && (settings.adult || !isAdult(g))));
}
export function visibleChannels(genre) {
  if (!cache.all) {
    const ok = new Set(visibleGenres().map((g) => g.id)); const known = new Set(lib.genres.map((g) => g.id));
    cache.all = everything().filter((c) => (ok.has(c.g) || !known.has(c.g)) && !hidden.item('itv', c.id) && (settings.adult || !c.cen));
    // Αν το «Όλα» έχει δική του σειρά, οι κατηγορίες κρατούν τη δική τους.
    cache.by = {}; const star = order.get('itv', '*').m !== 'prov'; const src = star ? cache.all.slice().sort((x, y) => x.num - y.num) : cache.all;
    src.forEach((c) => { (cache.by[c.g] = cache.by[c.g] || []).push(c); }); if (star) Object.keys(cache.by).forEach((g) => { cache.by[g] = arrange('itv', g, cache.by[g]); });
  }
  if (!genre || genre === '*') return cache.all;
  if (genre === 'fav') return favs.ids('itv').map((id) => lib.byId.get(id)).filter((c) => c && !hidden.item('itv', c.id));
  return cache.by[genre] || [];
}
const keys = new WeakMap();
export function nameKey(c) { let k = keys.get(c); if (!k) { k = [fold(c.n), normName(c.n)]; keys.set(c, k); } return k; }
export function genreTitle(id) { if (id === '*') return 'Όλα τα κανάλια'; if (id === 'fav') return 'Αγαπημένα'; const g = lib.genres.find((x) => x.id === id); return g ? g.t : ''; }
export function liveMenu() {
  const out = []; if (favs.ids('itv').length) out.push({ id: 'fav', t: 'Αγαπημένα' });
  out.push({ id: '*', t: 'Όλα τα κανάλια' });
  visibleGenres().forEach((g) => { if (visibleChannels(g.id).length) out.push(g); });
  return out.map((g) => ({ ...g, n: visibleChannels(g.id).length }));
}
// Ο αριθμός που βλέπεις και πληκτρολογείς: του παρόχου, ή 1, 2, 3 με τη δική σου σειρά.
export function chNum(c) { if (!settings.renum) return c.num; if (!cache.pos || !cache.all) cache.pos = new Map(visibleChannels('*').map((x, i) => [x.id, i + 1])); return cache.pos.get(c.id) || c.num; }
export function byNumber(n) { return (settings.renum ? visibleChannels('*')[n - 1] : visibleChannels('*').find((c) => c.num === n)) || null; }

/* ---------- ταινίες και σειρές ---------- */
const SER = /(series|serie|serien|σειρ|sezon|season)/;
export async function loadCats(type) {
  if (lib.cats[type]) return lib.cats[type];
  let list = [];
  try { list = await lib.portal.cats(type); } catch (e) { if (type === 'vod') throw e; }
  if (type === 'series' && !list.length) {
    // Τα παλιότερα Ministra βάζουν τις σειρές μέσα στις ταινίες.
    lib.seriesFromVod = true;
    list = (await loadCats('vod')).filter((c) => SER.test(fold(c.t)));
  }
  lib.cats[type] = list; return list;
}
export const apiType = (type) => (type === 'series' && lib.seriesFromVod ? 'vod' : type);
export function visibleCats(type) { return arrange(type, 'cats', lib.cats[type] || []).filter((c) => !hidden.cat(type, c.id) && (settings.adult || !isAdult(c))); }
export function shown(type, it) { return !hidden.item(type, it.id) && !(it.cat && hidden.cat(type, it.cat)) && (settings.adult || !(lib.cats[type] || []).some((c) => c.id === it.cat && isAdult(c))); }

// Μια λίστα που φορτώνει σελίδες όσο προχωράς, χωρίς όσα έχεις αφαιρέσει.
export class Catalog {
  constructor(type, opt, { all = false } = {}) { this.type = type; this.opt = opt; this.raw = []; this.items = []; this.page = 0; this.total = null; this.busy = null; this.done = false; this.error = null; this.all = all; this.seen = new Set(); this.queue = null; this.q = 0; }
  filter() { this.items = this.all ? this.raw : this.raw.filter((i) => shown(this.type, i)); return this.items; }
  take(r, cat) {
    let fresh = 0;
    r.items.forEach((i) => { if (this.seen.has(i.id)) return; this.seen.add(i.id); if (!i.cat && cat !== '*') i.cat = cat; if (this.type === 'series') { i.type = lib.seriesFromVod ? 'vod' : 'series'; i.ser = 1; } this.raw.push(i); fresh++; });
    return fresh;
  }
  more(want = 1) {
    if (this.done) return Promise.resolve(this.items);
    if (this.busy) return this.busy;
    this.busy = (async () => {
      const from = this.items.length; let guard = 0; this.error = null;
      try {
        while (!this.done && this.items.length - from < want && guard++ < 12) {
          const cat = this.queue ? this.queue[this.q] : this.opt.cat;
          const many = this.page === 0 ? 1 : 3; const ps = [];
          for (let i = 1; i <= many; i++) ps.push(lib.portal.list(apiType(this.type), { ...this.opt, cat, p: this.page + i, only: this.all || cat !== '*' ? undefined : visibleCats(this.type).map((c) => c.id) }));
          const rs = await Promise.all(ps); this.page += many;
          // Αν το portal δεν λέει σε ποια κατηγορία ανήκει κάθε τίτλος, το «Όλες» χτίζεται από όσες κατηγορίες έχεις κρατήσει.
          if (!this.all && !this.queue && cat === '*' && !this.opt.search && this.page === 1 && rs[0].items.length && !rs[0].items[0].cat && visibleCats(this.type).length < (lib.cats[this.type] || []).length) {
            this.queue = visibleCats(this.type).map((c) => c.id); this.q = 0; this.page = 0; this.total = null; if (!this.queue.length) this.done = true; continue;
          }
          let fresh = 0; let size = 0; rs.forEach((r) => { size = r.total || size; fresh += this.take(r, cat); });
          const per = rs[0].per || 14; const end = !fresh || this.page * per >= size;
          if (this.queue) { if (end) { this.q++; this.page = 0; if (this.q >= this.queue.length) this.done = true; } } else { this.total = size; if (end) this.done = true; }
          this.filter();
        }
      } catch (e) { this.error = e; }
      this.busy = null; return this.items;
    })();
    return this.busy;
  }
}

/* ---------- αγαπημένα ---------- */
export const favs = {
  all: () => S.get('favs', { itv: [], vod: [], series: [] }),
  ids: (t) => (favs.all()[t] || []).map((x) => (x.id || x)),
  items: (t) => favs.all()[t] || [],
  has: (t, id) => favs.ids(t).includes(id),
  arrange(t, ids) { const a = { ...favs.all() }; const by = new Map((a[t] || []).map((x) => [x.id || x, x])); const l = ids.filter((id) => by.has(id)).map((id) => by.get(id)); by.forEach((x, id) => { if (!ids.includes(id)) l.push(x); }); a[t] = l; S.set('favs', a); cache = {}; bus.emit('favs'); },
  toggle(t, it) {
    const a = { ...favs.all() }; const l = (a[t] || []).slice(); const i = l.findIndex((x) => (x.id || x) === it.id);
    if (i >= 0) l.splice(i, 1); else l.unshift(t === 'itv' ? it.id : it);
    a[t] = l; S.set('favs', a); cache = {}; bus.emit('favs'); return i < 0;
  },
};
/* ---------- συνέχεια προβολής ---------- */
export const progress = {
  key: (it, ep, season) => it.type + ':' + it.id + (ep ? ':' + (season || 1) + ':' + ep.n : ''),
  get: (k) => S.get('progress', {})[k] || null,
  save(k, pos, dur, snap) {
    const p = { ...S.get('progress', {}) }; const done = dur > 0 && pos / dur > 0.94;
    p[k] = { pos: done ? 0 : Math.floor(pos), dur: Math.floor(dur), at: Math.floor(now()), done: done ? 1 : 0, ...snap };
    const ks = Object.keys(p); if (ks.length > 400) ks.sort((a, b) => p[a].at - p[b].at).slice(0, ks.length - 400).forEach((x) => delete p[x]);
    S.set('progress', p);
  },
  drop(k) { const p = { ...S.get('progress', {}) }; delete p[k]; S.set('progress', p); },
  // Το πιο πρόσφατο ανά ταινία ή σειρά.
  recent() {
    const by = {}; const p = S.get('progress', {});
    Object.keys(p).forEach((k) => { const x = p[k]; if (!x.it) return; const id = x.it.type + x.it.id; if (!by[id] || by[id].at < x.at) by[id] = { ...x, k }; });
    return Object.values(by).filter((x) => (!x.done || x.it.ser) && x.pos + (x.done ? 999 : 0) > 30 && !hidden.item(x.it.ser ? 'series' : 'vod', x.it.id)).sort((a, b) => b.at - a.at).slice(0, 20);
  },
};
export const recent = {
  add(id) { const l = S.get('recent', []).filter((x) => x !== id); l.unshift(id); S.set('recent', l.slice(0, 20)); },
  list: () => S.get('recent', []).map((id) => lib.byId.get(id)).filter((c) => c && !hidden.item('itv', c.id) && !hidden.cat('itv', c.g)),
};
/* ---------- τοπικό αντίγραφο ---------- */
export const snapshot = {
  save: (key) => put('snap', { key, at: now(), genres: lib.genres, channels: lib.channels }),
  load: async (key) => { const s = await get('snap'); return s && s.key === key ? s : null; },
};
