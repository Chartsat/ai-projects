// Τακτοποίηση: «Ενεργά» με τη δική σου σειρά και «Απενεργοποιημένα» με ό,τι έβγαλες, για κανάλια, ταινίες και σειρές.
import { $, $$, esc, h, ico, fold, thumb, lazy, clamp } from '../util.js';
import { tx, txn, txk, nf, lang, langTitle } from '../i18n.js';
import { lib, hidden, loadCats, Catalog, isAdult, dropCache, bus, order, arranged, visibleChannels, visibleGenres, visibleCats, favs, genreTitle, nameKey, chNum } from '../library.js';
import { S, settings } from '../store.js';
import { bare } from '../shared/label.js';
import { VGrid } from '../ui/grid.js';
import { menu, input, confirm, toast } from '../ui/modal.js';
import { explain } from '../errors.js';
import { logo } from '../play.js';
import { SORT } from './shelf.js';
import { app } from '../app.js';
const TYPES = [['itv', txk('Channels'), txk('{n} channel'), txk('{n} channels'), txk('Single channels')], ['vod', txk('Movies'), txk('{n} movie'), txk('{n} movies'), txk('Single movies')], ['series', txk('Series'), txk('{n} series|one'), txk('{n} series|many'), txk('Single series')]];
const MODE = { prov: txk('From the provider'), manual: txk('By hand'), name: txk('Alphabetical'), res: txk('Best resolution first'), seen: txk('Most watched first'), greek: txk('{name} first') };
const mode = (m) => tx(MODE[m], { name: langTitle(lang) }); const cats_ = (n) => txn(n, '{n} category', '{n} categories');
const key_ = (k, t) => `<k>${k}</k> ${t}`; const some = (l, n) => l.slice(0, n).map(nm).join(', ') + (l.length > n ? '…' : '.');
const nm = (x) => x.n || x.t; const real = (c) => c && c.id !== 'fav' && c.id !== '*' && c.id !== '_items';

export class Tidy {
  constructor(p = {}) {
    this.m = app.mem.tidy || (app.mem.tidy = { t: 0, off: false, q: '' }); const m = this.m; if (p.ch) Object.assign(m, { t: 0, off: false, q: '' }); if (p.cat) Object.assign(m, { t: TYPES.findIndex((x) => x[0] === p.t), off: false, q: '' }); if (p.off) m.off = true;
    this.p = p; this.z = 2; this.a = 0; this.b = 0; this.cats = []; this.items = []; this.mv = null;
    this.el = h('<section class="tidy"><header></header><div class="td-t"></div><div class="td-b"><div class="c1"></div><div class="c2"></div></div></section>');
    const cls = (col) => (i) => (this.mv && this.mv.col === col && this.mv.i === i ? 'mv' : '');
    this.g1 = new VGrid({ height: 760, itemH: 76, gapY: 4, mid: true, cls: 'td', render: (i) => { const c = this.cats[i]; return `${this.lift('c', i)}<span>${esc(c.t)}</span><small>${c.n === undefined ? '' : c.n}</small>`; }, cls2: cls('c'), onFocus: () => { this.soon(); this.hint(); }, onClaim: () => this.zone(2), onPick: () => this.key('enter') });
    this.g2 = new VGrid({ height: 760, itemH: 76, gapY: 4, mid: true, cls: 'td it', render: (i) => { const x = this.items[i]; const tv = this.type === 'itv'; return `${this.lift('i', i)}<div class="lg">${tv ? logo(x) : x.img ? lazy(thumb(x.img), 'onerror="this.remove()"') : ''}</div><span>${esc(nm(x))}</span><small>${tv ? (x.cmd ? chNum(x) : '') : esc(x.y || '')}</small>`; }, cls2: cls('i'), onEnd: () => this.more(), onClaim: () => this.zone(3), onPick: () => this.key('enter') });
    $('.c1', this.el).appendChild(this.g1.el); $('.c2', this.el).appendChild(this.g2.el); this.head(); this.open();
  }
  destroy() { this.dead = true; clearTimeout(this.sT); }
  get type() { return TYPES[this.m.t][0]; } get cat() { return this.cats[this.g1.i]; }
  lift(col, i) { return this.mv && this.mv.col === col && this.mv.i === i ? ico('move') : ''; }

