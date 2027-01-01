// Το κέλυφος: μενού αριστερά, οθόνες, πλήκτρα και σειρά εκκίνησης.
import { $, $$, esc, h, ico, hm, now, longDate, isTizen } from './util.js';
import { S, settings, initStore } from './store.js';
import { initInput } from './input.js';
import { callService, readTv, ensureService } from './bridge.js';
import { explain } from './errors.js';
import { Xtream } from './xtream.js';
import { Playlist } from './playlist.js';
import { demoCall, DEMO, demoSpeaks } from './demo.js';
import * as L from './library.js';
import * as epg from './epg.js';
import { P, playKey, playLive, stop, onHide, onShow, isLiveBehind, subSize } from './play.js';
import { modalOpen, modalKey, confirm, menu, toast, closeAll } from './ui/modal.js';
import { Setup } from './screens/setup.js';
import { Home } from './screens/home.js';
import { Live } from './screens/live.js';
import { Guide } from './screens/guide.js';
import { Shelf } from './screens/shelf.js';
import { Detail } from './screens/detail.js';
import { Search } from './screens/search.js';
import { Tidy } from './screens/tidy.js';
import { Settings } from './screens/settings.js';

import { tx, txk, setLang, lang, is12 } from './i18n.js';
const RAIL = [['home', txk('Home'), 'home'], ['live', txk('Channels'), 'live'], ['guide', txk('Guide'), 'guide'], ['movies', txk('Movies'), 'movie'], ['series', txk('Series'), 'series'], ['search', txk('Search'), 'search'], ['tidy', txk('Organize'), 'tidy'], ['settings', txk('Settings'), 'settings']];
const MAKE = { home: (p) => new Home(p), live: (p) => new Live(p), guide: (p) => new Guide(p), movies: (p) => new Shelf('vod', p), series: (p) => new Shelf('series', p), search: (p) => new Search(p), tidy: (p) => new Tidy(p), settings: (p) => new Settings(p), detail: (p) => new Detail(p) };
export const ACCENTS = { fuchsia: [txk('Fuchsia'), '#E6297F'], coral: [txk('Coral'), '#E8503A'], violet: [txk('Violet'), '#8B5CF0'], sea: [txk('Sea blue'), '#1683D8'], pine: [txk('Pine green'), '#1B9A6B'] };

