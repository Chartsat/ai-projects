/* ---------- Μόνο στην έκδοση για browser ----------
   Εκεί δεν γίνονται λήψεις αρχείων ούτε κοινή χρήση του κινητού, οπότε όλα περνάνε με αντιγραφή και επικόλληση. */
WEB.imp = 'Βάλε παρέα από φίλο';
const DK = 'timenei-demo';
let demoOn = false, code = ''; try { demoOn = !!localStorage.getItem(DK); } catch (e) {}
const setDemo = on => { demoOn = on; try { on ? localStorage.setItem(DK, '1') : localStorage.removeItem(DK); } catch (e) {} };
const keeps = (() => { try { localStorage.setItem('timenei-t', '1'); localStorage.removeItem('timenei-t'); return true; } catch (e) { return false; } })();

/* κωδικός: TM1. + συμπιεσμένο κείμενο */
async function pack(o) {
  const t = JSON.stringify(o); if (!self.CompressionStream) return t;
  const b = new Uint8Array(await new Response(new Blob([t]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
  let s = ''; for (const x of b) s += String.fromCharCode(x); return 'TM1.' + btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
async function unpack(t) {
  const k = t.indexOf('TM1.'); if (k < 0) { const a = t.indexOf('{'), z = t.lastIndexOf('}'); return a >= 0 ? t.slice(a, z + 1) : ''; }
  const rest = t.slice(k + 4).trim(), one = /^[\w-]*/.exec(rest)[0], all = /^[\w-]*/.exec(rest.replace(/\s+/g, ''))[0];   // κάποιες εφαρμογές σπάνε τον κωδικό σε γραμμές
  try { return await inflate(one); } catch (e) { return inflate(all); }
}
async function inflate(c) {
  const b = Uint8Array.from(atob(c.replace(/-/g, '+').replace(/_/g, '/')), x => x.charCodeAt(0)), r = new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), out = [];
  for (let n = 0; ;) { const { done, value } = await r.read(); if (done) break; if ((n += value.length) > 8e6) throw 0; out.push(value); }
  return new Blob(out).text();
}
WEB.copy = t => copy(t, 'Αντιγράφηκε. Κάνε επικόλληση όπου θέλεις.');
async function copy(t, msg) {
  try { await navigator.clipboard.writeText(t); if (sheet) close(); toast(msg); }
  catch (e) { open({ t: 'manual', text: t }); const x = $('.sheet textarea'); x.focus(); x.select(); }
}

SHEETS.settings = () => head('Ρυθμίσεις') + `<div class="list"><button class="row" data-a="cats"><span>Κατηγορίες<small>Κρύψε όσες δεν χρειάζεσαι, βάλε δικές σου</small></span>${ic('chevron-right')}</button><button class="row" data-a="export"><span>Αντέγραψε τα στοιχεία σου<small>Κράτα τον κωδικό σε μια σημείωση, για να μη χαθούν</small></span>${ic('chevron-right')}</button><button class="row" data-a="import"><span>Φέρε στοιχεία<small>Από κωδικό ή από αρχείο της εφαρμογής για Android</small></span>${ic('chevron-right')}</button><button class="row" data-a="demo"><span>Δείξε το παράδειγμα<small>${demoOn ? 'Το βλέπεις τώρα' : 'Αντικαθιστά ό,τι έχεις γράψει'}</small></span>${ic('chevron-right')}</button><button class="row" data-a="wipe" style="color:var(--bad)"><span>Σβήσε τα όλα</span></button></div>
<p class="note">Ό,τι γράφεις μένει μόνο σε αυτόν τον browser. Δεν το βλέπει κανείς άλλος, αλλά χάνεται αν σβήσεις τα δεδομένα του browser.</p>`;
SHEETS.hello = () => head('Τι σου μένει τον μήνα;') + `<p style="padding:.25rem 0 1rem">Βάζεις μισθό και έξοδα και το βλέπεις αμέσως. Δες το πρώτα με έτοιμα ποσά ή ξεκίνα με τα δικά σου.</p><div class="btns"><button class="btn" data-a="demoYes">Δες το με παράδειγμα</button><button class="btn alt" data-a="close">Ξεκίνα με δικά σου</button></div><p class="note">${keeps ? 'Ό,τι γράφεις μένει μόνο σε αυτόν τον browser. Δεν το βλέπει κανείς άλλος.' : 'Αυτός ο browser δεν κρατάει στοιχεία. Θα χαθούν όταν κλείσεις τη σελίδα.'}</p>`;
SHEETS.demo = () => head('Να μπει το παράδειγμα;') + `<p style="padding:.25rem 0 1rem">Όσα έχεις γράψει θα σβηστούν και θα μπουν φανταστικά ποσά.</p><div class="btns"><button class="btn" data-a="demoYes">Βάλε το παράδειγμα</button><button class="btn line" data-a="settings">Άκυρο</button></div>`;
SHEETS.gshare = () => head('Στείλε στην παρέα', { icon: 'share-2', group: 'other' }) + `<div class="list"><button class="row" data-a="sendtext"><span>Αντέγραψε τον λογαριασμό<small>Ποιος πλήρωσε και ποιος χρωστάει. Το διαβάζουν όλοι.</small></span>${ic('chevron-right')}</button><button class="row" data-a="sendfile"><span>Αντέγραψε την παρέα<small>Κωδικός για όποιον θέλει να βάζει κι αυτός έξοδα</small></span>${ic('chevron-right')}</button></div><p class="note">Κάνε επικόλληση στη συνομιλία σας. Οι αλλαγές δεν περνάνε μόνες τους: όποιος προσθέσει έξοδα ξαναστέλνει τον κωδικό, και όταν τον βάλεις ενώνονται με τα δικά σου χωρίς διπλά.</p><pre class="prev">${esc(shareText(grp(sheet.g)))}</pre>`;
SHEETS.paste = () => head('Φέρε παρέα ή στοιχεία') + `<div class="f"><label for="pt">Κάνε επικόλληση όλο το μήνυμα</label><textarea class="tx" id="pt" data-n="ptext" rows="5" placeholder="TM1.…">${esc(sheet.ptext || '')}</textarea></div>${sheet.msg ? `<div class="res err">${esc(sheet.msg)}</div>` : ''}<div class="btns"><button class="btn" data-a="pasteGo">Βάλε τα</button><button class="btn alt" data-a="pickfile">Διάλεξε αρχείο .json</button></div>`;
SHEETS.manual = () => head('Αντέγραψέ το από εδώ') + `<div class="f"><textarea class="tx" rows="8" readonly aria-label="Κείμενο για αντιγραφή">${esc(sheet.text)}</textarea></div><p class="note" style="padding-top:0">Ο browser δεν άφησε την αυτόματη αντιγραφή. Επίλεξε όλο το κείμενο και αντέγραψέ το.</p>`;

const wipe0 = A.wipeYes, share0 = A.gshare, rest0 = A.restoreYes;
Object.assign(A, {
  demo() { open({ t: 'demo' }); }, demoYes() { close(); view = now; gid = sub = hc = null; tab = 'month'; seg = 'save'; setDemo(true); change(() => { S = demo(); }); $('main').scrollTop = 0; },
  mine() { setDemo(false); view = now; gid = sub = hc = null; tab = 'month'; change(() => { S = C.empty(); }); toast('Έτοιμο. Βάλε πρώτα τον μισθό σου.'); },
  wipeYes(d) { setDemo(false); wipe0(d); }, restoreYes(d) { setDemo(false); rest0(d); },
  gshare(d) { code = ''; const { me, count, ...pub } = grp(gid); pack({ app: 'timenei', kind: 'group', v: 1, group: pub }).then(t => { code = t; }); share0(d); },
  sendtext() { copy(shareText(grp(sheet.g)), 'Αντιγράφηκε. Κάνε επικόλληση στη συνομιλία.'); },
  sendfile() { copy(`Παρέα «${grp(sheet.g).name}» από το «Τι μένει».\nΑντέγραψε όλο το μήνυμα και βάλ' το εκεί: Παρέες > ${WEB.imp}.\n\n${code}`, 'Αντιγράφηκε. Κάνε επικόλληση στη συνομιλία.'); },
  export() { copy(code, 'Αντιγράφηκε. Κράτα το σε μια σημείωση.'); },
  settings() { code = ''; pack(S).then(t => { code = t; }); open({ t: 'settings' }); },
  import() { open({ t: 'paste', ptext: '' }); $('#pt').focus(); },
  async pasteGo() {
    const s = sheet; let t = ''; try { t = await unpack(s.ptext || ''); } catch (e) {} if (sheet !== s) return;
    let o = null; try { o = JSON.parse(t); } catch (e) {} if (!o || (o.kind !== 'group' && o.v !== 1)) { s.msg = s.ptext ? 'Δεν είναι ολόκληρο. Αντέγραψε ξανά όλο το μήνυμα.' : 'Κάνε πρώτα επικόλληση του μηνύματος.'; return paint(); }
    restore(t); if (sheet === s) close();
  },
  pickfile() { const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json'; i.onchange = async () => { const t = i.files[0] ? await i.files[0].text() : ''; if (t) { const s = sheet; restore(t); if (sheet === s) close(); } }; i.click(); },
});
document.addEventListener('input', ev => { if (sheet && ev.target.id === 'pt') { sheet.ptext = ev.target.value; const e = $('.sheet .err'); if (e) { sheet.msg = ''; e.remove(); } } });

WEB.after = () => { $('#demo').innerHTML = demoOn ? `<span>Φανταστικά ποσά</span><button data-a="mine">Ξεκίνα με δικά σου</button>` : ''; $('#demo').hidden = !demoOn; };
WEB.start = () => {
  /* νέα έκδοση της σελίδας την ώρα που τη χρησιμοποιείς: συνέχισε από εκεί που ήσουν */
  const h = self.claude && self.claude.hot, fresh = () => { if (!sheet && !read() && !demoOn && !S.salary.length && !S.entries.length) open({ t: 'hello' }); };
  if (h && h.snapshot) h.snapshot(() => ({ S, demoOn, view, tab, gid, seg, sub, hc, yv, sheet }));
  const go = d => { if (d && d.S) { const o = C.normalize(d.S); if (o) { S = o; demoOn = !!d.demoOn; ({ view, tab, gid, seg, sub, hc } = d); yv = d.yv || C.year(now); render(); if (d.sheet && SHEETS[d.sheet.t]) open(d.sheet); return; } } fresh(); };
  if (h && h.ready) h.ready(go); else go(h && h.data);
};

/* φανταστικά στοιχεία, πάντα γύρω από τον τωρινό μήνα */
function demo() {
  const s = C.empty(), n = now, t = new Date(), D = t.getDate(), at = (m, d) => new Date(C.year(m), m % 12, Math.min(d, m === n ? D : 28), 12).getTime(), day = k => C.iso(new Date(t.getFullYear(), t.getMonth(), D + k));
  const put = (m, c, a, note, d, x) => { C.add(s, m, c, Math.round(a * 100), note || '', false); return Object.assign(s.entries[s.entries.length - 1], { at: at(m, d || 1) }, x); };
  C.setSalary(s, n - 6, 125000); s.start = 50000; s.me = 'Νίκος';
  const past = [6, 5, 4, 3, 2, 1].map(k => n - k), every = (c, a, note, x) => put(n - 6, c, a, note, 1, { to: null, ...x });
  every('rent', 380, '', { due: { day: 5, off: 0 }, paid: D >= 5 ? past.concat(n) : past }); every('net', 29.9); every('phone', 15); every('subs', 13.99, 'Ταινίες'); every('subs', 6.99, 'Μουσική');
  [72.1, 68.3, 91.2, 120.8, 118.9, 88.5].forEach((a, k) => put(past[k], 'power', a, '', 11)); [180, 210.5, 195.4, 223.1, 201.2, 199.8].forEach((a, k) => { put(past[k], 'super', a * .55, '', 6); put(past[k], 'super', a * .45, 'λαϊκή', 20); put(past[k], 'car', 35 + k * 4, 'Βενζίνη', 14); put(past[k], 'food', 38 + (k * 7) % 20, 'Καφές', 17); });
  put(n - 3, 'water', 26.2, '', 9); every('subs', 24, 'Cloud', { from: n - 3, every: 12, due: { day: 18, off: 0 }, paid: [n - 3] }); put(n - 3, 'health', 48, 'Φαρμακείο', 12); put(n - 1, 'clothes', 64.9, '', 22); past.slice(2).forEach(m => put(m, '_save', 100, '', 27));
  put(n, 'power', 84.5, '', 3, { due: C.toDue(day(5), n) }); C.add(s, n, 'water', 2340, '', 3, C.toDue(day(1), n)); C.add(s, n, 'car', 31000, 'Ασφάλεια', 12, C.toDue(day(48), n)); put(n, 'building', 45, '', 5, { due: C.toDue(day(0), n) });
  put(n, 'super', 62.4, '', 4); put(n, 'super', 78.15, 'λαϊκή', 11); put(n, 'super', 55.3, '', 19); put(n, 'car', 50, 'Βενζίνη', 8); put(n, 'food', 42, 'Καφές', 14); put(n, '_inc', 120, 'Υπερωρίες', 2); put(n, '_save', 100, '', 6);
  s.inst = [['Πλυντήριο', 59880, 12, 4], ['Κινητό', 71976, 24, 6], ['Ελαστικά', 24000, 6, 6]].map(([name, total, count, k]) => ({ id: C.id(), name, total, count, first: n - k, closed: null })); s.card = { day: Math.min(28, D + 6), paid: [], from: D <= 22 ? n : n + 1 };
  const u = Date.now(), X = (id, amt, by, cat, d, note, who) => ({ id, k: 'exp', amt, by, cat, note: note || '', d: day(d), u, who: [...(who || 'abcd')] });
  s.groups = [{ id: 'demo1', name: 'Νάξος', type: 'trip', me: 'a', count: true, u, members: [['a', 'Νίκος'], ['b', 'Μαρία'], ['c', 'Γιώργος'], ['d', 'Ελένη']].map(([id, name]) => ({ id, name })), items: [X('1', 24000, 'a', 'stay', -4), X('2', 9640, 'b', 'food', -3, 'Ταβέρνα'), X('3', 6000, 'c', 'fuel', -4), X('4', 4200, 'b', 'drink', -3, '', 'bd')] }];
  s.inv = [{ id: 'demo2', name: 'Bitcoin', kind: 'crypto', tx: [{ id: 't1', t: 'buy', amt: 50000, qty: .0075, m: null, ts: 1 }], mark: { val: 62000, price: 620 / .0075, at: 2, d: C.iso() } }, { id: 'demo3', name: 'Μετοχή Α', kind: 'stock', tx: [{ id: 't2', t: 'buy', amt: 20000, qty: 25, m: n - 1, ts: 1 }], mark: { val: 18000, price: 7.2, at: 2, d: C.iso() } }];
  return C.normalize(s);
}