  /* ---------- τι δείχνει ---------- */
  hit(name) { return !this.m.q || fold(name).includes(fold(this.m.q)); }
  channelsOf(c) { const l = this.m.off ? lib.channels.filter((x) => x.g === c.id) : visibleChannels(c.id); return !this.m.q || (real(c) && this.hit(c.t)) ? l : l.filter((x) => nameKey(x)[0].includes(fold(this.m.q)) || this.hit(x.n)); }
  listCats() {
    const T = this.type; const q = this.m.q; const H = hidden.list(T); const W = TYPES[this.m.t];
    if (this.m.off) {
      const out = []; const single = Object.keys(H.items).filter((id) => this.hit(H.items[id])); if (single.length) out.push({ id: '_items', t: tx(W[4]), n: single.length });
      const all = arranged.cats(T).filter((c) => c.id in H.cats); const known = new Set(all.map((c) => c.id)); Object.keys(H.cats).forEach((id) => { if (!known.has(id)) all.push({ id, t: H.cats[id] || tx('Category {n}', { n: id }) }); });
      if (T === 'itv' && !this.count) { this.count = {}; lib.channels.forEach((c) => { this.count[c.g] = (this.count[c.g] || 0) + 1; }); }
      all.forEach((c) => { if (this.hit(c.t) || (T === 'itv' && q && this.channelsOf(c).length)) out.push({ id: c.id, t: c.t, n: T === 'itv' ? this.count[c.id] || 0 : undefined }); }); return out;
    }
    const out = []; const fav = T === 'itv' ? visibleChannels('fav') : favs.items(T); if (fav.length && !q) out.push({ id: 'fav', t: tx('Favorites'), n: fav.length });
    if (T === 'itv') { const n = this.channelsOf({ id: '*' }).length; if (n) out.push({ id: '*', t: tx('All channels'), n }); visibleGenres().forEach((g) => { const k = this.channelsOf(g).length; if (k) out.push({ ...g, n: k }); }); return out; }
    if (q) out.push({ id: '*', t: tx('In all categories') }); return out.concat(visibleCats(T).filter((c) => this.hit(c.t)).map((c) => ({ id: c.id, t: c.t })));
  }
  async open(keepCat, keepI) {
    const t = this.m.t; if (this.type !== 'itv' && !lib.cats[this.type]) { this.cats = []; this.items = []; this.g1.set(0); this.g2.set(0); this.say('<i class="spin"></i>' + tx('Loading')); try { await loadCats(this.type); } catch (e) { return this.say(esc(explain(e))); } if (this.dead || t !== this.m.t) return undefined; this.head(); }
    const want = keepCat === undefined ? (this.p.cat || (this.p.ch && (this.p.g || (lib.byId.get(this.p.ch) || {}).g))) : keepCat; this.cats = this.listCats(); let i = this.cats.findIndex((c) => c.id === want); if (i < 0) i = typeof keepI === 'number' ? Math.min(keepI, this.cats.length - 1) : Math.max(0, this.cats.findIndex(real)); this.g1.set(this.cats.length, Math.max(0, i)); this.shownCat = null;
    if (!this.cats.length) { this.items = []; this.g2.set(0); this.say(this.m.q ? tx('Nothing matches the filter “{q}”.', { q: esc(this.m.q) }) : this.m.off ? tx('You have not hidden anything here.') : tx('All categories are hidden.')); if (this.z > 1) this.zone(0); return undefined; }
    await this.load(); const p = this.p; this.p = {}; if (p.ch) { const k = this.items.findIndex((x) => x.id === p.ch); if (k >= 0) { this.g2.set(this.items.length, k); this.z = 3; this.lift_('i'); } } else if (p.cat && i >= 0) { this.z = 2; this.lift_('c'); } this.active(this.on); return undefined;
  }
  soon() { if (this.mv) return; clearTimeout(this.sT); this.sT = setTimeout(() => this.load(), 200); }
  async load(at = 0) {
    const c = this.cat; if (!c) return; const key = this.type + this.m.off + c.id + this.m.q; if (this.shownCat === key) return; this.shownCat = key; const T = this.type; this.pg = null; const H = hidden.list(T);
    const fill = (l) => { this.items = l; this.say(l.length ? '' : tx('There is nothing left here.')); this.g2.set(l.length, at); this.hint(); };
    if (c.id === '_items') return fill(Object.keys(H.items).filter((id) => this.hit(H.items[id])).map((id) => (T === 'itv' && lib.byId.get(id)) || { id, t: H.items[id] })); if (T === 'itv') return fill(this.channelsOf(c)); if (c.id === 'fav') return fill(favs.items(T).slice());
    const word = this.m.q && !(real(c) && this.hit(c.t)) ? this.m.q : ''; const pg = new Catalog(T, { cat: c.id, sort: S.get('shelf', {})[T] || 'added', search: word }, { all: this.m.off }); this.pg = pg; this.items = []; this.g2.set(0); this.say('<i class="spin"></i>' + tx('Loading')); await pg.more(20); if (this.dead || this.pg !== pg) return undefined; if (pg.error) return this.say(esc(explain(pg.error))); return fill(pg.items);
  }
  async more() { const p = this.pg; if (!p || p.done || p.busy) return; const n = p.items.length; await p.more(28); if (this.pg === p && p.items.length !== n) { this.items = p.items; this.g2.grow(p.items.length); } }
  say(t) { let e = $('.say', this.el); if (!t) { if (e) e.remove(); return undefined; } if (!e) { e = h('<div class="say"></div>'); $('.c2', this.el).appendChild(e); } e.innerHTML = t; return undefined; }

