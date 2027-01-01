// Πλέγμα προγράμματος: κανάλια κάτω, ώρες δεξιά, γραμμή στο «τώρα».
import { $, esc, h, ico, hm, now, dayStart, addDays, dayName, clamp, mins, debounce } from '../util.js';
import { lib, visibleChannels, liveMenu, genreTitle, chNum } from '../library.js';
import * as epg from '../epg.js';
import { playLive, playArchive, channelMenu, P, logo } from '../play.js';
import { programInfo, canReplay } from '../ui/program.js';
import { menu } from '../ui/modal.js';
import { app } from '../app.js';
import { tx, txn, span } from '../i18n.js';
const ROW = 98; const ROWS = 7; const CH = 250; const W = 1920 - 104 - CH; const SPAN = 150 * 60; const PX = W / SPAN; const STEP = 1800;
const floor = (t) => Math.floor(t / STEP) * STEP;
export class Guide {
  constructor({ ch } = {}) {
    const m = app.mem.guide || (app.mem.guide = { g: '*' }); this.m = m; this.zone = 1; this.tb = 0; this.row = 0; this.top = 0; this.t = now(); this.win = floor(now() - 900); this.rows = new Map(); this.ver = 0;
    this.el = h(`<section class="guide"><div class="g-head"><div class="g-info"></div></div><div class="g-tools"><div class="sel" data-t="0"></div><div class="sel" data-t="1"></div><div class="g-src"></div></div><div class="g-time"><div class="g-tin"></div></div><div class="g-body" style="height:${ROW * ROWS}px"><div class="g-in"></div></div><div class="g-now"><b>${tx('Now')}</b></div></section>`);
    if (P.mode === 'live' && P.ch) { ch = ch || P.ch.id; if (P.genre) m.g = P.genre; }
    this.list(ch || m.ch); this.off = epg.ebus.on('change', () => { this.ver++; this.draw(); }); this.off2 = epg.ebus.on('status', () => this.tools()); this.fetch = debounce(() => this.need(), 180);
    this.el.addEventListener('click', (e) => { const c = e.target.closest('.gc'); const t = e.target.closest('[data-t]'); if (t) { this.zone = 0; this.tb = +t.dataset.t; this.key('enter'); } else if (c) { this.zone = 1; this.row = +c.closest('.gr').dataset.i; this.t = Math.max(+c.dataset.s, this.win) + 1; this.draw(); this.key('enter'); } });
    this.el.addEventListener('wheel', (e) => this.key(e.deltaY > 0 ? 'down' : 'up'), { passive: true });
  }
  destroy() { this.off(); this.off2(); this.fetch.cancel(); }
  list(ch) { if (!liveMenu().some((c) => c.id === this.m.g)) this.m.g = '*'; this.l = visibleChannels(this.m.g); const i = this.l.findIndex((c) => c.id === ch); this.row = i >= 0 ? i : clamp(this.row, 0, Math.max(0, this.l.length - 1)); this.rows.forEach((r) => r.remove()); this.rows.clear(); }
  show() { this.draw(); this.fetch(); }
  // Τα κελιά μιας σειράς στο παράθυρο ώρας, μαζί με κενά όπου δεν υπάρχει πρόγραμμα.
  cells(id, a = this.win, b = this.win + SPAN) {
    const out = []; let t = a; for (const p of epg.between(id, a, b)) { if (p.s - t > 60) out.push({ s: t, e: p.s, gap: 1, ch: id }); out.push(p); t = p.e; } if (b - t > 60) out.push({ s: t, e: b, gap: 1, ch: id }); return out;
  }
  focus() { const c = this.l[this.row]; if (!c) return null; const l = this.cells(c.id); return l.find((p) => p.s <= this.t && p.e > this.t) || l.find((p) => p.e > this.t) || l[l.length - 1] || null; }
  draw() {
    const n = this.l.length; const max = Math.max(0, n - ROWS); this.top = clamp(this.row - 3, 0, max); const f = this.focus(); const t = now(); const inn = $('.g-in', this.el); inn.style.transform = `translate3d(0,${-this.top * ROW}px,0)`;
    const a = Math.max(0, this.top - 2); const b = Math.min(n, this.top + ROWS + 2); this.rows.forEach((r, i) => { if (i < a || i >= b) { r.remove(); this.rows.delete(i); } });
    for (let i = a; i < b; i++) {
      const c = this.l[i]; let r = this.rows.get(i); const key = this.win + '|' + this.ver + '|' + Math.floor(t / 60) + (i === this.row && this.on && this.zone ? '|' + f.s : '');
      if (!r) { r = h(`<div class="gr" data-i="${i}" style="top:${i * ROW}px;height:${ROW}px"></div>`); inn.appendChild(r); this.rows.set(i, r); }
      if (r._k === key) continue; r._k = key;
      r.innerHTML = `<div class="gl"><em>${chNum(c)}</em><div class="lg">${logo(c, 1)}</div></div>` + this.cells(c.id).map((p) => { const x = Math.max(0, p.s - this.win) * PX; const w = (Math.min(p.e, this.win + SPAN) - Math.max(p.s, this.win)) * PX - 4; const live = p.s <= t && p.e > t; const foc = this.on && this.zone && i === this.row && f && p.s === f.s; const cls = `gc ${p.gap ? 'gap' : ''} ${live ? 'live' : p.e <= t ? 'past' : ''} ${foc ? 'foc' : ''}`; if (w < 3) return ''; return `<div class="${cls}" data-s="${p.s}" style="left:${CH + x}px;width:${w}px">${p.gap ? (w > 200 ? `<span>${tx('No guide data')}</span>` : '') : w > 46 ? `<strong>${esc(p.t)}</strong>${w > 130 ? `<small>${span(p)}${w > 230 ? (epg.reminders.has(p) ? ico('bell') : '') + (canReplay(p) ? ico('replay') : '') : ''}</small>` : ''}` : ''}</div>`; }).join('');
    }
    let th = ''; for (let x = Math.ceil(this.win / STEP) * STEP; x < this.win + SPAN; x += STEP) th += `<span style="left:${CH + (x - this.win) * PX}px">${hm(x)}</span>`; $('.g-tin', this.el).innerHTML = th;
    const nl = $('.g-now', this.el); const vis = t >= this.win && t < this.win + SPAN; nl.style.display = vis && n ? '' : 'none'; nl.style.transform = `translate3d(${CH + (t - this.win) * PX}px,0,0)`; this.tools(); this.info(f);
    if (!n) inn.innerHTML = `<div class="empty"><h2>${tx('There are no channels here')}</h2><p>${tx('Choose another category or restore channels from Organize.')}</p></div>`;
  }
  tools() {
    const mid = this.win + SPAN / 2; const d = dayStart(mid) === dayStart(now()) && Math.abs(this.win - floor(now() - 900)) < 3 * 3600 ? tx('Today') : dayName(mid); const s = epg.stat; const x = this.el.querySelectorAll('.g-tools .sel');
    x[0].innerHTML = `<span>${d}</span>${ico('down')}`; x[1].innerHTML = `${ico('filter')}<span>${esc(genreTitle(this.m.g))}</span>`; x.forEach((e, i) => e.classList.toggle('foc', !!this.on && !this.zone && this.tb === i));
    $('.g-src', this.el).innerHTML = s.bulk === 'busy' || s.xml === 'busy' ? '<i class="spin"></i>' + tx('Updating the guide') : s.bulk === 'fail' && s.xml !== 'ok' ? tx('The guide was not updated') : '';
  }
  info(p) {
    const b = $('.g-info', this.el); const c = this.l[this.row]; if (!c) { b.innerHTML = ''; return; } if (!p || p.gap) { b.innerHTML = `<h1>${esc(c.n)}</h1><p class="when">${tx('There is no guide data for this time.')}</p>`; return; }
    const t = now(); const st = p.s <= t && p.e > t ? tx('On now, ends in {time}', { time: mins(Math.max(1, (p.e - t) / 60)) }) : p.s > t ? (p.s - t < 6 * 3600 ? tx('Starts in {time}', { time: mins(Math.max(1, (p.s - t) / 60)) }) : '') : canReplay(p) ? tx('Available to replay') : tx('Ended');
    b.innerHTML = `<h1>${esc(p.t)}</h1><p class="when"><b>${dayName(p.s)}, ${span(p)}</b><span>${esc(c.n)}</span><i>${st}</i></p><p class="desc">${esc(p.d)}</p>`;
  }
  need() { const ids = this.l.slice(this.top, this.top + ROWS).map((c) => c.id); if (Math.abs(this.win - now()) < 4 * 3600) epg.need(ids); const a = this.win; const b = this.win + SPAN; if (a < now() - 1800) epg.needDay(ids, a); if (b > now() + 20 * 3600) epg.needDay(ids, b); }
  limits() { const c = this.l[this.row]; return [now() - (c && c.a ? Math.min(168, c.a) : 0) * 3600 - 1, dayStart(addDays(now(), 7)) + 86400]; }
  jump(t) { this.t = t; this.win = floor(t - 900); this.ver++; this.draw(); this.fetch(); }
  active(v) { this.on = v; this.draw(); } refresh() { this.list(P.ch ? P.ch.id : this.l[this.row] && this.l[this.row].id); this.draw(); } onLibrary() { const c = this.l[this.row]; this.list(c && c.id); this.draw(); } tick() { this.draw(); }
  key(k) {
    if (!this.zone) {
      if (k === 'left') { if (this.tb) { this.tb--; this.tools(); return true; } return false; } if (k === 'right') { this.tb = Math.min(1, this.tb + 1); this.tools(); return true; } if (k === 'down') { this.zone = 1; this.ver++; this.draw(); return true; }
      if (k === 'enter') { if (this.tb) this.pickGenre(); else this.pickDay(); return true; } return k === 'up';
    }
    const f = this.focus(); const c = this.l[this.row];
    if (k === 'up') { if (this.row) { this.row--; this.draw(); this.fetch(); } else { this.zone = 0; this.ver++; this.draw(); } return true; } if (k === 'down') { if (this.row < this.l.length - 1) { this.row++; this.draw(); this.fetch(); } return true; }
    if (k === 'chup' || k === 'chdown') { this.row = clamp(this.row + (k === 'chup' ? -ROWS : ROWS), 0, this.l.length - 1); this.draw(); this.fetch(); return true; }
    if (!f) return false; const [lo, hi] = this.limits();
    if (k === 'right') { const e = f.e; if (e >= hi) return true; if (f.gap && e >= this.win + SPAN - 60) { this.win += 2 * STEP; this.t = this.win + STEP; } else { this.t = e + 1; if (e > this.win + SPAN - 1500) this.win = floor(e - 1800); } this.draw(); this.fetch(); return true; }
    if (k === 'left') { if (f.s <= lo || (f.s <= now() && !(c && c.a))) return false; if (f.s <= this.win && !f.gap) this.win = Math.max(floor(lo), floor(f.s - 3600)); else if (f.gap && f.s <= this.win) { this.win -= 2 * STEP; } const p = this.cells(c.id, this.win - 4 * 3600, f.s + 1).filter((x) => x.e <= f.s + 1).pop(); this.t = p ? Math.max(p.s + 1, p.gap ? f.s - 1800 : p.s + 1) : f.s - 60; if (this.t < this.win) this.win = floor(this.t); this.draw(); this.fetch(); return true; }
    if (k === 'enter') { if (f.gap) { playLive(c, { genre: this.m.g }); return true; } const t = now(); if (f.s <= t && f.e > t) playLive(c, { genre: this.m.g }); else if (canReplay(f)) playArchive(f); else programInfo(f, { genre: this.m.g }).then(() => { this.ver++; this.draw(); }); return true; }
    if (k === 'info') { if (!f.gap) programInfo(f, { genre: this.m.g }); return true; } if (k === 'hold') { channelMenu(c, { genre: this.m.g }).then((v) => { if (v) { this.ver++; this.draw(); } }); return true; }
    if (k === 'guide' || k === 'd0') { this.zone = 1; this.jump(now()); return true; } return false;
  }
  async pickDay() {
    const items = [{ t: tx('Now'), icon: 'live', v: 'now' }, { t: tx('Tonight at {time}', { time: hm(dayStart(now()) + 21 * 3600) }), v: dayStart(now()) + 21 * 3600 }]; for (let i = -2; i < 7; i++) { if (i === 0) continue; const d = dayStart(addDays(now(), i)); items.push({ t: dayName(d + 3600), v: d + (i < 0 ? 20 : 20) * 3600 }); } items.sort((a, b) => (a.v === 'now' ? now() : a.v) - (b.v === 'now' ? now() : b.v));
    const v = await menu({ title: tx('Go to'), items, at: items.findIndex((i) => i.v === 'now') }); if (v === null) return; this.zone = 1; this.jump(v === 'now' ? now() : v);
  }
  async pickGenre() { const l = liveMenu(); const v = await menu({ title: tx('Which channels?'), items: l.map((g) => ({ t: g.t, sub: txn(g.n, '{n} channel', '{n} channels'), v: g.id, on: g.id === this.m.g })) }); if (v === null) return; this.m.g = v; this.row = 0; this.zone = 1; this.list(null); this.ver++; this.draw(); this.fetch(); }
}