export const app = {
  name: null, cur: null, stack: [], rail: false, railAt: 0, demo: false, mem: {}, ready: false,
  accent() { document.documentElement.style.setProperty('--ac', (ACCENTS[settings.accent] || ACCENTS.fuchsia)[1]); },
  go(name, params = {}) {
    if (isLiveBehind() && !['live', 'guide'].includes(name)) stop();
    if (app.cur && name !== 'detail') { app.stack.forEach((s) => s.scr.el.remove()); app.stack = []; app._drop(app.cur); app.cur = null; } else if (app.cur) { app.cur.el.style.display = 'none'; if (app.cur.blur) app.cur.blur(); app.stack.push({ name: app.name, scr: app.cur }); }
    app.name = name; const scr = MAKE[name](params); app.cur = scr; scr.el.classList.add('scr'); $('#screen').appendChild(scr.el); app.setRail(false);
    const i = RAIL.findIndex((r) => r[0] === name); if (i >= 0) { app.railAt = i; app.paintRail(); }
    if (scr.show) scr.show(); scr.active(true);
  },
  // Άλλη έκδοση του ίδιου τίτλου: παίρνει τη θέση της ίδιας σελίδας.
  swap(name, params) { app._drop(app.cur); app.cur = MAKE[name](params); app.cur.el.classList.add('scr'); $('#screen').appendChild(app.cur.el); app.cur.active(true); },
  _drop(s) { if (s.destroy) s.destroy(); s.el.remove(); },
  back() { const s = app.stack.pop(); if (!s) return app.setRail(true); app._drop(app.cur); app.cur = s.scr; app.name = s.name; app.cur.el.style.display = ''; if (app.cur.refresh) app.cur.refresh(); app.cur.active(true); return undefined; },
  resume() { if (app.cur && app.cur.refresh) app.cur.refresh(); if (app.cur && !app.rail) app.cur.active(true); },
  setRail(v) { app.rail = v; $('#rail').classList.toggle('open', v); if (app.cur) app.cur.active(!v); if (v) { const i = RAIL.findIndex((r) => r[0] === app.name || (app.name === 'detail' && app.stack[0] && r[0] === app.stack[0].name)); if (i >= 0) app.railAt = i; } app.paintRail(); },
  paintRail() { $$('#rail .ri').forEach((e, i) => { e.classList.toggle('foc', app.rail && i === app.railAt); e.classList.toggle('sel', RAIL[i][0] === app.name || !!(app.stack[0] && RAIL[i][0] === app.stack[0].name)); }); },
  railKey(k) {
    if (k === 'up') app.railAt = Math.max(0, app.railAt - 1); else if (k === 'down') app.railAt = Math.min(RAIL.length - 1, app.railAt + 1);
    else if (k === 'enter' || k === 'right') { const n = RAIL[app.railAt][0]; if (n === app.name) return app.setRail(false); return app.go(n); }
    else if (k === 'back') { if (app.name !== 'home') return app.go('home'); return app.exit(); }
    return app.paintRail();
  },
  async exit() { if (await confirm(tx('Exit Kyma TV?'), '', tx('Exit'), tx('Stay'))) { stop(); await S.flush(); try { tizen.application.getCurrentApplication().exit(); } catch (e) { /* υπολογιστής */ } } },
  key(k, e) {
    if (modalOpen()) return modalKey(k);
    if (!app.ready) return app.cur && app.cur.key(k, e); if (app.rail && /^ime/.test(k)) return undefined;
    if (P.full) return playKey(k);
    if (k === 'guide' && app.name !== 'guide') return app.go('guide'); if (k === 'list' && app.name !== 'live') return app.go('live');
    if (app.rail) return app.railKey(k);
    if (app.cur && app.cur.key(k, e)) return undefined;
    if (k === 'left') return app.setRail(true); if (k === 'back') return app.back();
    if (k === 'stop' && P.mode) return stop();
    return undefined;
  },

  /* ---------- σύνδεση ---------- */
  call: (path, body, t) => (app.demo ? demoCall(path, body) : callService(path, body, t)),
  async connect(conf, step) {
    app.demo = !!conf.demo; const p = make(conf);
    await p.connect(step); S.set('conf', { ...p.conf }); if (L.lib.source) L.lib.source.stop(); L.lib.source = p; L.lib.cats = { vod: null, series: null }; return p;
  },
  keyOf: (c) => (c.demo ? 'demo-' + (lang === 'el' ? 'el' : 'en') : c.type === 'm3u' ? 'm3u|' + c.url : c.url + '|' + c.login),
  async loadChannels(step) { const p = L.lib.source; const [g, c] = await Promise.all([p.genres(), p.channels()]); if (step) step(c.length); L.setChannels(g, c); if (c.length) setTimeout(() => L.snapshot.save(app.keyOf(S.get('conf'))), 4000); return c.length; },
  async enter() {
    const c = S.get('conf'); app.ready = true; document.body.classList.add('ready'); epg.startEpg(app.keyOf(c)); setTimeout(() => { if (L.lib.source && L.lib.source.warm) L.lib.source.warm().catch(() => {}); }, 7000); const u = new URLSearchParams(location.search); app.go(u.get('s') || 'home');
    if (settings.resumeLive && S.get('last') && L.lib.byId.get(S.get('last').ch)) playLive(L.lib.byId.get(S.get('last').ch), { genre: S.get('last').genre });
  },
  async forget() { stop(); closeAll(); if (L.lib.source) L.lib.source.stop(); L.lib.source = null; const old = S.get('conf'); if (old && !old.demo) S.set('draft', old); S.set('conf', null); app.ready = false; document.body.classList.remove('ready'); app.stack.forEach((s) => app._drop(s.scr)); app.stack = []; if (app.cur) app._drop(app.cur); app.cur = null; app.openSetup(); },
  // Αλλαγή γλώσσας ή μορφής ώρας χωρίς επανεκκίνηση: οι οθόνες ξαναχτίζονται στο ίδιο σημείο.
  async relang() {
    await speak(); if (!app.ready) { const s = app.cur; if (s && s.render) s.render(); return; }
    if (app.demo) { await L.lib.source.free(); await app.connect({ demo: true }); await app.loadChannels(); epg.startEpg(app.keyOf(S.get('conf'))); } else L.lib.cats = { vod: null, series: null };
    const at = app.name; const i = app.cur && app.cur.i; app.go(at); if (at === 'settings') { app.cur.z = 1; app.cur.i = i; app.cur.draw(); }
  },
  openSetup(err) { app.name = 'setup'; if (app.cur) app._drop(app.cur); app.cur = new Setup({ err }); app.cur.el.classList.add('scr'); $('#screen').appendChild(app.cur.el); app.cur.active(true); },
};

