/* ---------- Παρέες: κοινά έξοδα ---------- */
const GT = { trip: ['Ταξίδι', 'plane'], home: ['Σπίτι', 'house'], out: ['Έξοδος', 'beer'], misc: ['Άλλο', 'users'] };
const GC = { stay: ['Διαμονή', 'bed-double'], food: ['Φαγητό', 'utensils'], drink: ['Καφές, ποτό', 'coffee'], fuel: ['Βενζίνη', 'fuel'], tick: ['Εισιτήρια', 'ticket'], fun: ['Διασκέδαση', 'party-popper'], super: ['Σούπερ', 'shopping-cart'], bills: ['Λογαριασμοί', 'zap'], gift: ['Δώρο', 'gift'], misc: ['Άλλο', 'tag'] };
const GORD = { trip: 'food stay drink fuel tick fun super gift misc', home: 'super bills food drink fun gift misc', out: 'food drink tick fun fuel gift misc', misc: 'food drink super bills fuel tick fun gift misc' };
const gcat = c => GC[c] || GC.misc;
const grp = id => S.groups.find(g => g.id === id);
const nm = (g, id) => id === g.me ? 'Εσύ' : (g.members.find(m => m.id === id) || {}).name || '?';
const real = (g, id) => (g.members.find(m => m.id === id) || {}).name || '?';
const dstr = d => `${+d.slice(8)}/${+d.slice(5, 7)}${Math.abs(C.dIdx(d) - now) > 6 ? '/' + d.slice(0, 4) : ''}`;
const myBal = g => g.me ? C.balances(g).get(g.me) : 0;
const owe = (v, g) => v > 0 ? 'Σου χρωστάνε' : v < 0 ? 'Χρωστάς' : C.settle(g).length ? 'Εσύ είσαι εντάξει' : 'Είστε πάτσι';
const people = n => n === 1 ? '1 άτομο' : n + ' άτομα';
const ava = (g, id) => `<i class="ava${id === g.me ? ' me' : ''}">${esc([...real(g, id)][0] || '?')}</i>`;

function groupsView() {
  let h = `<div class="bar"><h1 class="l">Παρέες</h1></div>`;
  if (!S.groups.length) h += `<div class="empty"><b>Μοιράσου έξοδα με άλλους</b>Για ταξίδια, σπίτι ή έξοδο. Γράφεις ποιος πλήρωσε και βλέπεις ποιος χρωστάει σε ποιον.</div>`;
  else {
    const b = S.groups.map(myBal), plus = b.filter(v => v > 0).reduce((a, v) => a + v, 0), minus = -b.filter(v => v < 0).reduce((a, v) => a + v, 0);
    h += `<div class="sum duo"><div><p>Σου χρωστάνε</p><div class="big num">${C.fmt(plus)}</div></div><div><p>Χρωστάς</p><div class="big num${minus ? ' neg' : ''}">${C.fmt(minus)}</div></div></div>`;
  }
  h += `<div class="sec">`;
  if (S.groups.length) {
    h += `<div class="list g-other">`;
    for (const g of S.groups) { const v = myBal(g); h += `<button class="row" data-a="grp" data-g="${g.id}"><i class="dot">${ic(GT[g.type][1])}</i><span>${esc(g.name)}<small>${esc(g.members.filter(m => m.id !== g.me).map(m => m.name).join(', '))}</small></span><span class="rt"><b class="num${v < 0 ? ' neg' : ''}">${v ? C.fmt(Math.abs(v)) : ic('check')}</b><small>${owe(v, g)}</small></span></button>`; }
    h += `</div>`;
  }
  return h + `<div class="btns" style="margin-top:1rem"><button class="btn" data-a="newgrp">${ic('plus')}Νέα παρέα ή ταξίδι</button><button class="btn line" data-a="import">${WEB.imp}</button></div></div>`;
}

