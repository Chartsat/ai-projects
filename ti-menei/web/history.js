/* ---------- Ιστορικό και ημερολόγιο πληρωμών (υποσελίδες του Μήνα) ---------- */
const SH = ['Ιαν', 'Φεβ', 'Μάρ', 'Απρ', 'Μάι', 'Ιούν', 'Ιούλ', 'Αύγ', 'Σεπ', 'Οκτ', 'Νοέ', 'Δεκ'], short = m => SH[m % 12];
const today = () => C.iso();
const EV = { 1: 'κάθε μήνα', 2: 'κάθε 2 μήνες', 3: 'κάθε 3 μήνες', 6: 'κάθε 6 μήνες', 12: 'κάθε χρόνο' }, evTxt = e => C.repeats(e) ? EV[C.gap(e)] : '';
/* συνδρομές και ό,τι πληρώνεται μία φορά τον χρόνο «ανανεώνονται», οι λογαριασμοί «λήγουν» */
const isRen = e => e.cat === 'subs' || e.cat === 'gym' || (C.repeats(e) && C.gap(e) === 12);
const nameOf = e => isRen(e) && e.note ? e.note : cat(e.cat).name;
const dueTxt = (e, m) => { const d = C.dueOf(e, m); return C.isPaid(e, m) ? 'πληρώθηκε' : d ? `${isRen(e) ? 'ανανέωση' : 'έως'} ${dstr(d)}` : ''; };
/* πληρώνεται μία φορά: λογαριασμός, ή ό,τι έχει ημερομηνία. Το σούπερ το πλήρωσες ήδη όταν το γράφεις. */
const payable = e => C.isExpense(e.cat) && (!!e.due || cat(e.cat).group === 'bills');
const repSeg = () => { const c = C.isExpense(sheet.c), d = sheet.rep > 1 && sheet.due, at = d ? C.dIdx(d) : sheet.m; return `<div class="rp"><p>${c ? 'Επαναλαμβάνεται κάθε' : 'Κάθε'}</p><div class="seg" role="group" aria-label="Επανάληψη">${[[0, 'Όχι'], [1, 'Μήνα'], [2, '2μηνο'], [3, '3μηνο'], [6, '6μηνο'], [12, 'Χρόνο']].map(([v, n]) => `<button data-a="rep" data-v="${v}" aria-pressed="${sheet.rep === v}">${n}</button>`).join('')}</div>${!(sheet.rep > 1) && sheet.due && C.dIdx(sheet.due) !== sheet.m ? `<small>Μετράει στον ${C.accY(C.dIdx(sheet.due))}, τότε που πληρώνεται.</small>` : ''}${sheet.rep > 1 ? `<small>${d ? `Μετράει στον ${C.accY(at)}, ξανά τον ${C.accY(at + sheet.rep)}.` : `Ξανά τον ${C.accY(sheet.m + sheet.rep)}.${c ? ' Βάλε ημερομηνία για να φαίνεται στο ημερολόγιο.' : ''}`}</small>` : ''}</div>`; };
/* ό,τι πάει ανά 2+ μήνες και ισχύει ακόμα, με την επόμενη φορά του */
const plans = (from, id) => S.entries.filter(e => C.isExpense(e.cat) && C.gap(e) > 1 && (!id || e.cat === id)).map(e => ({ e, m: C.nextHit(e, from) })).filter(x => x.m !== null).map(x => ({ ...x, d: C.dueOf(x.e, x.m) })).sort((a, b) => a.m - b.m || (a.d || '') .localeCompare(b.d || ''));
const planned = (id, m) => { const x = plans(m, id)[0]; return x ? `<button class="have" data-a="entry" data-i="${x.e.id}" data-m="${x.m}"><span>Επόμενο ${x.d ? dstr(x.d) : 'τον ' + C.accY(x.m)}<small>${cap(evTxt(x.e) || 'Μία φορά')}${x.e.amt ? ', ' + C.fmt(x.e.amt) : ''}</small></span><b>Άλλαξέ το</b></button>` : ''; };
const late = x => !x.paid && x.d < today();
const amtTxt = a => a ? C.fmt(a) : 'Χωρίς ποσό';
const cap = t => t.charAt(0).toUpperCase() + t.slice(1);
const subBar = (t, a, extra) => `<div class="bar"><button class="ib" data-a="${a}" aria-label="Πίσω">${ic('chevron-left')}</button><h1 class="l" style="padding-left:0">${esc(t)}</h1>${extra || ''}</div>`;

