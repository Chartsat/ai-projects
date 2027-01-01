(() => {
const C = Core, $ = s => document.querySelector(s), N = window.Android;
const GROUPS = [['bills', 'Λογαριασμοί'], ['daily', 'Καθημερινά'], ['other', 'Άλλα']];
/* id, όνομα, εικονίδιο, ομάδα, προτάσεις σημείωσης, κάθε μήνα;, κρυφή στην αρχή; */
const CATS = [
  ['rent', 'Ενοίκιο', 'house', 'bills', [], 1],
  ['power', 'ΔΕΗ', 'zap', 'bills', []],
  ['water', 'Νερό', 'droplet', 'bills', []],
  ['building', 'Κοινόχρηστα', 'building-2', 'bills', []],
  ['net', 'Ίντερνετ', 'wifi', 'bills', [], 1],
  ['phone', 'Τηλέφωνο', 'smartphone', 'bills', ['Κινητό', 'Σταθερό', 'Κάρτα'], 1],
  ['subs', 'Συνδρομές', 'tv', 'bills', ['Netflix', 'Spotify', 'YouTube', 'Cloud', 'Τηλεόραση'], 1],
  ['heat', 'Θέρμανση', 'flame', 'bills', ['Φυσικό αέριο', 'Πετρέλαιο', 'Ξύλα']],
  ['super', 'Σούπερ', 'shopping-cart', 'daily', []],
  ['car', 'Αμάξι', 'car', 'daily', ['Βενζίνη', 'Service', 'Ασφάλεια', 'Τέλη', 'Διόδια', 'Παρκινγκ']],
  ['food', 'Καφές, φαγητό', 'coffee', 'daily', ['Καφές', 'Delivery', 'Εστιατόριο', 'Ποτό']],
  ['health', 'Υγεία', 'heart-pulse', 'daily', ['Φαρμακείο', 'Γιατρός', 'Εξετάσεις']],
  ['transit', 'Μετακίνηση', 'bus', 'daily', ['Εισιτήρια', 'Ταξί'], 0, 1],
  ['clothes', 'Ρούχα', 'shirt', 'other', []],
  ['tax', 'Φόροι', 'receipt-text', 'other', ['ΕΝΦΙΑ', 'Εφορία', 'Ασφαλιστικές εισφορές']],
  ['gifts', 'Δώρα', 'gift', 'other', []],
  ['kids', 'Παιδιά', 'baby', 'other', [], 0, 1],
  ['pet', 'Κατοικίδιο', 'paw-print', 'other', [], 0, 1],
  ['gym', 'Γυμναστήριο', 'dumbbell', 'other', [], 1, 1],
  ['trips', 'Ταξίδια', 'plane', 'other', [], 0, 1],
  ['misc', 'Διάφορα', 'tag', 'other', []],
].map(([id, name, icon, group, notes, rep, hid]) => ({ id, name, icon, group, notes, rep: !!rep, hid: !!hid }));
const SPECIAL = {
  _inc: { id: '_inc', name: 'Έξτρα έσοδο', icon: 'plus', group: 'inc', notes: ['Δώρο Χριστουγέννων', 'Δώρο Πάσχα', 'Επίδομα αδείας', 'Υπερωρίες', 'Επίδομα'] },
  _save: { id: '_save', name: 'Βάλε στην άκρη', icon: 'piggy-bank', group: 'save', notes: [] },
  _take: { id: '_take', name: 'Πάρε από την αποταμίευση', icon: 'piggy-bank', group: 'save', notes: [] },
};
const PICK = ['tag', 'baby', 'paw-print', 'dumbbell', 'plane', 'wrench', 'music', 'gamepad-2', 'scissors', 'graduation-cap', 'bike', 'sofa', 'cigarette', 'book-open', 'landmark', 'gift', 'bus', 'coffee'];

const WEB = { imp: 'Άνοιξε αρχείο από φίλο' };   // η έκδοση για browser αλλάζει μερικά κομμάτια (browser.js)
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const ic = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] || ICONS.tag}</svg>`;
const tick = () => { try { N && N.tick && N.tick(); } catch (e) {} };
const eur = c => `<span class="num">${C.fmt(c)}</span>`;
const doseis = n => n === 1 ? '1 δόση' : n + ' δόσεις';

/* ---------- αποθήκευση ---------- */
function read() { try { return N ? N.load() : localStorage.getItem('timenei'); } catch (e) { return null; } }
let kept = null;
function write(t) { kept = t; try { N ? N.save(t) : localStorage.setItem('timenei', t); } catch (e) {} }
let S = C.empty();
try { S = C.normalize(JSON.parse(read() || 'null')) || C.empty(); } catch (e) {}
let now = C.nowIdx(), view = now, tab = 'month', gid = null, seg = 'save', sub = null, hc = null, hm = now, hfrom = false, cd = 0, yv = 0, ym = 0, yfrom = null, sheet = null, toastT = 0, undoTo = null;

function change(fn, msg) { const prev = JSON.stringify(S); fn(); write(JSON.stringify(S)); undoTo = prev; render(); push(); if (msg) toast(msg, true); }
function toast(msg, undo) {
  clearTimeout(toastT); const old = $('.toast'); if (old) old.remove();
  const d = document.createElement('div'); d.className = 'toast' + (sheet ? ' up' : ''); d.setAttribute('role', 'status');
  d.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button data-a="undo">Αναίρεση</button>' : ''}`;
  ($('#app') || document.body).append(d); toastT = setTimeout(() => d.remove(), undo ? 5000 : 3000);
}

const cat = id => SPECIAL[id] || CATS.find(c => c.id === id) || (() => { const c = S.cats.find(c => c.id === id); return c ? { ...c, group: 'other', notes: [], custom: true } : { id, name: 'Διάφορα', icon: 'tag', group: 'other', notes: [] }; })();
const allCats = () => CATS.concat(S.cats.map(c => cat(c.id)));
const shown = c => c.hid ? S.on.includes(c.id) : !S.off.includes(c.id);

/* ---------- οθόνες ---------- */
function ring(q) {
  const inc = q.inc, g = groupSums(view);
  const parts = [['bills', g.bills], ['daily', g.daily], ['other', g.other], ['inst', q.inst], ['save', q.save + q.buy]];
  const R = 88, L = 2 * Math.PI * R, spent = parts.reduce((t, p) => t + p[1], 0), base = Math.max(inc, spent, 1);
  let at = 0, out = `<circle cx="100" cy="100" r="${R}" stroke="var(--track)"/>`;
  for (const [k, v] of parts) {
    const len = v / base * L, gap = v > 0 && spent > v || (v > 0 && spent < base) ? 2 : 0;
    out += `<circle cx="100" cy="100" r="${R}" stroke="var(--c-${k})" stroke-dasharray="${Math.max(0, len - gap).toFixed(2)} ${(L + 5).toFixed(2)}" stroke-dashoffset="${(-at).toFixed(2)}"/>`;
    at += len;
  }
  return `<svg viewBox="0 0 200 200" aria-hidden="true">${out}</svg>`;
}
function groupSums(m) {
  const r = { bills: 0, daily: 0, other: C.groupMonth(S, m) };
  for (const e of C.entriesOf(S, m)) if (C.isExpense(e.cat)) r[cat(e.cat).group] += e.amt;
  return r;
}
const size = c => { const n = C.fmt(c).length; return n > 11 ? ' s' : n > 8 ? ' m' : ''; };

