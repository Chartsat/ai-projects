// Σύνδεση: Host, Username και Password, με έλεγχο πριν αποθηκευτεί οτιδήποτε.
import { $$, esc, h, plural } from '../util.js';
import { S } from '../store.js';
import { input } from '../ui/modal.js';
import { explain } from '../errors.js';
import { parseXtream } from '../shared/xc.js';
import { app, mark } from '../app.js';
const CASE = 'Πρόσεξε κεφαλαία και μικρά.';
const FIELDS = [['url', 'Host / URL', 'http://διεύθυνση:θύρα', 'Δέχεται και ολόκληρο σύνδεσμο m3u: συμπληρώνει μόνο του τα υπόλοιπα.'], ['login', 'Username', '', CASE], ['password', 'Password', '', CASE]];
const GO = FIELDS.length; const DEMO = GO + 1;
export class Setup {
  constructor({ err }) { const c = S.get('conf') || S.get('draft') || {}; this.v = c.demo || c.type !== 'xtream' ? {} : { ...c }; this.at = 0; this.err = err || ''; this.busy = ''; this.el = h('<section class="setup"></section>'); this.render(); }
  render() {
    const on = (i) => (i === this.at && !this.busy ? 'foc' : '');
    const row = ([k, t, hint, sub], i) => { const val = this.v[k]; return `<div class="fld ${on(i)}" data-i="${i}"><label>${t}</label><b class="${val ? '' : 'mut'}">${esc(k === 'password' && val ? '•'.repeat(Math.min(12, val.length)) : val || hint || 'Πάτα OK για να γράψεις')}</b>${on(i) ? `<small>${sub}</small>` : ''}</div>`; };
    this.el.innerHTML = `<div class="s-l">${mark()}<h1>Kyma TV</h1><p>Βάλε τα στοιχεία που σου έδωσε ο πάροχός σου και τα κανάλια, οι ταινίες και οι σειρές σου εμφανίζονται εδώ.</p><p class="mut">Το Kyma TV είναι πρόγραμμα αναπαραγωγής και δεν περιέχει κανάλια ή ταινίες. Τα στοιχεία σου αποθηκεύονται μόνο σε αυτή την τηλεόραση.</p></div><div class="s-r">${FIELDS.map(row).join('')}<div class="row"><div class="btn ${on(GO)}" data-i="${GO}">Σύνδεση</div><div class="btn ghost ${on(DEMO)}" data-i="${DEMO}">Δοκιμή με δείγμα</div></div><div class="s-msg ${this.err ? 'bad' : ''}">${this.busy ? '<i class="spin"></i>' : ''}${esc(this.busy || this.err)}</div></div>`;
    $$('[data-i]', this.el).forEach((e) => e.addEventListener('click', () => { this.at = +e.dataset.i; this.key('enter'); }));
  }
  active() {}
  async edit([k, title, hint, sub]) {
    const r = await input({ title, sub, value: this.v[k] || (k === 'url' ? 'http://' : ''), hint });
    if (r === null) return; this.err = ''; let next = this.at + 1; this.v[k] = r === 'http://' ? '' : r;
    if (k === 'url') { const x = parseXtream(this.v.url); if (x && x.user && x.pass) { this.v.url = x.base; this.v.login = x.user; this.v.password = x.pass; next = GO; } }
    if (this.v[k]) this.at = next; this.render();
  }
  async connect(demo) {
    const v = this.v; const bad = (m, i) => { this.err = m; this.at = i; this.render(); };
    if (!demo) { if (!parseXtream(v.url)) return bad('Συμπλήρωσε πρώτα τη διεύθυνση.', 0); if (!v.login) return bad('Συμπλήρωσε το Username.', 1); if (!v.password) return bad('Συμπλήρωσε το Password.', 2); }
    const c = demo ? { demo: true, name: 'Δείγμα' } : { type: 'xtream', url: v.url, login: v.login, password: v.password };
    this.err = ''; this.busy = 'Συνδέεται'; this.render();
    try {
      await app.connect(c, (s) => { this.busy = s.of > 1 ? 'Ψάχνει τον διακομιστή, δοκιμή ' + s.at + ' από ' + s.of : 'Συνδέεται'; this.render(); }); this.busy = 'Συνδέθηκε. Φορτώνει τα κανάλια'; this.render();
      const n = await app.loadChannels(); this.busy = 'Βρέθηκαν ' + plural(n, 'κανάλι', 'κανάλια'); this.render(); setTimeout(() => app.enter(), 500);
    } catch (e) { this.busy = ''; this.err = explain(e); this.render(); }
    return undefined;
  }
  key(k) {
    if (this.busy) return true; const was = this.at;
    if (k === 'up') this.at = this.at >= GO ? GO - 1 : Math.max(0, this.at - 1); else if (k === 'down') this.at = Math.min(Math.max(GO, this.at), this.at + 1);
    else if (k === 'right' && this.at === GO) this.at = DEMO; else if (k === 'left' && this.at === DEMO) this.at = GO;
    else if (k === 'enter') { if (this.at < GO) this.edit(FIELDS[this.at]); else this.connect(this.at === DEMO); } else if (k === 'back') app.exit();
    if (this.at !== was) this.render(); return true;
  }
}