  /* ---------- κεφαλίδα ---------- */
  head() {
    const H = hidden.list(this.type); const off = Object.keys(H.cats).length + Object.keys(H.items).length; const m = this.m; const T = this.type; const act = T === 'itv' ? visibleChannels('*').length : lib.cats[T] ? visibleCats(T).length : '';
    const tab = (i, t, sel, n) => `<div class="tab ${sel ? 'sel' : ''}" data-a="${i}">${t}${n === undefined || n === '' ? '' : `<small>${n}</small>`}</div>`;
    $('header', this.el).innerHTML = `<div class="tabs">${TYPES.map((t, i) => tab(i, tx(t[1]), i === m.t)).join('')}</div><div class="tabs two">${tab(3, tx('Active'), !m.off, act)}${tab(4, tx('Hidden'), m.off, off)}</div>`;
    const b = m.off ? [['filter', m.q ? tx('Filter: {q}', { q: m.q }) : tx('Filter')], ['eye', tx('Restore…')]] : [['sort', tx('Sort')], ['filter', m.q ? tx('Filter: {q}', { q: m.q }) : tx('Filter')], ['eyeoff', tx('In bulk…')]]; this.tools = b.map((x) => x[0]);
    $('.td-t', this.el).innerHTML = b.map((x, i) => `<div class="btn ghost ${x[0] === 'filter' && m.q ? 'set' : ''}" data-b="${i}">${ico(x[0])}${esc(x[1])}</div>`).join('') + '<p></p>'; this.hint(); this.mark();
    $$('[data-a]', this.el).forEach((e) => e.addEventListener('click', () => { this.z = 0; this.a = +e.dataset.a; this.key('enter'); })); $$('[data-b]', this.el).forEach((e) => e.addEventListener('click', () => { this.z = 1; this.b = +e.dataset.b; this.key('enter'); }));
  }
  hint() {
    const e = $('.td-t p', this.el); if (!e) return; const c = this.cat; let t = '';
    if (this.mv) t = key_('▲▼', tx('Move')) + key_('OK', tx('Leave it here')) + key_(tx('Back'), tx('Cancel')); else if (this.z < 2 || !c) t = ''; else if (this.m.off) t = this.z === 2 && c.id === '_items' ? key_(tx('Right'), tx('View')) : key_('OK', tx('Restore')); else if (this.z === 2) t = real(c) ? key_('OK', tx('Hide')) + (this.movable('c') ? key_(tx('Hold OK'), tx('Move')) : '') : key_(tx('Right'), tx('View')); else t = key_('OK', c.id === 'fav' ? tx('Remove from favorites') : tx('Hide')) + (this.movable('i') ? key_(tx('Hold OK'), tx('Move')) : ''); if (e.innerHTML !== t) e.innerHTML = t;
  }
  mark() { $$('[data-a]', this.el).forEach((e) => e.classList.toggle('foc', !!this.on && this.z === 0 && +e.dataset.a === this.a)); $$('[data-b]', this.el).forEach((e) => e.classList.toggle('foc', !!this.on && this.z === 1 && +e.dataset.b === this.b)); }
  zone(z) { if (this.mv) return; this.z = z; this.active(true); }
  active(v) { this.on = v; if (!v && this.mv) this.drop(false); this.g1.setActive(!!v && this.z === 2); this.g2.setActive(!!v && this.z === 3); this.mark(); this.hint(); }
  refresh() { this.head(); this.open(this.cat && this.cat.id, this.g1.i); }

