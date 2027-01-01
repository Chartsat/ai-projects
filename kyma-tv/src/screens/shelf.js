// Ταινίες και σειρές: κατηγορίες αριστερά, αφίσες δεξιά, φόρτωση όσο προχωράς.
import { $, esc, h, ico, debounce, plural, thumb, lazy } from '../util.js';
import { lib, loadCats, visibleCats, Catalog, favs, hidden, progress } from '../library.js';
import { explain } from '../stalker.js';
import { S } from '../store.js';
import { VGrid } from '../ui/grid.js';
import { itemMenu } from '../ui/item.js';
import { menu } from '../ui/modal.js';
import { app } from '../app.js';
export const SORT = [['added', 'Νεότερες πρώτα'], ['name', 'Αλφαβητικά'], ['rating', 'Βαθμολογία'], ['top', 'Δημοφιλείς']];
export function posterHtml(x) { const p = progress.get(x.type + ':' + x.id); return `<div class="im">${x.img ? lazy(thumb(x.img), 'onerror="this.remove()"') : ''}<span>${esc(x.t)}</span>${x.r ? `<b>${x.r.toFixed(1)}</b>` : ''}${p && p.pos ? `<div class="bar"><i style="width:${(p.pos / (p.dur || 1)) * 100}%"></i></div>` : ''}</div><strong>${esc(x.t)}</strong><small>${esc(x.y)}</small>`; }
export class Shelf {
  constructor(type) {
    this.type = type; this.name = type === 'vod' ? 'Ταινίες' : 'Σειρές'; this.m = app.mem[type] || (app.mem[type] = { cat: '*', sort: S.get('shelf', {})[type] || 'added', i: 0 }); this.col = 1; this.cats = [];
    this.el = h(`<section class="shelf"><div class="c1"></div><div class="c2"><header><div><h2></h2><span></span></div><div class="sel"></div><div class="find">${ico('search')}<span>Αναζήτηση</span></div></header><div class="body"></div></div></section>`);
    this.g1 = new VGrid({ height: 940, itemH: 72, gapY: 4, mid: true, cls: 'cats', render: (i) => `<span>${esc(this.cats[i].t)}</span>`, cls2: (i) => (this.cats[i].id === this.m.cat ? 'sel' : ''), onClaim: () => this.zone(0), onPick: () => this.zone(1) });
    this.g2 = new VGrid({ height: 912, cols: 6, itemW: 206, itemH: 384, gapX: 22, gapY: 18, pad: 8, peek: 90, cls: 'posters', render: (i) => posterHtml(this.cat.items[i]), onFocus: (i) => { this.m.i = i; }, onEnd: () => this.more(), onClaim: () => this.zone(1), onPick: () => this.key('enter') });
    $('.c1', this.el).appendChild(this.g1.el); $('.body', this.el).appendChild(this.g2.el); this.soon = debounce(() => this.open(), 260); $('header .sel', this.el).addEventListener('click', () => this.sort()); $('.find', this.el).addEventListener('click', () => this.find()); this.start();
  }
  destroy() { this.dead = true; this.soon.cancel(); }
  async start() { this.say('<i class="spin"></i>Φορτώνει'); try { await loadCats(this.type); } catch (e) { return this.say(esc(explain(e))); } if (this.dead) return undefined; this.menu(); return this.open(true); }
  menu() { const l = []; if (favs.items(this.type).length) l.push({ id: 'fav', t: 'Αγαπημένα' }); if (!(this.type === 'series' && lib.seriesFromVod)) l.push({ id: '*', t: 'Όλες' }); this.cats = l.concat(visibleCats(this.type)); if (!this.cats.some((c) => c.id === this.m.cat)) this.m.cat = (this.cats[0] || { id: '*' }).id; this.g1.set(this.cats.length, Math.max(0, this.cats.findIndex((c) => c.id === this.m.cat))); }
  say(t) { let e = $('.say', this.el); if (!t) { if (e) e.remove(); return; } if (!e) { e = h('<div class="say"></div>'); $('.body', this.el).appendChild(e); } e.innerHTML = t; }
  head() { const c = this.cats.find((x) => x.id === this.m.cat); $('h2', this.el).textContent = c && c.id !== '*' ? c.t : this.name; const n = this.cat.total === null ? 0 : this.cat.total; $('header span', this.el).textContent = n ? plural(n, 'τίτλος', 'τίτλοι') : ''; $('header .sel', this.el).innerHTML = `${ico('filter')}<span>${SORT.find((s) => s[0] === this.m.sort)[1]}</span>`; }
  async open(keep) {
    const i = keep ? this.m.i : 0;
    if (this.m.cat === 'fav') { const items = favs.items(this.type).filter((x) => !hidden.item(this.type, x.id)); this.cat = { items, total: items.length, done: true, more: async () => items }; } else this.cat = new Catalog(this.type, { cat: this.m.cat, sort: this.m.sort });
    const me = this.cat; this.g2.set(0, 0); this.head(); this.say('<i class="spin"></i>Φορτώνει'); await me.more(Math.max(18, i + 12)); if (this.dead || me !== this.cat) return;
    this.say(me.error && !me.items.length ? esc(explain(me.error)) : me.items.length ? '' : 'Δεν υπάρχει τίποτα σε αυτή την κατηγορία.'); this.g2.set(me.items.length, i); this.head(); this.active(this.on); if (!me.done && me.items.length < 24) this.more();
  }
  async more() { const me = this.cat; if (!me || me.done || me.busy) return; const n = me.items.length; await me.more(18); if (this.dead || me !== this.cat) return; if (me.items.length !== n) this.g2.grow(me.items.length); this.head(); }
  zone(c) { const was = this.col; this.col = c; if (c === 1 && was === 0 && this.cats[this.g1.i] && this.cats[this.g1.i].id !== this.m.cat) { this.soon.cancel(); this.m.cat = this.cats[this.g1.i].id; this.g1.refresh(); this.open(); } this.active(true); }
  active(v) { this.on = v; this.g1.setActive(v && this.col === 0); this.g2.setActive(v && this.col === 1); $('header .sel', this.el).classList.toggle('foc', !!v && this.col === 2); $('.find', this.el).classList.toggle('foc', !!v && this.col === 3); }
  find() { app.go('search', { type: true, first: this.type }); }
  refresh() { if (this.cat && this.cat.filter) { this.cat.filter(); this.g2.set(this.cat.items.length, this.m.i); } this.active(this.on); } onLibrary() { this.menu(); this.refresh(); }
  async sort() { const v = await menu({ title: 'Σειρά εμφάνισης', items: SORT.filter((s) => s[0] !== 'top' || lib.portal.kind !== 'xtream').map(([id, t]) => ({ t, v: id, on: id === this.m.sort })) }); if (v && v !== this.m.sort) { this.m.sort = v; S.set('shelf', { ...S.get('shelf', {}), [this.type]: v }); this.col = 1; this.open(); } }
  key(k) {
    if (this.col === 2) { if (k === 'down') { this.col = 1; this.active(true); } else if (k === 'enter') this.sort(); else if (k === 'left') { this.col = 1; this.active(true); } else if (k === 'right') { this.col = 3; this.active(true); } else if (k === 'back') return false; return true; }
    if (this.col === 3) { if (k === 'down') { this.col = 1; this.active(true); } else if (k === 'enter') this.find(); else if (k === 'left') { this.col = 2; this.active(true); } else if (k === 'back') return false; return true; }
    if (!this.col) { if (k === 'up' || k === 'down') { this.g1.move(k); clearTimeout(this.pT); this.pT = setTimeout(() => { if (this.col || this.dead) return; const c = this.cats[this.g1.i]; if (c && c.id !== this.m.cat) { this.m.cat = c.id; this.g1.refresh(); this.soon(); } }, 120); return true; } if (k === 'right' || k === 'enter') { this.zone(1); return true; } if (k === 'hold') { this.catMenu(); return true; } if (k === 'chup' || k === 'chdown') { this.g1.page(k === 'chup' ? -1 : 1); return true; } return false; }
    if (k === 'up') { if (!this.g2.move('up')) { this.col = 2; this.active(true); } return true; } if (k === 'down' || k === 'right') { this.g2.move(k); return true; } if (k === 'left') { if (!this.g2.move('left')) { this.col = 0; this.active(true); } return true; } if (k === 'chup' || k === 'chdown') { this.g2.page(k === 'chup' ? -1 : 1); return true; }
    const x = this.cat && this.cat.items[this.g2.i]; if (!x) return false; if (k === 'enter' || k === 'info') { app.go('detail', { it: x }); return true; } if (k === 'hold') { itemMenu(x).then((v) => { if (v === 'hide' && this.cat.filter) this.refresh(); else this.g2.refresh(); }); return true; } return false;
  }
  async catMenu() { const c = this.cats[this.g1.i]; if (!c || c.id === '*' || c.id === 'fav') return; const v = await menu({ title: c.t, side: true, items: [{ t: 'Μετακίνηση στη λίστα', icon: 'move', v: 2 }, { t: 'Απενεργοποίηση κατηγορίας', icon: 'eyeoff', v: 1, danger: true }, { t: 'Άκυρο', v: 0 }] }); if (v === 2) { app.go('tidy', { t: this.type, cat: c.id }); return; } if (v) { hidden.set(this.type, 'cats', [{ id: c.id, t: c.t }], true); this.menu(); this.open(); } }
}
