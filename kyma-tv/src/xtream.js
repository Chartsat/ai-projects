// Σύνδεση με Host, Username και Password. Δίνει στην εφαρμογή τις ίδιες λειτουργίες με το Stalker.
import { Pool, now, pad } from './util.js';
import { PortalError } from './stalker.js';
import { xc, parseXtream, forget } from './shared/xc.js';
import { nameKeys } from './shared/match.js';

const SAY = {
  auth: 'Ο διακομιστής δεν δέχτηκε το Username ή το Password. Έλεγξε κεφαλαία, μικρά και κενά.',
  'not-xtream': 'Σε αυτή τη διεύθυνση δεν απαντά διακομιστής με Username και Password. Έλεγξε το Host και τη θύρα, π.χ. http://διεύθυνση:8080',
  network: 'Δεν βρέθηκε ο διακομιστής. Έλεγξε το Host και τη σύνδεση της τηλεόρασης στο internet.',
  timeout: 'Ο διακομιστής άργησε να απαντήσει. Δοκίμασε ξανά σε λίγο.', reply: 'Ο διακομιστής έστειλε απάντηση που δεν διαβάζεται. Δοκίμασε ξανά σε λίγο.',
};
const wrap = (e) => (e instanceof PortalError || !SAY[e.kind] ? e : new PortalError(e.kind, SAY[e.kind]));
function pageJson(url, timeout) {
  return new Promise((res, rej) => {
    const bad = (k) => { const e = new Error(k); e.kind = k; rej(e); }; const x = new XMLHttpRequest(); x.open('GET', url, true); x.timeout = timeout || 20000;
    x.onload = () => { if (x.status === 401 || x.status === 403) return bad('auth'); let j; try { j = JSON.parse(x.responseText); } catch (e) { return bad('not-xtream'); } return res(j); }; x.onerror = () => bad('network'); x.ontimeout = () => bad('timeout'); x.send();
  });
}
let noService = false; // η υπηρεσία δεν ξεκίνησε: όλα γίνονται από τη σελίδα