  /* ---------- ενεργοποίηση, απενεργοποίηση ---------- */
  // Ό,τι αλλάζει κατάσταση φεύγει από αυτή τη λίστα και η εστίαση μένει στο επόμενο.
  after(what) { const i = this.g1.i; const k = this.g2.i; const id = this.cat && this.cat.id; this.count = null; this.head(); if (what === 'cat') { this.open(null, i); return; } const cats = this.listCats(); const j = cats.findIndex((c) => c.id === id); if (j < 0) { this.z = 2; this.open(null, i); return; } this.cats = cats; this.g1.set(cats.length, j); if (this.pg) { this.pg.filter(); this.items = this.pg.items; this.g2.set(this.items.length, k); if (!this.items.length) this.more(); } else { this.shownCat = null; this.load(k); } this.active(this.on); }
  async act() {
    const T = this.type; const c = this.cat; if (!c) return; const off = this.m.off; const x = this.items[this.g2.i];
    if (this.z === 2) { if (!real(c)) { this.zone(3); return; } hidden.set(T, 'cats', [{ id: c.id, t: c.t }], !off); toast(off ? tx('{name}: active again', { name: c.t }) : tx('{name}: now under Hidden', { name: c.t }), { icon: off ? 'eye' : 'eyeoff', ms: 2400, one: true }); this.after('cat'); return; }
    if (!x) return; if (c.id === 'fav') { favs.toggle(T, x); this.after(); return; }
    if (off && c.id !== '_items') {
      if (T !== 'itv') { toast(tx('Restore the category first, with OK on the left.')); return; } const v = await menu({ title: nm(x), sub: tx('It belongs to the hidden category “{name}”.', { name: c.t }), items: [{ t: tx('Restore only this'), icon: 'eye', v: 1 }, { t: tx('Restore the whole category'), sub: txn(c.n, '{n} channel', '{n} channels'), icon: 'eye', v: 2 }] }); if (!v) return;
      if (v === 1) hidden.set(T, 'items', lib.channels.filter((y) => y.g === c.id && y.id !== x.id).map((y) => ({ id: y.id, t: y.n })), true); if (v === 1) hidden.set(T, 'items', [{ id: x.id }], false); hidden.set(T, 'cats', [{ id: c.id }], false); this.after('cat'); return;
    }
    hidden.set(T, 'items', [{ id: x.id, t: nm(x) }], !off); toast(off ? tx('{name}: active again', { name: nm(x) }) : tx('{name}: now under Hidden', { name: nm(x) }), { icon: off ? 'eye' : 'eyeoff', ms: 2000, one: true }); this.after();
  }

