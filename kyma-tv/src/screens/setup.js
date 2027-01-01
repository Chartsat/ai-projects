// Σύνδεση: λογαριασμός με Host, Username και Password, ή λίστα M3U. Ελέγχεται πριν αποθηκευτεί οτιδήποτε.
import { $$, esc, h } from '../util.js';
import { S, settings } from '../store.js';
import { input, menu } from '../ui/modal.js';
import { explain } from '../errors.js';
import { parseXtream } from '../shared/xc.js';
import { listUrl } from '../playlist.js';
import { tx, txn, txk, LANGS, lang } from '../i18n.js';
import { app, mark } from '../app.js';
const CASE = txk('Capital and small letters matter.');
const TYPES = [['xtream', txk('Username and password')], ['m3u', txk('M3U playlist')]];
const FIELDS = {
  xtream: [['url', txk('Host / URL'), txk('http://address:port'), txk('You can also paste a full m3u link: the rest is filled in for you.')], ['login', txk('Username'), '', CASE], ['password', txk('Password'), '', CASE]],
  m3u: [['m3u', txk('Playlist address'), txk('http://address/list.m3u'), txk('Link to an .m3u or .m3u8 file.')], ['epg', txk('TV guide address (XMLTV)'), txk('Optional'), txk('Link to an .xml or .xml.gz file. Leave it empty if the playlist already names one.')]],
};
const web = (k) => k === 'url' || k === 'm3u' || k === 'epg';
export class Setup {
  constructor({ err }) {
    const c = S.get('conf') || S.get('draft') || {}; this.v = c.demo ? {} : c.type === 'm3u' ? { m3u: c.url, epg: c.epg } : c.type === 'xtream' ? { ...c } : {}; this.type = c.type === 'm3u' ? 'm3u' : 'xtream';
    this.at = 1; this.err = err || ''; this.busy = ''; this.el = h('<section class="setup"></section>'); this.render();
  }
  // Γραμμές: 0 τρόπος σύνδεσης, μετά τα πεδία, μετά τα κουμπιά.
  get f() { return FIELDS[this.type]; } get go() { return this.f.length + 1; }
  render() {
    const go = this.go; const on = (i) => (i === this.at && !this.busy ? 'foc' : '');
    const row = ([k, t, hint, sub], n) => { const i = n + 1; const val = this.v[k]; return `<div class="fld ${on(i)}" data-i="${i}"><label>${tx(t)}</label><b class="${val ? '' : 'mut'}">${esc(k === 'password' && val ? '•'.repeat(Math.min(12, val.length)) : val || (hint ? tx(hint) : tx('Press OK to type')))}</b>${on(i) ? `<small>${tx(sub)}</small>` : ''}</div>`; };
    this.el.innerHTML = `<div class="s-l">${mark()}<h1>Kyma TV</h1><p>${tx('Enter the details your provider gave you, and your channels, movies and series appear here.')}</p><p class="mut">${tx('Kyma TV is a player and comes with no channels or movies. Your details are stored only on this TV.')}</p></div><div class="s-r"><div class="ty">${TYPES.map(([t, n]) => `<div class="tab ${t === this.type ? 'sel ' + on(0) : ''}" data-t="${t}">${tx(n)}</div>`).join('')}</div>${this.f.map(row).join('')}<div class="row"><div class="btn ${on(go)}" data-i="${go}">${tx('Connect')}</div><div class="btn ghost ${on(go + 1)}" data-i="${go + 1}">${tx('Try a sample')}</div><div class="btn ghost ${on(go + 2)}" data-i="${go + 2}">${LANGS[lang]}</div></div><div class="s-msg ${this.err ? 'bad' : ''}">${this.busy ? '<i class="spin"></i>' : ''}${esc(this.busy || this.err)}</div></div>`;
    $$('[data-i]', this.el).forEach((e) => e.addEventListener('click', () => { this.at = +e.dataset.i; this.key('enter'); })); $$('[data-t]', this.el).forEach((e) => e.addEventListener('click', () => this.pick(e.dataset.t)));
  }
  active() {}
  pick(t) { if (this.busy || t === this.type) return; this.type = t; this.err = ''; this.at = 0; this.render(); }
  async edit([k, title, hint, sub]) {
    const r = await input({ title: tx(title), sub: tx(sub), value: this.v[k] || (web(k) ? 'http://' : ''), hint: hint && tx(hint) });
    if (r === null) return; this.err = ''; let next = this.at + 1; this.v[k] = web(k) && /^https?:\/\/$/.test(r) ? '' : r;
    if (k === 'url') { const x = parseXtream(this.v.url); if (x && x.user && x.pass) { this.v.url = x.base; this.v.login = x.user; this.v.password = x.pass; next = this.go; } }
    if (this.v[k] || k === 'epg') this.at = next; this.render();
  }
  async connect(demo) {
    const v = this.v; const bad = (m, i) => { this.err = m; this.at = i; this.render(); }; const tries = [];
    if (demo) tries.push({ demo: true });
    else if (this.type === 'm3u') {
      const url = listUrl(v.m3u); if (!url) return bad(tx('Fill in the playlist address first.'), 1);
      // Πολλοί σύνδεσμοι m3u είναι λογαριασμός Xtream. Τότε η κανονική σύνδεση δίνει περιγραφές, εξώφυλλα και replay.
      const x = parseXtream(url); if (x.user && x.pass) tries.push({ type: 'xtream', url: x.base, login: x.user, password: x.pass }); tries.push({ type: 'm3u', url, epg: listUrl(v.epg) });
    } else {
      if (!parseXtream(v.url)) return bad(tx('Fill in the address first.'), 1); if (!v.login) return bad(tx('Fill in the username.'), 2); if (!v.password) return bad(tx('Fill in the password.'), 3);
      tries.push({ type: 'xtream', url: v.url, login: v.login, password: v.password });
    }
    const say = (t) => { this.busy = t; this.render(); }; this.err = ''; say(tx('Connecting'));
    try {
      for (let i = 0; i < tries.length; i++) {
        try { await app.connect(tries[i], (s) => say(s.of > 1 ? tx('Looking for the server, attempt {a} of {b}', { a: s.at, b: s.of }) : tx('Connecting'))); break; } catch (e) { if (i === tries.length - 1 || e.kind === 'blocked') throw e; }
      }
      say(tx('Connected. Loading channels')); const n = await app.loadChannels(); say(txn(n, 'Found {n} channel', 'Found {n} channels')); setTimeout(() => app.enter(), 500);
    } catch (e) { this.busy = ''; this.err = explain(e); this.render(); }
    return undefined;
  }
  async language() { const v = await menu({ title: 'Language', items: Object.keys(LANGS).map((x) => ({ t: LANGS[x], v: x, on: x === lang })) }); if (v) { settings.lang = v; await app.relang(); } }
  key(k) {
    if (this.busy) return true; const was = this.at; const go = this.go;
    if (k === 'up') this.at = this.at >= go ? go - 1 : Math.max(0, this.at - 1); else if (k === 'down') this.at = this.at >= go ? this.at : this.at + 1;
    else if (!this.at && (k === 'left' || k === 'right' || k === 'enter')) this.pick(k === 'left' ? 'xtream' : k === 'right' ? 'm3u' : this.type === 'm3u' ? 'xtream' : 'm3u');
    else if (k === 'right' && this.at >= go) this.at = Math.min(go + 2, this.at + 1); else if (k === 'left' && this.at > go) this.at--;
    else if (k === 'enter') { if (this.at < go) this.edit(this.f[this.at - 1]); else if (this.at === go + 2) this.language(); else this.connect(this.at === go + 1); } else if (k === 'back') app.exit();
    if (this.at !== was) this.render(); return true;
  }
}
