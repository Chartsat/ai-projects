/* ---------- Επενδύσεις: μετοχές, κρυπτο, ό,τι άλλο, με ποσά που γράφεις εσύ ---------- */
const IK = { stock: ['Μετοχή', 'chart-line'], crypto: ['Κρυπτο', 'coins'], misc: ['Άλλο', 'wallet'] };
const inv = id => S.inv.find(i => i.id === id);
const pct = p => (Math.abs(p * 100) >= 100 ? Math.round(Math.abs(p * 100)).toString() : Math.abs(p * 100).toFixed(1).replace('.', ',').replace(',0', '')) + '%';
const gain = q => !q.known ? '<span>Βάλε τι αξίζει τώρα</span>' : q.gain === 0 ? '<span>Ίσα</span>' : `<span class="${q.gain > 0 ? 'pos' : 'neg'}">${q.gain > 0 ? '+' : '−'}${C.fmt(Math.abs(q.gain))}${q.buys ? ` (${q.gain > 0 ? '+' : '−'}${pct(q.pct)})` : ''}</span>`;
const qtxt = (i, q) => C.fmtNum(q) + (i.kind === 'stock' ? ' τεμ.' : '');
const money = p => Math.abs(p * 100 - Math.round(p * 100)) < 1e-6 ? C.fmt(p * 100) : C.fmtNum(p) + '\u00a0€';
const invTotals = () => S.inv.map(C.invStats).reduce((t, q) => ({ buys: t.buys + q.buys, sells: t.sells + q.sells, value: t.value + q.value }), { buys: 0, sells: 0, value: 0 });

function investView() {
  const all = S.inv.map(i => [i, C.invStats(i)]), live = all.filter(x => !x[1].closed).sort((a, b) => b[1].value - a[1].value), done = all.filter(x => x[1].closed), t = invTotals(), g = t.value + t.sells - t.buys;
  let h = '';
  if (!all.length) h += `<div class="empty"><b>Δεν έχεις επενδύσεις</b>Γράψε τι αγόρασες και πόσα έβαλες. Όποτε θέλεις βάζεις την τιμή και βλέπεις αν κερδίζεις ή χάνεις.</div>`;
  else {
    h += `<div class="sum"><p>Αξίζουν τώρα</p><div class="big num">${C.fmt(t.value)}</div><div class="ln"><span>Έβαλες</span><b class="num">${C.fmt(t.buys)}</b></div>${t.sells ? `<div class="ln"><span>Πήρες από πωλήσεις</span><b class="num">${C.fmt(t.sells)}</b></div>` : ''}<div class="ln"><span>${g < 0 ? 'Ζημιά' : 'Κέρδος'}</span><b class="num">${gain({ known: true, gain: g, buys: t.buys, pct: t.buys ? g / t.buys : 0 })}</b></div></div>`;
  }
  h += `<div class="sec">`;
  const row = ([i, q]) => `<button class="row" data-a="inv" data-i="${i.id}"><i class="dot">${ic(IK[i.kind][1])}</i><span>${esc(i.name)}<small class="num">${q.closed ? 'Πουλήθηκε' : q.qty ? qtxt(i, q.qty) : 'Έβαλες ' + C.fmt(q.buys)}</small></span><span class="rt"><b class="num">${C.fmt(q.closed ? q.sells : q.value)}</b><small class="num">${gain(q)}</small></span></button>`;
  if (live.length) h += `<div class="list g-save">${live.map(row).join('')}</div>`;
  h += `<button class="btn" style="margin-top:1rem" data-a="newinv">${ic('plus')}Νέα επένδυση</button>`;
  if (done.length) h += `<p class="lh">Πουλημένες</p><div class="list g-save">${done.map(row).join('')}</div>`;
  if (all.length) h += `<p class="note">Οι τιμές δεν ενημερώνονται μόνες τους. Ισχύει ό,τι έγραψες τελευταία.</p>`;
  return h + '</div>';
}

