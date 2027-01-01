// Το πρωτόκολλο Stalker/Ministra: σύνδεση, λίστες, σύνδεσμοι αναπαραγωγής, πρόγραμμα.
import { Pool, now } from './util.js';
import { slimProgram, slimChannels } from './shared/slim.js';

export class PortalError extends Error { constructor(kind, message) { super(message); this.kind = kind; } }
const TEXT = {
  service: 'Η υπηρεσία της εφαρμογής δεν ξεκίνησε στην τηλεόραση. Κλείσε την τηλεόραση από την πρίζα για 10 δευτερόλεπτα και άνοιξε ξανά το Kyma TV.',
  timeout: 'Το portal άργησε να απαντήσει. Δοκίμασε ξανά σε λίγο.',
  network: 'Δεν βρέθηκε το portal. Έλεγξε τη διεύθυνση και τη σύνδεση της τηλεόρασης στο internet.',
  tls: 'Το πιστοποιητικό ασφαλείας του portal δεν είναι έγκυρο. Μπορείς να το επιτρέψεις από τις Ρυθμίσεις.',
  'bad-url': 'Η διεύθυνση του portal δεν είναι σωστή.',
  'not-portal': 'Σε αυτή τη διεύθυνση δεν απαντά Stalker portal. Συνήθως μοιάζει με http://διεύθυνση:θύρα/c/',
  auth: 'Το portal δεν δέχτηκε τη διεύθυνση MAC. Έλεγξε ότι την έγραψες σωστά και ότι η συνδρομή είναι ενεργή.',
  login: 'Το portal ζητά όνομα χρήστη και κωδικό. Συμπλήρωσέ τα στα «Περισσότερα στοιχεία».',
};
export function explain(e) { return e instanceof PortalError ? e.message : TEXT[e && e.kind] || TEXT[e && e.message] || 'Κάτι πήγε στραβά: ' + (e && e.message || e); }
const DENIED = /^\s*(authorization failed|access denied|unauthorized request)/i;
const on = (v) => v === true || v === 1 || v === '1';
const strip = (s) => String(s || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
const tz = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Athens'; } catch (e) { return 'Europe/Athens'; } };

export function fixMac(s) {
  const x = String(s || '').toUpperCase().replace(/[^0-9A-F]/g, '').slice(0, 12);
  return x.length === 12 ? x.match(/../g).join(':') : null;
}
export function candidates(raw) {
  let s = String(raw || '').trim();
  if (!s) return [];
  if (!/^https?:\/\//i.test(s)) s = 'http://' + s;
  let u; try { u = new URL(s); } catch (e) { return []; }
  const root = u.origin.replace('://', '://' + (u.username ? u.username + ':' + u.password + '@' : ''));
  const path = u.pathname.replace(/index\.html?$/, '').replace(/\/+$/, '');
  const out = [];
  if (/\.php$/.test(path)) out.push(root + path);
  const base = root + path.replace(/\/(server\/load|portal)\.php$/, '').replace(/\/c$/, '');
  if (/stalker_portal/.test(base)) out.push(base + '/server/load.php', base + '/portal.php');
  else out.push(base + '/portal.php', base + '/server/load.php', base + '/stalker_portal/server/load.php', base + '/c/portal.php');
  return out.filter((x, i) => out.indexOf(x) === i);
}

const MAG = {
  ver: 'ImageDescription: 0.2.18-r23-250; ImageDate: Wed Aug 29 10:49:53 EEST 2018; PORTAL version: 5.6.9; API Version: JS API version: 343; STB API version: 146; Player Engine version: 0x58c',
  stb_type: 'MAG250', hw_version: '1.7-BD-00', image_version: '218', client_type: 'STB', num_banks: '2', video_out: 'hdmi', hd: '1',
};

export class Stalker {
  constructor(conf, call, opt = {}) {
    this.conf = { ...conf }; this.call = call; this.insecure = opt.insecure; this.token = ''; this.account = {};
    this.pool = new Pool(4); this.timer = null; this.playing = false; this.renewing = null;
  }

  async raw(params, o = {}) {
    const c = this.conf;
    const r = await this.call('/portal', {
      endpoint: o.endpoint || c.endpoint, mac: c.mac, token: o.noToken ? '' : this.token, sn: c.sn || undefined, tz: tz(), insecure: this.insecure,
      params, timeout: o.timeout || 20000, slim: o.slim, want: o.want, split: o.slim === 'epg' ? 1 : undefined,
    }, (o.timeout || 20000) + 4000);
    return r;
  }
  denied(r) {
    if (r.status === 401 || r.status === 403) return true;
    if (r.text !== undefined) return DENIED.test(r.text) || (r.status === 200 && r.text === '' && !!this.token);
    const js = r.data && r.data.js; const m = js && !Array.isArray(js) && typeof js === 'object' && (js.error || js.msg);
    return typeof m === 'string' && /^(authorization failed|access denied|unauthorized|invalid token|auth failed)/i.test(m.trim());
  }
  async request(params, o = {}) {
    return this.pool.add(async () => {
      let r = await this.raw(params, o);
      if (this.denied(r) && !o.once) {
        await this.renew();
        r = await this.raw(params, o);
      }
      if (this.denied(r)) throw new PortalError('auth', TEXT.auth);
      if (r.data === undefined) throw new PortalError('reply', r.status >= 400 ? 'Το portal απάντησε με σφάλμα ' + r.status + '.' : 'Το portal έστειλε απάντηση που δεν διαβάζεται.');
      return r.data.js;
    }, o.front);
  }
  renew() {
    if (!this.renewing) this.renewing = this.authorize(this.conf.endpoint).finally(() => { this.renewing = null; });
    return this.renewing;
  }

  async handshake(endpoint) {
    let r = await this.raw({ type: 'stb', action: 'handshake', token: this.token || '' }, { endpoint, noToken: true, timeout: 15000 });
    let js = r.data && r.data.js;
    if (!(js && js.token) && (r.status === 404 || (js && typeof js === 'object'))) {
      const r2 = await this.raw({ type: 'stb', action: 'handshake', token: '', prehash: true }, { endpoint, noToken: true, timeout: 15000 });
      if (r2.data && r2.data.js && r2.data.js.token) { r = r2; js = r2.data.js; }
    }
    return { js: js && js.token ? js : null, r };
  }
  async authorize(endpoint) {
    const { js, r } = await this.handshake(endpoint);
    if (!js) {
      // Μερικά panel δεν έχουν handshake και απαντούν μόνο με τη MAC.
      const g = await this.raw({ type: 'itv', action: 'get_genres' }, { endpoint, noToken: true, timeout: 15000 });
      const l = g.data && g.data.js;
      if (Array.isArray(l) || (l && Array.isArray(l.data))) { this.token = ''; return { simple: true }; }
      const e = new PortalError(this.denied(r) || this.denied(g) ? 'auth' : 'not-portal', TEXT[this.denied(r) || this.denied(g) ? 'auth' : 'not-portal']);
      e.moved = r.url; throw e;
    }
    this.token = js.token;
    let p = await this.profile(endpoint, js, false);
    if (p && Number(p.status) === 2) {
      if (!this.conf.login) throw new PortalError('login', TEXT.login);
      const a = await this.raw({ type: 'stb', action: 'do_auth', login: this.conf.login, password: this.conf.password || '', device_id: this.conf.dev1 || '', device_id2: this.conf.dev2 || '' }, { endpoint });
      if (!(a.data && a.data.js === true)) throw new PortalError('login', 'Το portal δεν δέχτηκε το όνομα χρήστη ή τον κωδικό.');
      p = await this.profile(endpoint, js, true);
    }
    const why = p && strip([p.msg, p.block_msg].filter((x) => typeof x === 'string').join(' '));
    if (p && Number(p.status) === 1) throw new PortalError('blocked', why ? 'Το portal απάντησε: ' + why : TEXT.auth);
    this.every = Math.min(600, Math.max(30, Number(p && p.watchdog_timeout) || 120));
    return { simple: false };
  }
  async profile(endpoint, hs, second) {
    const c = this.conf; const random = hs.random || '';
    const r = await this.raw({
      type: 'stb', action: 'get_profile', ...MAG, sn: c.sn || undefined, device_id: c.dev1 || undefined, device_id2: c.dev2 || undefined,
      not_valid_token: on(hs.not_valid) ? '1' : '0', auth_second_step: second ? '1' : '0', timestamp: Math.floor(now()), api_signature: '262',
      metrics: JSON.stringify({ mac: c.mac, sn: c.sn || '', model: 'MAG250', type: 'STB', uid: c.dev1 || '', random }),
    }, { endpoint });
    return r.data && r.data.js && typeof r.data.js === 'object' ? r.data.js : null;
  }
  // Δοκιμάζει τις γνωστές θέσεις του API και κρατά αυτή που απαντά σωστά.
  async connect(step = () => {}) {
    const list = this.conf.endpoint ? [this.conf.endpoint] : [];
    candidates(this.conf.url).forEach((x) => { if (!list.includes(x)) list.push(x); });
    if (!list.length) throw new PortalError('bad-url', TEXT['bad-url']);
    let best = null; let learned = false;
    for (let i = 0; i < list.length; i++) {
      step({ at: i + 1, of: list.length, url: list[i] });
      try {
        await this.authorize(list[i]);
        this.conf.endpoint = list[i];
        this.info().catch(() => {});
        this.watch(true);
        return this.conf;
      } catch (e) {
        if (['blocked', 'login', 'service', 'tls'].includes(e.kind)) throw e;
        if (!best || (best.kind !== 'auth' && e.kind === 'auth') || best.kind === 'not-portal') best = e;
        if (e.moved && !learned) {
          try { if (new URL(e.moved).origin !== new URL(list[i]).origin) { learned = true; candidates(new URL(e.moved).origin).forEach((x) => { if (!list.includes(x)) list.push(x); }); } } catch (x) { /* άκυρη διεύθυνση */ }
        }
        if (e.kind === 'network' && !learned) break;
      }
    }
    throw best;
  }
  async info() {
    const js = await this.request({ type: 'account_info', action: 'get_main_info' }, { once: true });
    if (js && typeof js === 'object') this.account = { end: strip(js.end_date || js.phone || ''), plan: strip(js.tariff_plan || ''), name: strip(js.fname || '') };
    return this.account;
  }
  watch(init) {
    clearTimeout(this.timer);
    const ping = (first) => this.raw({ type: 'watchdog', action: 'get_events', init: first ? '1' : '0', cur_play_type: this.playing ? '1' : '0', event_active_id: '0' }, { timeout: 12000 }).catch(() => {});
    if (init) ping(true);
    const loop = () => { this.timer = setTimeout(() => { ping(false); loop(); }, (this.every || 120) * 1000); };
    loop();
  }
  stop() { clearTimeout(this.timer); this.pool.clear(); }

  get base() { return this.conf.endpoint.replace(/(server\/load|portal)\.php.*$/, '').replace(/\/c\/$/, '/'); }
  logo(l) { if (!l) return ''; if (/^(https?:|data:)/.test(l)) return l; if (l[0] === '/') return new URL(this.base).origin + l; return this.base + 'misc/logos/320/' + l; }
  art(l) { if (!l || typeof l !== 'string') return ''; if (/^(https?:|data:)/.test(l)) return l; try { return new URL(l, this.base).href; } catch (e) { return ''; } }

  /* ---- κανάλια ---- */
  async genres() {
    const js = await this.request({ type: 'itv', action: 'get_genres' });
    return cats(js);
  }
  async channels() {
    const js = await this.request({ type: 'itv', action: 'get_all_channels' }, { slim: 'channels', timeout: 90000 });
    if (Array.isArray(js) && js.length) return js;
    return this.channelsPaged('*');
  }
  async channelsPaged(genre, progress) {
    const get = (p) => this.call('/portal', { endpoint: this.conf.endpoint, mac: this.conf.mac, token: this.token, sn: this.conf.sn, tz: tz(), insecure: this.insecure, params: { type: 'itv', action: 'get_ordered_list', genre, force_ch_link_check: '', fav: '0', sortby: 'number', hd: '0', p } }, 30000);
    const first = await get(1); const js = first.data && first.data.js;
    if (!js || !Array.isArray(js.data)) return [];
    const per = Number(js.max_page_items) || js.data.length || 14; const pages = Math.min(2200, Math.ceil((Number(js.total_items) || 0) / per));
    const rows = [js.data]; const jobs = [];
    for (let p = 2; p <= pages; p++) jobs.push(this.pool.add(() => get(p).then((r) => { rows[p - 1] = (r.data && r.data.js && r.data.js.data) || []; if (progress) progress(p / pages); }, () => { rows[p - 1] = []; })));
    await Promise.all(jobs);
    return slimChannels([].concat(...rows.filter(Boolean)));
  }

  /* ---- ταινίες και σειρές ---- */
  async cats(type) { return cats(await this.request({ type, action: 'get_categories' })); }
  async list(type, { cat = '*', p = 1, search = '', sort = 'added' } = {}) {
    const js = await this.request({ type, action: 'get_ordered_list', category: cat, genre: '*', sortby: sort, p, search: search || undefined, hd: 0, fav: 0, not_ended: 0, movie_id: 0, season_id: 0, episode_id: 0 }, { front: true });
    const rows = js && Array.isArray(js.data) ? js.data : Array.isArray(js) ? js : [];
    return { total: Number(js && js.total_items) || rows.length, per: Number(js && js.max_page_items) || 14, items: rows.filter((r) => r && r.id != null).map((r) => this.item(type, r)) };
  }
  item(type, r) {
    const eps = Array.isArray(r.series) ? r.series : [];
    return {
      id: String(r.id), type, t: strip(r.name || r.o_name || 'Χωρίς τίτλο'), o: strip(r.o_name), y: (String(r.year || '').match(/\d{4}/) || [''])[0], img: this.art(r.screenshot_uri || r.cover || r.pic || ''),
      r: Number(r.rating_imdb || r.rating_kinopoisk) || 0, d: strip(r.description), dir: strip(r.director), act: strip(r.actors), g: strip(r.genres_str), dur: Number(r.time) || 0,
      cmd: r.cmd || '', eps, ser: type === 'series' || eps.length > 0 || on(r.is_series) || on(r.series) ? 1 : 0, cat: String(r.category_id || ''), hd: on(r.hd) ? 1 : 0,
    };
  }
  async pages(params) {
    const all = []; const seen = new Set();
    for (let p = 1; p < 200; p++) {
      const js = await this.request({ action: 'get_ordered_list', ...params, p }, { front: true });
      const rows = js && Array.isArray(js.data) ? js.data : Array.isArray(js) ? js : [];
      const fresh = rows.filter((r) => r && !seen.has(String(r.id)));
      fresh.forEach((r) => seen.add(String(r.id))); all.push(...fresh);
      if (!fresh.length || all.length >= (Number(js && js.total_items) || 0)) break;
    }
    return all;
  }
  // Επιστρέφει [{ n: 'Σεζόν 1', eps: [{ n, t, cmd, series } | lazy] }]
  async seasons(it) {
    const numOf = (s, i) => Number((String(s).match(/\d+/) || [])[0]) || i + 1;
    if (it.eps && it.eps.length) return [{ n: 'Επεισόδια', s: 1, eps: it.eps.map((e) => ({ n: Number(e) || 0, t: 'Επεισόδιο ' + e, cmd: it.cmd, series: e })) }];
    const type = it.type === 'series' ? 'series' : 'vod';
    const rows = await this.pages({ type, movie_id: type === 'series' ? it.id.split(':')[0] : it.id, season_id: 0, episode_id: 0, category: it.cat || undefined });
    const out = [];
    rows.forEach((r, i) => {
      const s = Number(r.season_number) || numOf(r.name || r.id, i); const n = strip(r.name) || 'Σεζόν ' + s;
      if (Array.isArray(r.series) && r.series.length) out.push({ n: /^season\s*\d+$/i.test(n) ? 'Σεζόν ' + s : n, s, img: this.art(r.screenshot_uri || ''), eps: r.series.map(Number).sort((a, b) => a - b).map((e) => ({ n: e, t: 'Επεισόδιο ' + e, cmd: r.cmd, series: e })) });
      else if (on(r.is_season)) out.push({ n: /^season\s*\d+$/i.test(n) ? 'Σεζόν ' + s : n, s, lazy: { movie_id: r.video_id || it.id, season_id: r.id }, eps: null });
      else if (r.cmd) out.push({ n, s, eps: [{ n: 1, t: n, cmd: r.cmd, series: '' }] });
    });
    return out.sort((a, b) => (a.s || 999) - (b.s || 999));
  }
  async episodes(season) {
    if (season.eps) return season.eps;
    const rows = await this.pages({ type: 'vod', ...season.lazy, episode_id: 0 });
    season.eps = rows.map((r, i) => ({ n: Number(r.series_number) || i + 1, t: strip(r.name) || 'Επεισόδιο ' + (i + 1), cmd: r.cmd || '', series: '', lazy: r.cmd ? null : { ...season.lazy, episode_id: r.id } })).sort((a, b) => a.n - b.n);
    return season.eps;
  }
  async fileCmd(ids) {
    const rows = await this.pages({ type: 'vod', season_id: 0, episode_id: 0, ...ids });
    const f = rows.find((r) => r.cmd && !/subtitle/i.test(r.content_type || '')) || rows.find((r) => on(r.is_file));
    if (!f) throw new PortalError('no-file', 'Το portal δεν έχει αρχείο γι’ αυτό το βίντεο.');
    return f.cmd && !(f.protocol === 'custom' && /^https?:/.test(f.cmd)) ? f.cmd : '/media/file_' + f.id + '.mpg';
  }

  /* ---- σύνδεσμοι ---- */
  clean(cmd) {
    let c = String(cmd || '').trim().replace(/^(ffmpeg|ffrt\d*|auto|mp4|mpegts|solution|extBrowser)\s+/i, '').trim().split(/\s+/)[0] || '';
    if (c.startsWith('?') || c.startsWith('/')) { try { c = new URL(c, this.base).href; } catch (e) { return ''; } }
    return c;
  }
  playable(u) { return /^(https?|rtsp|rtmp|udp|rtp):\/\//i.test(u) && !/^https?:\/\/(localhost|127\.|0\.0\.0\.0|\[::)/i.test(u); }
  async link(type, cmd, series = '') {
    const js = await this.request({ type, action: 'create_link', cmd, series, forced_storage: '0', disable_ad: '0', download: '0', force_ch_link_check: '0' }, { front: true });
    if (js && typeof js === 'object' && js.error && !js.cmd) {
      const m = { limit: 'Έχεις φτάσει το όριο ταυτόχρονων συνδέσεων της συνδρομής.', nothing_to_play: 'Το portal δεν έχει ροή γι’ αυτό το κανάλι τώρα.', link_fault: 'Το portal δεν μπόρεσε να δώσει σύνδεσμο.', access_denied: 'Η συνδρομή δεν περιλαμβάνει αυτό το περιεχόμενο.' };
      throw new PortalError('link', m[js.error] || 'Το portal δεν έδωσε σύνδεσμο (' + js.error + ').');
    }
    let u = this.clean(js && js.cmd);
    // Κάποια portal γράφουν localhost εννοώντας τον εαυτό τους.
    if (/^https?:/i.test(u) && !this.playable(u)) { const x = new URL(u); x.hostname = new URL(this.base).hostname; u = x.href; } else if (!this.playable(u)) throw new PortalError('link', 'Το portal δεν έδωσε σύνδεσμο που να παίζει.');
    return u;
  }
  // Οι δοκιμές για ένα κανάλι, με τη σειρά που έχει νόημα για το συγκεκριμένο portal.
  async liveLink(ch, attempt) {
    const direct = this.clean(ch.cmd); const canDirect = !ch.tmp && this.playable(direct);
    if (canDirect && attempt % 2 === 0) return direct;
    try { return await this.link('itv', ch.cmd); } catch (e) { if (this.playable(direct)) return direct; throw e; }
  }
  archiveLink(p) { return this.link('tv_archive', 'auto /media/' + p.id + '.mpg'); }
  async vodLink(it, ep) {
    if (ep) {
      let cmd = ep.cmd; if (!cmd && ep.lazy) cmd = await this.fileCmd(ep.lazy);
      return this.link('vod', cmd, ep.series === undefined ? '' : ep.series);
    }
    return this.link('vod', it.cmd || await this.fileCmd({ movie_id: it.id }));
  }
  streamHeaders(url, ua) {
    const h = { ua: ua || undefined };
    try { if (new URL(url).hostname === new URL(this.base).hostname) h.cookie = 'mac=' + encodeURIComponent(this.conf.mac) + '; stb_lang=en; timezone=' + encodeURIComponent(tz()); } catch (e) { /* όχι http */ }
    return h;
  }

  /* ---- πρόγραμμα ---- */
  epgBulk(hours, want) { return this.request({ type: 'itv', action: 'get_epg_info', period: hours }, { slim: 'epg', want, timeout: 120000 }); }
  async epgShort(ch, size = 12) {
    const js = await this.request({ type: 'itv', action: 'get_short_epg', ch_id: ch, size });
    const rows = Array.isArray(js) ? js : js && Array.isArray(js.data) ? js.data : [];
    return rows.map(slimProgram).filter(Boolean);
  }
  async epgDay(ch, date) {
    const out = [];
    for (let p = 1; p < 15; p++) {
      const js = await this.request({ type: 'epg', action: 'get_simple_data_table', ch_id: ch, date, p });
      const rows = js && Array.isArray(js.data) ? js.data : [];
      out.push(...rows.map(slimProgram).filter(Boolean));
      if (!rows.length || out.length >= (Number(js.total_items) || 0)) break;
    }
    return out;
  }
}
function cats(js) {
  const l = Array.isArray(js) ? js : js && Array.isArray(js.data) ? js.data : [];
  return l.filter((c) => c && c.id != null && String(c.id) !== '*').map((c) => ({ id: String(c.id), t: strip(c.title || c.name || c.alias), cen: on(c.censored) ? 1 : 0 }));
}
