// Κανάλια: κατηγορίες, λίστα με το τώρα, και δεξιά το πρόγραμμα του επιλεγμένου καναλιού.
import { $, esc, h, ico, hm, now, debounce, dayName, clamp } from '../util.js';
import { liveMenu, visibleChannels, genreTitle } from '../library.js';
import * as epg from '../epg.js';
import { VGrid } from '../ui/grid.js';
import { playLive, channelMenu, channelRow, P, logo } from '../play.js';
import { programInfo } from '../ui/program.js';
import { app } from '../app.js';
import { tx, txn } from '../i18n.js';
export class Live {
  constructor() {
    const m = app.mem.live || (app.mem.live = { g: '*', ch: null }); this.m = m; this.col = 1;
    this.el = h(`<section class="live"><div class="c1"></div><div class="c2"><header></header><div class="find">${ico('search')}<span>${tx('Search')}</span></div></div><div class="c3"></div></section>`);
    this.g1 = new VGrid({ height: 940, itemH: 72, gapY: 4, mid: true, cls: 'cats', render: (i) => `<span>${esc(this.cats[i].t)}</span><small>${this.cats[i].n}</small>`, cls2: (i) => (this.cats[i].id === m.g ? 'sel' : ''), onClaim: () => this.col_(0), onPick: () => { this.col_(1); } });
    this.g2 = new VGrid({ height: 912, itemH: 110, gapY: 4, mid: true, cls: 'chl', render: (i) => channelRow(this.l[i]), cls2: (i) => (P.mode === 'live' && P.ch && P.ch.id === this.l[i].id ? 'sel' : ''), onFocus: (i) => { m.ch = this.l[i].id; this.soon(); }, onClaim: () => this.col_(1), onPick: () => this.key('enter') });
    $('.c1', this.el).appendChild(this.g1.el); $('.c2', this.el).appendChild(this.g2.el); this.soon = debounce(() => this.side(), 140); $('.find', this.el).addEventListener('click', () => this.key('find')); this.off = epg.ebus.on('change', () => { this.g2.refresh(); this.side(); }); this.fill();
  }
  destroy() { this.off(); this.soon.cancel(); }
  fill() {
    this.cats = liveMenu(); if (P.mode === 'live' && P.genre) { this.m.g = P.genre; this.m.ch = P.ch.id; } if (!this.cats.some((c) => c.id === this.m.g)) this.m.g = '*'; this.g1.set(this.cats.length, this.cats.findIndex((c) => c.id === this.m.g)); this.chans();
  }
  chans() { this.l = visibleChannels(this.m.g); $('header', this.el).innerHTML = `<h2>${esc(genreTitle(this.m.g))}</h2><span>${txn(this.l.length, '{n} channel', '{n} channels')}</span>`; this.g2.set(this.l.length, Math.max(0, this.l.findIndex((c) => c.id === this.m.ch))); this.side(); }
  side() {
    const c = this.l[this.g2.i]; const b = $('.c3', this.el); if (!c) { b.innerHTML = `<div class="empty"><h2>${tx('No channels left here')}</h2><p>${tx('Restore channels from Organize.')}</p></div>`; return; }
    const a = Math.max(0, this.g2.i - 5); epg.need(this.l.slice(a, a + 11).map((x) => x.id)); const { cur, i, list } = epg.at(c.id); const t = now(); const up = list.slice(i + 1, i + 7); let day = '';
    b.innerHTML = `<div class="lg big">${logo(c, 1)}</div><h1>${esc(cur ? cur.t : c.n)}</h1>${cur ? `<div class="h-bar"><b>${hm(cur.s)}</b><div class="bar"><i style="width:${clamp((t - cur.s) / (cur.e - cur.s), 0, 1) * 100}%"></i></div><b>${hm(cur.e)}</b></div><p>${esc(cur.d)}</p>` : `<p>${tx('There is no guide for this channel. You can add an XMLTV source in Settings.')}</p>`}<ul>${up.map((p) => { const d = dayName(p.s); const s = d !== tx('Today') && d !== day ? `<li class="d">${d}</li>` : ''; day = d; return s + `<li><b>${hm(p.s)}</b><span>${esc(p.t)}</span></li>`; }).join('')}</ul><div class="hint"><span><k>OK</k> ${tx('Watch')}</span><span><k>${tx('Hold OK')}</k> ${tx('Options')}</span></div>`;
  }
  col_(c) { this.col = c; this.active(true); if (c === 1 && this.cats[this.g1.i].id !== this.m.g) { this.m.g = this.cats[this.g1.i].id; this.m.ch = null; this.g1.refresh(); this.chans(); this.active(true); } }
  active(v) { this.on = v; this.g1.setActive(v && this.col === 0); this.g2.setActive(v && this.col === 1); $('.find', this.el).classList.toggle('foc', !!v && this.col === 2); }
  refresh() { this.fill(); } onLibrary() { this.fill(); this.active(this.on); } tick() { this.g2.refresh(); this.side(); }
  key(k) {
    if (k === 'find' || (this.col === 2 && k === 'enter')) { app.go('search', { type: true, first: 'ch' }); return true; } if (this.col === 2) { if (k === 'down') { this.col = 1; this.active(true); return true; } if (k === 'left') { this.col = 0; this.active(true); return true; } return k !== 'back'; }
    const g = this.col ? this.g2 : this.g1;
    if (k === 'up' || k === 'down') { if (!g.move(k) && k === 'up' && this.col) { this.col = 2; this.active(true); } if (!this.col) this.peek(); return true; } if (k === 'chup' || k === 'chdown') { g.page(k === 'chup' ? -1 : 1); return true; }
    if (k === 'left') { if (this.col) { this.col = 0; this.active(true); return true; } return false; } if (k === 'right' || (k === 'enter' && !this.col)) { if (!this.col) this.col_(1); return true; }
    const c = this.l[this.g2.i]; if (!c) return false; if (k === 'enter') { playLive(c, { genre: this.m.g }); return true; } if (k === 'hold') { channelMenu(c, { genre: this.m.g }).then((v) => v && this.fill()); return true; } if (k === 'info') { const { cur } = epg.at(c.id); if (cur) programInfo(cur, { genre: this.m.g }); return true; } return false;
  }
  peek() { clearTimeout(this.pT); this.pT = setTimeout(() => { if (this.col) return; this.m.g = this.cats[this.g1.i].id; this.m.ch = null; this.g1.refresh(); this.chans(); }, 220); }
}