const fld = (id, n, label, ph, v, mode) => `<div class="f"><label for="${id}">${label}</label><input class="tx" id="${id}" data-n="${n}" ${mode ? `inputmode="${mode}"` : 'maxlength="40"'} placeholder="${ph}" value="${esc(v)}" autocomplete="off"></div>`;
const whenSeg = f => `<div class="f"><span class="lb">Πότε τα έβαλες;</span><div class="seg" role="group"><button data-a="iold" data-v="" aria-pressed="${!f.old}">Τον ${C.acc(f.m)}</button><button data-a="iold" data-v="1" aria-pressed="${!!f.old}">Παλιότερα</button></div><p class="note" style="padding:.45rem .1rem 0">${f.old ? 'Δεν αφαιρούνται από κανέναν μήνα.' : `Αφαιρούνται από όσα σου μένουν τον ${C.acc(f.m)}.`}</p></div>`;
Object.assign(SHEETS_X, {
  inv() {
    const f = sheet.f, e = sheet.id;
    let h = head(e ? 'Όνομα και είδος' : 'Νέα επένδυση', { icon: IK[f.kind][1], group: 'save' }) + `<div class="f"><div class="seg" role="group" aria-label="Είδος">${Object.entries(IK).map(([k, v]) => `<button data-a="ikind" data-v="${k}" aria-pressed="${f.kind === k}">${v[0]}</button>`).join('')}</div></div>` + fld('in', 'name', 'Τι αγόρασες;', f.kind === 'crypto' ? 'π.χ. Bitcoin' : f.kind === 'stock' ? 'π.χ. όνομα μετοχής' : 'π.χ. αμοιβαίο', f.name);
    if (!e) h += fld('ia', 'amt', 'Πόσα έβαλες;', '0,00 €', f.amt, 'decimal') + `<div class="two">${fld('iq', 'qty', 'Ποσότητα', 'αν θέλεις', f.qty, 'decimal')}${fld('iw', 'now', 'Αξίζουν τώρα', 'αν θέλεις', f.now, 'decimal')}</div>` + whenSeg(f);
    if (sheet.msg) h += `<div class="res err">${esc(sheet.msg)}</div>`;
    return h + `<div class="btns${e ? '' : ' st'}"><button class="btn" data-a="saveinv">${e ? 'Αποθήκευση' : 'Πρόσθεσε επένδυση'}</button></div>`;
  },
  invd() {
    const i = inv(sheet.id), q = C.invStats(i);
    let h = head(i.name, { icon: IK[i.kind][1], group: 'save' }) + `<div class="val"><div class="big num">${C.fmt(q.closed ? q.sells : q.value)}</div><p class="num">${gain(q)}</p></div><div class="list"><div class="row"><span>Έβαλες</span><b class="num">${C.fmt(q.buys)}</b></div>${q.sells ? `<div class="row"><span>Πήρες από πωλήσεις</span><b class="num">${C.fmt(q.sells)}</b></div>` : ''}${q.qty ? `<div class="row"><span>Έχεις</span><b class="num">${qtxt(i, q.qty)}</b></div>` : ''}${i.mark && !q.closed ? `<div class="row"><span>Τελευταία τιμή</span><b class="num">${i.mark.price && q.qty ? money(i.mark.price) + ', ' : ''}${dstr(i.mark.d)}</b></div>` : ''}</div>
    <div class="btns" style="margin-top:.9rem">${q.closed ? '' : `<button class="btn" data-a="invp">Γράψε τι αξίζει τώρα</button>`}<div class="btns two-b"><button class="btn alt" data-a="invt" data-v="buy">Αγόρασα${q.closed ? '' : ' κι άλλο'}</button>${q.closed ? '' : '<button class="btn alt" data-a="invt" data-v="sell">Πούλησα</button>'}</div></div><p class="lh">Κινήσεις</p><div class="list">`;
    for (const t of i.tx.slice().reverse()) h += `<button class="row" data-a="invt" data-i="${t.id}"><span>${t.t === 'buy' ? 'Αγορά' : t.all ? 'Πώληση όλων' : 'Πώληση'}<small class="num">${[t.qty ? qtxt(i, t.qty) : '', t.m === null ? 'παλιότερα' : C.full(t.m)].filter(Boolean).join(', ')}</small></span><b class="num">${t.t === 'buy' ? '' : '+'}${C.fmt(t.amt)}</b></button>`;
    return h + `</div><div class="btns" style="margin-top:.9rem"><button class="btn line" data-a="invedit">Άλλαξε όνομα ή είδος</button><button class="btn del" data-a="delinv">Διαγραφή επένδυσης</button></div>`;
  },
  invp() {
    const i = inv(sheet.id), q = C.invStats(i), f = sheet.f;
    return head('Τι αξίζει τώρα;', { icon: IK[i.kind][1], group: 'save' }) + (q.qty ? `<div class="f"><div class="seg" role="group"><button data-a="ipm" data-v="one" aria-pressed="${f.mode === 'one'}">Τιμή για ένα</button><button data-a="ipm" data-v="all" aria-pressed="${f.mode === 'all'}">Όλα μαζί</button></div></div>` : '') + fld('ip', 'amt', f.mode === 'one' ? 'Πόσο έχει το ένα;' : 'Πόσο αξίζουν όλα μαζί;', '0,00 €', f.amt, 'decimal') + `<div class="res" id="ires"></div><div class="btns"><button class="btn" data-a="saveinvp">Αποθήκευση</button></div>`;
  },
  invt() {
    const i = inv(sheet.id), f = sheet.f, sell = f.t === 'sell';
    let h = head(sell ? 'Πώληση' : 'Αγορά', { icon: IK[i.kind][1], group: 'save' }) + fld('ta', 'amt', sell ? 'Πόσα πήρες;' : 'Πόσα έβαλες;', '0,00 €', f.amt, 'decimal');
    if (!(sell && f.all)) h += fld('tq', 'qty', 'Ποσότητα', 'αν θέλεις', f.qty, 'decimal');
    h += sell ? `<label class="sw"><span>Τα πούλησα όλα</span><input type="checkbox" data-n="all"${f.all ? ' checked' : ''}></label><label class="sw"><span>Μπήκαν στα λεφτά του μήνα<small>Προστίθενται στον ${C.acc(f.m)}</small></span><input type="checkbox" data-n="inm"${f.old ? '' : ' checked'}></label>` : whenSeg(f);
    if (sheet.msg) h += `<div class="res err">${esc(sheet.msg)}</div>`;
    return h + `<div class="btns"><button class="btn" data-a="saveinvt">${sheet.tx ? 'Αποθήκευση' : sell ? 'Πρόσθεσε πώληση' : 'Πρόσθεσε αγορά'}</button>${sheet.tx ? '<button class="btn del" data-a="delinvt">Διαγραφή</button>' : ''}</div>`;
  },
});
const oops = m => { sheet.msg = m; paint(); $('.sheet .err').scrollIntoView({ block: 'center' }); };
const price = t => { const p = C.parseNum(t); return p === null ? null : p; };
const later = i => Math.max(Date.now(), 1 + Math.max(0, i.mark ? i.mark.at : 0, ...i.tx.map(t => t.ts)));
Object.assign(A_X, {
  seg(d) { seg = d.v; lastKey = ''; render(); },
  newinv() { open({ t: 'inv', id: null, f: { kind: 'stock', name: '', amt: '', qty: '', now: '', old: '', m: now } }); },
  invedit() { const i = inv(sheet.id); open({ t: 'inv', id: i.id, f: { kind: i.kind, name: i.name } }); },
  ikind(d) { sheet.f.kind = d.v; paint(); }, iold(d) { sheet.f.old = d.v; paint(); },
  inv(d) { open({ t: 'invd', id: d.i }); },
  saveinv() {
    const s = sheet, f = s.f, name = f.name.trim(); if (!name) return oops('Γράψε τι αγόρασες.');
    if (s.id) { open({ t: 'invd', id: s.id }); change(() => Object.assign(inv(s.id), { name, kind: f.kind }), 'Αποθηκεύτηκε'); return paint(); }
    const amt = C.parse(f.amt), val = C.parse(f.now), qty = C.parseNum(f.qty), ts = Date.now(); if (!amt) return oops('Γράψε πόσα έβαλες.');
    const i = { id: C.id(), name, kind: f.kind, tx: [{ id: C.id(), t: 'buy', amt, qty, m: f.old ? null : f.m, ts }], mark: val ? { val, price: qty ? val / 100 / qty : null, at: ts + 1, d: C.iso() } : null };
    close(); change(() => S.inv.push(i), `Προστέθηκε: ${name}`);
  },
  invp() { const i = inv(sheet.id), q = C.invStats(i); open({ t: 'invp', id: i.id, f: { mode: q.qty ? 'one' : 'all', amt: '' } }); ires(); $('#ip').focus(); },
  ipm(d) { sheet.f.mode = d.v; sheet.f.amt = ''; paint(); ires(); $('#ip').focus(); },
  saveinvp() { const s = sheet, r = iread(); if (!r) return ires(true); open({ t: 'invd', id: s.id }); change(() => { const i = inv(s.id); i.mark = { ...r, at: later(i), d: C.iso() }; }, 'Αποθηκεύτηκε'); paint(); },
  invt(d) {
    const i = inv(sheet.id), t = d.i && i.tx.find(x => x.id === d.i);
    open({ t: 'invt', id: i.id, tx: t ? t.id : null, f: t ? { t: t.t, amt: C.toInput(t.amt), qty: t.qty ? C.fmtNum(t.qty).replace(/\./g, '') : '', all: !!t.all, old: t.m === null ? '1' : '', m: t.m === null ? now : t.m } : { t: d.v, amt: '', qty: '', all: false, old: '', m: now } });
  },
  saveinvt() {
    const s = sheet, f = s.f, amt = C.parse(f.amt), qty = f.t === 'sell' && f.all ? null : C.parseNum(f.qty); if (!amt) return oops(f.t === 'sell' ? 'Γράψε πόσα πήρες.' : 'Γράψε πόσα έβαλες.');
    const i0 = inv(s.id), has = C.invStats(i0).qty; if (f.t === 'sell' && !s.tx && qty && has && qty > has * 1.0000001) return oops(`Έχεις μόνο ${C.fmtNum(has)}.`);
    open({ t: 'invd', id: s.id });
    change(() => { const i = inv(s.id), old = i.tx.find(x => x.id === s.tx), t = { id: s.tx || C.id(), t: f.t, amt, qty, m: f.old ? null : f.m, ts: old ? old.ts : later(i) }; if (f.t === 'sell' && f.all) t.all = true; i.tx = i.tx.filter(x => x.id !== t.id).concat(t).sort((a, b) => a.ts - b.ts); }, 'Αποθηκεύτηκε'); paint();
  },
  delinvt() { const s = sheet, i = inv(s.id); if (i.tx.length === 1) return A.delinv(); open({ t: 'invd', id: s.id }); change(() => { const i = inv(s.id); i.tx = i.tx.filter(t => t.id !== s.tx); }, 'Διαγράφηκε'); paint(); },
  delinv() { const s = sheet; close(); change(() => { S.inv = S.inv.filter(i => i.id !== s.id); }, 'Διαγράφηκε'); },
});
function iread() { const i = inv(sheet.id), q = C.invStats(i), f = sheet.f; if (f.mode === 'one') { const p = price(f.amt); return p ? { price: p, val: Math.round(p * q.qty * 100) } : null; } const v = C.parse(f.amt); return v === null ? null : { val: v, price: q.qty && v ? v / 100 / q.qty : null }; }
function ires(err) {
  const el = $('#ires'); if (!el) return; const r = iread(), q = C.invStats(inv(sheet.id)); el.className = 'res' + (err ? ' err' : '');
  if (!r) { el.textContent = err ? 'Γράψε ένα ποσό.' : `Έβαλες ${C.fmt(q.buys)}.`; return; }
  const g = r.val + q.sells - q.buys; el.innerHTML = `Αξίζουν ${eur(r.val)}, ${gain({ known: true, gain: g, buys: q.buys, pct: q.buys ? g / q.buys : 0 })}`;
}
function investInput(x, n) {
  const f = sheet.f; if (!/^inv/.test(sheet.t)) return false;
  if (sheet.msg && !/^(all|inm)$/.test(n)) { sheet.msg = ''; const e = $('.sheet .err'); if (e) e.remove(); }
  if (n === 'all') { f.all = x.checked; paint(); } else if (n === 'inm') f.old = x.checked ? '' : '1';
  else { if (x.inputMode === 'decimal') x.value = x.value.replace(/[^\d.,]/g, ''); f[n] = x.value; if (sheet.t === 'invp') ires(); }
  return true;
}
