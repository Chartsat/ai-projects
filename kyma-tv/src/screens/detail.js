// Σελίδα ταινίας ή σειράς, με σεζόν και επεισόδια.
import { $, $$, esc, h, ico, dur, mins } from '../util.js';
import { lib, progress, favs } from '../library.js';
import { explain, SourceError } from '../errors.js';
import { VGrid } from '../ui/grid.js';
import { playVod } from '../play.js';
import { itemMenu, kind } from '../ui/item.js';
import { toast, menu } from '../ui/modal.js';
import { codec } from '../player.js';
import { titleVersions, label } from '../quality.js';
import { app } from '../app.js';
import { tx } from '../i18n.js';
export class Detail {
  constructor({ it, cont }) {
    this.it = it; this.cont = cont; this.z = 0; this.b = 0; this.sn = 0; this.seasons = null; this.el = h(`<section class="detail ${it.ser ? 'ser' : ''}"><div class="bg">${it.img ? `<img src="${esc(it.img)}" alt="">` : ''}</div><div class="d-l"><div class="im">${it.img ? `<img src="${esc(it.img)}" alt="" onerror="this.remove()">` : ''}<span>${esc(it.t)}</span></div></div><div class="d-r"><h1>${esc(it.t)}</h1><p class="meta">${[it.y, it.g, it.dur && !it.ser ? mins(it.dur) : '', it.r ? 'IMDb ' + it.r.toFixed(1) : ''].filter(Boolean).map((x) => `<span>${esc(x)}</span>`).join('')}</p><p class="desc">${esc(it.d || tx('There is no description.'))}</p>${[[tx('Director'), it.dir], [tx('Cast'), it.act]].filter((x) => x[1]).map((x) => `<p class="cr"><b>${x[0]}</b> ${esc(x[1])}</p>`).join('')}<div class="row"></div><div class="d-s"></div><div class="d-e"></div></div></section>`);
    this.vers = []; titleVersions(it).then((l) => { if (!this.dead && l.length) { this.vers = l; this.buttons(); } }); this.buttons(); if (it.ser) this.load(); else if (lib.source.details && !it.full) lib.source.details(it).then(() => { if (!this.dead) this.text(); }, () => {});
  }
  destroy() { this.dead = true; }
  // Συμπληρώνει τα κείμενα όταν φτάσουν, χωρίς να πειράξει την εστίαση.
  text() {
    const it = this.it; const q = it.q; const tech = q ? [q[0] >= 3200 ? '4K' : q[0] >= 1800 ? '1080p' : q[0] >= 1200 ? '720p' : q[1] + 'p', codec(q[2]), codec(q[3])].filter(Boolean).join(', ') : ''; $('.meta', this.el).innerHTML = [it.y, it.g, it.dur && !it.ser ? mins(it.dur) : '', it.r ? 'IMDb ' + Number(it.r).toFixed(1) : '', tech].filter(Boolean).map((x) => `<span>${esc(x)}</span>`).join(''); $('.desc', this.el).textContent = it.d || tx('There is no description.');
    $$('.cr', this.el).forEach((e) => e.remove()); $('.desc', this.el).insertAdjacentHTML('afterend', [[tx('Director'), it.dir], [tx('Cast'), it.act]].filter((x) => x[1]).map((x) => `<p class="cr"><b>${x[0]}</b> ${esc(x[1])}</p>`).join(''));
  }
  async load() {
    $('.d-e', this.el).innerHTML = `<div class="say"><i class="spin"></i>${tx('Loading episodes')}</div>`;
    try { this.seasons = await lib.source.seasons(this.it); if (!this.seasons.length) throw new SourceError('none', tx('The provider gave no episodes for this series.')); } catch (e) { if (!this.dead) $('.d-e', this.el).innerHTML = `<div class="say">${esc(explain(e))}</div>`; return; }
    if (this.dead) return; if (lib.source.details) this.text(); const last = this.last(); if (last) { const i = this.seasons.findIndex((s) => s.s === last.s); if (i >= 0) this.sn = i; } await this.season(this.sn, last && last.ep && last.ep.n); this.buttons();
  }
  last() { if (this.cont && this.cont.ep) return this.cont; return progress.recent().find((x) => x.it.id === this.it.id && x.it.type === this.it.type && x.ep) || null; }
  async season(i, ep) {
    this.sn = i; const s = this.seasons[i]; this.tabs(); const box = $('.d-e', this.el); if (!s.eps) { box.innerHTML = `<div class="say"><i class="spin"></i>${tx('Loading episodes')}</div>`; try { await lib.source.episodes(s); } catch (e) { box.innerHTML = `<div class="say">${esc(explain(e))}</div>`; return; } if (this.dead || this.sn !== i) return; }
    this.g = new VGrid({ height: 404, itemH: 76, gapY: 6, cls: 'eps', render: (n) => { const e = s.eps[n]; const p = progress.get(progress.key(this.it, e, s.s)); return `<em>${e.n}</em><span>${esc(e.t)}</span>${p && p.done ? ico('check', 'seen') : p && p.pos ? `<small>${dur(p.pos)}</small><div class="bar"><i style="width:${(p.pos / (p.dur || 1)) * 100}%"></i></div>` : ''}`; }, onClaim: () => { this.z = 2; this.active(true); }, onPick: () => this.key('enter') });
    box.innerHTML = ''; box.appendChild(this.g.el); this.g.set(s.eps.length, ep ? Math.max(0, s.eps.findIndex((e) => e.n === ep)) : 0); this.active(this.on);
  }
  tabs() { const b = $('.d-s', this.el); if (!this.seasons || this.seasons.length < 2) { b.innerHTML = ''; return; } const from = Math.max(0, Math.min(this.sn - 3, this.seasons.length - 7)); b.innerHTML = this.seasons.slice(from, from + 7).map((s, n) => `<div class="tab ${n + from === this.sn ? 'sel' : ''} ${this.on && this.z === 1 && n + from === this.sn ? 'foc' : ''}" data-s="${n + from}">${esc(s.n)}</div>`).join(''); $$('.tab', b).forEach((e) => e.addEventListener('click', () => { this.z = 1; this.season(+e.dataset.s); })); }
  buttons() {
    const it = this.it; const a = []; const k = kind(it);
    if (it.ser) { const l = this.last(); if (this.seasons) { const s = this.seasons[this.sn]; if (l && !l.done) a.push(['cont', tx('Continue episode {n}', { n: l.ep.n }), 'play']); else if (l && l.done) a.push(['nextup', tx('Next episode'), 'play']); else if (s && s.eps) a.push(['first', tx('Start from episode 1'), 'play']); } } else { const p = progress.get(progress.key(it)); if (p && p.pos) a.push(['cont', tx('Continue from {time}', { time: dur(p.pos) }), 'play'], ['zero', tx('From the start'), 'replay']); else a.push(['zero', tx('Watch'), 'play']); }
    if (this.vers.length) a.push(['vers', tx('Resolution: {name}', { name: label(it.t).t }), 'settings']); const f = favs.has(k, it.id); a.push(['fav', f ? tx('In favorites') : tx('Favorite'), f ? 'staron' : 'star'], ['hide', tx('Hide'), 'eyeoff']); this.acts = a; this.b = Math.min(this.b, a.length - 1);
    const r = $('.d-r > .row', this.el); r.innerHTML = a.map((x) => `<div class="btn ${['fav', 'hide', 'vers'].includes(x[0]) ? 'ghost' : ''}">${ico(x[2])}${x[1]}</div>`).join(''); $$('.btn', r).forEach((e, i) => e.addEventListener('click', () => { this.z = 0; this.b = i; this.key('enter'); })); this.mark();
  }
  mark() { $$('.d-r > .row .btn', this.el).forEach((e, i) => e.classList.toggle('foc', !!this.on && this.z === 0 && i === this.b)); }
  active(v) { this.on = v; this.mark(); if (this.seasons) this.tabs(); if (this.g) this.g.setActive(!!v && this.z === 2); } refresh() { this.cont = null; this.buttons(); if (this.g) this.g.refresh(); }
  play(season, ep, start) { playVod(this.it, { ep, season, seasons: this.seasons, start }); }
  async act(a) {
    const it = this.it; if (a === 'fav') { toast(favs.toggle(kind(it), it) ? tx('Added to favorites') : tx('Removed from favorites'), { icon: 'star' }); this.buttons(); return; } if (a === 'hide') { const v = await itemMenu(it); if (v === 'hide') app.back(); else this.buttons(); return; }
    if (a === 'vers') { const x = await menu({ title: tx('Resolution and version'), items: this.vers.map((v) => ({ t: label(v.t).t, sub: v.t, v, on: v.id === it.id })) }); if (x && x.id !== it.id) app.swap('detail', { it: x }); return; }
    if (!it.ser) { const p = progress.get(progress.key(it)); playVod(it, { start: a === 'cont' && p ? p.pos : 0 }); return; }
    const l = this.last(); if (a === 'first') { const s = this.seasons[this.sn]; this.play(s, s.eps[0], 0); return; } const s = this.seasons.find((x) => x.s === l.s) || this.seasons[this.sn]; const eps = await lib.source.episodes(s); const i = eps.findIndex((e) => e.n === l.ep.n); if (a === 'cont') { this.play(s, eps[Math.max(0, i)], l.pos); return; }
    if (eps[i + 1]) this.play(s, eps[i + 1], 0); else { const s2 = this.seasons[this.seasons.indexOf(s) + 1]; if (s2) { const e2 = await lib.source.episodes(s2); this.play(s2, e2[0], 0); } else toast(tx('There are no more episodes')); }
  }
  key(k) {
    const many = this.seasons && this.seasons.length > 1;
    if (this.z === 0) { if (k === 'left') { if (this.b) { this.b--; this.mark(); return true; } return false; } if (k === 'right') { this.b = Math.min(this.acts.length - 1, this.b + 1); this.mark(); return true; } if (k === 'down') { if (this.g) { this.z = many ? 1 : 2; this.active(true); } return true; } if (k === 'enter') { this.act(this.acts[this.b][0]); return true; } if (k === 'hold') { this.act('hide'); return true; } return k === 'up'; }
    if (this.z === 1) { if (k === 'up') { this.z = 0; this.active(true); return true; } if (k === 'down' || k === 'enter') { this.z = 2; this.active(true); return true; } if (k === 'left') { if (this.sn) { this.season(this.sn - 1); return true; } return false; } if (k === 'right') { if (this.sn < this.seasons.length - 1) this.season(this.sn + 1); return true; } return false; }
    if (k === 'up') { if (!this.g.move('up')) { this.z = many ? 1 : 0; this.active(true); } return true; } if (k === 'down') { this.g.move('down'); return true; } if (k === 'enter') { const s = this.seasons[this.sn]; const e = s.eps[this.g.i]; const p = progress.get(progress.key(this.it, e, s.s)); this.play(s, e, p && !p.done ? p.pos : 0); return true; } return k === 'right';
  }
}
