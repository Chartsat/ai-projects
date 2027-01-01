/* Υπολογισμοί: χωρίς οθόνη, χωρίς DOM. Ποσά σε λεπτά (ακέραιοι), μήνες ως έτος*12+μήνας. */
const Core = (() => {
  const MONTHS = ['Ιανουάριος','Φεβρουάριος','Μάρτιος','Απρίλιος','Μάιος','Ιούνιος','Ιούλιος','Αύγουστος','Σεπτέμβριος','Οκτώβριος','Νοέμβριος','Δεκέμβριος'];
  const mi = (y, m) => y * 12 + (m - 1);
  const nowIdx = (d = new Date()) => d.getFullYear() * 12 + d.getMonth();
  const year = i => Math.floor(i / 12);
  const nom = i => MONTHS[((i % 12) + 12) % 12];           // Δεκέμβριος
  const acc = i => nom(i).slice(0, -1);                     // (τον) Δεκέμβριο
  const full = i => nom(i) + ' ' + year(i);
  const accY = i => acc(i) + ' ' + year(i);

  function fmt(c) {
    const neg = c < 0; c = Math.abs(Math.round(c));
    const e = String(Math.floor(c / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    const r = c % 100;
    return (neg ? '−' : '') + e + (r ? ',' + String(r).padStart(2, '0') : '') + '\u00a0€';
  }
  function toInput(c) {
    const r = c % 100;
    return String(Math.floor(c / 100)) + (r ? ',' + String(r).padStart(2, '0') : '');
  }
  /* Δέχεται 45,5 / 45.50 / 1.200 / 1.234,56 / 1200. Επιστρέφει λεπτά ή null. */
  function parse(t) {
    t = String(t == null ? '' : t).replace(/[^\d.,]/g, '');
    if (!/\d/.test(t)) return null;
    const lc = t.lastIndexOf(','), ld = t.lastIndexOf('.');
    let dec = -1;
    if (lc >= 0 && ld >= 0) dec = Math.max(lc, ld);
    else if (lc >= 0) dec = t.indexOf(',') === lc ? lc : -1;
    else if (ld >= 0) dec = (t.indexOf('.') === ld && t.length - ld - 1 !== 3) ? ld : -1;
    const whole = (dec >= 0 ? t.slice(0, dec) : t).replace(/[.,]/g, '') || '0';
    const frac = dec >= 0 ? t.slice(dec + 1).replace(/[.,]/g, '') : '';
    const v = Math.round(parseFloat(whole + '.' + (frac || '0')) * 100);
    return isFinite(v) && v < 1e11 ? v : null;
  }

  let seq = 0;
  const id = () => Date.now().toString(36) + (seq++).toString(36) + Math.random().toString(36).slice(2, 5);
  const empty = () => ({ v: 1, salary: [], entries: [], inst: [], cats: [], off: [], on: [], start: 0, me: '', groups: [], inv: [], card: { day: 0, paid: [] }, alert: { on: false, days: [1, 0], hour: 9 } });

  const cid = v => String(v == null ? '' : v).replace(/[^\w-]/g, '').slice(0, 40);
  const iso = (d = new Date()) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const dIdx = d => +d.slice(0, 4) * 12 + +d.slice(5, 7) - 1;
  const okDate = d => typeof d === 'string' && /^20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(d);
  const cents = v => Number.isFinite(v) ? Math.max(0, Math.min(1e11, Math.round(v))) : 0;
  const text = (v, n) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, n);

  /* ---------- Παρέες ----------
     Έξοδο: πλήρωσε ο by, μοιράζεται σε who (στα ίσα) ή σε parts [[ποιος, λεπτά]].
     Εξόφληση (k = 'pay'): ο by έδωσε στον to. Τα σβησμένα μένουν με del, για να σβήνουν και στα άλλα κινητά. */
  function normGroup(o) {
    if (!o || typeof o !== 'object' || !cid(o.id) || !Array.isArray(o.members) || !Array.isArray(o.items)) return null;
    const has = new Set(), members = [];
    for (const m of o.members.slice(0, 60)) { const k = m && cid(m.id); if (k && !has.has(k)) { has.add(k); members.push({ id: k, name: text(m.name, 30) || '?' }); } }
    if (!members.length) return null;
    const items = [], seen = new Set();
    for (const i of o.items.slice(0, 5000)) {
      const k = i && cid(i.id), amt = i ? cents(i.amt) : 0; if (!k || seen.has(k) || !amt || !has.has(i.by)) continue;
      const x = { id: k, k: i.k === 'pay' ? 'pay' : 'exp', amt, by: i.by, d: okDate(i.d) ? i.d : iso(), u: cents(i.u) || 1 };
      if (i.del) x.del = true;
      if (x.k === 'pay') { if (!has.has(i.to) || i.to === i.by) continue; x.to = i.to; }
      else {
        x.cat = cid(i.cat) || 'misc'; x.note = text(i.note, 40);
        const parts = (Array.isArray(i.parts) ? i.parts : []).filter(p => Array.isArray(p) && has.has(p[0]) && cents(p[1])).map(p => [p[0], cents(p[1])]);
        if (parts.length && parts.reduce((t, p) => t + p[1], 0) === amt && new Set(parts.map(p => p[0])).size === parts.length) x.parts = parts;
        else { x.who = [...new Set((Array.isArray(i.who) ? i.who : parts.map(p => p[0])).filter(w => has.has(w)))]; if (!x.who.length) x.who = members.map(m => m.id); }
      }
      seen.add(k); items.push(x);
    }
    return { id: cid(o.id), name: text(o.name, 40) || 'Παρέα', type: ['trip', 'home', 'out', 'misc'].includes(o.type) ? o.type : 'misc', members, items, me: has.has(o.me) ? o.me : null, count: o.count !== false, u: cents(o.u) || 1 };
  }
  function shares(i) {
    if (i.parts) return new Map(i.parts);
    const n = i.who.length, base = Math.floor(i.amt / n), rem = i.amt - base * n; let h = 0; for (const c of i.id) h = (h * 31 + c.charCodeAt(0)) % 9973;
    return new Map(i.who.map((w, k) => [w, base + ((k + h) % n < rem ? 1 : 0)]));   // τα λεπτά που περισσεύουν δεν πάνε πάντα στον ίδιο
  }
  const live = g => g.items.filter(i => !i.del);
  function balances(g) {
    const b = new Map(g.members.map(m => [m.id, 0])), up = (k, v) => b.set(k, b.get(k) + v);
    for (const i of live(g)) { up(i.by, i.amt); if (i.k === 'pay') up(i.to, -i.amt); else for (const [w, a] of shares(i)) up(w, -a); }
    return b;
  }
  /* Οι λιγότερες πληρωμές που μηδενίζουν όλους: ο μεγαλύτερος οφειλέτης δίνει στον μεγαλύτερο πιστωτή */
  function settle(g) {
    const l = [...balances(g)].map(([id, v], k) => ({ id, v, k })), out = [];
    for (;;) {
      l.sort((a, b) => a.v - b.v || a.k - b.k); const d = l[0], c = l[l.length - 1]; if (!d || d.v >= 0 || c.v <= 0) return out;
      const amt = Math.min(-d.v, c.v); out.push({ from: d.id, to: c.id, amt }); d.v += amt; c.v -= amt;
    }
  }
  const myShare = (g, m) => !g.me ? 0 : live(g).reduce((t, i) => t + (i.k === 'exp' && dIdx(i.d) === m ? shares(i).get(g.me) || 0 : 0), 0);
  function totals(g) {
    const paid = new Map(g.members.map(m => [m.id, 0])), share = new Map(paid), cats = new Map(); let all = 0;
    for (const i of live(g)) { if (i.k !== 'exp') continue; all += i.amt; paid.set(i.by, paid.get(i.by) + i.amt); cats.set(i.cat, (cats.get(i.cat) || 0) + i.amt); for (const [w, a] of shares(i)) share.set(w, share.get(w) + a); }
    return { all, paid, share, cats: [...cats].sort((a, b) => b[1] - a[1]) };
  }
  const used = (g, mid) => live(g).some(i => i.by === mid || i.to === mid || (i.k === 'exp' && shares(i).has(mid)));
  /* Ένωση με την ίδια παρέα από άλλο κινητό: για κάθε κίνηση κρατάει την πιο πρόσφατη */
  function merge(a, b) {
    const newer = b.u > a.u, names = new Map(a.members.map(m => [m.id, m.name])); let added = 0, changed = 0;
    for (const m of b.members) if (!names.has(m.id) || newer) names.set(m.id, m.name);
    const by = new Map(a.items.map(i => [i.id, i]));
    for (const i of b.items) { const o = by.get(i.id); if (!o) { by.set(i.id, i); if (!i.del) added++; } else if (i.u > o.u) { by.set(i.id, i); changed++; } }
    return { g: { ...a, name: newer ? b.name : a.name, type: newer ? b.type : a.type, u: Math.max(a.u, b.u), members: [...names].map(([id, name]) => ({ id, name })), items: [...by.values()] }, added, changed };
  }

  /* ---------- Επενδύσεις ----------
     tx: αγορές/πωλήσεις (m = μήνας που επηρεάζουν, null αν έγιναν παλιότερα). mark: τι αξίζουν, όπως το έγραψες. */
  const num = v => Number.isFinite(v) && v > 0 && v < 1e13 ? v : null;
  function normInv(o) {
    if (!o || typeof o !== 'object' || !Array.isArray(o.tx)) return null;
    const tx = o.tx.filter(t => t && Number.isFinite(t.amt)).map((t, k) => { const x = { id: cid(t.id) || id(), t: t.t === 'sell' ? 'sell' : 'buy', amt: cents(t.amt), qty: num(t.qty), m: Number.isFinite(t.m) ? Math.round(t.m) : null, ts: cents(t.ts) || k + 1 }; if (t.all && x.t === 'sell') x.all = true; return x; }).sort((a, b) => a.ts - b.ts);
    const k = o.mark, mark = k && Number.isFinite(k.val) ? { val: cents(k.val), price: num(k.price), at: cents(k.at), d: okDate(k.d) ? k.d : iso() } : null;
    return { id: cid(o.id) || id(), name: text(o.name, 40) || 'Επένδυση', kind: ['stock', 'crypto', 'misc'].includes(o.kind) ? o.kind : 'misc', tx, mark };
  }
  function invStats(i) {
    let buys = 0, sells = 0, qty = 0, full = i.tx.some(t => t.t === 'buy'), val = i.mark ? i.mark.val : 0;
    for (const t of i.tx) {
      const s = t.t === 'buy' ? 1 : -1; if (s > 0) buys += t.amt; else sells += t.amt;
      if (t.all) qty = 0; else if (t.qty) qty = Math.max(0, qty + s * t.qty); else full = false;
      if (!i.mark || t.ts > i.mark.at) val = t.all ? 0 : Math.max(0, val + s * t.amt);
    }
    if (qty < 1e-12) qty = 0; full = full && qty > 0;
    if (i.mark && i.mark.price && full) val = Math.round(qty * i.mark.price * 100);
    const closed = i.tx.some(t => t.all) && val === 0;
    return { buys, sells, qty: full ? qty : null, value: val, gain: val + sells - buys, pct: buys ? (val + sells - buys) / buys : 0, known: !!i.mark || closed, closed };
  }
  const invMonth = (s, m, t) => s.inv.reduce((a, i) => a + i.tx.reduce((b, x) => b + (x.t === t && x.m === m ? x.amt : 0), 0), 0);
  /* Ποσότητες και τιμές μονάδας: 0,015 / 0.015 / 1.500 / 1.234,5 */
  function parseNum(t) {
    t = String(t == null ? '' : t).replace(/[^\d.,]/g, ''); if (!/\d/.test(t)) return null;
    const lc = t.lastIndexOf(','), ld = t.lastIndexOf('.'), one = (c, l) => t.indexOf(c) === l; let dec = -1;
    if (lc >= 0 && ld >= 0) dec = Math.max(lc, ld); else if (lc >= 0) dec = one(',', lc) ? lc : -1; else if (ld >= 0) dec = one('.', ld) && !/^[1-9]\d{0,2}\.\d{3}$/.test(t) ? ld : -1;
    const v = parseFloat((dec >= 0 ? t.slice(0, dec) : t).replace(/[.,]/g, '') + '.' + (dec >= 0 ? t.slice(dec + 1).replace(/[.,]/g, '') : '0'));
    return num(v);
  }
  function fmtNum(v) { let [a, b] = v.toFixed(8).split('.'); b = b.replace(/0+$/, ''); return a.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (b ? ',' + b : ''); }

  /* Πληρωμές: due = { day, off }. Μέρα του μήνα και πόσους μήνες μετά τον μήνα της κίνησης πέφτει. paid = μήνες που πληρώθηκε. at = πότε προστέθηκε. */
  const ints = l => (Array.isArray(l) ? l : []).filter(Number.isFinite).map(Math.round);
  const born = k => { const t = parseInt(String(k).slice(0, 8), 36); return t > 1.75e12 && t < 4e12 ? t : null; };   // οι παλιές κινήσεις έχουν την ώρα τους μέσα στην ταυτότητα
  function extra(e) {
    const x = {}, d = e.due, at = Number.isFinite(e.at) ? Math.round(e.at) : born(e.id);
    if (d && d.day >= 1 && d.day <= 31 && Math.abs(d.off) <= 12) x.due = { day: Math.round(d.day), off: Math.round(d.off) };
    if ([2, 3, 6, 12].includes(e.every)) x.every = e.every;
    if (e.mute) x.mute = true;
    if (Array.isArray(e.paid)) x.paid = ints(e.paid); if (at) x.at = at; return x;
  }
  const lastDay = m => new Date(year(m), (m % 12) + 1, 0).getDate();
  const ymd = (m, day) => year(m) + '-' + String(m % 12 + 1).padStart(2, '0') + '-' + String(Math.min(day, lastDay(m))).padStart(2, '0');
  const toDue = (d, m) => d ? { day: +d.slice(8), off: dIdx(d) - m } : null;
  const dueOf = (e, m) => e.due ? ymd(m + e.due.off, e.due.day) : null;
  const isPaid = (e, m) => !!e.paid && e.paid.includes(m);
  function setPaid(o, m, on) { o.paid = (o.paid || []).filter(x => x !== m); if (on) o.paid.push(m); }
  /* Ό,τι λήγει μέσα στον μήνα M, με τη σειρά */
  function dues(s, M) {
    const l = [];
    for (const e of s.entries) if (e.due && isExpense(e.cat)) { const m = M - e.due.off; if (active(e, m)) l.push({ e, m, d: ymd(M, e.due.day), amt: e.amt, paid: isPaid(e, m) }); }
    if (s.card.day && M >= (s.card.from || 0) && instDue(s, M)) l.push({ card: true, m: M, d: ymd(M, s.card.day), amt: instDue(s, M), paid: s.card.paid.includes(M) });
    return l.sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : b.amt - a.amt);
  }
  /* Το πρώτο απλήρωτο: ό,τι πέρασε, αλλιώς το επόμενο */
  function nextDue(s, M) { for (let k = M - 1; k <= M + 13; k++) { const x = dues(s, k).find(i => !i.paid); if (x) return x; } return null; }
  /* Ό,τι μένει απλήρωτο: από έναν μήνα πριν έως έναν χρόνο μετά */
  function upcoming(s, M) { const l = []; for (let k = M - 1; k <= M + 13; k++) for (const x of dues(s, k)) if (!x.paid) l.push(x); return l; }
  /* Πρώτη φορά από τον μήνα M και μετά που πέφτει μια κίνηση */
  function nextHit(e, M) { const g = gap(e), m = e.from >= M ? e.from : e.from + Math.ceil((M - e.from) / g) * g; return e.to === null || m <= e.to ? m : null; }
  /* Απολογισμός χρόνου: από τον πρώτο μήνα που έγραψες κάτι έως τον M */
  const begin = s => Math.min(s.salary.length ? s.salary[0][0] : Infinity, ...s.entries.map(e => e.from), ...(s.salary.length || s.entries.length ? [] : [firstMonth(s)]), Infinity);
  const years = (s, M) => { const a = begin(s), l = []; if (a <= M) for (let y = year(a); y <= year(M); y++) l.push(y); return l; };
  function yearSum(s, y, M) {
    const r = { y, months: [], salary: 0, salaryN: 0, inc: 0, out: 0, save: 0, inv: 0, extras: new Map(), cats: new Map() }, up = (k, n, v) => { if (v) r[k].set(n, (r[k].get(n) || 0) + v); };
    for (let m = Math.max(begin(s), y * 12); m <= Math.min(M, y * 12 + 11); m++) {
      const q = month(s, m), inc = (q.salary || 0) + q.extra, out = q.exp + q.inst;
      r.months.push({ m, inc, out }); r.inc += inc; r.out += out; r.save += q.save - q.take; r.inv += q.buy - q.sell; if (q.salary) { r.salary += q.salary; r.salaryN++; }
      for (const e of entriesOf(s, m)) { if (isExpense(e.cat)) up('cats', e.cat, e.amt); else if (e.cat === '_inc') up('extras', e.note, e.amt); }
      up('cats', 'inst', q.inst); up('cats', 'grp', q.grp);
    }
    r.cats = [...r.cats].sort((a, b) => b[1] - a[1]); r.extras = [...r.extras].sort((a, b) => b[1] - a[1]); return r;
  }
  /* Πρώτος μήνας με κινήσεις, για το ιστορικό */
  const firstMonth = s => Math.min(...s.entries.map(e => e.from), ...s.inst.map(i => i.first), ...s.groups.flatMap(g => live(g).map(i => dIdx(i.d))), Infinity);

  function normalize(o) {
    if (!o || typeof o !== 'object' || o.v !== 1 || !Array.isArray(o.entries) || !Array.isArray(o.inst) || !Array.isArray(o.salary)) return null;
    const int = v => Number.isFinite(v) ? Math.round(v) : 0, str = v => String(v == null ? '' : v).slice(0, 80);
    const cat = v => cid(v) || 'misc';
    const s = empty();
    s.salary = o.salary.filter(a => Array.isArray(a) && Number.isFinite(a[0]) && Number.isFinite(a[1])).map(a => [int(a[0]), Math.max(0, int(a[1]))]).sort((a, b) => a[0] - b[0]);
    s.entries = o.entries.filter(e => e && Number.isFinite(e.amt) && Number.isFinite(e.from)).map(e => ({ id: cid(e.id) || id(), cat: cat(e.cat), note: str(e.note), amt: Math.max(0, int(e.amt)), from: int(e.from), to: e.to == null ? null : int(e.to), ...extra(e) })).map(anchor);   // και όσα γράφτηκαν πριν την 1.4
    s.inst = o.inst.filter(i => i && Number.isFinite(i.total) && i.count >= 1 && Number.isFinite(i.first)).map(i => ({ id: cid(i.id) || id(), name: str(i.name), total: Math.max(0, int(i.total)), count: Math.min(600, int(i.count)), first: int(i.first), closed: i.closed == null ? null : int(i.closed) }));
    s.cats = (Array.isArray(o.cats) ? o.cats : []).filter(c => c && cid(c.id)).map(c => ({ id: cid(c.id), name: str(c.name), icon: cid(c.icon) }));
    s.off = (Array.isArray(o.off) ? o.off : []).map(cid); s.on = (Array.isArray(o.on) ? o.on : []).map(cid);
    s.me = str(o.me).slice(0, 30);
    s.groups = (Array.isArray(o.groups) ? o.groups : []).map(normGroup).filter(Boolean);
    s.inv = (Array.isArray(o.inv) ? o.inv : []).map(normInv).filter(Boolean);
    s.start = Math.max(0, int(o.start)); if (Number.isFinite(o.seenYear)) s.seenYear = int(o.seenYear);
    if (o.card && o.card.day >= 1 && o.card.day <= 31) { s.card = { day: int(o.card.day), paid: ints(o.card.paid) }; if (Number.isFinite(o.card.from)) s.card.from = int(o.card.from); if (o.card.mute) s.card.mute = true; }
    const al = o.alert; if (al && Array.isArray(al.days)) s.alert = { on: !!al.on, days: [7, 3, 1, 0].filter(d => al.days.includes(d)), hour: al.hour >= 0 && al.hour <= 23 ? int(al.hour) : 9 };
    return s;
  }

  /* Μισθός: ισχύει από τον μήνα που τον έβαλες μέχρι να τον αλλάξεις */
  function salaryAt(s, m) { let v = null; for (const [k, a] of s.salary) if (k <= m) v = a; return v; }
  function setSalary(s, m, a) { s.salary = s.salary.filter(x => x[0] !== m); s.salary.push([m, a]); s.salary.sort((x, y) => x[0] - y[0]); }

  /* Κινήσεις: from..to, με to = null για «κάθε μήνα» */
  const gap = e => e.every || 1;   // κάθε πόσους μήνες: 1, 2, 3, 6 ή 12
  const active = (e, m) => e.from <= m && (e.to === null || m <= e.to) && (m - e.from) % gap(e) === 0;
  const repeats = e => e.to !== e.from;
  const entriesOf = (s, m, cat) => s.entries.filter(e => active(e, m) && (cat === undefined || e.cat === cat));
  const sum = l => l.reduce((t, e) => t + e.amt, 0);
  function setRep(x, rep) { const n = rep === true ? 1 : +rep || 0; if (n > 1) x.every = n; else delete x.every; return x; }
  /* Ό,τι έχει ημερομηνία μετράει στον μήνα που πληρώνεται, όχι σε αυτόν που το έγραψες */
  function anchor(x) { const o = x.due ? x.due.off : 0; if (o) { x.from += o; if (x.to !== null) x.to += o; if (x.paid) x.paid = x.paid.map(m => m + o); x.due = { day: x.due.day, off: 0 }; } return x; }
  function add(s, m, cat, amt, note, rep, due) { const e = setRep({ id: id(), cat, note: note || '', amt, from: m, to: rep ? null : m, at: Date.now() }, rep); if (due) e.due = due; s.entries.push(anchor(e)); return e; }
  function split(e, m) {
    const g = gap(e), before = e.from < m ? { ...e, to: m - g } : null, after = (e.to === null || e.to >= m + g) ? { ...e, id: id(), from: m + g } : null;
    return { before, after };
  }
  function replace(s, e, parts) { const k = s.entries.indexOf(e); s.entries.splice(k, 1, ...parts.filter(Boolean)); }
  function edit(s, eid, m, { amt, note, rep, due }, only) {
    const e = s.entries.find(x => x.id === eid); if (!e) return;
    const put = x => { if (due) x.due = due; else if (due === null) delete x.due; return x; };
    if (!repeats(e)) { e.amt = amt; e.note = note; e.to = rep ? null : e.from; setRep(e, rep); put(e); anchor(e); return; }
    const { before, after } = split(e, m);
    const cur = put({ ...e, id: id(), amt, note, from: m, to: m });
    if (!rep) replace(s, e, [before, anchor(setRep(cur, 0))]);
    else if (only) replace(s, e, [before, anchor(setRep(cur, 0)), after]);
    else replace(s, e, [before, anchor(setRep({ ...cur, to: e.to }, rep))]);
  }
  function remove(s, eid, m, only) {
    const e = s.entries.find(x => x.id === eid); if (!e) return;
    const { before, after } = split(e, m);
    replace(s, e, only ? [before, after] : [before]);
  }

  /* Δόσεις: η k-οστή πέφτει στον μήνα first + k. Η τελευταία παίρνει τη διαφορά της στρογγυλοποίησης. */
  function perOf(i) { let p = Math.round(i.total / i.count); if (i.total - p * (i.count - 1) < 0) p = Math.floor(i.total / i.count); return p; }
  const part = (i, k) => k < 0 || k >= i.count ? 0 : k === i.count - 1 ? i.total - perOf(i) * (i.count - 1) : perOf(i);
  function rawLeft(i, m) { let n = 0, a = 0; for (let k = Math.max(0, m - i.first); k < i.count; k++) { n++; a += part(i, k); } return { n, amt: a }; }
  function due(i, m) {
    if (i.closed != null) { if (m > i.closed) return 0; if (m === i.closed) return rawLeft(i, m).amt; }
    return part(i, m - i.first);
  }
  function left(i, m) { return i.closed != null && i.closed <= m ? { n: 0, amt: i.closed === m ? rawLeft(i, m).amt : 0 } : rawLeft(i, m); }
  const paid = (i, m) => Math.max(0, Math.min(i.count, m - i.first));
  const lastMonth = i => i.closed != null ? i.closed : i.first + i.count - 1;
  const instDue = (s, m) => s.inst.reduce((t, i) => t + due(i, m), 0);
  const instLeft = (s, m) => s.inst.reduce((t, i) => t + left(i, m).amt, 0);

  const groupMonth = (s, m) => s.groups.reduce((t, g) => t + (g.count ? myShare(g, m) : 0), 0);
  const isExpense = c => c[0] !== '_';
  function month(s, m) {
    const es = entriesOf(s, m), by = c => sum(es.filter(e => e.cat === c));
    const salary = salaryAt(s, m), extra = by('_inc'), save = by('_save'), take = by('_take');
    const grp = groupMonth(s, m), exp = sum(es.filter(e => isExpense(e.cat))) + grp, inst = instDue(s, m), buy = invMonth(s, m, 'buy'), sell = invMonth(s, m, 'sell');
    const inc = (salary || 0) + extra + take + sell;
    return { salary, extra, exp, grp, inst, save, take, buy, sell, inc, left: inc - exp - inst - save - buy };
  }
  function saved(s, m) {
    let t = s.start;
    for (const e of s.entries) {
      if (e.cat !== '_save' && e.cat !== '_take') continue;
      const end = e.to === null ? m : Math.min(m, e.to), n = end < e.from ? 0 : Math.floor((end - e.from) / gap(e)) + 1;
      t += (e.cat === '_save' ? 1 : -1) * n * e.amt;
    }
    return t;
  }
  return { mi, nowIdx, year, nom, acc, full, accY, fmt, toInput, parse, id, empty, normalize, salaryAt, setSalary, active, repeats, entriesOf, sum, add, edit, remove, perOf, part, due, left, paid, lastMonth, instDue, instLeft, month, saved, isExpense, iso, dIdx, normGroup, normInv, shares, live, balances, settle, myShare, totals, used, merge, groupMonth, toDue, dueOf, isPaid, setPaid, dues, nextDue, upcoming, nextHit, years, yearSum, gap, firstMonth, lastDay, ymd, invStats, parseNum, fmtNum };
})();
if (typeof module !== 'undefined') module.exports = Core;