function monthView() {
  const q = C.month(S, view), g = groupSums(view), set = q.salary !== null;
  const word = q.left < 0 ? 'Λείπουν' : view < now ? 'Σου έμειναν' : view > now ? 'Θα σου μείνουν' : 'Σου μένουν';
  const inc = q.inc;
  let h = `<div class="bar"><button class="ib" data-a="nav" data-d="-1" aria-label="Προηγούμενος μήνας">${ic('chevron-left')}</button><h1>${C.full(view)}</h1><button class="ib" data-a="nav" data-d="1" aria-label="Επόμενος μήνας">${ic('chevron-right')}</button><button class="ib" data-a="settings" aria-label="Ρυθμίσεις">${ic('settings')}</button></div>`;
  if (view !== now) h += `<button class="today" data-a="today">Πίσω στον ${C.acc(now)}</button>`;
  h += yearBanner() + `<div class="sq hero"><button class="ring" data-a="${set ? 'all' : 'salary'}">${ring(q)}<span class="mid">${set
    ? `<span>${word}</span><span class="big num${size(q.left)}${q.left < 0 ? ' neg' : ''}" style="${q.left < 0 ? '' : 'color:var(--ink)'}">${C.fmt(Math.abs(q.left))}</span><span>από ${C.fmt(inc)}</span>`
    : `<span class="big s" style="color:var(--pen);white-space:normal">Βάλε τον<br>μισθό σου</span><span>και θα δεις τι σου μένει</span>`}</span></button>
  <div class="money"><button data-a="salary"><small>Καθαρός μισθός</small><b class="num${set ? '' : ' add'}">${set ? C.fmt(q.salary) : 'Πρόσθεσε'}</b></button><button data-a="tile" data-c="_inc"><small>Έξτρα έσοδα</small><b class="num${q.extra ? '' : ' add'}">${q.extra ? C.fmt(q.extra) : 'Πρόσθεσε'}</b></button></div>${quickRow()}</div>`;
  for (const [k, gname] of GROUPS) {
    const es = C.entriesOf(S, view), list = allCats().filter(c => c.group === k && (shown(c) || es.some(e => e.cat === c.id)));
    if (!list.length && k !== 'other') continue;
    h += `<section class="g g-${k}"><h2><i></i><span>${gname}</span>${g[k] ? `<b class="num">${C.fmt(g[k])}</b>` : ''}</h2><div class="tiles">`;
    for (const c of list) {
      const mine = es.filter(e => e.cat === c.id), a = C.sum(mine), wait = !a && mine.find(e => e.due);
      h += `<button class="tile${a ? ' has' : ''}" data-a="tile" data-c="${esc(c.id)}"><span class="ic">${ic(c.icon)}${mine.length && mine.every(e => C.isPaid(e, view)) ? `<u class="pd" role="img" aria-label="Πληρώθηκε">${ic('check')}</u>` : ''}</span><em>${esc(c.name)}</em>${a ? `<b class="num">${C.fmt(a)}</b>` : wait ? `<b class="num pen">έως ${dstr(C.dueOf(wait, view))}</b>` : ''}</button>`;
    }
    if (k === 'other' && q.grp) h += `<button class="tile has" data-a="tab" data-t="group"><span class="ic">${ic('users')}</span><em>Παρέες</em><b class="num">${C.fmt(q.grp)}</b></button>`;
    if (k === 'other') h += `<button class="tile" data-a="newcat"><span class="ic" style="border-style:dashed">${ic('plus')}</span><em>Νέα</em></button>`;
    h += '</div></section>';
  }
  const act = S.inst.filter(i => C.due(i, view) > 0);
  h += `<section class="g g-inst"><h2><i></i><span>Δόσεις κάρτας</span>${q.inst ? `<b class="num">${C.fmt(q.inst)}</b>` : ''}</h2><div class="list">`;
  for (const i of act) h += `<button class="row" data-a="inst" data-i="${i.id}"><span>${esc(i.name)}<small>${i.closed === view ? 'Εξόφληση' : `Δόση ${view - i.first + 1} από ${i.count}`}</small></span><b class="num">${C.fmt(C.due(i, view))}</b></button>`;
  h += `<button class="row act" data-a="inst">${ic('plus')}<span>Πρόσθεσε δόση</span></button></div></section>`;
  h += `<section class="g g-save"><h2><i></i><span>Στην άκρη</span>${q.save + q.buy ? `<b class="num">${C.fmt(q.save + q.buy)}</b>` : ''}</h2><div class="list">${q.buy ? `<button class="row" data-a="toinv"><span>Επενδύσεις</span><b class="num">${C.fmt(q.buy)}</b></button>` : ''}<button class="row act" data-a="tile" data-c="_save">${ic('piggy-bank')}<span>Βάλε στην άκρη</span></button></div></section>`;
  return h;
}

function boxes(i) {
  const p = C.paid(i, now), cur = i.first <= now && now - i.first < i.count;
  if (i.count > 72) return `<div class="meter" style="margin:.8rem 0"><i style="width:${p / i.count * 100}%;background:var(--c-inst)"></i></div>`;
  let h = ''; for (let k = 0; k < i.count; k++) h += `<i class="${k < p ? 'p' : cur && k === p ? 'n' : ''}"></i>`;
  return `<div class="boxes${i.count > 24 ? ' sm' : ''}" role="img" aria-label="${p} πληρωμένες από ${i.count}">${h}</div>`;
}
function instView() {
  const live = S.inst.filter(i => C.left(i, now).n > 0 && i.closed == null), done = S.inst.filter(i => !live.includes(i));
  const tot = live.reduce((t, i) => t + C.left(i, now).amt, 0);
  let h = `<div class="bar"><h1 class="l">Δόσεις κάρτας</h1></div>`;
  if (!live.length) h += `<div class="empty"><b>Δεν έχεις δόσεις</b>Βάλε μία και η εφαρμογή θα την αφαιρεί μόνη της κάθε μήνα, μέχρι να τελειώσει.</div>`;
  else {
    const last = Math.max(...live.map(C.lastMonth));
    h += `<div class="sum"><p>Μένει να πληρώσεις</p><div class="big num">${C.fmt(tot)}</div><div class="ln"><span>${C.nom(now)}</span><b class="num">${C.fmt(C.instDue(S, now))}</b></div><div class="ln"><span>${C.nom(now + 1)}</span><b class="num">${C.fmt(C.instDue(S, now + 1))}</b></div><div class="ln"><span>Τελειώνουν όλες</span><b>${C.full(last)}</b></div></div>`;
  }
  h += `<div class="sec">`;
  live.sort((a, b) => C.lastMonth(a) - C.lastMonth(b));
  for (const i of live) {
    const l = C.left(i, now);
    h += `<button class="inst" data-a="inst" data-i="${i.id}"><span class="t"><span>${esc(i.name)}</span>${eur(C.perOf(i))}</span><span class="d"><span>${l.n === 1 ? 'Μένει' : 'Μένουν'} ${doseis(l.n)}</span><span>τον μήνα</span></span>${boxes(i)}<span class="d"><span>Έως ${C.accY(C.lastMonth(i))}</span><span>ακόμη ${eur(l.amt)}</span></span></button>`;
  }
  h += `<button class="btn" style="margin-top:1rem" data-a="inst">${ic('plus')}Πρόσθεσε δόση</button>`;
  if (live.length) h += `<p class="note">Με Χ είναι όσες πλήρωσες και γεμάτο το κουτάκι αυτού του μήνα. Σε όσα μένουν μετράει και η δόση του.</p>`;
  if (done.length) {
    h += `<p class="lh">Ξοφλημένες</p><div class="list">`;
    for (const i of done) h += `<button class="row" data-a="inst" data-i="${i.id}"><span>${esc(i.name)}<small>${C.full(C.lastMonth(i))}</small></span><b class="num">${C.fmt(i.total)}</b></button>`;
    h += '</div>';
  }
  return h + '</div>';
}