/* δύο κουμπιά κάτω από τον μισθό */
function quickRow() {
  const n = C.nextDue(S, now), who = n && (n.card ? 'Κάρτα' : nameOf(n.e));
  return `<div class="money"><button data-a="cal">${ic('calendar-days')}<span><small>Πληρωμές</small><b class="${n && late(n) ? 'neg' : n ? '' : 'add'}">${n ? `${esc(who)} ${dstr(n.d)}` : 'Ημερολόγιο'}</b></span></button><button data-a="hist">${ic('chart-column')}<span><small>Έξοδα</small><b class="add">Ιστορικό</b></span></button></div>`;
}

/* --- ιστορικό --- */
const HX = { all: { id: 'all', name: 'Όλα τα έξοδα', icon: 'wallet', group: 'inc' }, inst: { id: 'inst', name: 'Δόσεις κάρτας', icon: 'credit-card', group: 'inst' }, grp: { id: 'grp', name: 'Παρέες', icon: 'users', group: 'other' }, _inc: { id: '_inc', name: 'Έξτρα έσοδα', icon: 'plus', group: 'inc' } };
const hcat = id => HX[id] || cat(id);
const hsum = (id, m) => id === 'all' ? C.month(S, m).exp + C.instDue(S, m) : id === 'inst' ? C.instDue(S, m) : id === 'grp' ? C.groupMonth(S, m) : C.sum(C.entriesOf(S, m, id));
const hids = () => [...new Set(S.entries.filter(e => C.isExpense(e.cat)).map(e => e.cat))].concat(S.inst.length ? 'inst' : [], S.groups.some(g => g.count) ? 'grp' : [], S.entries.some(e => e.cat === '_inc') ? '_inc' : []);
function hmonths() { const f = Math.min(C.firstMonth(S), now), l = []; for (let m = Math.max(f, now - 59); m <= now; m++) l.push(m); return l; }
function hist(id) {
  const v = hmonths().map(m => ({ m, v: hsum(id, m) })); while (v.length > 1 && !v[0].v) v.shift();   // από τον πρώτο μήνα που έχει ποσό
  const used = v.filter(x => x.v), sum = used.reduce((t, x) => t + x.v, 0);
  return { v, sum, avg: used.length ? Math.round(sum / used.length) : 0, max: used.reduce((a, x) => x.v > a.v ? x : a, { v: 0, m: now }), n: used.length };
}
/* μία στήλη για κάθε μήνα· πατάς μία και βλέπεις ποσό */
function bars(id, h) {
  const l = h.v.slice(-12); while (l.length < 6) l.unshift({ m: l[0].m - 1, v: 0, no: true });
  const top = Math.max(1, ...l.map(x => x.v)), sel = l.find(x => x.m === hm) || l[l.length - 1];
  return `<div class="ch g-${hcat(id).group}"><p><span>${C.full(sel.m)}</span><b class="num">${C.fmt(sel.v)}</b></p><div class="bs" role="group" aria-label="Ποσό ανά μήνα">${l.map((x, k) => `<button data-a="bar" data-m="${x.m}" aria-pressed="${x === sel}" aria-label="${C.full(x.m)}: ${C.fmt(x.v)}"><span><i style="height:${x.v ? Math.max(1.5, x.v / top * 100).toFixed(2) : 0}%"></i></span><em>${l.length < 9 || (l.length - k) % 2 || x === sel && l[k + 1] === undefined ? short(x.m) : ''}</em></button>`).join('')}</div></div>`;
}
function histView() {
  if (hc) return histCat(hc);
  const ids = hids(), a = hist('all');
  let h = subBar('Ιστορικό', 'subback');
  if (!ids.length) return h + `<div class="empty"><b>Δεν υπάρχει ιστορικό ακόμα</b>Μόλις βάλεις έξοδα, θα βλέπεις εδώ πόσα έδωσες σε κάθε κατηγορία κάθε μήνα.</div>`;
  h += `<button class="ybn flat" data-a="year">${ic('calendar-check')}<span><b>Ετήσιος απολογισμός</b><small>Έσοδα, έξοδα και πού πήγαν</small></span>${ic('chevron-right')}</button><div class="sum">${bars('all', a)}<div class="ln"><span>Μέσος όρος τον μήνα</span><b class="num">${C.fmt(a.avg)}</b></div></div><div class="sec"><p class="lh" style="padding-top:.25rem">Κατηγορίες</p><div class="list">`;
  const rows = ids.map(id => [hcat(id), hist(id)]).sort((x, y) => (x[0].id === '_inc') - (y[0].id === '_inc') || y[1].sum - x[1].sum);
  for (const [c, x] of rows) h += `<button class="row g-${c.group}" data-a="histc" data-c="${c.id}"><i class="dot">${ic(c.icon)}</i><span>${esc(c.name)}<small class="num">${x.n > 1 ? `Μέσος όρος ${C.fmt(x.avg)}` : '1 μήνας'}</small></span><span class="rt"><b class="num">${C.fmt(x.sum)}</b><small>σύνολο</small></span></button>`;
  return h + '</div></div>';
}
const added = e => e.at ? 'Προστέθηκε ' + dstr(C.iso(new Date(e.at))) : '';
function histCat(id) {
  const c = hcat(id), x = hist(id), prev = x.v.length > 1 ? x.v[x.v.length - 2].v : 0, cur = x.v[x.v.length - 1].v;
  let h = subBar(c.name, 'subback', C.isExpense(id) && !HX[id] ? `<button class="ib" data-a="tile" data-c="${id}" data-new="1" aria-label="Πρόσθεσε">${ic('plus')}</button>` : '');
  h += `<div class="sum">${bars(id, x)}<div class="ln"><span>Μέσος όρος τον μήνα</span><b class="num">${C.fmt(x.avg)}</b></div>${x.n > 1 ? `<div class="ln"><span>Πιο ακριβός μήνας</span><b class="num">${short(x.max.m)}, ${C.fmt(x.max.v)}</b></div>` : ''}${prev && cur ? `<div class="ln"><span>Σε σχέση με τον ${C.acc(now - 1)}</span><b class="num">${cur === prev ? 'Ίδια' : (cur > prev ? '+' : '−') + C.fmt(Math.abs(cur - prev))}</b></div>` : ''}</div><div class="sec">`;
  for (const { m, v } of x.v.slice().reverse()) {
    let rows = '';
    if (id === 'inst') rows = S.inst.filter(i => C.due(i, m)).map(i => `<button class="row" data-a="inst" data-i="${i.id}"><span>${esc(i.name)}<small>${i.closed === m ? 'Εξόφληση' : `Δόση ${m - i.first + 1} από ${i.count}`}</small></span><b class="num">${C.fmt(C.due(i, m))}</b></button>`).join('');
    else if (id === 'grp') rows = S.groups.filter(g => g.count && C.myShare(g, m)).map(g => `<button class="row" data-a="togrp" data-g="${g.id}"><span>${esc(g.name)}<small>Το μερίδιό σου</small></span><b class="num">${C.fmt(C.myShare(g, m))}</b></button>`).join('');
    else rows = C.entriesOf(S, m, id).slice().reverse().map(e => `<button class="row" data-a="entry" data-i="${e.id}" data-m="${m}"><span>${esc(e.note || c.name)}<small>${cap([evTxt(e) || added(e), dueTxt(e, m)].filter(Boolean).join(', '))}</small></span><b class="num">${amtTxt(e.amt)}</b></button>`).join('');
    if (rows) h += `<p class="lh mh"><span>${C.full(m)}</span><span class="num">${C.fmt(v)}</span></p><div class="list">${rows}</div>`;
  }
  return h + '</div>';
}

