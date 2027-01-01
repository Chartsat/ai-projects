// Xtream Codes (player_api.php) και λίστες M3U, με τις ίδιες ακριβώς απαντήσεις. Τρέχει στην υπηρεσία
// της τηλεόρασης και, αν εκείνη δεν ξεκινήσει, το ίδιο μέσα στη σελίδα.
import { fold } from './match.js';
import { Index } from './find.js';
import { M3u } from './m3u.js';
const num = (v) => { const n = Number(v); return isFinite(n) ? n : 0; };
const str = (v) => (v == null || typeof v === 'object' ? '' : String(v)).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
const names = (v) => (Array.isArray(v) ? v.map(str).join(', ') : str(v));
const arr = (v) => (Array.isArray(v) ? v : v && typeof v === 'object' ? Object.keys(v).map((k) => v[k]) : []);
const err = (kind, m) => { const e = new Error(m || kind); e.kind = kind; return e; };

export function xcUrl(b, action, extra) {
  const q = ['username=' + encodeURIComponent(b.user), 'password=' + encodeURIComponent(b.pass)];
  if (action) q.push('action=' + action);
  Object.keys(extra || {}).forEach((k) => { if (extra[k] !== undefined && extra[k] !== '') q.push(k + '=' + encodeURIComponent(extra[k])); });
  return b.base + '/player_api.php?' + q.join('&');
}
// Οι τίτλοι του προγράμματος έρχονται σε base64, σε μερικά panel όμως σκέτοι.
export function unb64(s) {
  const t = str(s);
  if (!t || t.length % 4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(t)) return t;
  try {
    const bin = typeof Buffer !== 'undefined' ? Buffer.from(t, 'base64').toString('latin1') : atob(t);
    const out = decodeURIComponent(escape(bin));
    return /[\u0000-\u0008\u000e-\u001f]/.test(out) ? t : str(out);
  } catch (e) { return t; }
}
const year = (r) => (String(r.year || r.releaseDate || r.release_date || r.releasedate || '').match(/(19|20)\d\d/) || String(r.name || '').match(/\((19|20)\d\d\)/) || [''])[0].replace(/[()]/g, '');
function vod(r) { return { id: String(r.stream_id), t: str(r.name || r.title), y: year(r), img: str(r.stream_icon || r.cover), r: num(r.rating) || num(r.rating_5based) * 2, d: str(r.plot), g: str(r.genre), cmd: str(r.container_extension) || 'mp4', cat: String(r.category_id == null ? '' : r.category_id), at: num(r.added) }; }
function series(r) { return { id: String(r.series_id), t: str(r.name || r.title), y: year(r), img: str(r.cover || r.stream_icon), r: num(r.rating) || num(r.rating_5based) * 2, d: str(r.plot).slice(0, 600), g: str(r.genre), dir: str(r.director), act: str(r.cast).slice(0, 200), cmd: '', cat: String(r.category_id == null ? '' : r.category_id), at: num(r.last_modified || r.added), ser: 1 }; }
function program(p) { const s = num(p.start_timestamp); const e = num(p.stop_timestamp); return s ? [s, e || s + 1800, unb64(p.title), unb64(p.description).slice(0, 700), String(p.id || ''), num(p.has_archive) ? 1 : 0] : null; }

