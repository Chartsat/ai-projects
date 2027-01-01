// Σύνδεση με Host, Username και Password (Xtream Codes API).
import { Pool, now, pad } from './util.js';
import { SourceError } from './errors.js';
import { xc, parseXtream, forget } from './shared/xc.js';
import { tx, txn, txk } from './i18n.js';
import { nameKeys } from './shared/match.js';

const SAY = {
  auth: txk('The server did not accept the username or password. Check capitals and spaces.'),
  'not-xtream': txk('No server that uses a username and password replied at this address. Check the host and port, e.g. http://address:8080'),
  network: txk('The server was not found. Check the host and the TV’s internet connection.'),
  timeout: txk('The server took too long to reply. Try again in a little while.'), reply: txk('The server sent a reply that cannot be read. Try again in a little while.'),
};
function pageJson(url, timeout) {
  return new Promise((res, rej) => {
    const bad = (k) => { const e = new Error(k); e.kind = k; rej(e); }; const x = new XMLHttpRequest(); x.open('GET', url, true); x.timeout = timeout || 20000;
    x.onload = () => { if (x.status === 401 || x.status === 403) return bad('auth'); let j; try { j = JSON.parse(x.responseText); } catch (e) { return bad('not-xtream'); } return res(j); }; x.onerror = () => bad('network'); x.ontimeout = () => bad('timeout'); x.send();
  });
}
function pageLines(url, onLine) {
  return new Promise((res, rej) => {
    const bad = (k) => { const e = new Error(k); e.kind = k; rej(e); }; const x = new XMLHttpRequest(); x.open('GET', url, true); x.timeout = 240000;
    x.onload = () => { if (x.status >= 400) return bad(x.status === 401 || x.status === 403 ? 'auth' : 'http'); x.responseText.split('\n').forEach(onLine); return res(); }; x.onerror = () => bad('network'); x.ontimeout = () => bad('timeout'); x.send();
  });
}
let noService = false; // η υπηρεσία δεν ξεκίνησε: όλα γίνονται από τη σελίδα