function make(conf) { return new (conf.type === 'm3u' ? Playlist : Xtream)(conf.demo ? { ...conf, ...DEMO } : conf, app.call, { insecure: settings.insecure }); }
async function speak() { await setLang(settings.lang, settings.hours); document.body.classList.toggle('h12', is12()); demoSpeaks(lang); paintMenu(); tick(); }
function paintMenu() {
  const ui = $('#rail'); ui.innerHTML = `<div class="rl">${mark()}</div><div class="rb">${RAIL.map((r, i) => `<div class="ri" data-n="${i}">${ico(r[2])}<span>${tx(r[1])}</span></div>`).join('')}</div>`;
  $$('.ri', ui).forEach((e, i) => e.addEventListener('click', () => { if (P.full) return; app.railAt = i; app.railKey('enter'); })); app.paintRail();
}
function splash(t) { let s = $('#splash'); if (t === null) { if (s) s.remove(); return; } if (!s) { s = h(`<div id="splash">${mark()}<h1>Kyma TV</h1><p></p><div class="load"><i></i></div></div>`); document.body.appendChild(s); } $('p', s).textContent = t; }
export function mark() { return '<svg class="mark" viewBox="0 0 96 64" aria-hidden="true"><path d="M4 22 C16 4 28 4 40 18 S64 34 76 18 S90 8 92 10" /><path d="M4 42 C16 24 28 24 40 38 S64 54 76 38 S90 28 92 30"/><path d="M4 60 C16 44 28 44 40 56" class="b"/></svg>'; }

function tick() {
  const t = now(); $('#clock').innerHTML = `<b>${hm(t)}</b><span>${longDate()}</span>`;
  epg.reminders.list().slice().forEach((r) => {
    // Αν το κανάλι μετακίνησε την εκπομπή, η υπενθύμιση την ακολουθεί.
    const same = epg.between(r.ch, r.s - 3 * 3600, r.s + 3 * 3600).filter((p) => p.t === r.t); if (same.length && !same.some((p) => Math.abs(p.s - r.s) < 120)) { const near = same.sort((a, b) => Math.abs(a.s - r.s) - Math.abs(b.s - r.s))[0]; r.s = near.s; r.e = near.e; }
    if (r.s - t > 45) return; epg.reminders.drop(r); if (r.e < t) return; const c = L.lib.byId.get(r.ch); if (!c || (P.mode === 'live' && P.ch && P.ch.id === c.id)) return;
    menu({ title: r.t, sub: r.s > t ? tx('Starting now on {name}', { name: c.n }) : tx('Started at {time} on {name}', { time: hm(r.s), name: c.n }), items: [{ t: tx('Watch'), icon: 'play', v: true }, { t: tx('Not now'), v: false }] }).then((v) => { if (v) playLive(c, { genre: '*' }); });
  });
  if (app.cur && app.cur.tick && !P.full) app.cur.tick();
}

export async function boot() {
  if (!isTizen) window.kyma = { app, L, epg, P, settings, S }; // για τις δοκιμές στον υπολογιστή
  document.body.classList.toggle('tv', isTizen); initInput((k, e) => app.key(k, e)); splash('');
  await initStore(); app.accent(); subSize(); readTv(); await speak(); setInterval(tick, 15000);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { onHide(); S.flush(); if (L.lib.source && L.lib.source.free) L.lib.source.free(); } else { if (!app.demo) ensureService(true); onShow(); tick(); if (app.ready) setTimeout(epg.check, 8000); } });
  window.addEventListener('beforeunload', () => S.flush());
  L.bus.on('library', () => { if (app.cur && app.cur.onLibrary) app.cur.onLibrary(); });
  const auto = window.KYMA_DEMO || new URLSearchParams(location.search).has('demo'); let conf = S.get('conf'); if (conf && !conf.demo && conf.type !== 'm3u' && !(conf.login && conf.password)) conf = null; if (!conf && auto) conf = { demo: true };
  if (!conf) { splash(null); return app.openSetup(); }
  const snap = await L.snapshot.load(app.keyOf(conf));
  try {
    splash(conf.demo ? tx('Loading the sample') : tx('Connecting'));
    if (snap) {
      // Ξεκινά αμέσως με ό,τι ήταν αποθηκευμένο και ανανεώνει από πίσω.
      app.demo = !!conf.demo; const p = make(conf); L.lib.source = p; L.setChannels(snap.genres, snap.channels);
      await app.connect(conf); splash(null); app.enter(); app.loadChannels().catch(() => {}); return undefined;
    }
    await app.connect(conf); splash(tx('Loading channels')); await app.loadChannels(); splash(null); app.enter();
  } catch (e) {
    splash(null);
    if (snap && !['auth', 'blocked', 'login'].includes(e.kind)) { toast(explain(e), { ms: 7000 }); app.enter(); setTimeout(() => app.connect(conf).then(() => app.loadChannels(), () => {}), 20000); return undefined; }
    app.openSetup(explain(e));
  }
  return undefined;
}