// Ολόκληρος ο κατάλογος μένει στη μνήμη όσο είναι ανοιχτή η εφαρμογή, ώστε σελίδες και αναζήτηση να
// απαντούν αμέσως. Όταν κλείνει ή κρύβεται, αδειάζει.
const store = new Map(); const KEEP = 6 * 3600000;
export function forget() { store.clear(); }
function whole(b, kind, getJson) {
  if (b.m3u) return playlist(b, getJson).then((p) => p[kind]);
  const key = b.base + '|' + b.user + '|' + kind; const c = store.get(key);
  if (c && Date.now() - c.at < KEEP && !b.fresh) return c.p;
  const p = getJson(xcUrl(b, kind === 'vod' ? 'get_vod_streams' : 'get_series'), 150000).then((l) => {
    if (!Array.isArray(l)) throw err('reply', 'not a list');
    const make = kind === 'vod' ? vod : series; const seen = new Set(); const out = [];
    l.forEach((r) => { if (!r) return; const x = make(r); if (x.id === 'undefined' || seen.has(x.id)) return; seen.add(x.id); out.push(x); });
    return out;
  });
  store.forEach((v, k) => { if (k.slice(0, k.lastIndexOf('|')) !== key.slice(0, key.lastIndexOf('|'))) store.delete(k); });
  store.set(key, { at: Date.now(), p }); p.catch(() => { if (store.get(key) && store.get(key).p === p) store.delete(key); });
  return p;
}
// Μια λίστα M3U κατεβαίνει ολόκληρη μία φορά. Το getLines δίνει κάθε γραμμή της με τη σειρά.
function playlist(b, getLines) {
  const key = b.m3u + '|m3u'; const c = store.get(key); if (c && Date.now() - c.at < KEEP && !b.fresh) return c.p;
  const p = (async () => {
    const l = new M3u(b.m3u); await getLines(b.m3u, (s) => l.line(s));
    if (l.single && !l.live.length && !l.vod.length) { l.ok = true; l.x = { a: {}, t: '', sec: 0 }; l.add(b.m3u); }
    if (!l.ok || !(l.live.length || l.vod.length || l.series.length)) throw err(l.ok ? 'empty' : 'not-m3u'); return l.end();
  })();
  store.clear(); store.set(key, { at: Date.now(), p }); p.catch(() => { if (store.get(key) && store.get(key).p === p) store.delete(key); });
  return p;
}
async function m3u(b, getLines) {
  const l = await playlist(b, getLines);
  switch (b.op) {
    case 'login': return { live: l.live.length, vod: l.vod.length, series: l.series.length, epg: l.epg };
    case 'cats': return l.cats[b.kind];
    case 'live': return l.live;
    case 'series': return { info: {}, seasons: l.seasons(b.id) };
    case 'short': case 'table': return [];
    default: return {};
  }
}
const indexes = new WeakMap();
function indexOf(list) { let x = indexes.get(list); if (!x) { x = new Index(list, (i) => i.t, (i) => i.at); indexes.set(list, x); } return x.build(4000); }
const sorted = new WeakMap();
function order(list, sort) {
  let m = sorted.get(list); if (!m) sorted.set(list, m = {});
  if (!m[sort]) { const c = list.slice(); if (sort === 'name') { const k = new Map(c.map((x) => [x, fold(x.t)])); c.sort((a, b) => (k.get(a) < k.get(b) ? -1 : k.get(a) > k.get(b) ? 1 : 0)); } else if (sort === 'rating') c.sort((a, b) => b.r - a.r); else c.sort((a, b) => b.at - a.at); m[sort] = c; }
  return m[sort];
}