function saveView() {
  const t = C.saved(S, now), q = C.month(S, now), debt = S.inst.filter(i => i.closed == null).reduce((s, i) => s + C.left(i, now).amt, 0);
  let h = `<div class="sum"><p>Έχεις στην άκρη</p><div class="big num${t < 0 ? ' neg' : ''}">${C.fmt(t)}</div>
  <button class="ln" data-a="start"><span>Είχες από πριν${ic('pencil')}</span><b class="num">${C.fmt(S.start)}</b></button><div class="ln"><span>Έβαλες τον ${C.acc(now)}</span><b class="num">${C.fmt(q.save)}</b></div>${q.salary !== null ? `<div class="ln"><span>Σου μένουν τον ${C.acc(now)}</span><b class="num${q.left < 0 ? ' neg' : ''}">${C.fmt(q.left)}</b></div>` : ''}</div>
  <div class="sec"><div class="btns"><button class="btn" data-a="tile" data-c="_save">Βάλε στην άκρη</button><button class="btn line" data-a="tile" data-c="_take">Πάρε από την αποταμίευση</button></div>`;
  if (debt > 0) h += `<p class="lh">Για να ξοφλήσεις όλες τις δόσεις</p><div class="list" style="padding:.9rem"><div class="meter"><i style="width:${Math.max(0, Math.min(100, t / debt * 100))}%"></i></div>${t >= debt ? `Φτάνουν. Χρωστάς ${eur(debt)} και έχεις ${eur(t)}.` : `Χρωστάς ${eur(debt)}. Σου λείπουν ${eur(debt - Math.max(0, t))}.`}</div>`;
  const rows = [];
  for (let m = now; m > now - 60 && rows.length < 60; m--) for (const e of C.entriesOf(S, m).filter(e => e.cat === '_save' || e.cat === '_take').reverse()) rows.push([m, e]);
  if (rows.length) {
    h += `<p class="lh">Κινήσεις</p><div class="list">`;
    for (const [m, e] of rows) h += `<button class="row" data-a="entry" data-i="${e.id}" data-m="${m}"><span>${C.full(m)}<small>${[e.cat === '_take' ? 'Πήρες' : 'Έβαλες', evTxt(e), esc(e.note)].filter(Boolean).join(', ')}</small></span><b class="num">${e.cat === '_take' ? '−' : '+'}${C.fmt(e.amt)}</b></button>`;
    h += '</div>';
  }
  return h + '</div>';
}

const SEGBAR = () => `<div class="bar segb"><div class="seg" role="group"><button data-a="seg" data-v="save" aria-pressed="${seg === 'save'}">Αποταμίευση</button><button data-a="seg" data-v="inv" aria-pressed="${seg === 'inv'}">Επενδύσεις</button></div></div>`;
let lastKey = '';
function render() {
  if (gid && !grp(gid)) gid = null;
  const key = tab + (sub === 'cal' ? '' : view) + gid + seg + sub + hc + yv, main = $('main'), top = key === lastKey ? main.scrollTop : 0; lastKey = key;
  const old = [...document.querySelectorAll('.ring circle')].map(c => [c.getAttribute('stroke-dasharray'), c.getAttribute('stroke-dashoffset')]);
  main.innerHTML = '<div class="wrap">' + (tab === 'month' ? (sub === 'cal' ? calView() : sub === 'hist' ? histView() : sub === 'year' ? yearView() : monthView()) : tab === 'inst' ? instView() : tab === 'group' ? (gid ? groupView() : groupsView()) : SEGBAR() + (seg === 'inv' ? investView() : saveView())) + '</div>';
  main.scrollTop = top;
  /* το δαχτυλίδι κινείται από την παλιά θέση στη νέα */
  const cs = [...document.querySelectorAll('.ring circle')];
  if (old.length === cs.length) cs.forEach((c, k) => { if (!old[k][0]) return; const a = c.getAttribute('stroke-dasharray'), o = c.getAttribute('stroke-dashoffset'); c.style.strokeDasharray = old[k][0]; c.style.strokeDashoffset = old[k][1]; c.getBoundingClientRect(); c.style.strokeDasharray = a; c.style.strokeDashoffset = o; });
  $('nav').innerHTML = [['month', 'Μήνας', 'calendar-days'], ['inst', 'Δόσεις', 'credit-card'], ['group', 'Παρέες', 'users'], ['save', 'Αποταμίευση', 'piggy-bank']].map(([k, n, i]) => `<button data-a="tab" data-t="${k}"${tab === k ? ' aria-current="page"' : ''}>${ic(i)}${n}</button>`).join('');
  if (WEB.after) WEB.after();
}