/* --- ημερολόγιο --- */
function calView() {
  const l = C.dues(S, view), open = l.filter(x => !x.paid), paid = l.filter(x => x.paid), sum = a => a.reduce((t, x) => t + x.amt, 0), t = today(), by = new Map();
  for (const x of l) by.set(+x.d.slice(8), (by.get(+x.d.slice(8)) || []).concat(x));
  let h = `<div class="bar"><button class="ib" data-a="subback" aria-label="Πίσω">${ic('chevron-left')}</button><h1 class="l" style="padding-left:0">Πληρωμές</h1></div>`;
  h += `<div class="sum calb"><div class="cm"><button class="ib" data-a="nav" data-d="-1" aria-label="Προηγούμενος μήνας">${ic('chevron-left')}</button><b>${C.full(view)}</b><button class="ib" data-a="nav" data-d="1" aria-label="Επόμενος μήνας">${ic('chevron-right')}</button></div><div class="cal" role="grid">`;
  h += ['Δε', 'Τρ', 'Τε', 'Πε', 'Πα', 'Σα', 'Κυ'].map(d => `<span class="wd">${d}</span>`).join('') + '<span></span>'.repeat((new Date(C.year(view), view % 12, 1).getDay() + 6) % 7);
  for (let d = 1; d <= C.lastDay(view); d++) {
    const x = by.get(d) || [], o = x.filter(i => !i.paid), iso = C.ymd(view, d), k = x.length ? (o.length ? (o.some(late) ? ' late' : ' due') : ' ok') : '';
    h += `<button class="day${k}${iso === t ? ' now' : ''}" data-a="day" data-d="${d}" aria-pressed="${cd === d}" aria-label="${d} ${C.nom(view)}${x.length ? ': ' + x.map(i => i.card ? 'Κάρτα' : cat(i.e.cat).name).join(', ') : ''}">${d}${x.length > 1 ? `<i>${x.length}</i>` : ''}</button>`;
  }
  h += `</div>${l.length ? `<div class="ln"><span>Μένουν να πληρωθούν</span><b class="num">${C.fmt(sum(open))}</b></div><div class="ln"><span>Πληρώθηκαν</span><b class="num">${C.fmt(sum(paid))}</b></div>` : ''}</div><div class="sec">`;
  if (N && N.alerts && !alertOn()) h += `<button class="ybn flat" style="width:100%;margin:0 0 1rem" data-a="alert">${ic('bell')}<span><b>Θέλεις ειδοποίηση πριν λήξουν;</b><small>Έρχεται στο κινητό, όσες μέρες πριν θέλεις</small></span>${ic('chevron-right')}</button>`;
  const list = cd ? by.get(cd) || [] : l, dt = cd && dstr(C.ymd(view, cd));
  if (cd) h += `<p class="lh mh" style="padding-top:.25rem"><span>${dt}</span><button class="pen" data-a="day" data-d="${cd}">Όλος ο μήνας</button></p>`;
  if (list.length) h += `<div class="list" style="margin-bottom:1rem">${list.map(payRow).join('')}</div>`;
  else h += `<p class="note" style="padding:0 .375rem 1rem">${cd ? 'Δεν έχεις πληρωμή αυτή τη μέρα.' : 'Δεν έχεις βάλει ημερομηνίες για αυτόν τον μήνα. Πάτα μια μέρα ή το κουμπί.'}</p>`;
  h += `<button class="btn" data-a="pickcat">${ic('plus')}${cd ? `Πληρωμή στις ${dt}` : 'Νέα πληρωμή'}</button>`;
  const pl = cd ? [] : plans(now);
  if (pl.length) h += `<p class="lh">Προγραμματισμένα</p><div class="list">${pl.map(({ e, m, d }) => `<button class="row g-${cat(e.cat).group}" data-a="entry" data-i="${e.id}" data-m="${m}"><i class="dot">${ic(cat(e.cat).icon)}</i><span>${esc(e.note || cat(e.cat).name)}<small>${cap(evTxt(e) || 'Μία φορά')}, ${d ? (isRen(e) ? 'ανανέωση ' : 'επόμενο ') + dstr(d) : 'επόμενο τον ' + C.accY(m)}</small></span><b class="num">${amtTxt(e.amt)}</b></button>`).join('')}</div>`;
  const un = C.entriesOf(S, view).filter(e => cat(e.cat).group === 'bills' && !e.due && !C.isPaid(e, view));
  if (!cd && un.length) h += `<p class="lh">Χωρίς ημερομηνία</p><div class="list">${un.map(e => `<button class="row g-bills" data-a="entry" data-i="${e.id}" data-m="${view}"><i class="dot">${ic(cat(e.cat).icon)}</i><span>${esc(cat(e.cat).name)}<small>${[esc(e.note), amtTxt(e.amt)].filter(Boolean).join(', ')}</small></span><span class="pen">Βάλε</span></button>`).join('')}</div>`;
  if (!cd && S.inst.length) h += `<p class="lh">Κάρτα</p><div class="list"><button class="row g-inst" data-a="cardday"><i class="dot">${ic('credit-card')}</i><span>Μέρα πληρωμής κάρτας<small>${S.card.day ? `Στις ${S.card.day} κάθε μήνα` : 'Για να μπαίνουν και οι δόσεις στο ημερολόγιο'}</small></span><span class="pen">${S.card.day ? 'Άλλαξε' : 'Βάλε'}</span></button></div>`;
  return h + '</div>';
}
function payRow(x) {
  const c = x.card ? HX.inst : cat(x.e.cat), key = x.card ? 'data-card="1"' : `data-i="${x.e.id}"`, st = x.paid ? 'Πληρώθηκε' : late(x) ? `Πέρασε, ήταν ${dstr(x.d)}` : x.d === today() ? 'Σήμερα' : `${!x.card && isRen(x.e) ? 'Ανανέωση' : 'Έως'} ${dstr(x.d)}`;
  return `<div class="row pr g-${c.group}${x.paid ? ' done' : ''}"><button class="ck" role="checkbox" aria-checked="${x.paid}" data-a="paid" ${key} data-m="${x.m}" aria-label="Πληρώθηκε: ${esc(c.name)}">${ic('check')}</button><button class="pm" ${x.card ? 'data-a="cardday"' : `data-a="entry" data-i="${x.e.id}" data-m="${x.m}"`}><span>${esc(x.card ? c.name : nameOf(x.e))}<small class="${late(x) ? 'neg' : ''}">${[!x.card && nameOf(x.e) !== x.e.note && esc(x.e.note), st].filter(Boolean).join(', ')}</small></span><b class="num">${amtTxt(x.amt)}</b></button>${x.paid ? '<i class="ib"></i>' : bellBtn(x, key)}</div>`;
}
function swipeRow(e, m) {
  const p = C.isPaid(e, m), what = e.amt ? `τα ${C.fmt(e.amt)}` : `το «${esc(nameOf(e))}»`;
  if (sheet.ask === e.id) return `<div class="ask" role="alertdialog" aria-label="Επιβεβαίωση"><p>${p ? 'Να γίνει πάλι απλήρωτο;' : `Πλήρωσες ${what};`}</p><div class="btns two-b"><button class="btn line" data-a="payNo">${p ? 'Άκυρο' : 'Όχι ακόμα'}</button><button class="btn ${p ? '' : 'ok'}" data-a="payYes" data-i="${e.id}">${p ? 'Ναι' : 'Πληρώθηκε'}</button></div></div>`;
  return `<div class="swp${p ? ' un' : ''}" data-i="${e.id}"><div class="bk">${ic(p ? 'undo-2' : 'check')}<span>${p ? 'Απλήρωτο ξανά' : 'Πληρώθηκε'}</span></div><div class="row pr${p ? ' done' : ''}"><button class="ck" role="checkbox" aria-checked="${p}" data-a="payAsk" data-i="${e.id}" aria-label="Πληρώθηκε">${ic('check')}</button><button class="pm" data-a="entry" data-i="${e.id}" data-m="${m}"><span>${esc(e.note || C.full(m))}<small>${cap([dueTxt(e, m), evTxt(e)].filter(Boolean).join(', '))}</small></span><b class="num">${amtTxt(e.amt)}</b></button></div></div>`;
}
const dateField = () => { const d = sheet.due; return `<div class="dt${d ? ' on' : ''}">${ic('calendar-days')}<span>${sheet.c === 'subs' || sheet.c === 'gym' || sheet.rep === 12 ? (d ? 'Ανανέωση ' + dstr(d) : 'Ανανέωση στις;') : d ? 'Έως ' + dstr(d) : 'Πληρωμή έως;'}</span><input type="date" data-n="due" aria-label="Πληρωμή έως" value="${d || ''}">${d ? `<button data-a="nodue" type="button" aria-label="Βγάλε την ημερομηνία">${ic('x')}</button>` : ''}</div>`; };