  /* ---------- μετακίνηση ---------- */
  movable(col) { const c = this.cat; if (this.m.off || this.m.q || !c) return false; return col === 'c' ? real(c) : this.type === 'itv' || c.id === 'fav'; }
  floor(col) { return col === 'c' ? this.cats.filter((c) => !real(c)).length : 0; }
  lift_(col) { if (!this.movable(col)) { toast(this.m.q ? tx('Clear the filter first to change the order.') : tx('Titles come in the provider’s order. Only categories and favorites can be ordered by hand.'), { ms: 4500 }); return; } const g = col === 'c' ? this.g1 : this.g2; this.mv = { col, i: g.i, was: (col === 'c' ? this.cats : this.items).slice(), at: g.i }; g.refresh(); this.hint(); }
  slide(to) { const v = this.mv; const g = v.col === 'c' ? this.g1 : this.g2; const a = v.col === 'c' ? (this.cats = this.cats.slice()) : (this.items = this.items.slice()); to = clamp(to, this.floor(v.col), a.length - 1); if (to === v.i) return; const [x] = a.splice(v.i, 1); a.splice(to, 0, x); v.i = to; g.focus(to); g.refresh(); }
  drop(keep) {
    const v = this.mv; this.mv = null; const g = v.col === 'c' ? this.g1 : this.g2; if (!keep || v.i === v.at) { if (v.col === 'c') this.cats = v.was; else this.items = v.was; g.set((v.col === 'c' ? this.cats : this.items).length, v.at); g.setActive(!!this.on); this.hint(); return; }
    this.save(v.col); g.refresh(); this.hint();
  }
  save(col) { const T = this.type; if (col === 'c') order.manual(T, 'cats', this.cats.filter(real).map((c) => c.id), arranged.cats(T).map((c) => c.id)); else if (this.cat.id === 'fav') favs.arrange(T, this.items.map((x) => x.id)); else order.manual(T, this.cat.id, this.items.map((x) => x.id), arranged.items(this.cat.id).map((x) => x.id)); this.g2.refresh(); }
  async place(col) { const a = col === 'c' ? this.cats : this.items; const f = this.floor(col); const r = await input({ title: tx('Which position?'), sub: tx('From 1 to {n}.', { n: a.length - f }), value: '', hint: '1', ok: tx('Move') }); const n = parseInt(r, 10); if (!n) return; this.lift_(col); if (this.mv) { this.slide(f + n - 1); this.drop(true); } }
  async hold() {
    const col = this.z === 2 ? 'c' : 'i'; const c = this.cat; const x = col === 'c' ? c : this.items[this.g2.i]; if (!x) return; if (col === 'c' && !real(c)) { this.zone(3); return; } if (this.m.off) { this.act(); return; } const T = this.type; const can = this.movable(col); const isFav = col === 'i' && favs.has(T, x.id);
    const v = await menu({ title: nm(x), side: true, items: [can && { t: tx('Move'), sub: tx('With the arrows, anywhere you want'), icon: 'move', v: 'move' }, can && { t: tx('To the top'), v: 'top' }, can && { t: tx('To the end'), v: 'end' }, can && { t: tx('To a specific position'), v: 'num' }, col === 'i' && { t: isFav ? tx('Remove from favorites') : tx('Add to favorites'), icon: isFav ? 'staron' : 'star', v: 'fav' }, !(col === 'i' && c.id === 'fav') && { t: tx('Hide'), icon: 'eyeoff', v: 'off' }].filter(Boolean) });
    if (v === 'move') this.lift_(col); else if (v === 'top' || v === 'end') { this.lift_(col); if (this.mv) { this.slide(v === 'top' ? 0 : 1e9); this.drop(true); } } else if (v === 'num') this.place(col); else if (v === 'fav') { favs.toggle(T, x); this.after(); } else if (v === 'off') this.act();
  }