/* ---------- φύλλα ---------- */
const head = (t, c, x) => `<div class="sh g-${c ? c.group : 'inc'}">${c ? `<span class="dot">${ic(c.icon)}</span>` : ''}<h2>${esc(t)}</h2>${x || ''}<button class="ib" data-a="close" aria-label="Κλείσιμο" type="button">${ic('x')}</button></div>`;
function open(s) { const x = $('.toast'); if (x) x.remove(); sheet = s; paint(true); }
function close() { sheet = null; paint(); }
let dimmed = false;
function paint(fresh) {
  if (dimmed !== !!sheet) { dimmed = !!sheet; try { N && N.dim && N.dim(dimmed); } catch (e) {} }
  let el = $('#sheet'); if (!sheet) { el.innerHTML = ''; el.className = ''; $('main').inert = $('nav').inert = false; return; }
  el.className = fresh && !el.innerHTML ? '' : 'still';
  const sc = $('.sheet'), top = !fresh && sc ? sc.scrollTop : 0;
  el.innerHTML = `<div class="scrim" data-a="scrim"><div class="sheet" role="dialog" aria-modal="true">${SHEETS[sheet.t]()}</div></div>`;
  $('.sheet').scrollTop = top; $('main').inert = $('nav').inert = true;
  if (sheet.t === 'inst') instCalc();
}
const keypad = () => `<div class="pad">${['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', '<'].map(k => `<button class="key" type="button" data-a="key" data-k="${k}"${k === '<' ? ' aria-label="Σβήσε"' : ''}>${k === '<' ? ic('delete') : k}</button>`).join('')}</div>`;
const amtBox = () => { const v = sheet.v; const [a, b] = v.split(','); const n = (a || '0').replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (b !== undefined ? ',' + b : ''); return `<div class="amt big num${v ? '' : ' z'}${sheet.err ? ' err' : ''}" aria-live="polite">${n}<span style="font-size:.6em">€</span></div>`; };