export class Xtream {
  get kind() { return 'xtream'; }
  constructor(conf, call, opt = {}) { this.conf = { ...conf }; this.call = call; this.insecure = opt.insecure; this.account = {}; this.pool = new Pool(5); this.playing = false; this.fmt = conf.fmt || ''; this.formats = conf.formats || []; this.tables = new Map(); }
  get base() { return this.conf.endpoint; }
  async raw(op, o = {}, base) {
    const b = this.body(op, o, base);
    if (!noService) { try { return (await this.call('/xc', b, 160000)).r; } catch (e) { if (e.kind !== 'service') throw e; noService = true; } }
    return xc(b, b.m3u ? pageLines : pageJson);
  }
  body(op, o, base) { return { base: base || this.conf.endpoint, user: this.conf.login, pass: this.conf.password, op, ua: navigator.userAgent, insecure: this.insecure, ...o }; }
  words(e) { return e instanceof SourceError || !SAY[e.kind] ? e : new SourceError(e.kind, tx(SAY[e.kind])); }
  restart() { noService = false; }
  ask(op, o, front) { return this.pool.add(() => this.raw(op, o), front).catch((e) => { throw this.words(e); }); }
  async connect(step = () => {}) {
    this.restart(); const u = parseXtream(this.conf.url); if (!u) throw new SourceError('bad-url', tx('The host address is not valid.'));
    const list = [u.base]; const other = u.base.replace(/^http(s?):/, (m, s) => (s ? 'http:' : 'https:')); if (!u.typed || this.conf.endpoint === other) list.push(other); if (this.conf.endpoint && list.includes(this.conf.endpoint)) list.sort((a) => (a === this.conf.endpoint ? -1 : 1));
    let best = null;
    for (let i = 0; i < list.length; i++) {
      step({ at: i + 1, of: list.length, url: list[i] });
      try {
        const r = await this.raw('login', {}, list[i]); this.conf.endpoint = list[i]; this.adopt(r); return this.conf;
      } catch (e) { if (e instanceof SourceError || ['auth', 'tls'].includes(e.kind)) throw this.words(e); if (!best || best.kind === 'network') best = e; }
    }
    throw this.words(best);
  }
  adopt(r) {
    const end = r.exp ? new Date(r.exp * 1000) : null; const day = end ? end.getDate() + '/' + (end.getMonth() + 1) + '/' + end.getFullYear() : '';
    if (/expired/i.test(r.status) || (end && r.exp < now())) throw new SourceError('blocked', day ? tx('The subscription expired on {day}. Renew it with your provider.', { day }) : tx('The subscription has expired. Renew it with your provider.'));
    if (/banned|disabled/i.test(r.status)) throw new SourceError('blocked', tx('The provider has disabled this account.'));
    this.single = r.max === 1; this.account = { end: day || tx('Never'), cons: r.max ? txn(r.max, '{n} connection at a time', '{n} connections at a time') : '' };
    this.formats = r.formats.filter((f) => f === 'ts' || f === 'm3u8'); this.conf.formats = this.formats; this.zone = r.zone;
    const t = Date.parse(r.nowText.replace(' ', 'T') + 'Z') / 1000; this.offset = r.nowStamp && t ? Math.round((t - r.nowStamp) / 900) * 900 : 0;
    // Ο ίδιος ο διακομιστής λέει αν οι ροές βγαίνουν από άλλη διεύθυνση. Κρατιέται ως εναλλακτική.
    this.alt = ''; if (r.url) { const https = r.proto === 'https'; const port = https ? r.https || '443' : r.port || '80'; const host = r.url.replace(/^https?:\/\//, '').replace(/[:/].*$/, ''); const a = (https ? 'https://' : 'http://') + host + ((https && port === '443') || (!https && port === '80') ? '' : ':' + port); if (a !== this.conf.endpoint) this.alt = a; }
  }
  stop() { this.pool.clear(); } watch() {}
  logo(l) { return this.art(l); } art(l) { if (!l) return ''; if (/^(https?:|data:)/.test(l)) return l; try { return new URL(l, this.base + '/').href; } catch (e) { return ''; } }

  async cats(type) { const l = await this.ask('cats', { kind: type }); l.forEach((c) => { if (!c.t) c.t = tx('No category'); }); return l; }
  genres() { return this.cats('live'); }
  channels() { return this.ask('live'); }
  item(type, x) { return { o: '', dir: '', act: '', dur: 0, eps: [], hd: 0, ser: 0, ...x, t: x.t || tx('Untitled'), type, img: this.art(x.img) }; }
  async list(type, { cat = '*', p = 1, search = '', sort = 'added', only } = {}) { const r = await this.ask('list', { kind: type, cat, p, search, sort, only }, true); return { ...r, items: r.items.map((x) => this.item(type, x)) }; }
  warm() { return this.ask('warm'); }
  async find(q, only) { const r = await this.ask('find', { q, only, limit: 60 }, true); return { vod: r.vod.items.map((x) => this.item('vod', x)), series: r.series.items.map((x) => this.item('series', x)) }; }
  free() { forget(); this.tables.clear(); return noService ? Promise.resolve() : this.call('/free', {}, 3000).catch(() => {}); }
  // Η λίστα ταινιών δεν έχει περιγραφές: έρχονται μία μία όταν χρειαστούν.
  async details(it) { if (it.ser || it.full) return it; const r = await this.ask('vod', { id: it.id }, true); Object.keys(r).forEach((k) => { if (r[k] && (k !== 'img' || !it.img)) it[k] = k === 'img' ? this.art(r[k]) : r[k]; }); it.full = 1; return it; }
  async seasons(it) {
    const r = await this.ask('series', { id: it.id }, true); Object.keys(r.info).forEach((k) => { if (r.info[k] && !it[k]) it[k] = r.info[k]; });
    const clean = (t, n) => { const x = t.replace(/^.*?S\d+\s*E\d+\s*[-–:.]*\s*/i, '').trim() || (/S\d+\s*E\d+/i.test(t) ? '' : t); return x && !/^(episode|επεισόδιο)?\s*\d+$/i.test(x) && x !== it.t ? x : tx('Episode {n}', { n }); };
    return r.seasons.map((s) => ({ s: s.s, n: !s.n || /^(season|σεζόν|stagione|staffel)\s*\d+$/i.test(s.n) ? (s.s ? tx('Season {n}', { n: s.s }) : tx('Extras')) : s.n, eps: s.eps.map((e, i) => ({ n: e.n || i + 1, t: clean(e.t, e.n || i + 1), cmd: e.u || e.id + '.' + e.ext, series: '', dur: e.dur })) })).sort((a, b) => (a.s || 999) - (b.s || 999));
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