  /* ---------- ταξινόμηση, φίλτρο, μαζικά ---------- */
  async sort() {
    const T = this.type; const c = this.cat; const tv = T === 'itv'; const cm = order.get(T, 'cats').m; const g = c && c.id; const star = g === '*'; const im = tv && c && g !== 'fav' ? order.get(T, g).m : null; const sh = S.get('shelf', {})[T] || 'added'; const ml = (m) => (m === 'prov' && star && order.any(T) ? tx('Follows my categories') : mode(m));
    const v = await menu({ title: tx('Sort'), items: [{ t: tx('Categories'), sub: mode(cm), icon: 'sort', v: 'cats' }, c && g === 'fav' && { t: tx('Favorites'), sub: tx('In the order you added them'), icon: 'star', v: 'fav' }, im && { t: star ? tx('All channels') : tx('Channels in “{name}”', { name: c.t }), sub: ml(im), icon: 'live', v: 'items' }, tv && { t: tx('Channels in every category'), sub: tx('Same order everywhere'), icon: 'live', v: 'each' }, tv && { t: tx('Channel numbers'), sub: settings.renum ? tx('1, 2, 3 in my order') : tx('From the provider'), icon: 'list', v: 'num' }, !tv && { t: tx('Titles inside categories'), sub: tx((SORT.find((s) => s[0] === sh) || SORT[0])[1]), icon: 'movie', v: 'titles' }].filter(Boolean) }); if (!v) return;
    const pick = (title, keys, on, lab = mode) => menu({ title, items: keys.map((k) => ({ t: lab(k), sub: k === 'manual' ? tx('Starts from the order you see now') : '', v: k, on: k === on })) });
    if (v === 'num') { settings.renum = !settings.renum; dropCache(); bus.emit('library'); toast(settings.renum ? tx('Channels are now numbered 1, 2, 3 in your order') : tx('The provider’s numbers are back'), { icon: 'check' }); this.g2.refresh(); return; }
    if (v === 'titles') { const r = await menu({ title: tx('Order of titles'), items: SORT.map(([id, t]) => ({ t: tx(t), v: id, on: id === sh })) }); if (r) { S.set('shelf', { ...S.get('shelf', {}), [T]: r }); if (app.mem[T]) app.mem[T].sort = r; this.shownCat = null; this.load(); } return; }
    if (v === 'fav') { const r = await pick(tx('Favorites'), ['manual', 'name'], 'manual'); if (r === 'name') { const az = new Intl.Collator(lang, { numeric: true, sensitivity: 'base' }); favs.arrange(T, this.items.slice().sort((a, b) => az.compare(bare(nm(a)), bare(nm(b)))).map((x) => x.id)); this.shownCat = null; this.load(); } else if (r) this.zone(3); return; }
    if (v === 'cats') { const r = await pick(tx('Categories'), ['prov', 'manual', 'greek', 'name'], cm); if (!r) return; if (r === 'manual') { if (cm !== 'manual') this.save('c'); this.zone(2); toast(tx('Hold OK on a category to move it.'), { ms: 4500 }); this.head(); return; } order.set(T, 'cats', r); this.open(g); return; }
    if (v === 'each') { const r = await pick(tx('Channels in every category'), ['prov', 'name', 'res', 'seen'], ''); if (!r) return; order.each(T, lib.genres.map((x) => x.id), r); this.shownCat = null; this.load(); toast(tx('Applied to every category'), { icon: 'check' }); return; }
    const r = await pick(star ? tx('All channels') : c.t, ['prov', 'manual', 'name', 'res', 'seen'], im, ml); if (!r) return; if (r === 'manual') { if (im !== 'manual') this.save('i'); this.zone(3); toast(tx('Hold OK on a channel to move it.'), { ms: 4500 }); return; } order.set(T, g, r); this.shownCat = null; this.load();
  }
  async filter() {
    if (this.m.q) { const v = await menu({ title: tx('Filter: {q}', { q: this.m.q }), items: [{ t: tx('Clear'), icon: 'filter', v: 'x' }, { t: tx('Another filter'), v: 'n' }] }); if (!v) return; if (v === 'x') { this.m.q = ''; this.head(); this.open(); return; } }
    const q = await input({ title: tx('Filter'), sub: tx('Shows only categories and titles that contain what you type.'), value: this.m.q, hint: tx('e.g. sport'), ok: tx('Apply') }); if (q === null) return; this.m.q = q; this.head(); this.open(); this.zone(2);
  }
  async bulk() {
    const T = this.type; const W = TYPES[this.m.t]; const q = this.m.q; const H = hidden.list(T); const ent = (l) => l.map((x) => ({ id: x.id, t: nm(x) })); const real_ = this.cats.filter(real);
    if (this.m.off) {
      const ids = Object.keys(H.items).filter((id) => this.hit(H.items[id])); if (!real_.length && !ids.length) { toast(tx('There is nothing to restore.')); return; }
      if (await confirm(q ? tx('Restore everything that matches “{q}”?', { q }) : tx('Restore everything?'), tx('These will appear again: {list}.', { list: [real_.length && cats_(real_.length), ids.length && txn(ids.length, W[2], W[3])].filter(Boolean).join(', ') }), tx('Restore'))) { hidden.set(T, 'cats', real_, false); hidden.set(T, 'items', ids.map((id) => ({ id })), false); this.after('cat'); } return;
    }
    const found = q && T === 'itv' ? this.channelsOf({ id: '*' }) : q ? this.items : [];
    const v = await menu({ title: tx('In bulk'), items: [q && found.length && { t: tx('Hide everything the filter shows'), sub: txn(found.length, W[2], W[3]), icon: 'eyeoff', v: 'found' }, q && real_.length && { t: tx('Hide these categories'), sub: cats_(real_.length), icon: 'eyeoff', v: 'these' }, { t: tx('Keep only categories that contain…'), sub: tx('The rest go under Hidden'), icon: 'filter', v: 'keep' }, { t: tx('Hide all categories'), sub: tx('Then restore only the few you want'), icon: 'eyeoff', v: 'all' }].filter(Boolean) }); if (!v) return;
    const all = T === 'itv' ? visibleGenres() : visibleCats(T);
    if (v === 'found') { if (!(await confirm(tx('Hide {name}?', { name: txn(found.length, W[2], W[3]) }), some(found, 5), tx('Hide')))) return; hidden.set(T, 'items', ent(found), true); this.m.q = ''; }
    if (v === 'these') { if (!(await confirm(tx('Hide {name}?', { name: cats_(real_.length) }), some(real_, 5), tx('Hide')))) return; hidden.set(T, 'cats', ent(real_), true); this.m.q = ''; }
    if (v === 'keep') { const r = await input({ title: tx('Keep only categories that contain'), sub: tx('Type one or more words separated by commas, e.g. UK, News, Sport.'), hint: tx('UK, News'), ok: tx('Continue') }); if (!r) return; const w = r.split(',').map((x) => fold(x.trim())).filter(Boolean); const keep = all.filter((c) => w.some((x) => fold(c.t).includes(x))); if (!keep.length) { toast(tx('No category contains “{q}”', { q: r })); return; } if (!(await confirm(tx('Keep {name}?', { name: cats_(keep.length) }), some(keep, 6) + ' ' + tx('The other {n} will be hidden.', { n: nf(all.length - keep.length) }), tx('Keep these')))) return; hidden.set(T, 'cats', all.filter((c) => !keep.includes(c)).map((c) => ({ id: c.id, t: c.t })), true); }
    if (v === 'all') { if (!(await confirm(tx('Hide all categories?'), tx('You will find them under Hidden. Press OK on any you want back.'), tx('Hide all')))) return; hidden.set(T, 'cats', ent(all), true); this.m.off = true; }
    this.head(); this.after('cat');
  }
  pick(a) { const m = this.m; if (a < 3) { if (a === m.t) return; m.t = a; } else { if (m.off === (a === 4)) return; m.off = a === 4; } m.q = ''; this.count = null; this.cats = []; this.head(); this.open(null); }
  key(k) {
    if (this.mv) { const v = this.mv; if (k === 'up') this.slide(v.i - 1); else if (k === 'down') this.slide(v.i + 1); else if (k === 'chup') this.slide(v.i - 8); else if (k === 'chdown') this.slide(v.i + 8); else if (k === 'enter' || k === 'hold') this.drop(true); else if (k === 'back') this.drop(false); return true; }
    if (this.z === 0) { if (k === 'left') { if (this.a) { this.a--; this.mark(); return true; } return false; } if (k === 'right') { this.a = Math.min(4, this.a + 1); this.mark(); return true; } if (k === 'down') { this.b = 0; this.zone(1); return true; } if (k === 'enter') { this.pick(this.a); return true; } return k === 'up'; }
    if (this.z === 1) { if (k === 'left') { if (this.b) { this.b--; this.mark(); return true; } return false; } if (k === 'right') { this.b = Math.min(this.tools.length - 1, this.b + 1); this.mark(); return true; } if (k === 'up') { this.a = this.m.off ? 4 : 3; this.zone(0); return true; } if (k === 'down') { if (this.cats.length) this.zone(2); return true; } if (k === 'enter') { const t = this.tools[this.b]; if (t === 'sort') this.sort(); else if (t === 'filter') this.filter(); else this.bulk(); return true; } return false; }
    const g = this.z === 2 ? this.g1 : this.g2; if (k === 'up') { if (!g.move('up')) { this.b = 0; this.zone(1); } return true; } if (k === 'down') { g.move('down'); return true; } if (k === 'chup' || k === 'chdown') { g.page(k === 'chup' ? -1 : 1); return true; }
    if (k === 'right') { if (this.z === 2 && this.items.length) { clearTimeout(this.sT); this.load().then(() => this.items.length && this.zone(3)); } return true; } if (k === 'left') { if (this.z === 3) { this.zone(2); return true; } return false; }
    if (k === 'enter') { this.act(); return true; } if (k === 'hold') { this.hold(); return true; } return false;
  }
}