const SHEETS = {
  amount() { // μισθός ή αρχική αποταμίευση
    const sal = sheet.k === 'salary';
    return head(sal ? 'Καθαρός μισθός' : 'Πόσα είχες ήδη στην άκρη;') + amtBox() + `<p class="note" style="text-align:center;padding:0 0 .5rem">${sal ? `Ισχύει από τον ${C.accY(sheet.m)} και μετά, μέχρι να τον αλλάξεις.` : 'Δεν αφαιρούνται από τον μισθό σου.'}</p>` + keypad() + `<button class="btn" data-a="saveAmount">Αποθήκευση</button>`;
  },
  entry() {
    const c = cat(sheet.c), e = sheet.id && S.entries.find(x => x.id === sheet.id), was = e && C.repeats(e), m = sheet.m;
    const have = e ? [] : C.entriesOf(S, m, sheet.c), q = C.month(S, m);
    const hb = C.isExpense(c.id) && S.entries.some(x => x.cat === c.id) ? `<button class="ib" data-a="histc" data-c="${esc(c.id)}" aria-label="Ιστορικό">${ic('chart-column')}</button>` : '';
    let h = head(c.name, c, hb);
    if (have.length) h += `<button class="have" data-a="listcat"><span>Έχεις βάλει ${eur(C.sum(have))}</span><b>Άλλαξέ το</b></button>`;
    else if (!e && planned(c.id, m)) h += planned(c.id, m);
    else if (!e && C.isExpense(c.id)) { const p = C.sum(C.entriesOf(S, m - 1, c.id)); if (p) h += `<p class="note" style="padding:0">Τον ${C.acc(m - 1)} ήταν ${C.fmt(p)}.</p>`; }
    h += amtBox();
    if (sheet.c === '_save' && !e && q.left > 0) h += `<div class="chips"><button class="chip" data-a="fill" data-v="${q.left}">Όσα μένουν: ${C.fmt(q.left)}</button><button class="chip" data-a="fill" data-v="${Math.round(q.left / 2)}">Τα μισά: ${C.fmt(Math.round(q.left / 2))}</button></div>`;
    if (c.notes.length) h += `<div class="chips">${c.notes.map(n => `<button class="chip${sheet.note === n ? ' on' : ''}" data-a="note" data-n="${esc(n)}">${esc(n)}</button>`).join('')}</div>`;
    h += keypad();
    const nt = `<input class="tx" data-n="note" maxlength="40" placeholder="Σημείωση" aria-label="Σημείωση" value="${esc(sheet.note)}" autocomplete="off" enterkeyhint="done">`;
    h += C.isExpense(c.id) ? `<div class="nd">${nt}${dateField()}</div>` : nt;
    h += repSeg() + `<div class="btns${e ? '' : ' st'}">`;
    if (sheet.del) h += `<button class="btn" data-a="del" data-o="1">Διαγραφή μόνο για τον ${C.acc(m)}</button><button class="btn alt" data-a="del">Διαγραφή από τον ${C.acc(m)} και μετά</button><button class="btn line" data-a="nodel">Άκυρο</button>`;
    else if (was && sheet.rep) h += `${changeBtns(e, m)}<button class="btn del" data-a="del?">Διαγραφή</button>`;
    else h += `<button class="btn" data-a="saveEntry">${e ? 'Αποθήκευση' : c.id === '_save' ? 'Βάλε στην άκρη' : c.id === '_take' ? 'Πάρε' : 'Πρόσθεσε'}</button>${e ? `<button class="btn del" data-a="${was ? 'del?' : 'del'}">Διαγραφή</button>` : ''}`;
    return h + '</div>';
  },
  list() {
    const c = cat(sheet.c), es = C.entriesOf(S, sheet.m, sheet.c), p = C.sum(C.entriesOf(S, sheet.m - 1, sheet.c));
    let h = head(c.name, c, C.isExpense(c.id) ? `<button class="ib" data-a="histc" data-c="${esc(c.id)}" aria-label="Ιστορικό">${ic('chart-column')}</button>` : '') + `<p class="note" style="padding:.25rem 0 .75rem">${es.some(e => payable(e) && !C.isPaid(e, sheet.m)) ? 'Σύρε δεξιά ό,τι πλήρωσες. Πάτα το για αλλαγή.' : 'Πάτα ένα ποσό για να το αλλάξεις ή να το σβήσεις.'}${p && C.isExpense(c.id) ? ` Τον ${C.acc(sheet.m - 1)} ήταν ${C.fmt(p)}.` : ''}</p><div class="list">`;
    for (const e of es) h += payable(e) ? swipeRow(e, sheet.m) : entryRow(e, sheet.m, e.note || C.full(sheet.m));
    return h + `</div><button class="btn" style="margin-top:.9rem" data-a="tile" data-c="${esc(sheet.c)}">${ic('plus')}Πρόσθεσε κι άλλο</button>`;
  },
  all() {
    const m = sheet.m, q = C.month(S, m), pq = C.month(S, m - 1), es = C.entriesOf(S, m), out = q.exp + q.inst, pout = pq.exp + pq.inst, inc = q.inc;
    let h = head(C.full(m));
    if (pout && out) h += `<p class="note" style="padding:0 0 .75rem">Έξοδα και δόσεις ${C.fmt(out)}, ${out === pout ? 'όσα' : C.fmt(Math.abs(out - pout)) + (out < pout ? ' λιγότερα' : ' περισσότερα') + ' από'} τον ${C.acc(m - 1)}.</p>`;
    h += `<div class="list"><div class="row"><span>Μισθός και έσοδα</span><b class="num">${C.fmt(inc)}</b></div>`;
    const g = groupSums(m);
    for (const [k, n, v] of [...GROUPS.map(([k, n]) => [k, n, g[k]]), ['inst', 'Δόσεις κάρτας', q.inst], ['save', q.buy ? (q.save ? 'Στην άκρη και επενδύσεις' : 'Επενδύσεις') : 'Στην άκρη', q.save + q.buy]]) if (v) h += `<div class="row g-${k}"><i style="width:.8rem;height:.8rem;border-radius:3px;background:var(--g)"></i><span>${n}<small>${inc ? Math.round(v / inc * 100) + '% από τα έσοδα' : ''}</small></span><b class="num">−${C.fmt(v)}</b></div>`;
    h += `<div class="row"><span><b>${q.left < 0 ? 'Λείπουν' : 'Μένουν'}</b></span><b class="num${q.left < 0 ? ' neg' : ''}">${C.fmt(Math.abs(q.left))}</b></div></div>`;
    const ex = es.filter(e => e.amt && (C.isExpense(e.cat) || e.cat === '_inc')).sort((a, b) => b.amt - a.amt);
    const gs = S.groups.filter(g => g.count).map(g => [g, C.myShare(g, m)]).filter(x => x[1]);
    if (ex.length || gs.length) h += `<p class="lh">Όλες οι κινήσεις</p><div class="list">${gs.map(([g, v]) => `<button class="row g-other" data-a="togrp" data-g="${g.id}"><i class="dot">${ic('users')}</i><span>${esc(g.name)}<small>Το μερίδιό σου</small></span><b class="num">${C.fmt(v)}</b></button>`).join('')}${ex.map(e => entryRow(e, m, cat(e.cat).name, true)).join('')}</div>`;
    return h;
  },
  inst() {
    const f = sheet.f, i = sheet.id && S.inst.find(x => x.id === sheet.id);
    let h = head(i ? 'Αλλαγή δόσης' : 'Νέα δόση', { icon: 'credit-card', group: 'inst' });
    h += `<div class="f"><label for="fn">Τι αγόρασες;</label><input class="tx" id="fn" data-n="name" maxlength="40" placeholder="π.χ. πλυντήριο" value="${esc(f.name)}" autocomplete="off" enterkeyhint="next"></div>
    <div class="f"><div class="seg" role="group" aria-label="Τι ποσό ξέρεις"><button data-a="mode" data-v="per" aria-pressed="${f.mode === 'per'}">Ξέρω τη δόση</button><button data-a="mode" data-v="total" aria-pressed="${f.mode === 'total'}">Ξέρω το σύνολο</button></div></div>
    <div class="f"><label for="fa">${f.mode === 'per' ? 'Πόσο είναι η δόση τον μήνα;' : 'Πόσο κάνει συνολικά;'}</label><input class="tx" id="fa" data-n="amt" inputmode="decimal" placeholder="0,00 €" value="${esc(f.amt)}" autocomplete="off" enterkeyhint="next"></div>
    <div class="two"><div class="f"><label for="fc">Πόσες δόσεις;</label>${stepper('count', 'fc')}</div><div class="f"><label for="fp">Πλήρωσες ήδη</label>${stepper('paid', 'fp')}</div></div>
    <div class="f"><span class="lb">Η επόμενη δόση πέφτει</span><div class="seg" role="group"><button data-a="next" data-v="${now}" aria-pressed="${f.next === now}">${C.nom(now)}</button><button data-a="next" data-v="${now + 1}" aria-pressed="${f.next === now + 1}">${C.nom(now + 1)}</button></div></div>
    <div class="res" id="res"></div><div class="btns${i ? '' : ' st'}"><button class="btn" data-a="saveInst">${i ? 'Αποθήκευση' : 'Πρόσθεσε δόση'}</button>`;
    if (i) {
      const l = C.left(i, now);
      if (i.closed != null) h += `<button class="btn alt" data-a="reopen">Δεν την ξόφλησα τελικά</button>`;
      else if (l.n > 1) h += `<button class="btn alt" data-a="payoff">Την ξοφλάω όλη τώρα (${C.fmt(l.amt)})</button>`;
      h += `<button class="btn del" data-a="delInst">Διαγραφή</button>`;
    }
    return h + '</div>';
  },
  settings() {
    return head('Ρυθμίσεις') + `<div class="list"><button class="row" data-a="cats"><span>Κατηγορίες<small>Κρύψε όσες δεν χρειάζεσαι, βάλε δικές σου</small></span>${ic('chevron-right')}</button>${N && N.alerts ? `<button class="row" data-a="alert"><span>Ειδοποιήσεις πληρωμών<small>${alertOn() ? alertTxt() : 'Κλειστές'}</small></span>${ic('chevron-right')}</button>` : ''}${N && N.pinWidget ? `<button class="row" data-a="pin"><span>Widget στην αρχική οθόνη<small>Πότε λήγουν λογαριασμοί και πότε ανανεώνονται συνδρομές</small></span>${ic('chevron-right')}</button>` : ''}<button class="row" data-a="export"><span>Κράτησε αντίγραφο<small>Αποθηκεύει όλα τα στοιχεία σου σε αρχείο</small></span>${ic('chevron-right')}</button><button class="row" data-a="import"><span>Φέρε από αντίγραφο<small>Για νέο κινητό ή αν σβήσεις την εφαρμογή</small></span>${ic('chevron-right')}</button><button class="row" data-a="wipe" style="color:var(--bad)"><span>Σβήσε τα όλα</span></button></div>
    <p class="note">Η εφαρμογή δεν συνδέεται στο ίντερνετ. Τα στοιχεία σου μένουν στο κινητό σου και στο αντίγραφο ασφαλείας της Google, αν το έχεις ανοιχτό.</p>`;
  },
  wipe() { return head('Να σβηστούν όλα;') + `<p style="padding:.25rem 0 1rem">Μισθός, έξοδα, δόσεις, παρέες, αποταμίευση και επενδύσεις.</p><div class="btns"><button class="btn" style="background:var(--bad);color:var(--paper)" data-a="wipeYes">Σβήσε τα όλα</button><button class="btn line" data-a="settings">Άκυρο</button></div>`; },
  cats() {
    let h = head('Κατηγορίες');
    for (const [gid, gn] of GROUPS) {
      h += `<p class="lh">${gn}</p><div class="list g-${gid}">`;
      for (const c of allCats().filter(c => c.group === gid)) h += c.custom
        ? `<button class="row" data-a="editcat" data-c="${esc(c.id)}"><i class="dot">${ic(c.icon)}</i><span>${esc(c.name)}</span>${ic('pencil')}</button>`
        : `<label class="row sw" style="padding:.4rem .9rem"><i class="dot">${ic(c.icon)}</i><span>${esc(c.name)}</span><input type="checkbox" data-n="cat" data-c="${c.id}"${shown(c) ? ' checked' : ''}></label>`;
      if (gid === 'other') h += `<button class="row act" data-a="newcat">${ic('plus')}<span>Νέα κατηγορία</span></button>`;
      h += '</div>';
    }
    return h;
  },
  cat() {
    return head(sheet.id ? 'Αλλαγή κατηγορίας' : 'Νέα κατηγορία') + `<div class="f"><label for="cn">Όνομα</label><input class="tx" id="cn" data-n="cname" maxlength="20" placeholder="π.χ. κομμωτήριο" value="${esc(sheet.name)}" autocomplete="off" enterkeyhint="done"></div><div class="f"><span class="lb">Εικονίδιο</span><div class="icons">${PICK.map((p, k) => `<button data-a="pick" data-v="${p}" aria-label="Εικονίδιο ${k + 1}" aria-pressed="${sheet.icon === p}">${ic(p)}</button>`).join('')}</div></div><div class="btns"><button class="btn" data-a="saveCat">${sheet.id ? 'Αποθήκευση' : 'Πρόσθεσε κατηγορία'}</button>${sheet.id ? '<button class="btn del" data-a="delCat">Διαγραφή</button>' : ''}</div>`;
  },
};
const entryRow = (e, m, title, icon) => `<button class="row g-${cat(e.cat).group}" data-a="entry" data-i="${e.id}" data-m="${m}">${icon ? `<i class="dot">${ic(cat(e.cat).icon)}</i>` : ''}<span>${esc(title)}<small>${[icon ? esc(e.note) : '', icon && e.note ? evTxt(e) : cap(evTxt(e)), icon ? '' : C.repeats(e) ? dueTxt(e, m) : cap(dueTxt(e, m))].filter(Boolean).join(', ')}</small></span><b class="num">${amtTxt(e.amt)}</b></button>`;
const stepper = (n, id) => `<div class="step"><button type="button" data-a="step" data-n="${n}" data-d="-1" aria-label="Λιγότερες">${ic('minus')}</button><input class="tx" id="${id}" data-n="${n}" inputmode="numeric" maxlength="3" value="${sheet.f[n]}" autocomplete="off"><button type="button" data-a="step" data-n="${n}" data-d="1" aria-label="Περισσότερες">${ic('plus')}</button></div>`;

