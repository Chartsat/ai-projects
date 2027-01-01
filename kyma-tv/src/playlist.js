// Σύνδεση με λίστα M3U. Ό,τι δεν αλλάζει (σελίδες, αναζήτηση, σεζόν) είναι κοινό με το Xtream.
import { now } from './util.js';
import { SourceError } from './errors.js';
import { lib } from './library.js';
import { tx, txk } from './i18n.js';
import { nameKeys } from './shared/match.js';
import { catchup } from './shared/m3u.js';
import { Xtream } from './xtream.js';

const SAY = {
  'not-m3u': txk('This address does not return an M3U playlist. Check the link.'),
  empty: txk('The playlist has no channels in it.'),
  auth: txk('The server refused the playlist. The link may have expired.'),
  http: txk('The playlist is not available right now. Try again in a little while.'),
  network: txk('The server was not found. Check the link and the TV’s internet connection.'),
  timeout: txk('The server took too long to reply. Try again in a little while.'),
};
export const listUrl = (s) => { s = String(s || '').trim(); if (!s) return ''; if (!/^https?:\/\//i.test(s)) s = 'http://' + s; try { const u = new URL(s); return u.hostname ? u.href : ''; } catch (e) { return ''; } };

export class Playlist extends Xtream {
  get kind() { return 'm3u'; } get base() { return this.conf.url; }
  words(e) { return e instanceof SourceError || !SAY[e.kind] ? e : new SourceError(e.kind, tx(SAY[e.kind])); }
  body(op, o) { return { m3u: this.conf.url, op, ua: navigator.userAgent, insecure: this.insecure, ...o }; }
  async connect(step = () => {}) {
    const url = listUrl(this.conf.url); if (!url) throw new SourceError('bad-url', tx('The address is not valid.')); this.conf.url = url; this.restart();
    // Γνωστή λίστα: ανοίγει αμέσως και κατεβαίνει όταν ζητηθούν τα κανάλια.
    if (this.conf.endpoint !== url) { step({ at: 1, of: 1, url }); const r = await this.ask('login', {}, true); this.conf.endpoint = url; this.conf.found = r.epg; }
    return this.conf;
  }
  async channels() { const r = await this.ask('login', {}, true); this.conf.found = r.epg; return super.channels(); }
  async details(it) { return it; }
  worked() { return false; }
  async liveLink(ch) { this.ua = ch.ua || ''; return ch.cmd; }
  async vodLink(it, ep) { this.ua = it.ua || ''; return ep ? ep.cmd : it.cmd; }
  async archiveLink(p) { const c = lib.byId.get(p.ch); this.ua = c.ua || ''; return catchup(c, p.s, p.e, now()); }
  streamHeaders(url, ua) { return { ua: this.ua || ua || undefined }; }
  get guideUrl() { return this.conf.epg || this.conf.found || ''; }
  async epgBulk(hours, want, chans) {
    if (!this.guideUrl) return {};
    return this.call('/xmltv', { url: this.guideUrl, want: chans.map((c) => ({ id: c.id, x: c.x || '', n: nameKeys(c.n).concat(c.n2 ? nameKeys(c.n2) : []) })), from: now() - (chans.length > 1500 ? 2 : 48) * 3600, to: now() + hours * 3600, insecure: this.insecure, ua: navigator.userAgent, split: 1 }, 260000);
  }
  async epgShort() { return []; }
  async epgDay() { return []; }
}