Object.assign(SHEETS_X, {
  pickcat() {
    let h = head(sheet.due ? `Τι πληρώνεις στις ${dstr(sheet.due)};` : 'Τι θα πληρώσεις;');
    for (const [k, n] of GROUPS) h += `<section class="g g-${k}" style="padding-inline:0"><h2><i></i><span>${n}</span></h2><div class="tiles">${allCats().filter(c => c.group === k && shown(c)).map(c => `<button class="tile" data-a="tile" data-c="${c.id}"><span class="ic">${ic(c.icon)}</span><em>${esc(c.name)}</em></button>`).join('')}</div></section>`;
    return h;
  },
  cardday() {
    return head('Πότε πληρώνεις την κάρτα;', { icon: 'credit-card', group: 'inst' }) + `<p class="note" style="padding:.1rem 0 .8rem">Διάλεξε μέρα. Κάθε μήνα θα μπαίνει στο ημερολόγιο το σύνολο από τις δόσεις.</p><div class="cal pick">${Array.from({ length: 31 }, (_, k) => `<button class="day" data-a="setcard" data-d="${k + 1}" aria-pressed="${S.card.day === k + 1}">${k + 1}</button>`).join('')}</div>${S.card.day ? '<div class="btns" style="margin-top:.75rem"><button class="btn del" data-a="setcard" data-d="0">Βγάλε την από το ημερολόγιο</button></div>' : ''}`;
  },
});
Object.assign(A_X, {
  cal() { sub = 'cal'; cd = 0; render(); }, hist() { sub = 'hist'; hc = null; hm = now; render(); },
  histc(d) { hc = d.c; hm = now; hfrom = !sheet && tab === 'month' && (sub === 'hist' || sub === 'year') ? sub : false; if (sheet) close(); tab = 'month'; sub = 'hist'; render(); },
  subback() { if (sub === 'hist' && hc && hfrom) { hc = null; sub = hfrom; } else if (sub === 'year' && yfrom === 'hist') { sub = 'hist'; yfrom = null; } else { sub = null; hc = null; } render(); },
  bar(d) { hm = +d.m; tick(); render(); },
  day(d) { cd = cd === +d.d ? 0 : +d.d; render(); },
  pickcat() { open({ t: 'pickcat', m: view, due: cd ? C.ymd(view, cd) : '' }); },
  /* από το φύλλο της κατηγορίας: πρώτα ρωτάει */
  payAsk(d) { sheet.ask = d.i; paint(); const r = $('.ask'); if (r) r.scrollIntoView({ block: 'nearest' }); }, payNo() { sheet.ask = null; paint(); },
  payYes(d) {
    const m = sheet.m, e = S.entries.find(x => x.id === d.i), on = !C.isPaid(e, m), c = sheet.c; tick(); alertDone(d, m); sheet.ask = null;
    const left = C.entriesOf(S, m, c).some(x => x.id !== e.id && payable(x) && !C.isPaid(x, m)); if (on && !left) close();
    change(() => C.setPaid(e, m, on), `${nameOf(e)}: ${on ? 'πληρώθηκε' : 'απλήρωτο ξανά'}`); if (sheet) paint();
  },
  paid(d) { tick(); const m = +d.m; alertDone(d, m); change(() => { const o = d.card ? S.card : S.entries.find(e => e.id === d.i); C.setPaid(o, m, !C.isPaid(o, m)); }); },
  nodue() { sheet.due = ''; paint(); },
  cardday() { open({ t: 'cardday' }); },
  setcard(d) { close(); change(() => { const day = +d.d; if (!S.card.day && day) S.card.from = day < +today().slice(8) ? now + 1 : now; S.card.day = day; }, +d.d ? `Κάρτα: στις ${d.d} κάθε μήνα` : 'Βγήκε από το ημερολόγιο'); },
});