function instRead() {
  const f = sheet.f, a = C.parse(f.amt), count = parseInt(f.count, 10) || 0, p = parseInt(f.paid, 10) || 0;
  if (!a) return { err: 'Γράψε το ποσό.' };
  if (count < 1) return { err: 'Γράψε πόσες είναι οι δόσεις.' };
  if (p >= count && !sheet.id) return { err: 'Αν τις πλήρωσες όλες, δεν χρειάζεται να τη βάλεις.' };
  if (p > count) return { err: 'Οι πληρωμένες είναι περισσότερες από τις δόσεις.' };
  const total = f.mode === 'per' ? a * count : a;
  const same = f.o && f.o.paid === p && f.o.next === f.next && f.o.count === count;
  return { total, count, first: same ? f.o.first : f.next - p, paid: p };
}
function instCalc() {
  const el = $('#res'); if (!el) return; const r = instRead(), blank = !sheet.f.amt && !sheet.tried;
  el.className = 'res' + (r.err && !blank ? ' err' : '');
  if (r.err) { el.textContent = blank ? 'Συμπλήρωσε τα ποσά και θα δεις εδώ τι μένει.' : r.err; return; }
  const i = { ...r, closed: null }, l = C.left(i, r.first + r.paid);
  el.innerHTML = l.n ? `${l.n === 1 ? 'Μένει' : 'Μένουν'} <b>${doseis(l.n)}</b>, σύνολο <b>${eur(l.amt)}</b>${sheet.f.mode === 'total' ? `, από ${eur(C.perOf(i))} τον μήνα` : ''}. Τελειώνει ${C.acc(C.lastMonth(i))} ${C.year(C.lastMonth(i))}.` : 'Την έχεις πληρώσει όλη.';
}

