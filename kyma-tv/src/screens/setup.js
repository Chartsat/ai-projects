// Πρώτη σύνδεση: Host, Username, Password ή portal με MAC, με έλεγχο πριν αποθηκευτεί οτιδήποτε.
import { $$, esc, h, ico, plural } from '../util.js';
import { S } from '../store.js';
import { input } from '../ui/modal.js';
import { fixMac, explain, candidates } from '../stalker.js';
import { parseXtream } from '../shared/xc.js';
import { app, mark } from '../app.js';
const TYPES = [['xtream', 'Username και Password'], ['stalker', 'Διεύθυνση MAC']];
const FIELDS = {
  xtream: [['url', 'Host / URL', 'http://διεύθυνση:θύρα', 'Δέχεται και ολόκληρο σύνδεσμο m3u: συμπληρώνει μόνο του τα υπόλοιπα.'], ['login', 'Username', '', 'Πρόσεξε κεφαλαία και μικρά.'], ['password', 'Password', '', 'Πρόσεξε κεφαλαία και μικρά.']],
  stalker: [['url', 'Διεύθυνση portal', 'http://διεύθυνση:θύρα/c/', 'Όπως σου την έδωσε ο πάροχος.'], ['mac', 'Διεύθυνση MAC', '00:1A:79:…', 'Αρκούν τα 12 ψηφία, οι άνω και κάτω τελείες μπαίνουν μόνες τους.']],
};
const ONLY = 'Μόνο αν το ζητά ο πάροχος';
const MORE = [['login', 'Όνομα χρήστη', ONLY, ''], ['password', 'Κωδικός', ONLY, ''], ['sn', 'Σειριακός αριθμός', ONLY, ''], ['dev1', 'Device ID', ONLY, ''], ['dev2', 'Device ID 2', ONLY, '']];
export class Setup {
  constructor({ err }) { const c = S.get('conf') || S.get('draft') || {}; this.v = c.demo ? {} : { ...c }; this.type = !c.demo && c.url && c.type !== 'xtream' ? 'stalker' : 'xtream'; this.more = false; this.at = 1; this.err = err || ''; this.busy = ''; this.el = h('<section class="setup"></section>'); this.render(); }
  list() { const f = FIELDS[this.type].map((x) => ({ k: 'f', f: x })); const m = this.type === 'xtream' ? [] : this.more ? MORE.map((x) => ({ k: 'f', f: x })) : [{ k: 'more' }]; return [{ k: 'type' }].concat(f, m, [{ k: 'go' }, { k: 'demo' }]); }
  render() {
    const l = this.list(); this.at = Math.min(this.at, l.length - 1); const go = l.length - 2; const on = (i) => (i === this.at && !this.busy ? 'foc' : '');
    const row = (x, i) => {
      if (x.k === 'type') return `<div class="ty">${TYPES.map(([t, n]) => `<div class="tab ${t === this.type ? 'sel ' + on(i) : ''}" data-t="${t}">${n}</div>`).join('')}</div>`;
      if (x.k === 'f') { const [k, t, hint, sub] = x.f; const val = this.v[k]; return `<div class="fld ${on(i)}" data-i="${i}"><label>${t}</label><b class="${val ? '' : 'mut'}">${esc(k === 'password' && val ? '•'.repeat(Math.min(12, val.length)) : val || hint || 'Πάτα OK για να γράψεις')}</b>${sub && on(i) ? `<small>${sub}</small>` : ''}</div>`; }
      if (x.k === 'more') return `<div class="lnk ${on(i)}" data-i="${i}">Περισσότερα στοιχεία ${ico('down')}</div>`; return '';
    };
    this.el.innerHTML = `<div class="s-l">${mark()}<h1>Kyma TV</h1><p>Βάλε τα στοιχεία της συνδρομής σου και τα κανάλια, οι ταινίες και οι σειρές σου εμφανίζονται εδώ.</p><p class="mut">Τα στοιχεία αποθηκεύονται μόνο σε αυτή την τηλεόραση.</p></div><div class="s-r ${this.more && this.type === 'stalker' ? 'tight' : ''}">${l.map(row).join('')}<div class="row"><div class="btn ${on(go)}" data-i="${go}">Σύνδεση</div><div class="btn ghost ${on(go + 1)}" data-i="${go + 1}">Δοκιμή με δείγμα</div></div><div class="s-msg ${this.err ? 'bad' : ''}">${this.busy ? '<i class="spin"></i>' : ''}${esc(this.busy || this.err)}</div></div>`;
    $$('[data-i]', this.el).forEach((e) => e.addEventListener('click', () => { this.at = +e.dataset.i; this.key('enter'); })); $$('[data-t]', this.el).forEach((e) => e.addEventListener('click', () => this.pick(e.dataset.t)));
  }
  pick(t) { if (this.busy || t === this.type) return; this.type = t; this.err = ''; this.at = 0; this.render(); }
  active() {}
  async edit(f) {
    const k = f[0]; const r = await input({ title: f[1], sub: f[3], value: this.v[k] || (k === 'url' ? 'http://' : ''), hint: f[2] });
    if (r === null) return; this.err = ''; let next = this.at + 1;
    if (k === 'mac' && r) { const m = fixMac(r); this.v.mac = m || r; if (!m) { this.err = 'Η MAC χρειάζεται 12 ψηφία από 0 έως 9 και A έως F.'; next = this.at; } } else this.v[k] = r === 'http://' ? '' : r;
    if (k === 'url' && this.type === 'xtream') { const x = parseXtream(this.v.url); if (x && x.user && x.pass) { this.v.url = x.base; this.v.login = x.user; this.v.password = x.pass; next = this.list().length - 2; } }
    if (this.v[k]) this.at = Math.min(next, this.list().length - 1); this.render();
  }
  async connect(demo) {
    const bad = (m, k) => { this.err = m; this.at = 1 + Math.max(0, FIELDS[this.type].findIndex((f) => f[0] === k)); this.render(); };
    let c = { demo: true, name: 'Δείγμα' };
    if (!demo) {
      const v = this.v; if (!(this.type === 'xtream' ? parseXtream(v.url) : candidates(v.url).length)) return bad('Συμπλήρωσε πρώτα τη διεύθυνση.', 'url');
      if (this.type === 'xtream') { if (!v.login) return bad('Συμπλήρωσε το Username.', 'login'); if (!v.password) return bad('Συμπλήρωσε το Password.', 'password'); c = { type: 'xtream', url: v.url, login: v.login, password: v.password }; } else { const mac = fixMac(v.mac); if (!mac) return bad('Η MAC χρειάζεται 12 ψηφία από 0 έως 9 και A έως F.', 'mac'); c = { url: v.url, mac, login: v.login, password: v.password, sn: v.sn, dev1: v.dev1, dev2: v.dev2 }; }
    }
    this.err = ''; this.busy = 'Συνδέεται'; this.render();
    try {
      await app.connect(c, (s) => { this.busy = s.of > 1 ? 'Ψάχνει τον διακομιστή, δοκιμή ' + s.at + ' από ' + s.of : 'Συνδέεται'; this.render(); }); this.busy = 'Συνδέθηκε. Φορτώνει τα κανάλια'; this.render();
      const n = await app.loadChannels(); this.busy = 'Βρέθηκαν ' + plural(n, 'κανάλι', 'κανάλια'); this.render(); setTimeout(() => app.enter(), 500);
    } catch (e) { this.busy = ''; this.err = explain(e); this.render(); }
    return undefined;
  }
  key(k) {
    if (this.busy) return true; const l = this.list(); const x = l[this.at]; const go = l.length - 2;
    if (k === 'up') { this.at = this.at > go ? go - 1 : Math.max(0, this.at - 1); this.render(); } else if (k === 'down') { if (this.at < go) { this.at++; this.render(); } }
    else if (x.k === 'type' && (k === 'left' || k === 'right' || k === 'enter')) { const i = TYPES.findIndex((t) => t[0] === this.type); this.pick(TYPES[k === 'left' ? 0 : k === 'right' ? 1 : 1 - i][0]); }
    else if (k === 'right' && this.at === go) { this.at++; this.render(); } else if (k === 'left' && this.at === go + 1) { this.at--; this.render(); }
    else if (k === 'enter') { if (x.k === 'f') this.edit(x.f); else if (x.k === 'more') { this.more = true; this.render(); } else this.connect(x.k === 'demo'); } else if (k === 'back') app.exit();
    return true;
  }
}
