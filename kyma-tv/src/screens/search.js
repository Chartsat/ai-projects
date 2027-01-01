// Αναζήτηση: τα αποτελέσματα αλλάζουν όσο πληκτρολογείς, σε κανάλια, πρόγραμμα, ταινίες και σειρές μαζί.
import { $, esc, ico, hm, dayName, debounce } from '../util.js';
import { S } from '../store.js';
import { visibleChannels, visibleCats, Catalog, loadCats, hidden, shown, lib, bus } from '../library.js';
import * as epg from '../epg.js';
import { programInfo } from '../ui/program.js';
import { logo } from '../play.js';
import { Index } from '../shared/find.js';
import { app } from '../app.js';
import { Home } from './home.js';
import { tx } from '../i18n.js';
let chans = null; bus.on('library', () => { chans = null; });
const channels = () => { if (!chans) { chans = new Index(visibleChannels('*'), (c) => c.n, (c) => -c.num); chans.build(3000); } return chans; };
export class Search extends Home {
  get start() { return 0; } get head() { return [1, 190]; } tick() {} soft() {}
  async load() { this.m = app.mem.search || (app.mem.search = { q: '', res: null }); this.seq = 0; this.soon = debounce(() => this.run(this.input.value.trim()), 130); channels(); epg.indexTitles().catch(() => {}); }
  destroy() { super.destroy(); this.soon.cancel(); }
  show() { this.input = $('input', this.el); this.input.value = this.m.q; this.input.addEventListener('input', () => this.soon()); this.input.addEventListener('focus', () => { this.r = 0; this.mark(); }); this.status(); if (this.p.type || !this.m.q) setTimeout(() => { if (this.on && !this.dead) this.input.focus(); }, 120); }
  hist() { return S.get('searches', []); }
  remember() { const q = this.m.q; if (q.length > 1) S.set('searches', [q].concat(this.hist().filter((x) => x !== q)).slice(0, 8)); }
  build() {
    if (this.dead) return; const r = this.m.res; const rows = [{ k: 'ask', n: 1, h: 190 }]; const add = { ch: () => r.ch.length && rows.push({ k: 'chan', t: tx('Channels'), l: r.ch, w: 400, h: 330 }), pr: () => r.pr.length && rows.push({ k: 'prog', t: tx('In the guide'), l: r.pr, w: 400, h: 330 }), vod: () => r.vod.length && rows.push({ k: 'post', t: tx('Movies'), l: r.vod, w: 232, h: 505 }), series: () => r.series.length && rows.push({ k: 'post', t: tx('Series'), l: r.series, w: 232, h: 505 }) };
    if (r && this.m.q) { const o = ['ch', 'vod', 'series', 'pr']; const f = this.p.first; (f ? [f].concat(o.filter((x) => x !== f)) : o).forEach((x) => add[x]()); } else if (this.hist().length) rows.push({ k: 'hist', t: tx('Recent searches'), l: this.hist(), w: 300, h: 200 }); this.take(rows);
  }
  section(r) { return r.k === 'ask' ? `<div class="ask-f" data-c="0">${ico('search')}<input type="text" placeholder="${tx('Channel, program, movie or series')}" autocomplete="off" spellcheck="false" aria-label="${tx('Search')}"></div><p></p>` : super.section(r); }
  card(r, x, n) { if (r.k === 'hist') return `<div class="tab" data-c="${n}">${ico('replay')}<span>${esc(x)}</span></div>`; if (r.k !== 'prog') return super.card(r, x, n); return `<div class="cc" data-c="${n}"><div class="lg">${logo(x.c)}</div><div class="bar off"></div><strong>${esc(x.p.t)}</strong><small>${dayName(x.p.s)}, ${hm(x.p.s)}</small></div>`; }
  status(t) { const e = $('.ask p', this.el); if (e) e.innerHTML = t || ''; }
  onLibrary() { const r = this.m.res; if (r) { ['vod', 'series'].forEach((t) => { r[t] = r[t].filter((i) => !hidden.item(t, i.id)); }); const v = new Set(visibleChannels('*')); r.ch = r.ch.filter((c) => v.has(c)); } this.build(); }
  async run(q) {
    const m = this.m; if (q === m.q && m.res) return; const me = ++this.seq; m.q = q; if (q.length < 1) { m.res = null; this.status(); this.build(); return; }
    const old = m.res || { ch: [], pr: [], vod: [], series: [] }; const res = m.res = { ...old, ch: channels().find(q, 30).items }; this.c = {}; this.build(); if (q.length < 2) { res.vod = res.series = res.pr = []; this.build(); return; }
    const slow = setTimeout(() => { if (me === this.seq) this.status('<i class="spin"></i>' + tx('Preparing the index, first time only')); }, 700); const live = () => me === this.seq && !this.dead;
    const put = (k, l) => { if (live()) { res[k] = l; this.build(); } };
    const titles = async () => {
      await Promise.all(['vod', 'series'].map((t) => loadCats(t).catch(() => [])));
      if (lib.source.find) { const only = {}; ['vod', 'series'].forEach((t) => { if (visibleCats(t).length < (lib.cats[t] || []).length) only[t] = visibleCats(t).map((c) => c.id); }); const r = await lib.source.find(q, only); ['vod', 'series'].forEach((t) => put(t, r[t].filter((i) => shown(t, i)).slice(0, 40))); } else await Promise.all(['vod', 'series'].map(async (t) => { const c = new Catalog(t, { cat: '*', search: q }); await c.more(28); put(t, c.items.filter((i) => t !== 'series' || i.ser).slice(0, 40)); }));
    };
    await Promise.all([epg.search(q, 30).then((l) => put('pr', l), () => {}), titles().catch(() => { put('vod', []); put('series', []); })]); clearTimeout(slow); if (!live()) return;
    this.status(this.rows.length === 1 ? tx('Nothing found for “{q}”. Try fewer letters.', { q: esc(q) }) : '');
  }
  typing() { return document.activeElement === this.input; }
  results() { this.input.blur(); if (this.rows.length > 1) { this.r = 1; } this.soon.cancel(); this.run(this.input.value.trim()); this.remember(); this.mark(); }
  active(v) { if (!v && this.input) this.input.blur(); super.active(v); }
  key(k) {
    const r = this.rows[this.r]; if (!r) return false;
    if (k === 'ime-done' || (this.typing() && k === 'down')) { this.results(); return true; } if (k === 'ime-cancel') { this.input.blur(); this.mark(); return true; } if (this.typing()) return true;
    if (r.k === 'ask') { if (k === 'enter') { this.input.focus(); return true; } if (k === 'left' || k === 'back') return false; }
    if (r.k === 'hist' && k === 'enter') { this.input.value = r.l[this.c[this.r] || 0]; this.r = 0; this.run(this.input.value).then(() => { if (!this.dead && this.rows.length > 1) { this.r = 1; this.render(); } }); return true; }
    if (k === 'enter' && this.r > 0) this.remember(); if (r.k === 'prog' && (k === 'enter' || k === 'hold')) { programInfo(r.l[this.c[this.r] || 0].p); return true; } return super.key(k);
  }
}
