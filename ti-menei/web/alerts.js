/* ---------- Ειδοποιήσεις πληρωμών (μόνο στην εφαρμογή Android) ----------
   Εδώ βγαίνει το πρόγραμμα: τι να πει και πότε. Το κινητό το κρατάει και τις δείχνει, ακόμα και με κλειστή την εφαρμογή. */
const ALD = { 7: 'Μία εβδομάδα πριν', 3: '3 μέρες πριν', 1: 'Μία μέρα πριν', 0: 'Την ίδια μέρα' };
const allowed = () => { try { return !N.notifyState || N.notifyState() !== 'off'; } catch (e) { return true; } };
const alertOn = () => !!(N && N.alerts) && S.alert.on && allowed();
const alertTxt = () => cap(S.alert.days.map(d => ALD[d].toLocaleLowerCase('el')).join(', ')) + `, στις ${S.alert.hour}:00`;
const bellBtn = (x, key) => { if (!N || !N.alerts) return '<i class="ib"></i>'; const o = x.card ? S.card : x.e, on = alertOn() && !o.mute; return `<button class="ib bell${on ? ' on' : ''}" data-a="bell" ${key} aria-pressed="${on}" aria-label="Ειδοποίηση: ${esc(x.card ? 'κάρτα' : nameOf(x.e))}">${ic(on ? 'bell-ring' : 'bell-off')}</button>`; };
const alertKey = (x) => (x.card ? 'card' : x.e.cat + '|' + x.e.note) + '|' + x.d;

function alertPush() {
  if (!N || !N.alerts) return;
  const l = [];
  if (S.alert.on) for (const x of C.upcoming(S, now)) {
    if ((x.card ? S.card : x.e).mute) continue;
    const [y, m, d] = x.d.split('-').map(Number), ren = !x.card && isRen(x.e), name = x.card ? 'Κάρτα' : nameOf(x.e), amt = x.amt ? C.fmt(x.amt).replace('\u00a0', ' ') + ', ' : '';
    for (const k of S.alert.days) { const t = new Date(y, m - 1, d - k); l.push({ at: C.iso(t) + 'T' + String(S.alert.hour).padStart(2, '0'), k: alertKey(x), t: `${name}: ${ren ? 'ανανεώνεται' : 'λήγει'} ${k === 0 ? 'σήμερα' : k === 1 ? 'αύριο' : k === 7 ? 'σε μία εβδομάδα' : `σε ${k} μέρες`}`, b: `${amt}${ren ? 'ανανέωση' : 'έως'} ${d}/${m}` }); }
  }
  l.sort((a, b) => a.at < b.at ? -1 : 1);
  try { N.alerts(JSON.stringify(l.filter(a => a.at >= C.iso(new Date(Date.now() - 2 * 864e5))).slice(0, 300))); } catch (e) {}
}
const push = () => { widgetPush(); alertPush(); };
/* ό,τι τσεκάρεις φεύγει και από τις ειδοποιήσεις */
function alertDone(d, m) { if (!N || !N.alertDone) return; const e = !d.card && S.entries.find(x => x.id === d.i); N.alertDone(d.card ? 'card|' + C.ymd(m, S.card.day) : alertKey({ e, d: C.dueOf(e, m) })); }

Object.assign(SHEETS_X, {
  alert() {
    const f = sheet.f, on = alertOn();
    return head('Ειδοποιήσεις πληρωμών', { icon: 'bell-ring', group: 'inc' }) + `<p class="note" style="padding:.1rem 0 .9rem">Για κάθε πληρωμή με ημερομηνία που δεν έχεις τσεκάρει.</p>
    <div class="list" style="margin-bottom:.9rem">${[7, 3, 1, 0].map(k => `<label class="row sw" style="padding:.4rem .9rem"><span>${ALD[k]}</span><input type="checkbox" data-n="aday" data-k="${k}"${f.days.includes(k) ? ' checked' : ''}></label>`).join('')}</div>
    <div class="f"><span class="lb">Τι ώρα;</span><div class="seg" role="group">${[9, 12, 18, 21].map(h => `<button data-a="ahour" data-v="${h}" aria-pressed="${f.hour === h}">${h}:00</button>`).join('')}</div></div>
    ${sheet.msg ? `<div class="res err">${esc(sheet.msg)}</div>` : ''}<div class="btns"><button class="btn" data-a="alertSave">${on ? 'Αποθήκευση' : 'Άνοιξε τις ειδοποιήσεις'}</button>${on ? '<button class="btn alt" data-a="alertTest">Στείλε μια δοκιμαστική</button><button class="btn del" data-a="alertOff">Κλείσε τις ειδοποιήσεις</button>' : ''}</div>`;
  },
});
const turnOn = () => { const f = sheet && sheet.t === 'alert' ? sheet.f : null; if (sheet) close(); change(() => { S.alert = { on: true, days: f ? f.days : S.alert.days, hour: f ? f.hour : S.alert.hour }; }); toast(`Ειδοποιήσεις: ${alertTxt()}`); };
Object.assign(A_X, {
  alert() { open({ t: 'alert', f: { days: S.alert.days.slice(), hour: S.alert.hour } }); },
  ahour(d) { sheet.f.hour = +d.v; paint(); },
  alertSave() { if (!sheet.f.days.length) { sheet.msg = 'Διάλεξε τουλάχιστον μία μέρα.'; return paint(); } if (N.notifyAsk && !N.notifyAsk()) return; turnOn(); },   // αλλιώς ρωτάει το Android και απαντάει στο onNotify
  alertOff() { close(); change(() => { S.alert.on = false; }); toast('Οι ειδοποιήσεις έκλεισαν'); },
  alertTest() { N.notifyTest(); toast('Κοίτα τις ειδοποιήσεις του κινητού'); },
  bell(d) { tick(); if (!alertOn()) return A.alert(); const o = d.card ? S.card : S.entries.find(e => e.id === d.i), off = !o.mute; change(() => { if (off) o.mute = true; else delete o.mute; }); toast(off ? 'Χωρίς ειδοποίηση για αυτό' : 'Θα έρθει ειδοποίηση'); },
});
window.onNotify = ok => { if (ok) return turnOn(); if (sheet && sheet.t === 'alert') { sheet.msg = 'Το κινητό δεν επιτρέπει ειδοποιήσεις από το «Τι μένει». Πάτα ξανά το κουμπί για να ανοίξουν οι ρυθμίσεις του.'; paint(); } };
function alertInput(x, n) { if (n !== 'aday') return false; const k = +x.dataset.k, f = sheet.f; f.days = [7, 3, 1, 0].filter(d => d === k ? x.checked : f.days.includes(d)); sheet.msg = ''; const e = $('.sheet .err'); if (e) e.remove(); return true; }