function groupView() {
  const g = grp(gid), t = C.totals(g), v = myBal(g), pays = C.settle(g), items = C.live(g).slice().sort((a, b) => a.d < b.d ? 1 : a.d > b.d ? -1 : b.u - a.u);
  let h = `<div class="bar"><button class="ib" data-a="grpback" aria-label="Πίσω">${ic('chevron-left')}</button><h1 class="l" style="padding-left:0">${esc(g.name)}</h1><button class="ib" data-a="editgrp" aria-label="Ρυθμίσεις παρέας">${ic('settings')}</button></div>
  <div class="sum"><p>${owe(v, g)}</p><div class="big num${v < 0 ? ' neg' : ''}">${C.fmt(Math.abs(v))}</div>
  <button class="ln" data-a="gtot"><span>Σύνολο παρέας</span><b class="num">${C.fmt(t.all)}${ic('chevron-right')}</b></button><div class="ln"><span>Πλήρωσες εσύ</span><b class="num">${C.fmt(t.paid.get(g.me) || 0)}</b></div><div class="ln"><span>Το μερίδιό σου</span><b class="num">${C.fmt(t.share.get(g.me) || 0)}</b></div></div>
  <div class="sec"><div class="btns two-b"><button class="btn" data-a="gexp">${ic('plus')}Νέο έξοδο</button><button class="btn alt" data-a="gshare">${ic('share-2')}Στείλε</button></div>`;
  if (items.length) {
    h += `<p class="lh">Ποιος χρωστάει σε ποιον</p><div class="list">`;
    if (!pays.length) h += `<div class="row">${ic('check')}<span>Είστε πάτσι. Κανείς δεν χρωστάει.</span></div>`;
    for (const p of pays) {
      const a = p.from === g.me, b = p.to === g.me, o = a ? p.to : p.from;
      h += `<button class="row" data-a="gpay" data-f="${p.from}" data-t="${p.to}" data-v="${p.amt}">${ava(g, o)}<span>${a || b ? `${esc(real(g, o))}<small>${a ? 'Χρωστάς' : 'Σου χρωστάει'}</small>` : `${esc(real(g, p.from))} <span class="to">${ic('arrow-right')}</span> ${esc(real(g, p.to))}`}</span><span class="rt"><b class="num${a ? ' neg' : ''}">${C.fmt(p.amt)}</b><small class="pen">Εξόφληση</small></span></button>`;
    }
    h += `</div><p class="lh">Κινήσεις</p><div class="list g-other">`;
    for (const i of items) {
      if (i.k === 'pay') h += `<button class="row" data-a="gpay" data-i="${i.id}"><i class="dot soft">${ic('check')}</i><span>${esc(nm(g, i.by))} <span class="to">${ic('arrow-right')}</span> ${esc(nm(g, i.to))}<small>Εξόφληση, ${dstr(i.d)}</small></span><b class="num">${C.fmt(i.amt)}</b></button>`;
      else { const mine = C.shares(i).get(g.me); h += `<button class="row" data-a="gexp" data-i="${i.id}"><i class="dot">${ic(gcat(i.cat)[1])}</i><span>${esc(i.note || gcat(i.cat)[0])}<small>${i.by === g.me ? 'Πλήρωσες εσύ' : 'Πλήρωσε: ' + esc(real(g, i.by))}, ${dstr(i.d)}</small></span><span class="rt"><b class="num">${C.fmt(i.amt)}</b><small class="num">${mine ? 'εσύ ' + C.fmt(mine) : 'χωρίς εσένα'}</small></span></button>`; }
    }
    h += '</div>';
  } else h += `<p class="note">Βάλε το πρώτο έξοδο: ποσό, ποιος πλήρωσε, τέλος. Μοιράζεται στα ίσα, εκτός αν το αλλάξεις.</p>`;
  return h + '</div>';
}

