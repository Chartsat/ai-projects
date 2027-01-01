// Αρχική: αναζήτηση, ό,τι παίζει τώρα εκεί που το άφησες, γρήγορες ενέργειες και σειρές με περιεχόμενο.
import { $, $$, esc, h, ico, hm, now, clamp, mins, thumb, lazy } from '../util.js';
import { S } from '../store.js';
import { lib, visibleChannels, favs, recent, progress, Catalog, loadCats, hidden, bus } from '../library.js';
import * as epg from '../epg.js';
import { playLive, playVod, channelMenu, logo } from '../play.js';
import { itemMenu } from '../ui/item.js';
import { app } from '../app.js';
import { tx, span } from '../i18n.js';
let store = null; bus.on('library', () => { store = null; });
export class Home {
  constructor(p = {}) {
    this.el = h('<section class="home"><div class="hm-in"></div></section>'); this.in = $('.hm-in', this.el); this.p = p; this.r = this.start; this.c = {}; this.on = false; this.hero = 0; this.rows = []; this.secs = [];
    this.in.addEventListener('click', (e) => { const c = e.target.closest('[data-c]'); if (!c) return; this.r = +c.closest('[data-r]').dataset.r; this.c[this.r] = +c.dataset.c; this.mark(); this.key('enter'); });
    this.load(); this.off = epg.ebus.on('change', () => this.soft()); this.build();
  }
  get start() { return 1; } get head() { return [3, 690]; }
  destroy() { this.dead = true; this.off(); clearTimeout(this.sT); clearTimeout(this.wT); }
  soft() { clearTimeout(this.sT); this.sT = setTimeout(() => this.build(), 400); }
  async load() {
    if (store) return; const key = lib.source; store = { vod: [], series: [] };
    const grab = async (t) => { try { await loadCats(t); const c = new Catalog(t, { cat: '*' }); await c.more(14); if (lib.source === key && store) { store[t] = c.items.slice(0, 18); this.build(); if (t === 'vod' && key.details) Promise.all(store.vod.filter((i) => i.img).slice(0, 4).map((i) => key.details(i).catch(() => {}))).then(() => { if (!this.dead) this.build(); }); } } catch (e) { /* ο πάροχος δεν έχει αυτή την ενότητα */ } };
    await grab('vod'); grab('series');
  }
  slides() {
    const out = []; const last = S.get('last') && lib.byId.get(S.get('last').ch); const ch = last && !hidden.item('itv', last.id) ? last : favs.ids('itv').map((i) => lib.byId.get(i)).find(Boolean) || visibleChannels('*')[0];
    if (ch) out.push({ k: 'ch', ch }); ((store && store.vod) || []).filter((i) => i.img).slice(0, 4).forEach((it) => out.push({ k: 'vod', it })); return out;
  }
  build() {
    if (this.dead) return; const cw = progress.recent(); const fv = visibleChannels('fav'); const rc = recent.list().filter((c) => !fv.includes(c)); const st = store || { vod: [], series: [] };
    this.sl = this.slides(); this.hero = clamp(this.hero, 0, Math.max(0, this.sl.length - 1));
    const rows = [{ k: 'top', n: 1, h: 0 }, { k: 'hero', n: this.sl[this.hero] && this.sl[this.hero].k === 'vod' ? 2 : 1, h: 560 }, { k: 'quick', n: 4, h: 150 }];
    if (cw.length) rows.push({ k: 'cont', t: tx('Continue watching'), l: cw, w: 400, h: 340 }); if (fv.length) rows.push({ k: 'chan', t: tx('On now in your favorites'), l: fv.slice(0, 20), w: 400, h: 330 }); if (rc.length) rows.push({ k: 'chan', t: tx('Recent channels'), l: rc.slice(0, 12), w: 400, h: 330 });
    if (st.vod.length) rows.push({ k: 'post', t: tx('New movies'), l: st.vod, w: 232, h: 505 }); if (st.series.length) rows.push({ k: 'post', t: tx('New series'), l: st.series, w: 232, h: 505 });
    this.take(rows); epg.need(fv.concat(rc).slice(0, 12).map((c) => c.id));
  }
  take(rows) { rows.forEach((r) => { if (r.l) r.n = r.l.length; }); this.rows = rows; this.r = Math.min(this.r, rows.length - 1); this.render(); }
  // Ξαναγράφει μόνο όσα τμήματα άλλαξαν. Όσα είναι μακριά κρατούν μόνο τον χώρο τους.
  render() {
    while (this.secs.length > this.rows.length) this.secs.pop().el.remove();
    this.rows.forEach((r, i) => {
      let s = this.secs[i]; if (!s) { s = { el: document.createElement('div'), html: null }; s.el.dataset.r = i; this.in.appendChild(s.el); this.secs[i] = s; }
      const html = i <= this.r + 3 ? this.section(r) : ''; const cls = r.l ? 'hrow ' + r.k : r.k; if (s.el.className !== cls) s.el.className = cls; if (r.l) s.el.style.height = r.h + 'px'; else s.el.style.height = ''; if (s.html !== html) { s.el.innerHTML = html; s.html = html; }
    }); this.mark();
  }
  section(r) {
    if (r.k === 'top') return `<div class="find" data-c="0">${ico('search')}<span>${tx('Search')}</span></div>`; if (r.k === 'hero') return this.heroHtml();
    if (r.k === 'quick') return [[tx('Guide'), 'guide'], [tx('Channels'), 'live'], [tx('Movies'), 'movie'], [tx('Series'), 'series']].map(([t, ic], n) => `<div class="qk" data-c="${n}"><span>${t}</span>${ico(ic)}</div>`).join('');
    return r.l ? `<h3>${r.t}</h3><div class="hr-in">${r.l.map((x, n) => this.card(r, x, n)).join('')}</div>` : '';
  }
  heroHtml() {
    const s = this.sl[this.hero]; if (!s) return ''; const dots = this.sl.length > 1 ? `<div class="dots">${this.sl.map((_, i) => `<i class="${i === this.hero ? 'on' : ''}"></i>`).join('')}</div>` : '';
    if (s.k === 'ch') { const { cur, next } = epg.at(s.ch.id); const pc = cur ? Math.round(clamp((now() - cur.s) / (cur.e - cur.s), 0, 1) * 100) : 0; return `<div class="h-tx"><div class="lg">${logo(s.ch, 1)}</div><h1>${esc(cur ? cur.t : s.ch.n)}</h1>${cur ? `<div class="h-bar"><b>${hm(cur.s)}</b><div class="bar"><i style="width:${pc}%"></i></div><b>${hm(cur.e)}</b></div>` : ''}<p>${esc(cur ? cur.d || (next ? tx('Next, at {time}: {name}', { time: hm(next.s), name: next.t }) : '') : tx('Open the channel'))}</p><div class="row"><div class="btn" data-c="0">${ico('play')}${tx('Watch now')}</div></div></div><div class="h-tide" aria-hidden="true">${tide(s.ch.id)}</div>${dots}`; }
    const it = s.it; return `<div class="h-tx"><h1>${esc(it.t)}</h1><p class="meta">${[it.y, String(it.g || '').split(/[,/]/).slice(0, 2).join(','), it.dur ? mins(it.dur) : ''].filter(Boolean).map((x) => `<span>${esc(x)}</span>`).join('')}</p><p>${esc(it.d)}</p><div class="row"><div class="btn" data-c="0">${ico('play')}${tx('Watch now')}</div><div class="btn ghost" data-c="1">${tx('Details')}</div></div></div><div class="h-im"><img src="${esc(it.img)}" alt="" decoding="async"></div>${dots}`;
  }
  card(r, x, n) {
    if (r.k === 'chan') { const { cur } = epg.at(x.id); const pc = cur ? Math.round(clamp((now() - cur.s) / (cur.e - cur.s), 0, 1) * 100) : 0; return `<div class="cc" data-c="${n}"><div class="lg">${logo(x)}</div><div class="bar"><i style="width:${pc}%"></i></div><strong>${esc(cur ? cur.t : x.n)}</strong><small>${cur ? span(cur) : ''}</small></div>`; }
    if (r.k === 'cont') { const it = x.it; return `<div class="cc wide" data-c="${n}"><div class="im">${it.img ? lazy(thumb(it.img)) : ''}</div><div class="bar"><i style="width:${x.done ? 100 : clamp((x.pos / (x.dur || 1)) * 100, 2, 100)}%"></i></div><strong>${esc(it.t)}</strong><small>${x.ep ? x.s ? tx('Season {s}, episode {n}', { s: x.s, n: x.ep.n }) : tx('Episode {n}', { n: x.ep.n }) : x.dur ? tx('{time} left', { time: mins(Math.max(1, (x.dur - x.pos) / 60)) }) : ''}</small></div>`; }
    return `<div class="po" data-c="${n}"><div class="im">${x.img ? lazy(thumb(x.img), 'onerror="this.remove()"') : ''}<span>${esc(x.t)}</span></div><strong>${esc(x.t)}</strong></div>`;
  }
  mark() {
    const H = this.head; const y = this.r < H[0] ? 0 : H[1] + this.rows.slice(H[0], this.r).reduce((a, r) => a + r.h, 0); this.in.style.transform = `translate3d(0,${-y}px,0)`; const awake = [];
    this.secs.forEach(({ el }, i) => {
      const r = this.rows[i]; const c = clamp(this.c[i] || 0, 0, Math.max(0, r.n - 1)); this.c[i] = c; const old = $('.foc', el); if (old) old.classList.remove('foc'); if (this.on && i === this.r) { const e = $(`[data-c="${c}"]`, el); if (e) e.classList.add('foc'); }
      const inn = r.l && $('.hr-in', el); if (inn) { const vis = Math.floor(1700 / (r.w + 28)); const first = Math.max(0, Math.min(r.n - vis, c - Math.floor(vis / 2))); inn.style.transform = `translate3d(${-first * (r.w + 28)}px,0,0)`; awake.push([inn, first + vis + 3]); }
    });
    clearTimeout(this.wT); this.wT = setTimeout(() => awake.forEach(([inn, to]) => $$('img[data-src]', inn).forEach((im) => { if (+im.closest('[data-c]').dataset.c <= to) { im.src = im.dataset.src; im.removeAttribute('data-src'); } })), 80);
  }
  active(v) { this.on = v; this.mark(); } refresh() { this.build(); } tick() { this.build(); } onLibrary() { this.load(); this.build(); }
  go(r) { this.r = r; if (this.secs[r + 3] && !this.secs[r + 3].html) this.render(); else this.mark(); }
  key(k) {
    const r = this.rows[this.r]; const c = this.c[this.r] || 0; if (!r) return false;
    if (k === 'up') { if (this.r > 0) this.go(this.r - 1); return true; } if (k === 'down') { if (this.r < this.rows.length - 1) this.go(this.r + 1); return true; }
    if (k === 'left') { if (c > 0) { this.c[this.r]--; this.mark(); return true; } if (r.k === 'hero' && this.hero > 0) { this.hero--; this.c[this.r] = this.sl[this.hero].k === 'vod' ? 1 : 0; this.build(); return true; } return false; }
    if (k === 'right') { if (c < r.n - 1) { this.c[this.r] = c + 1; this.mark(); } else if (r.k === 'hero' && this.hero < this.sl.length - 1) { this.hero++; this.c[this.r] = 0; this.build(); } return true; }
    const x = r.l && r.l[c];
    if (k === 'enter') {
      if (r.k === 'top') app.go('search', { type: true }); else if (r.k === 'hero') { const s = this.sl[this.hero]; if (!s) return true; if (s.k === 'ch') playLive(s.ch, { genre: '*' }); else if (c === 0) playVod(s.it); else app.go('detail', { it: s.it }); } else if (r.k === 'quick') app.go(['guide', 'live', 'movies', 'series'][c]); else if (r.k === 'chan') playLive(x, { genre: x && favs.has('itv', x.id) ? 'fav' : '*' }); else if (r.k === 'cont') app.go('detail', { it: x.it, cont: x }); else if (x) app.go('detail', { it: x }); return true;
    }
    if (k === 'hold') { if (r.k === 'chan') channelMenu(x).then((v) => v && this.build()); else if (r.k === 'cont') itemMenu(x.it, { cont: x.k }).then((v) => v && this.build()); else if (r.k === 'post') itemMenu(x).then((v) => { if (v) { if (store) ['vod', 'series'].forEach((t) => { store[t] = store[t].filter((i) => !hidden.item(t, i.id)); }); this.build(); } }); return true; }
    return false;
  }
}
// Το πρόγραμμα των επόμενων ωρών του καναλιού: το ύψος κάθε εκπομπής είναι η διάρκειά της.
function tide(id) { const t = now(); const l = epg.between(id, t, t + 6 * 3600).slice(0, 7); return l.map((p, i) => `<div style="flex:${Math.max(0.6, Math.round((Math.min(p.e, t + 6 * 3600) - Math.max(p.s, t)) / 600) / 3)}"><b>${i ? hm(p.s) : tx('Now')}</b><span>${esc(p.t)}</span></div>`).join(''); }