export class Xtream {
  constructor(conf, call, opt = {}) { this.conf = { ...conf }; this.call = call; this.insecure = opt.insecure; this.account = {}; this.pool = new Pool(5); this.playing = false; this.token = ''; this.kind = 'xtream'; this.byTime = true; this.fmt = conf.fmt || ''; this.formats = conf.formats || []; this.tables = new Map(); }
  get base() { return this.conf.endpoint; }
  async raw(op, o = {}, base) {
    const b = { base: base || this.conf.endpoint, user: this.conf.login, pass: this.conf.password, op, ua: navigator.userAgent, insecure: this.insecure, ...o };
    if (!noService) { try { return (await this.call('/xc', b, 160000)).r; } catch (e) { if (e.kind !== 'service') throw e; noService = true; } }
    return xc(b, pageJson);
  }
  ask(op, o, front) { return this.pool.add(() => this.raw(op, o), front).catch((e) => { throw wrap(e); }); }
  async connect(step = () => {}) {
    noService = false; const u = parseXtream(this.conf.url); if (!u) throw new PortalError('bad-url', 'Η διεύθυνση στο Host δεν είναι σωστή.');
    const list = [u.base]; const other = u.base.replace(/^http(s?):/, (m, s) => (s ? 'http:' : 'https:')); if (!u.typed || this.conf.endpoint === other) list.push(other); if (this.conf.endpoint && list.includes(this.conf.endpoint)) list.sort((a) => (a === this.conf.endpoint ? -1 : 1));
    let best = null;
    for (let i = 0; i < list.length; i++) {
      step({ at: i + 1, of: list.length, url: list[i] });
      try {
        const r = await this.raw('login', {}, list[i]); this.conf.endpoint = list[i]; this.adopt(r); return this.conf;
      } catch (e) { if (e instanceof PortalError || ['auth', 'tls'].includes(e.kind)) throw wrap(e); if (!best || best.kind === 'network') best = e; }
    }
    throw wrap(best);
  }
  adopt(r) {
    const end = r.exp ? new Date(r.exp * 1000) : null; const day = end ? end.getDate() + '/' + (end.getMonth() + 1) + '/' + end.getFullYear() : '';
    if (/expired/i.test(r.status) || (end && r.exp < now())) throw new PortalError('blocked', 'Η συνδρομή έληξε' + (day ? ' στις ' + day : '') + '. Ανανέωσέ την στον πάροχο.');
    if (/banned|disabled/i.test(r.status)) throw new PortalError('blocked', 'Ο πάροχος έχει απενεργοποιήσει αυτόν τον λογαριασμό.');
    this.single = r.max === 1; this.account = { end: day || 'Χωρίς λήξη', cons: r.max ? r.max + ' ταυτόχρον' + (r.max === 1 ? 'η σύνδεση' : 'ες συνδέσεις') : '' };
    this.formats = r.formats.filter((f) => f === 'ts' || f === 'm3u8'); this.conf.formats = this.formats; this.zone = r.zone;
    const t = Date.parse(r.nowText.replace(' ', 'T') + 'Z') / 1000; this.offset = r.nowStamp && t ? Math.round((t - r.nowStamp) / 900) * 900 : 0;
    // Ο ίδιος ο διακομιστής λέει αν οι ροές βγαίνουν από άλλη διεύθυνση. Κρατιέται ως εναλλακτική.
    this.alt = ''; if (r.url) { const https = r.proto === 'https'; const port = https ? r.https || '443' : r.port || '80'; const host = r.url.replace(/^https?:\/\//, '').replace(/[:/].*$/, ''); const a = (https ? 'https://' : 'http://') + host + ((https && port === '443') || (!https && port === '80') ? '' : ':' + port); if (a !== this.conf.endpoint) this.alt = a; }
  }
  stop() { this.pool.clear(); } watch() {}
  logo(l) { return this.art(l); } art(l) { if (!l) return ''; if (/^(https?:|data:)/.test(l)) return l; try { return new URL(l, this.base + '/').href; } catch (e) { return ''; } }

  genres() { return this.ask('cats', { kind: 'live' }); }
  channels() { return this.ask('live'); }
  cats(type) { return this.ask('cats', { kind: type }); }
  item(type, x) { return { o: '', dir: '', act: '', dur: 0, eps: [], hd: 0, ser: 0, ...x, type, img: this.art(x.img) }; }
  async list(type, { cat = '*', p = 1, search = '', sort = 'added', only } = {}) { const r = await this.ask('list', { kind: type, cat, p, search, sort, only }, true); return { ...r, items: r.items.map((x) => this.item(type, x)) }; }
  warm() { return this.ask('warm'); }
  async find(q, only) { const r = await this.ask('find', { q, only, limit: 60 }, true); return { vod: r.vod.items.map((x) => this.item('vod', x)), series: r.series.items.map((x) => this.item('series', x)) }; }
  free() { forget(); this.tables.clear(); if (!noService) this.call('/free', {}, 3000).catch(() => {}); }
  // Η λίστα ταινιών δεν έχει περιγραφές: έρχονται μία μία όταν χρειαστούν.
  async details(it) { if (it.ser || it.full) return it;  const r = await this.ask('vod', { id: it.id }, true); Object.keys(r).forEach((k) => { if (r[k] && (k !== 'img' || !it.img)) it[k] = k === 'img' ? this.art(r[k]) : r[k]; }); it.full = 1; return it; }
  async seasons(it) {
    const r = await this.ask('series', { id: it.id }, true); Object.keys(r.info).forEach((k) => { if (r.info[k] && !it[k]) it[k] = r.info[k]; });
    const clean = (t, n) => { const x = t.replace(/^.*?S\d+\s*E\d+\s*[-–:.]*\s*/i, '').trim() || (/S\d+\s*E\d+/i.test(t) ? '' : t); return x && !/^(episode|επεισόδιο)?\s*\d+$/i.test(x) && x !== it.t ? x : 'Επεισόδιο ' + n; };
    return r.seasons.map((s) => ({ s: s.s, n: !s.n || /^(season|σεζόν|stagione|staffel)\s*\d+$/i.test(s.n) ? (s.s ? 'Σεζόν ' + s.s : 'Έξτρα') : s.n, eps: s.eps.map((e, i) => ({ n: e.n || i + 1, t: clean(e.t, e.n || i + 1), cmd: e.id + '.' + e.ext, series: '', dur: e.dur })) })).sort((a, b) => (a.s || 999) - (b.s || 999));
  }
  async episodes(season) { return season.eps; }

  get cred() { return encodeURIComponent(this.conf.login) + '/' + encodeURIComponent(this.conf.password) + '/'; }
  // Ποια μορφή δοκιμάζεται πρώτη: ό,τι έπαιξε την προηγούμενη φορά, αλλιώς HLS αν το προσφέρει ο πάροχος.
  order(pref) { const a = pref && pref !== 'auto' ? pref : this.fmt || (this.formats.includes('m3u8') ? 'm3u8' : 'ts'); return [a, a === 'ts' ? 'm3u8' : 'ts']; }
  from(attempt) { return attempt > 1 && this.alt ? this.alt : this.base; }
  async liveLink(ch, attempt, pref) { const f = this.order(pref)[attempt % 2]; this.last = f; return this.from(attempt) + '/live/' + this.cred + ch.cmd + '.' + f; }
  worked() { if (this.last && this.fmt !== this.last) { this.fmt = this.last; this.conf.fmt = this.last; return true; } return false; }
  stamp(sec) {
    try { const p = {}; new Intl.DateTimeFormat('en-GB', { timeZone: this.zone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date(sec * 1000)).forEach((x) => { p[x.type] = x.value; }); if (this.zone) return `${p.year}-${p.month}-${p.day}:${p.hour}-${p.minute}`; } catch (e) { /* άγνωστη ζώνη */ }
    const d = new Date((sec + (this.offset || 0)) * 1000); return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}:${pad(d.getUTCHours())}-${pad(d.getUTCMinutes())}`;
  }
  async archiveLink(p, attempt = 0) { const ext = attempt % 2 ? 'm3u8' : 'ts'; return this.from(attempt) + '/timeshift/' + this.cred + Math.ceil((p.e - p.s) / 60 + 2) + '/' + this.stamp(p.s) + '/' + lib_ch(p) + '.' + ext; }
  async vodLink(it, ep, attempt = 0) { return this.from(attempt) + (ep ? '/series/' + this.cred + ep.cmd : '/movie/' + this.cred + it.id + '.' + (it.cmd || 'mp4')); }
  streamHeaders(url, ua) { return { ua: ua || undefined }; }

  /* ---- πρόγραμμα ---- */
  async epgBulk(hours, want, chans) {
    if (noService) return {};
    const r = await this.call('/xmltv', { url: this.base + '/xmltv.php?username=' + encodeURIComponent(this.conf.login) + '&password=' + encodeURIComponent(this.conf.password), want: chans.map((c) => ({ id: c.id, x: c.x || '', n: c.x ? [] : nameKeys(c.n) })), from: now() - (chans.length > 1500 ? 2 : 48) * 3600, to: now() + hours * 3600, insecure: this.insecure, ua: navigator.userAgent, split: 1 }, 260000);
    return r;
  }
  epgShort(ch, size = 12) { return this.ask('short', { id: ch, limit: size }); }
  epgDay(ch) { let t = this.tables.get(ch); if (!t || now() - t.at > 900) { t = { at: now(), p: this.ask('table', { id: ch }) }; this.tables.set(ch, t); t.p.catch(() => this.tables.delete(ch)); return t.p; } return t.p.then(() => []); }
}
const lib_ch = (p) => p.ch;