/* --- φύλλα --- */
const chipRow = (label, inner) => `<div class="chips" role="group" aria-label="${label}">${inner}</div>`;
function gexpSplit() { // τι ισχύει τώρα στη φόρμα
  const s = sheet, g = grp(s.g), amt = C.parse(s.v) || 0;
  if (s.mode === 'amt') { const parts = g.members.map(m => [m.id, C.parse(s.parts[m.id]) || 0]).filter(p => p[1]), t = parts.reduce((a, p) => a + p[1], 0); return { parts, rest: amt - t, sum: t }; }
  return { who: g.members.map(m => m.id).filter(m => s.who.includes(m)), rest: 0 };
}
function gexpLine() {
  const g = grp(sheet.g), x = gexpSplit(), amt = C.parse(sheet.v) || 0;
  if (sheet.mode === 'amt') return ['Με διαφορετικά ποσά', x.rest ? (x.rest > 0 ? `Μένουν ${C.fmt(x.rest)} να μοιραστούν` : `Περισσεύουν ${C.fmt(-x.rest)}`) : people(x.parts.length)];
  const n = x.who.length, all = n === g.members.length;
  return [all ? 'Για όλους, στα ίσα' : 'Για: ' + x.who.map(w => nm(g, w)).join(', '), amt && n ? `${C.fmt(Math.round(amt / n))} ο καθένας` : people(n)];
}
const shareText = g => {
  const t = C.totals(g), p = C.settle(g), L = [`${g.name}`, `Σύνολο ${C.fmt(t.all)}`, '', 'Πλήρωσαν'];
  for (const m of g.members) L.push(`${m.name}: ${C.fmt(t.paid.get(m.id))} (αναλογούν ${C.fmt(t.share.get(m.id))})`);
  L.push('', p.length ? 'Για να είστε πάτσι' : 'Είστε πάτσι, κανείς δεν χρωστάει.'); for (const x of p) L.push(`${real(g, x.from)} → ${real(g, x.to)}: ${C.fmt(x.amt)}`);
  return L.join('\n').replace(/\u00a0/g, ' ');
};
Object.assign(SHEETS_X, {
  grp() {
    const f = sheet.f, g = sheet.id && grp(sheet.id), known = [...new Set(S.groups.flatMap(x => x.members.filter(m => m.id !== x.me).map(m => m.name)))].filter(n => !f.mem.some(m => m.name.trim() === n)).slice(0, 12);
    let h = head(g ? 'Αλλαγή παρέας' : 'Νέα παρέα', { icon: 'users', group: 'other' });
    h += `<div class="f"><div class="seg4" role="group" aria-label="Είδος">${Object.entries(GT).map(([k, [n, i]]) => `<button data-a="gtype" data-v="${k}" aria-pressed="${f.type === k}">${ic(i)}${n}</button>`).join('')}</div></div>
    <div class="f"><label for="gn">Όνομα</label><input class="tx" id="gn" data-n="name" maxlength="40" placeholder="${f.type === 'trip' ? 'π.χ. Νάξος' : f.type === 'home' ? 'π.χ. Σπίτι' : 'π.χ. Παρασκευή βράδυ'}" value="${esc(f.name)}" autocomplete="off"></div><div class="f"><span class="lb">Ποιοι είστε;</span>`;
    f.mem.forEach((m, k) => { h += `<div class="mem"><input class="tx" data-n="mem" data-k="${k}" maxlength="30" aria-label="${m.me ? 'Το όνομά σου' : 'Όνομα'}" placeholder="${m.me ? 'Το όνομά σου' : 'Όνομα'}" value="${esc(m.name)}" autocomplete="off">${m.me ? '<span>εσύ</span>' : `<button class="ib" data-a="memdel" data-k="${k}" aria-label="Βγάλε">${ic('x')}</button>`}</div>`; });
    if (known.length) h += chipRow('Από άλλες παρέες', known.map(n => `<button class="chip" data-a="memadd" data-v="${esc(n)}">${esc(n)}</button>`).join(''));
    h += `<button class="btn line" data-a="memadd">${ic('user-plus')}Πρόσθεσε άτομο</button></div>`;
    h += `<label class="sw"><span>Μετράει στον μήνα μου<small>Μόνο το μερίδιό σου, όχι όσα πληρώνεις για άλλους</small></span><input type="checkbox" data-n="count"${f.count ? ' checked' : ''}></label>`;
    if (sheet.msg) h += `<div class="res err">${esc(sheet.msg)}</div>`;
    return h + `<div class="btns${g ? '' : ' st'}"><button class="btn" data-a="savegrp">${g ? 'Αποθήκευση' : 'Φτιάξε παρέα'}</button>${g ? '<button class="btn del" data-a="delgrp">Διαγραφή παρέας</button>' : ''}</div>`;
  },
  gexp() {
    const s = sheet, g = grp(s.g);
    if (s.pane) {
      let h = head('Για ποιους;', { icon: 'users', group: 'other' }) + `<div class="f"><div class="seg" role="group"><button data-a="gmode" data-v="eq" aria-pressed="${s.mode === 'eq'}">Στα ίσα</button><button data-a="gmode" data-v="amt" aria-pressed="${s.mode === 'amt'}">Με ποσά</button></div></div><div class="list" style="margin-bottom:.9rem">`;
      const amt = C.parse(s.v) || 0, eq = s.mode === 'eq' ? C.shares({ id: s.id || 'x', amt, who: gexpSplit().who.length ? gexpSplit().who : g.members.map(m => m.id) }) : null;
      for (const m of g.members) h += s.mode === 'eq'
        ? `<label class="row sw" style="padding:.4rem .9rem">${ava(g, m.id)}<span>${esc(nm(g, m.id))}${s.who.includes(m.id) && amt ? `<small class="num">${C.fmt(eq.get(m.id) || 0)}</small>` : ''}</span><input type="checkbox" data-n="who" data-k="${m.id}"${s.who.includes(m.id) ? ' checked' : ''}></label>`
        : `<label class="row">${ava(g, m.id)}<span>${esc(nm(g, m.id))}</span><input class="tx mini" data-n="part" data-k="${m.id}" inputmode="decimal" placeholder="0 €" value="${esc(s.parts[m.id] || '')}" autocomplete="off"></label>`;
      return h + `</div><div class="res" id="gres"></div><div class="btns st"><button class="btn" data-a="gpane" data-v="0">Εντάξει</button></div>`;
    }
    const line = gexpLine();
    return head(s.id ? 'Αλλαγή εξόδου' : 'Νέο έξοδο', { icon: gcat(s.c)[1], group: 'other' }) + amtBox()
      + chipRow('Κατηγορία', GORD[g.type].split(' ').map(c => `<button class="chip ico${s.c === c ? ' on' : ''}" data-a="gcat" data-v="${c}">${ic(GC[c][1])}${GC[c][0]}</button>`).join(''))
      + `<p class="cap">Ποιος πλήρωσε;</p>` + chipRow('Ποιος πλήρωσε', g.members.slice().sort((a, b) => (b.id === g.me) - (a.id === g.me)).map(m => `<button class="chip${s.by === m.id ? ' on' : ''}" data-a="gby" data-v="${m.id}">${esc(nm(g, m.id))}</button>`).join(''))
      + keypad() + `<button class="have${s.msg ? ' bad' : ''}" data-a="gpane" data-v="1"><span id="gline">${esc(line[0])}<small class="num">${esc(line[1])}</small></span><b>Άλλαξέ το</b></button>
      <div class="nd"><input class="tx" data-n="note" maxlength="40" placeholder="Τι ήταν;" aria-label="Περιγραφή" value="${esc(s.note)}" autocomplete="off" enterkeyhint="done"><input class="tx" type="date" data-n="date" aria-label="Ημερομηνία" value="${s.d}"></div>
      <div class="btns${s.id ? '' : ' st'}"><button class="btn" data-a="savegexp">${s.id ? 'Αποθήκευση' : 'Πρόσθεσε'}</button>${s.id ? '<button class="btn del" data-a="delgi">Διαγραφή</button>' : ''}</div>`;
  },
  gpay() {
    const g = grp(sheet.g);
    return head(sheet.id ? 'Εξόφληση που έγινε' : 'Εξόφληση', { icon: 'check', group: 'other' }) + `<div class="pay">${ava(g, sheet.f)}<b>${esc(nm(g, sheet.f))}</b>${ic('arrow-right')}${ava(g, sheet.to)}<b>${esc(nm(g, sheet.to))}</b></div>` + amtBox() + `<p class="note" style="text-align:center;padding:0 0 .5rem">Άλλαξε το ποσό αν δόθηκε μόνο ένα μέρος.</p>` + keypad()
      + `<div class="btns"><button class="btn" data-a="savegpay">${sheet.id ? 'Αποθήκευση' : 'Τα λεφτά δόθηκαν'}</button>${sheet.id ? '<button class="btn del" data-a="delgi">Διαγραφή</button>' : ''}</div>`;
  },
  gshare() {
    return head('Στείλε στην παρέα', { icon: 'share-2', group: 'other' }) + `<div class="list"><button class="row" data-a="sendtext"><span>Τον λογαριασμό, σαν μήνυμα<small>Ποιος πλήρωσε και ποιος χρωστάει. Το διαβάζουν όλοι.</small></span>${ic('chevron-right')}</button><button class="row" data-a="sendfile"><span>Την παρέα, σαν αρχείο<small>Για όποιον έχει το «Τι μένει» και θέλει να βάζει κι αυτός έξοδα</small></span>${ic('chevron-right')}</button></div><p class="note">Οι αλλαγές δεν περνάνε μόνες τους στα άλλα κινητά. Όποιος προσθέσει έξοδα ξαναστέλνει το αρχείο, και όταν το ανοίξεις ενώνονται με τα δικά σου χωρίς να μπουν διπλά.</p><pre class="prev">${esc(shareText(grp(sheet.g)))}</pre>`;
  },
  gtot() {
    const g = grp(sheet.g), t = C.totals(g), top = Math.max(1, ...t.cats.map(c => c[1]));
    let h = head('Σύνολα', { icon: GT[g.type][1], group: 'other' }) + `<p class="lh" style="padding-top:.5rem">Ποιος πλήρωσε</p><div class="list">`;
    for (const m of g.members) h += `<div class="row">${ava(g, m.id)}<span>${esc(nm(g, m.id))}<small class="num">Αναλογούν ${C.fmt(t.share.get(m.id))}</small></span><b class="num">${C.fmt(t.paid.get(m.id))}</b></div>`;
    h += `</div>`; if (t.cats.length) h += `<p class="lh">Πού πήγαν</p><div class="list">${t.cats.map(([c, v]) => `<div class="row cb">${ic(gcat(c)[1])}<span>${gcat(c)[0]}<i class="hb"><i style="width:${v / top * 100}%"></i></i></span><b class="num">${C.fmt(v)}</b></div>`).join('')}</div>`;
    return h;
  },
  who() {
    const g = sheet.inc;
    return head(g.name, { icon: GT[g.type][1], group: 'other' }) + `<p style="padding:.25rem 0 .9rem">Ποιος είσαι εσύ σε αυτή την παρέα;</p><div class="list">${g.members.map(m => `<button class="row" data-a="iam" data-v="${m.id}">${ava(g, m.id)}<span>${esc(m.name)}</span>${ic('chevron-right')}</button>`).join('')}</div>`;
  },
  restore() { return head('Να αντικατασταθούν όλα;') + `<p style="padding:.25rem 0 1rem">Τα στοιχεία που έχεις τώρα στην εφαρμογή θα σβηστούν και θα μπουν αυτά του αντιγράφου.</p><div class="btns"><button class="btn" data-a="restoreYes">Βάλε το αντίγραφο</button><button class="btn line" data-a="close">Άκυρο</button></div>`; },
});