/* ---------- ενέργειες ---------- */
const newEntry = (c, m) => ({ t: 'entry', c, m, v: '', note: '', due: '', rep: cat(c).rep ? 1 : 0 });
const VARY = ['power', 'water', 'building', 'heat'];   // κάθε λογαριασμός έρχεται αλλιώς: πρώτα «μόνο αυτόν»
function changeBtns(e, m) {
  const one = cls => `<button class="btn${cls}" data-a="saveEntry" data-o="1">Αλλαγή μόνο για τον ${C.acc(m)}</button>`, all = cls => `<button class="btn${cls}" data-a="saveEntry">Αλλαγή από τον ${C.acc(m)} και μετά</button>`;
  return VARY.includes(e.cat) && sheet.rep === C.gap(e) ? one('') + all(' alt') : sheet.rep === C.gap(e) ? all('') + one(' alt') : all('');
}
const amtOf = () => C.parse(sheet.v);
const bad = () => { sheet.err = true; paint(); };
const A = {
  toinv() { tab = 'save'; seg = 'inv'; render(); },
  tab(d) { if (tab === d.t && d.t === 'month') view = now; if (tab === d.t) gid = null; sub = hc = null; tab = d.t; lastKey = ''; render(); },
  nav(d) { cd = 0; view += +d.d; tick(); render(); }, today() { view = now; render(); },
  settings() { open({ t: 'settings' }); }, pin() { close(); N.pinWidget(); }, cats() { open({ t: 'cats' }); }, wipe() { open({ t: 'wipe' }); },
  wipeYes() { close(); view = now; gid = sub = hc = null; change(() => { S = C.empty(); }, 'Σβήστηκαν όλα'); },
  all() { open({ t: 'all', m: view }); }, togrp(d) { close(); tab = 'group'; gid = d.g; render(); },
  salary() { const v = C.salaryAt(S, view); open({ t: 'amount', k: 'salary', m: view, v: v ? C.toInput(v) : '', fresh: true }); },
  start() { open({ t: 'amount', k: 'start', m: now, v: S.start ? C.toInput(S.start) : '', fresh: true }); },
  saveAmount() {
    const a = amtOf(), k = sheet.k, m = sheet.m; if (a === null || (k === 'salary' && !a)) { if (k === 'start') { close(); return change(() => { S.start = 0; }, 'Αποθηκεύτηκε'); } return bad(); }
    close(); change(() => { k === 'salary' ? C.setSalary(S, m, a) : S.start = a; }, 'Αποθηκεύτηκε');
  },
  tile(d) {
    const m = sheet && sheet.m !== undefined ? sheet.m : tab === 'month' ? view : now;
    const l = C.entriesOf(S, m, d.c);
    if (!sheet && !d.new && l.length === 1 && !l[0].amt) return A.entry({ i: l[0].id, m });   // ήξερες μόνο την ημερομηνία: τώρα βάζεις ποσό
    if (!sheet && !d.new && l.length && (cat(d.c).group === 'bills' || l.some(e => e.due && !C.isPaid(e, m)))) return open({ t: 'list', c: d.c, m });
    open({ ...newEntry(d.c, m), due: sheet && sheet.due || '' });
  },
  listcat() { open({ t: 'list', c: sheet.c, m: sheet.m }); },
  entry(d) { const e = S.entries.find(x => x.id === d.i); if (e) open({ t: 'entry', c: e.cat, m: +d.m, id: e.id, v: e.amt ? C.toInput(e.amt) : '', note: e.note, due: C.dueOf(e, +d.m) || '', rep: C.repeats(e) ? C.gap(e) : 0, fresh: true }); },
  key(d) {
    tick();
    let v = sheet.fresh && d.k !== '<' ? '' : sheet.v; sheet.fresh = sheet.err = false;
    if (d.k === '<') v = v.slice(0, -1);
    else if (d.k === ',') { if (!v.includes(',')) v = (v || '0') + ','; }
    else { const [a, b] = v.split(','); if (b !== undefined ? b.length < 2 : a.length < 7) v = v === '0' ? d.k : v + d.k; }
    sheet.v = v; $('.amt').outerHTML = amtBox();
    if (sheet.t === 'gexp') { const l = gexpLine(); $('#gline').innerHTML = `${esc(l[0])}<small class="num">${esc(l[1])}</small>`; }
  },
  fill(d) { sheet.v = C.toInput(+d.v); sheet.fresh = true; sheet.err = false; $('.amt').outerHTML = amtBox(); },
  rep(d) { sheet.rep = +d.v; tick(); paint(); },
  note(d) { sheet.note = sheet.note === d.n ? '' : d.n; $('[data-n=note].tx').value = sheet.note; document.querySelectorAll('[data-a=note]').forEach(b => b.classList.toggle('on', b.dataset.n === sheet.note)); },
  saveEntry(d) {
    const a = amtOf() || 0; if (!a && !sheet.due) return bad(); const s = sheet, p = { amt: a, note: s.note.trim(), rep: s.rep, due: C.toDue(s.due, s.m) }; close();
    const at = p.due && p.due.off ? s.m + p.due.off : 0;   // πάει στον μήνα που λήγει
    change(() => { if (s.id) return C.edit(S, s.id, s.m, p, !!d.o); const e = C.add(S, s.m, s.c, p.amt, p.note, p.rep, p.due); if (p.rep && e.due) for (let m = e.from; m < now; m += C.gap(e)) C.setPaid(e, m, true); }, at ? `${cat(s.c).name}: μπήκε στον ${C.accY(at)}` : s.id ? 'Αποθηκεύτηκε' : s.c === '_save' ? `Στην άκρη ${C.fmt(a)}` : s.c === '_take' ? `Πήρες ${C.fmt(a)}` : `${cat(s.c).name}: ${a ? C.fmt(a) : 'έως ' + dstr(s.due)}`);
  },
  'del?'() { sheet.del = true; paint(); const x = $('.sheet'); x.scrollTop = x.scrollHeight; }, nodel() { sheet.del = false; paint(); },
  del(d) { const s = sheet; close(); change(() => C.remove(S, s.id, s.m, !!d.o), 'Διαγράφηκε'); },
  inst(d) {
    const i = d.i && S.inst.find(x => x.id === d.i); let f;
    if (i) { const p = C.paid(i, now), per = i.total % i.count === 0; f = { name: i.name, mode: per ? 'per' : 'total', amt: C.toInput(per ? i.total / i.count : i.total), count: String(i.count), paid: String(p), next: i.first > now ? now + 1 : now }; f.o = { paid: p, next: f.next, count: i.count, first: i.first }; }
    else f = { name: '', mode: 'per', amt: '', count: '12', paid: '0', next: now };
    open({ t: 'inst', id: i ? i.id : null, f });
  },
  mode(d) { const f = sheet.f; if (f.mode === d.v) return; const a = C.parse(f.amt), n = parseInt(f.count, 10); if (a && n) f.amt = C.toInput(d.v === 'total' ? a * n : Math.round(a / n)); f.mode = d.v; paint(); },
  next(d) { sheet.f.next = +d.v; paint(); },
  step(d) { tick(); const f = sheet.f, v = Math.max(d.n === 'count' ? 1 : 0, Math.min(d.n === 'paid' ? (parseInt(f.count, 10) || 1) : 600, (parseInt(f[d.n], 10) || 0) + +d.d)); f[d.n] = String(v); $(`input[data-n=${d.n}]`).value = v; instCalc(); },
  saveInst() {
    sheet.tried = true; const r = instRead(); if (r.err) { instCalc(); $('#res').scrollIntoView({ block: 'center' }); return; }
    const s = sheet, name = s.f.name.trim() || 'Αγορά με δόσεις'; close();
    change(() => { if (s.id) Object.assign(S.inst.find(x => x.id === s.id), { name, total: r.total, count: r.count, first: r.first }); else S.inst.push({ id: C.id(), name, total: r.total, count: r.count, first: r.first, closed: null }); }, s.id ? 'Αποθηκεύτηκε' : `Προστέθηκε: ${name}`);
  },
  payoff() { const s = sheet; close(); change(() => { S.inst.find(x => x.id === s.id).closed = now; }, `Ξοφλήθηκε, μπήκε στον ${C.acc(now)}`); },
  reopen() { const s = sheet; close(); change(() => { S.inst.find(x => x.id === s.id).closed = null; }, 'Οι δόσεις συνεχίζουν'); },
  delInst() { const s = sheet; close(); change(() => { S.inst = S.inst.filter(x => x.id !== s.id); }, 'Διαγράφηκε'); },
  newcat() { open({ t: 'cat', id: null, name: '', icon: 'tag', from: sheet && sheet.t }); },
  editcat(d) { const c = S.cats.find(c => c.id === d.c); open({ t: 'cat', id: c.id, name: c.name, icon: c.icon, from: 'cats' }); },
  pick(d) { sheet.icon = d.v; document.querySelectorAll('[data-a=pick]').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === d.v)); },
  saveCat() {
    const s = sheet, name = s.name.trim(); if (!name) { $('#cn').focus(); $('#cn').placeholder = 'Γράψε ένα όνομα'; return; }
    s.from === 'cats' ? open({ t: 'cats' }) : close();
    change(() => { s.id ? Object.assign(S.cats.find(c => c.id === s.id), { name, icon: s.icon }) : S.cats.push({ id: 'c' + C.id(), name, icon: s.icon }); }, `${s.id ? 'Αποθηκεύτηκε' : 'Προστέθηκε'}: ${name}`); if (sheet) paint();
  },
  delCat() { const s = sheet; open({ t: 'cats' }); change(() => { S.cats = S.cats.filter(c => c.id !== s.id); S.entries.forEach(e => { if (e.cat === s.id) { e.cat = 'misc'; e.note = e.note || s.name; } }); }, 'Διαγράφηκε, τα ποσά της πήγαν στα Διάφορα'); paint(); },
  close() { close(); }, scrim(d, b, ev) { if (ev.target === b) close(); },
  undo() { if (!undoTo) return; S = C.normalize(JSON.parse(undoTo)); undoTo = null; write(JSON.stringify(S)); $('.toast').remove(); render(); push(); if (sheet) { sheet.t === 'cats' ? paint() : close(); } },
  export() {
    const d = new Date(), name = `ti-menei-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.json`;
    write(JSON.stringify(S)); close();
    if (N) return N.exportFile(name);
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(S)], { type: 'application/json' })); a.download = name; a.click();
  },
  import() { close(); if (N) return N.importFile(); const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json'; i.onchange = () => i.files[0].text().then(restore); i.click(); },
};
const SHEETS_X = SHEETS, A_X = A;
/*@history.js*/
/*@year.js*/
/*@alerts.js*/
/*@groups.js*/
/*@invest.js*/
/*@browser.js*/