// getJson(url, timeout) για Xtream, getLines(url, κάθεΓραμμή) όταν το b.m3u είναι διεύθυνση λίστας.
export async function xc(b, getJson) {
  if (b.m3u && !['list', 'find', 'warm'].includes(b.op)) return m3u(b, getJson);
  switch (b.op) {
    case 'login': {
      const r = await getJson(xcUrl(b), 20000); const u = r && r.user_info; if (!u) throw err('not-xtream');
      if (u.auth !== undefined && !num(u.auth)) throw err('auth');
      const s = r.server_info || {};
      return { status: str(u.status), exp: num(u.exp_date), max: num(u.max_connections), used: num(u.active_cons), formats: arr(u.allowed_output_formats).map(String), zone: str(s.timezone), nowText: str(s.time_now), nowStamp: num(s.timestamp_now), url: str(s.url), port: str(s.port), https: str(s.https_port), proto: str(s.server_protocol) };
    }
    case 'cats': { const l = await getJson(xcUrl(b, { live: 'get_live_categories', vod: 'get_vod_categories', series: 'get_series_categories' }[b.kind]), 40000); return arr(l).filter((c) => c && c.category_id != null).map((c) => ({ id: String(c.category_id), t: str(c.category_name), cen: 0 })); }
    case 'live': {
      const l = await getJson(xcUrl(b, 'get_live_streams'), 120000); if (!Array.isArray(l)) throw err('reply', 'not a list'); const seen = new Set(); const out = [];
      l.forEach((c) => { if (!c || c.stream_id == null || seen.has(c.stream_id)) return; seen.add(c.stream_id); out.push({ id: String(c.stream_id), n: str(c.name) || '#' + c.stream_id, num: num(c.num), cmd: String(c.stream_id), logo: str(c.stream_icon), g: String(c.category_id == null ? '' : c.category_id), a: num(c.tv_archive) ? (num(c.tv_archive_duration) || 1) * 24 : 0, x: str(c.epg_channel_id), cen: num(c.is_adult) ? 1 : 0, hd: 0, tmp: 1 }); });
      return out;
    }
    case 'list': {
      if (b.search) { const o = b.only ? new Set(b.only) : null; const r = (await indexOf(await whole(b, b.kind, getJson))).find(b.search, 120, (x) => (b.cat && b.cat !== '*' ? x.cat === b.cat : !o || o.has(x.cat) || !x.cat)); return { total: r.items.length, per: 120, items: b.p > 1 ? [] : r.items }; }
      let l = order(await whole(b, b.kind, getJson), b.sort || 'added'); const only = b.only ? new Set(b.only) : null;
      if (b.cat && b.cat !== '*') l = l.filter((x) => x.cat === b.cat); else if (only) l = l.filter((x) => only.has(x.cat) || !x.cat);
      const per = b.per || 60; return { total: l.length, per, items: l.slice((b.p - 1) * per, b.p * per) };
    }
    case 'warm': { const a = await whole(b, 'vod', getJson).catch(() => []); await indexOf(a); const s = await whole(b, 'series', getJson).catch(() => []); await indexOf(s); return { vod: a.length, series: s.length }; }
    case 'find': { const out = {}; for (const k of ['vod', 'series']) { const o = b.only && b.only[k] ? new Set(b.only[k]) : null; try { out[k] = (await indexOf(await whole(b, k, getJson))).find(b.q, b.limit || 40, (x) => !o || o.has(x.cat) || !x.cat); } catch (e) { out[k] = { total: 0, items: [] }; } } return out; }
    case 'vod': { const V = (x) => (Array.isArray(x) ? x[0] : x) || {}; const r = await getJson(xcUrl(b, 'get_vod_info', { vod_id: b.id }), 25000); const i = (r && r.info) || {}; const d = (r && r.movie_data) || {}; return { d: str(i.plot || i.description), dir: str(i.director), act: str(i.cast || i.actors), g: str(i.genre), y: year(i), dur: Math.round(num(i.duration_secs) / 60), r: num(i.rating), img: str(i.movie_image || i.cover_big), cmd: str(d.container_extension), q: V(i.video).width ? [num(V(i.video).width), num(V(i.video).height), str(V(i.video).codec_name), str(V(i.audio).codec_name), num(V(i.audio).channels)] : 0 }; }
    case 'series': {
      const r = await getJson(xcUrl(b, 'get_series_info', { series_id: b.id }), 40000); const i = (r && r.info) || {}; const ss = {}; arr(r && r.seasons).forEach((s) => { if (s) ss[num(s.season_number)] = s; });
      const by = {}; const e = (r && r.episodes) || {};
      (Array.isArray(e) ? e : Object.keys(e).map((k) => arr(e[k]).map((x) => Object.assign({ season: k }, x)))).forEach((g, n) => arr(g).forEach((x) => { if (!x || x.id == null) return; const s = x.season === undefined ? n + 1 : num(x.season); (by[s] = by[s] || []).push({ n: num(x.episode_num), t: str(x.title), id: String(x.id), ext: str(x.container_extension) || 'mp4', dur: num(x.info && x.info.duration_secs) }); }));
      return { info: { d: str(i.plot), dir: str(i.director), act: str(i.cast), g: str(i.genre), y: year(i), r: num(i.rating) }, seasons: Object.keys(by).map(Number).map((s) => ({ s, n: ss[s] ? str(ss[s].name) : '', eps: by[s].sort((a, c) => a.n - c.n) })) };
    }
    case 'short': { const r = await getJson(xcUrl(b, 'get_short_epg', { stream_id: b.id, limit: b.limit || 12 }), 20000); return arr(r && r.epg_listings).map(program).filter(Boolean); }
    case 'table': { const r = await getJson(xcUrl(b, 'get_simple_data_table', { stream_id: b.id }), 30000); return arr(r && r.epg_listings).map(program).filter(Boolean); }
    default: throw err('bad-request');
  }
}
export function parseXtream(raw) {
  let s = String(raw || '').trim(); if (!s) return null; const typed = /^https?:\/\//i.test(s); if (!typed) s = 'http://' + s;
  let u; try { u = new URL(s); } catch (e) { return null; } if (!u.hostname) return null;
  const path = u.pathname.replace(/\/(get|player_api|xmltv|panel_api|portal)\.php.*$/i, '').replace(/\/(c|live|movie|series)?\/*$/i, '').replace(/\/+$/, '');
  return { base: u.origin + path, typed, user: u.searchParams.get('username') || '', pass: u.searchParams.get('password') || '' };
}