/* --- ενέργειες --- */
const gput = (g, i) => { const k = g.items.findIndex(x => x.id === i.id); k < 0 ? g.items.push(i) : g.items[k] = i; };
Object.assign(A_X, {
  grp(d) { gid = d.g; render(); }, grpback() { gid = null; render(); },
  newgrp() { open({ t: 'grp', id: null, f: { type: 'trip', name: '', mem: [{ id: C.id(), name: S.me, me: true }, { id: C.id(), name: '' }], count: true } }); },
  editgrp() { const g = grp(gid); open({ t: 'grp', id: g.id, f: { type: g.type, name: g.name, mem: g.members.map(m => ({ ...m, me: m.id === g.me })).sort((a, b) => !!b.me - !!a.me), count: g.count } }); },
  gtype(d) { sheet.f.type = d.v; paint(); },
  memadd(d) { const m = sheet.f.mem; if (d.v) { const e = m.find(x => !x.me && !x.name.trim()); e ? e.name = d.v : m.push({ id: C.id(), name: d.v }); paint(); return; } m.push({ id: C.id(), name: '' }); paint(); const l = document.querySelectorAll('[data-n=mem]'); l[l.length - 1].focus(); },
  memdel(d) { const f = sheet.f, m = f.mem[d.k], g = sheet.id && grp(sheet.id); if (g && C.used(g, m.id)) { sheet.msg = `${m.name}: υπάρχει σε έξοδα της παρέας, δεν βγαίνει.`; return paint(); } f.mem.splice(d.k, 1); sheet.msg = ''; paint(); },
  savegrp() {
    const s = sheet, f = s.f, mem = f.mem.map(m => ({ ...m, name: m.name.replace(/\s+/g, ' ').trim() })), me = mem.find(m => m.me), g = s.id && grp(s.id), low = n => n.toLocaleLowerCase('el');
    const blank = mem.find(m => !m.me && !m.name && g && C.used(g, m.id)), list = mem.filter(m => m.name), msg = me && !me.name ? 'Γράψε το όνομά σου, για να το βλέπουν οι άλλοι.' : blank ? 'Ένα άτομο με έξοδα έμεινε χωρίς όνομα.' : list.length < 2 ? 'Βάλε τουλάχιστον ένα άτομο ακόμα.' : new Set(list.map(m => low(m.name))).size < list.length ? 'Δύο άτομα έχουν το ίδιο όνομα.' : '';
    if (msg) { s.msg = msg; paint(); $('.sheet .err').scrollIntoView({ block: 'center' }); return; }
    const members = list.map(({ id, name }) => ({ id, name })), name = f.name.trim() || GT[f.type][0]; close();
    change(() => { if (me) S.me = me.name; if (g) { const keep = new Map(members.map(m => [m.id, m])); Object.assign(g, { name, type: f.type, count: f.count, u: Date.now(), members: g.members.filter(m => keep.has(m.id)).map(m => keep.get(m.id)).concat(members.filter(m => !g.members.some(x => x.id === m.id))) }); } else { const id = C.id(); S.groups.unshift({ id, name, type: f.type, members, items: [], me: me.id, count: f.count, u: Date.now() }); gid = id; } }, g ? 'Αποθηκεύτηκε' : `Έτοιμη: ${name}`);
  },
  delgrp() { const s = sheet; close(); gid = null; change(() => { S.groups = S.groups.filter(g => g.id !== s.id); }, 'Διαγράφηκε από το κινητό σου'); },
  gexp(d) {
    const g = grp(gid), i = d.i && g.items.find(x => x.id === d.i), all = g.members.map(m => m.id);
    open(i ? { t: 'gexp', g: g.id, id: i.id, v: C.toInput(i.amt), fresh: true, c: GC[i.cat] ? i.cat : 'misc', by: i.by, note: i.note || '', d: i.d, mode: i.parts ? 'amt' : 'eq', who: i.who || i.parts.map(p => p[0]), parts: i.parts ? Object.fromEntries(i.parts.map(p => [p[0], C.toInput(p[1])])) : {} }
      : { t: 'gexp', g: g.id, id: null, v: '', c: GORD[g.type].split(' ')[0], by: g.me || all[0], note: '', d: C.iso(), mode: 'eq', who: all, parts: {} });
  },
  gcat(d) { sheet.c = d.v; $('.sh .dot').innerHTML = ic(gcat(d.v)[1]); document.querySelectorAll('[data-a=gcat]').forEach(b => b.classList.toggle('on', b.dataset.v === d.v)); },
  gby(d) { sheet.by = d.v; document.querySelectorAll('[data-a=gby]').forEach(b => b.classList.toggle('on', b.dataset.v === d.v)); },
  gmode(d) { const s = sheet; if (s.mode === d.v) return; if (d.v === 'amt' && !Object.keys(s.parts).length && C.parse(s.v)) for (const [k, a] of C.shares({ id: 'x', amt: C.parse(s.v), who: s.who.length ? s.who : grp(s.g).members.map(m => m.id) })) s.parts[k] = C.toInput(a); s.mode = d.v; paint(); gres(); },
  gpane(d) {
    const s = sheet; if (d.v === '0') { const x = gexpSplit(); if (s.mode === 'eq' && !x.who.length) return gres(true); if (s.mode === 'amt') { if (!x.sum) return gres(true); if (!C.parse(s.v)) s.v = C.toInput(x.sum); else if (x.rest) return gres(true); } s.msg = ''; }
    s.pane = +d.v; paint(); $('.sheet').scrollTop = 0; if (s.pane) gres();
  },
  savegexp() {
    const s = sheet, amt = C.parse(s.v); if (!amt) { s.err = true; $('.amt').outerHTML = amtBox(); $('.sheet').scrollTop = 0; return; }
    const x = gexpSplit(); if (x.rest || (x.who && !x.who.length)) { s.pane = 1; paint(); return gres(true); }
    const it = { id: s.id || C.id(), k: 'exp', amt, by: s.by, d: s.d, u: Date.now(), cat: s.c, note: s.note.trim() }; x.who ? it.who = x.who : it.parts = x.parts; close();
    change(() => gput(grp(s.g), it), s.id ? 'Αποθηκεύτηκε' : `${it.note || gcat(it.cat)[0]}: ${C.fmt(amt)}`);
  },
  delgi() { const s = sheet; close(); change(() => { const i = grp(s.g).items.find(x => x.id === s.id); i.del = true; i.u = Date.now(); }, 'Διαγράφηκε'); },
  gpay(d) { const g = grp(gid), i = d.i && g.items.find(x => x.id === d.i); open(i ? { t: 'gpay', g: g.id, id: i.id, f: i.by, to: i.to, d: i.d, v: C.toInput(i.amt), fresh: true } : { t: 'gpay', g: g.id, id: null, f: d.f, to: d.t, d: C.iso(), v: C.toInput(+d.v), fresh: true }); },
  savegpay() { const s = sheet, amt = C.parse(s.v); if (!amt) return bad(); close(); change(() => gput(grp(s.g), { id: s.id || C.id(), k: 'pay', amt, by: s.f, to: s.to, d: s.d, u: Date.now() }), s.id ? 'Αποθηκεύτηκε' : `Δόθηκαν ${C.fmt(amt)}`); },
  gtot() { open({ t: 'gtot', g: gid }); }, gshare() { open({ t: 'gshare', g: gid }); },
  sendtext() { const t = shareText(grp(sheet.g)); close(); if (N) return N.shareText(t); if (navigator.share) return navigator.share({ text: t }).catch(() => {}); navigator.clipboard && navigator.clipboard.writeText(t); toast('Αντιγράφηκε'); },
  sendfile() {
    const g = grp(sheet.g), { me, count, ...pub } = g, t = JSON.stringify({ app: 'timenei', kind: 'group', v: 1, group: pub }), name = 'parea-' + (g.name.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'timenei') + '.json'; close();
    if (N) return N.shareFile(name, t); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], { type: 'application/json' })); a.download = name; a.click();
  },
  iam(d) { const g = sheet.inc; close(); tab = 'group'; gid = g.id; change(() => { g.me = d.v; g.count = true; if (!S.me) S.me = real(g, d.v); S.groups.unshift(g); }, `Μπήκε: ${g.name}`); },
  restoreYes() { const o = sheet.o; close(); view = now; gid = null; change(() => { S = o; }, 'Τα στοιχεία σου επέστρεψαν'); },
});
function gres(err) {
  const el = $('#gres'); if (!el) return; const x = gexpSplit(), amt = C.parse(sheet.v) || 0, eq = sheet.mode === 'eq';
  el.className = 'res' + (err ? ' err' : ''); 
  el.textContent = eq ? (x.who.length ? (amt ? `${C.fmt(Math.round(amt / x.who.length))} ο καθένας` : people(x.who.length)) : 'Διάλεξε τουλάχιστον ένα άτομο.')
    : !amt ? (x.sum ? `Σύνολο ${C.fmt(x.sum)}` : 'Γράψε πόσο αναλογεί στον καθένα.') : x.rest > 0 ? `Μένουν ${C.fmt(x.rest)} από τα ${C.fmt(amt)}` : x.rest < 0 ? `Περισσεύουν ${C.fmt(-x.rest)} από τα ${C.fmt(amt)}` : `Βγαίνει ακριβώς ${C.fmt(amt)}`;
}
function groupInput(x, n) {
  const f = sheet.f, s = sheet;
  if (s.msg && (n === 'mem' || n === 'name')) { s.msg = ''; const e = $('.sheet .err'); if (e) e.remove(); }
  if (n === 'mem') f.mem[x.dataset.k].name = x.value; else if (n === 'count') f.count = x.checked;
  else if (n === 'who') { const k = x.dataset.k; s.who = x.checked ? s.who.concat(k) : s.who.filter(w => w !== k); paint(); gres(); }
  else if (n === 'part') { x.value = x.value.replace(/[^\d.,]/g, ''); s.parts[x.dataset.k] = x.value; gres(); }
  else if (n === 'date') { if (/^20\d\d-/.test(x.value)) s.d = x.value; }
  else return false; return true;
}
/* αρχείο που άνοιξε: παρέα από φίλο ή ολόκληρο αντίγραφο */
function restore(t) {
  let o = null; try { o = JSON.parse(t); } catch (e) {}
  if (o && o.kind === 'group') {
    const g = C.normGroup(o.group); if (!g) return toast('Το αρχείο της παρέας δεν διαβάζεται'); g.me = null;
    const mine = grp(g.id); if (!mine) return open({ t: 'who', inc: g });
    const r = C.merge(mine, g); if (sheet) close(); tab = 'group'; gid = g.id;
    if (!r.added && !r.changed && r.g.u === mine.u && r.g.members.length === mine.members.length) { render(); return toast(`${g.name}: τα είχες ήδη όλα`); }
    return change(() => { S.groups = S.groups.map(x => x.id === g.id ? r.g : x); }, r.added || r.changed ? `${g.name}: ${[r.added && (r.added === 1 ? '1 νέο' : r.added + ' νέα'), r.changed && (r.changed === 1 ? '1 αλλαγή' : r.changed + ' αλλαγές')].filter(Boolean).join(', ')}` : `${g.name}: ενημερώθηκε`);
  }
  o = C.normalize(o); if (!o) return toast('Αυτό το αρχείο δεν είναι αντίγραφο της εφαρμογής');
  open({ t: 'restore', o });
}