document.addEventListener('click', ev => { const b = ev.target.closest('[data-a]'); if (b && A[b.dataset.a]) A[b.dataset.a](b.dataset, b, ev); });
document.addEventListener('input', ev => {
  const x = ev.target, n = x.dataset.n; if (!sheet || !n) return;
  if (groupInput(x, n) || investInput(x, n) || alertInput(x, n)) return;
  if (n === 'note') { sheet.note = x.value; document.querySelectorAll('[data-a=note]').forEach(b => b.classList.toggle('on', b.dataset.n === sheet.note)); }
  else if (n === 'due') { sheet.due = /^20\d\d-/.test(x.value) ? x.value : ''; sheet.err = false; paint(); }
  else if (n === 'cname') sheet.name = x.value;
  else if (n === 'cat') { const c = CATS.find(c => c.id === x.dataset.c), l = c.hid ? 'on' : 'off'; change(() => { S[l] = S[l].filter(i => i !== c.id); if (c.hid === x.checked) S[l].push(c.id); }); }
  else if (sheet.f) { if (n === 'amt') x.value = x.value.replace(/[^\d.,]/g, ''); if (n === 'count' || n === 'paid') x.value = x.value.replace(/\D/g, ''); sheet.f[n] = x.value; instCalc(); }
});
document.addEventListener('focusin', ev => { if (ev.target.matches('.tx[data-n=note]')) $('.sheet').classList.add('typing'); });
document.addEventListener('focusout', ev => { if (ev.target.matches('.tx[data-n=note]')) { const s = $('.sheet'); setTimeout(() => s && s.classList.remove('typing'), 120); } });
document.addEventListener('keydown', ev => {
  if (ev.key === 'Escape' && sheet) return close();
  const x = ev.target; if (ev.key === 'Enter' && x.matches && x.matches('input.tx')) { ev.preventDefault(); const nx = !$('#ia') && x.id === 'in' ? null : { fn: 'fa', in: 'ia', ia: 'iq', iq: 'iw' }[x.id]; nx ? $('#' + nx).focus() : x.blur(); return; }
  if (sheet && sheet.v !== undefined && !(x.matches && x.matches('.tx'))) { const k = /^[0-9]$/.test(ev.key) ? ev.key : ev.key === ',' || ev.key === '.' ? ',' : ev.key === 'Backspace' ? '<' : null; if (k) A.key({ k }); }
});
document.addEventListener('visibilitychange', () => { if (document.hidden) return; const t = read(); if (kept !== null && t && t !== kept && !sheet) { const o = C.normalize(JSON.parse(t)); if (o) { S = o; kept = t; render(); } } const n = C.nowIdx(); if (n !== now) { if (view === now) view = n; now = n; render(); } push(); });

/* ένα χέρι: σύρσιμο δεξιά-αριστερά αλλάζει μήνα, σύρσιμο του φύλλου προς τα κάτω το κλείνει */
let g = null;
function payMove(ev) { // η κάθετη κίνηση μένει για την κύλιση του φύλλου
  const t = ev.touches[0], dx = t.clientX - g.x, dy = Math.abs(t.clientY - g.y);
  if (!g.on) { if (dy > 10 && dy > Math.abs(dx)) { g = null; return; } if (dx < 8 || dx < 1.5 * dy) return; g.on = true; g.pay.classList.add('on'); }
  if (ev.cancelable) ev.preventDefault();
  const go = dx > Math.min(130, g.pay.offsetWidth * .34); if (go !== !!g.go) { g.go = go; tick(); g.pay.classList.toggle('go', go); }
  g.row.style.transform = `translateX(${Math.max(0, dx)}px)`;
}
document.addEventListener('touchstart', ev => {
  const t = ev.touches[0], at = { x: t.clientX, y: t.clientY }; g = null;
  if (ev.touches.length > 1) return;
  if (sheet) { const w = ev.target.closest('.swp'); if (ev.target.closest('.sh')) g = { ...at, el: $('.sheet') }; else if (w && at.x > 28) g = { ...at, pay: w, row: w.querySelector('.pr') }; }
  else if (tab === 'month' && sub !== 'hist' && sub !== 'year' && ev.target.closest('main') && at.x > 28 && at.x < innerWidth - 28) g = at; // οι άκρες είναι του «πίσω» του One UI
}, { passive: true });
$('#sheet').addEventListener('touchmove', ev => { // μόνο στο φύλλο, για να μένει ομαλή η κύλιση στα 120 Hz
  if (g && g.pay) return payMove(ev);
  if (!g || !g.el) return; if (ev.cancelable) ev.preventDefault();
  g.el.style.transform = `translateY(${Math.max(0, ev.touches[0].clientY - g.y)}px)`;
}, { passive: false });
$('main').addEventListener('touchmove', ev => { if (!g || !ev.cancelable) return; const t = ev.touches[0], dx = Math.abs(t.clientX - g.x); if (dx > 6 && dx > 1.8 * Math.abs(t.clientY - g.y)) ev.preventDefault(); }, { passive: false });
document.addEventListener('touchend', ev => {
  if (!g) return; const t = ev.changedTouches[0], dx = t.clientX - g.x, dy = t.clientY - g.y, el = g.el, w = g.pay, go = g.go; if (w) { g.row.style.transform = ''; w.classList.remove('go', 'on'); } g = null;
  if (w) { if (go) A.payAsk(w.dataset); return; }
  if (el) { if (dy > 90) close(); else el.style.transform = ''; return; }
  if (Math.abs(dx) > 64 && Math.abs(dx) > 1.8 * Math.abs(dy)) A.nav({ d: dx < 0 ? 1 : -1 });
}, { passive: true });
document.addEventListener('touchcancel', () => { if (g && g.el) g.el.style.transform = ''; if (g && g.pay) { g.row.style.transform = ''; g.pay.classList.remove('go', 'on'); } g = null; });

/* από το Android: κουμπί «πίσω» και επαναφορά αρχείου */
window.onBack = () => { if (sheet) { close(); return true; } if (tab === 'group' && gid) { A.grpback(); return true; } if (tab !== 'month') { A.tab({ t: 'month' }); return true; } if (sub) { A.subback(); return true; } if (view !== now) { A.today(); return true; } return false; };
window.onImport = () => { const t = N && N.takeImport(); if (t) restore(t); };
window.onOpen = () => { if (N && N.takeOpen && N.takeOpen() === 'cal') { if (sheet) close(); tab = 'month'; view = now; A.cal(); } };
render(); window.onOpen(); window.onImport(); push(); if (WEB.start) WEB.start();
})();
