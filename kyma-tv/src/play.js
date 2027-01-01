// Αναπαραγωγή: ζωντανά κανάλια, replay από το αρχείο του παρόχου, ταινίες και επεισόδια.
import { $, esc, ico, hm, dur, now, clamp, debounce, h } from './util.js';
import { S, settings } from './store.js';
import { backend, screensaver, UAS } from './player.js';
import { fileTracks, readable, trackName, trackItems } from './tracks.js';
import { lib, visibleChannels, liveMenu, genreTitle, byNumber, chNum, watched, favs, hidden, progress, recent } from './library.js';
import * as epg from './epg.js';
import { explain } from './errors.js';
import { VGrid } from './ui/grid.js';
import { menu, toast, confirm } from './ui/modal.js';
import { programInfo } from './ui/program.js';
import { channelVersions, titleVersions, streamLevels, choose, level, label, langName, langCode } from './quality.js';
import { app } from './app.js';

import { tx, txn, txk, nf, span } from './i18n.js';
export const P = { mode: null, full: false, ch: null, prog: null, it: null, ep: null, season: null, seasons: null, genre: '*', state: 'idle' };
let be = null; let seq = 0; let attempt = 0; let stableT = 0; let osdT = 0; let lastUrl = ''; let lastUa = ''; let prevCh = null; let digits = ''; let digT = 0; let seekTo = null; let seekN = 0; let saveAt = 0; let list = null; let err = null; let subT = 0; let retryT = 0; let startPos = 0; let good = false; let drops = 0; let lastStop = 0; let fmt = null; let trouble = []; let reconnecting = false; let counted = false; let masterUrl = ''; let sid = 0; // αλλάζει κάθε φορά που ανοίγει ή κλείνει κάτι άλλο: ένα μενού που έμεινε ανοιχτό δεν ενεργεί σε λάθος βίντεο
let subOn = null;
// Τι έμαθε η εφαρμογή για κάθε κανάλι: ποιος τρόπος παίζει, πόσο απόθεμα θέλει, ποια εικόνα διάλεξες.
const know = (id) => S.get('tune', {})[id] || {}; const learn = (id, o) => { const m = { ...S.get('tune', {}) }; m[id] = { ...m[id], ...o }; S.set('tune', m); };
const BUF = [4, 8, 15]; const UHD = /(^|[^a-z0-9])(4k|uhd|2160p?|8k)([^a-z0-9]|$)/i; const WAIT = [400, 1000, 2000, 3000, 5000];
const bufferFor = () => (settings.buffer === 'auto' ? (P.mode === 'live' ? BUF[Math.min(2, know(P.ch.id).buf || 0)] : 6) : Number(settings.buffer));
const root = () => $('#pui');
export const isLiveBehind = () => P.mode === 'live' && !P.full;

function bind() {
  const b = backend(app.demo); if (b === be) return; be = b;
  b.on('state', (s) => { P.state = s; if (s === 'playing') { err = null; reconnecting = false; clearTimeout(stableT); stableT = setTimeout(steady, 12000); screensaver(false); } else if (s === 'paused' || s === 'idle') screensaver(true); paint(); });
  b.on('buffer', (v) => root().classList.toggle('buffering', v && P.state !== 'idle'));
  b.on('error', (e) => onError(e)); b.on('end', onEnd);
  b.on('info', (i) => { fmt = { ...fmt, ...i }; if (i.sub !== undefined) subOn = i.sub; if (i.swapped) toast(tx('{a} audio does not play on this TV. Switched to {b}.', { a: i.swapped, b: i.ac }), { ms: 5000 }); if (i.mute) toast(tx('This file only has {a} audio, which this TV does not support.', { a: i.mute }), { ms: 8000 }); if (root().classList.contains('osd')) paint(); });
  b.on('time', () => { if (P.mode !== 'live') { if (be.pos > 1 && P.state === 'playing') startPos = be.pos; tickBar(); if (Math.abs(now() - saveAt) > 10) savePos(); } });
  b.on('sub', (s) => { const el = $('#subs'); el.innerHTML = s.text.split(/<br\s*\/?>|\n/i).map((x) => `<span>${esc(x.replace(/<[^>]*>/g, ''))}</span>`).join('<br>'); clearTimeout(subT); subT = setTimeout(() => { el.textContent = ''; }, Math.min(10000, s.ms)); });
}
// Δώδεκα δευτερόλεπτα χωρίς πρόβλημα: αυτός ο τρόπος δουλεύει, κράτησέ τον.
function steady() {
  if (peeked) { const bad = know('_peek').bad || 0; if (drops) learn('_peek', { bad: bad + 1 }); else if (bad) learn('_peek', { bad: 0 }); peeked = false; }
  good = true; drops = 0; if (P.mode !== 'live' || !P.ch) return; if (!counted) { counted = true; watched(P.ch.id); } if ((know(P.ch.id).way || 0) !== attempt) learn(P.ch.id, { way: attempt });
  if (lib.source && lib.source.worked && lib.source.worked()) S.set('conf', { ...S.get('conf', {}), fmt: lib.source.fmt });
}
const quality = (i) => (!i || !i.h ? '' : i.w >= 7000 ? '8K' : i.w >= 3200 ? '4K' : i.w >= 1800 || i.h >= 1000 ? '1080p' : i.w >= 1200 ? '720p' : i.h + 'p');
const facts = () => (fmt ? [quality(fmt), fmt.vc, fmt.ac && fmt.ac + (fmt.ch > 2 ? (fmt.ch === 6 ? ' 5.1' : fmt.ch === 8 ? ' 7.1' : '') : '')].filter(Boolean) : []);
// Πάροχοι με μία σύνδεση χρειάζονται μια ανάσα για να δουν ότι έκλεισε το προηγούμενο κανάλι.
const breathe = () => { const w = (lib.source && lib.source.single ? 450 : 120) - (Date.now() - lastStop); return w > 0 ? new Promise((r) => setTimeout(r, w)) : null; };
function plan(n) { const a = settings.ua === 'vlc' ? 'vlc' : 'tv'; return { ua: n < 2 ? a : a === 'vlc' ? 'tv' : 'vlc' }; }

function full(v) { P.full = v; document.body.classList.toggle('full', v); document.body.classList.toggle('behind', !v && P.mode === 'live'); if (!v) { closeList(); root().classList.remove('osd'); } }
function reset() { seq++; sid++; peeked = false; clearTimeout(retryT); clearTimeout(stableT); attempt = 0; drops = 0; good = false; reconnecting = false; fmt = null; masterUrl = ''; subOn = null; err = null; if (be && be.state !== 'idle') lastStop = Date.now(); seekTo = null; $('#subs').textContent = ''; }

/* ---------- ζωντανά ---------- */
const tuneSoon = debounce(() => tune(), 260);
export function playLive(ch, o = {}) {
  bind(); if (o.genre) P.genre = o.genre;
  if (P.mode === 'live' && P.ch && P.ch.id === ch.id && P.state !== 'error' && P.state !== 'idle') { full(true); osd(4500); return; }
  savePos(true); if (P.mode === 'live' && P.ch && P.ch.id !== ch.id) prevCh = P.ch;
  reset(); be.stop(); P.mode = 'live'; P.ch = ch; P.prog = null; P.it = null; P.ep = null; P.season = null; P.seasons = null; full(true); root().classList.add('buffering'); epg.need([ch.id]); osd(6000);
  recent.add(ch.id); S.set('last', { ch: ch.id, genre: P.genre }); if (lib.source) lib.source.playing = true;
  counted = false; attempt = know(ch.id).way || 0; if (o.soft) tuneSoon(); else tune();
}
// Αν ζήτησες συγκεκριμένη ανάλυση ή ανώτατο όριο, βρίσκει την αντίστοιχη ροή μέσα στο HLS πριν ανοίξει.
async function narrow(url, me) {
  const k = know(mine()); const o = { audioLang: k.al, subLang: k.sl }; masterUrl = url; if (!k.q && !settings.maxH) return { url, o };
  const lv = await streamLevels(url, { 'User-Agent': lastUa || navigator.userAgent }); if (me !== seq) return null; const v = choose(lv, k.q, Number(settings.maxH)); if (!v) return { url, o };
  return lv.audio ? { url, o: { ...o, rate: v.bw } } : { url: v.url, o };
}
async function tune() {
  const me = ++seq; const ch = P.ch; const p = plan(attempt);
  try {
    await breathe(); if (me !== seq) return;
    let url = await lib.source.liveLink(ch, attempt, settings.format); if (me !== seq) return;
    lastUa = UAS[p.ua]; const q = await narrow(url, me); if (!q) return; url = q.url; lastUrl = url; be.open(url, { live: true, ...q.o, buffer: bufferFor(), aspect: know(ch.id).asp, uhd: UHD.test(ch.n), ...lib.source.streamHeaders(url, lastUa) });
  } catch (e) { if (me === seq) onError({ kind: 'source', code: e.kind, text: explain(e), fatal: e.kind === 'link' || e.kind === 'auth' }); }
}
export function zap(d) {
  let l = visibleChannels(P.genre); if (!l.some((c) => c.id === P.ch.id)) { P.genre = '*'; l = visibleChannels('*'); }
  if (l.length < 2) return; const i = l.findIndex((c) => c.id === P.ch.id); playLive(l[(i + d + l.length) % l.length], { soft: true });
}
/* ---------- αρχείο, ταινίες, επεισόδια ---------- */
export function playArchive(prog) { const ch = lib.byId.get(prog.ch); bind(); savePos(true); reset(); be.stop(); Object.assign(P, { mode: 'archive', ch, prog, it: null, ep: null, season: null, seasons: null }); full(true); startVod(0); }
export function playVod(it, o = {}) { bind(); savePos(true); reset(); be.stop(); Object.assign(P, { mode: 'vod', it, ep: o.ep || null, season: o.season || null, seasons: o.seasons || null, ch: null, prog: null }); full(true); startVod(o.start || 0); }
// Διαβάζει τις γλώσσες πριν ανοίξει η ταινία, ποτέ ταυτόχρονα: ο λογαριασμός ίσως επιτρέπει μία σύνδεση.
// Αν δύο φορές η ταινία δεν ξεκίνησε αμέσως μετά από αυτό, ο πάροχος το βλέπει ως δεύτερη σύνδεση και σταματά.
let peeked = false;
async function peek(url, ua) {
  if (P.mode !== 'vod' || app.demo || (know('_peek').bad || 0) >= 2) return null; if (!readable(url)) return fileTracks(url, ua);
  const f = await fileTracks(url, ua); peeked = true; lastStop = Date.now(); await breathe(); return f;
}
async function startVod(start) {
  const me = ++seq; startPos = start; const p = plan(attempt); root().classList.add('buffering'); osd(6000); if (lib.source) lib.source.playing = true;
  try {
    await breathe(); if (me !== seq) return;
    let url = P.mode === 'archive' ? await lib.source.archiveLink(P.prog, attempt) : await lib.source.vodLink(P.it, P.ep, attempt); if (me !== seq) return;
    lastUa = UAS[p.ua]; const q = await narrow(url, me); if (!q) return; url = q.url; lastUrl = url; const h = lib.source.streamHeaders(url, lastUa); const file = await peek(url, h.ua); if (me !== seq) return;
    be.open(url, { start, ...q.o, file, buffer: bufferFor(), uhd: UHD.test(P.it ? P.it.t : P.ch.n), length: P.prog ? P.prog.e - P.prog.s : (P.it && P.it.dur * 60) || 0, ...h });
  } catch (e) { if (me === seq) onError({ kind: 'source', text: explain(e), fatal: true }); }
}
function total() { return (be && be.length) || (P.prog ? P.prog.e - P.prog.s : 0) || (P.ep && P.ep.dur) || (P.it ? P.it.dur * 60 : 0); }
function savePos(end) {
  if (P.mode !== 'vod' || !P.it || !be || !be.pos || be.pos < 5 || (P.state !== 'playing' && P.state !== 'paused')) return; saveAt = now();
  const it = { ...P.it, d: P.it.d.slice(0, 300), act: '' }; progress.save(progress.key(P.it, P.ep, P.season && P.season.s), be.pos, total(), { it, ep: P.ep ? { n: P.ep.n, t: P.ep.t } : null, s: P.season ? P.season.s : null }); if (end) S.flush();
}
function nextEp() { if (P.mode !== 'vod' || !P.seasons || !P.ep) return null; const si = P.seasons.indexOf(P.season); const eps = P.season.eps || []; const i = eps.findIndex((e) => e.n === P.ep.n); if (eps[i + 1]) return { ep: eps[i + 1], season: P.season }; const s2 = P.seasons[si + 1]; return s2 && s2.eps && s2.eps[0] ? { ep: s2.eps[0], season: s2 } : null; }
function onEnd() {
  if (P.mode === 'live') { onError({ kind: 'end', detail: 'end' }); return; }
  if (P.mode === 'vod') { const n = P.ep && settings.autoplay && nextEp(); const k = progress.key(P.it, P.ep, P.season && P.season.s); progress.save(k, 1, 1, { it: P.it, ep: P.ep ? { n: P.ep.n, t: P.ep.t } : null, s: P.season ? P.season.s : null }); if (n) { toast(tx('Next: {name}', { name: n.ep.t }), { icon: 'next' }); playVod(P.it, { ...n, seasons: P.seasons }); return; } }
  stop();
}
async function onError(e) {
  const me = seq; if (!P.mode) return; clearTimeout(stableT); const live = P.mode === 'live'; const again = (ms) => { root().classList.add('buffering'); retryT = setTimeout(() => { if (me !== seq) return; if (live) tune(); else startVod(Math.max(startPos, 0)); }, ms); };
  if (live && P.ch && good && ['stall', 'network', 'end', 'timeout', 'unknown'].includes(e.kind)) { trouble = trouble.filter((x) => x.id === P.ch.id && now() - x.t < 360).concat({ id: P.ch.id, t: now() }); if (trouble.length >= 2) { learn(P.ch.id, { buf: Math.min(2, (know(P.ch.id).buf || 0) + 1) }); trouble = []; } }
  // Έπαιζε κανονικά και κόπηκε: ίδιος τρόπος ξανά, με υπομονή. Στις ταινίες συνεχίζει από το ίδιο σημείο.
  if (good && !e.fatal && drops < 14) { const w = WAIT[Math.min(drops, 4)]; drops++; if (drops === 7) attempt++; if (drops > 1) { reconnecting = true; osd(6000); } again(w); return; }
  attempt++; drops++; const busy = [403, 429, 456, 458, 509].includes(e.http);
  if (!e.fatal && drops < 5) { again(busy ? 2500 : 300 + drops * 400); return; }
  root().classList.remove('buffering'); P.state = 'error'; let text = e.text || '';
  if (!text) {
    text = e.kind === 'format' ? tx('The TV does not support the format of this stream.') : tx('The stream did not start. It may be down for the moment.');
    err = { text, detail: e.detail }; paint();
    try { const r = await lib.source.call('/probe', { url: lastUrl, headers: { 'User-Agent': lastUa || 'Mozilla/5.0' } }, 12000); if (me !== seq) return; text = probeText(r, text); } catch (x) { if (x.kind === 'timeout' || x.kind === 'network') text = tx('The stream’s server is not responding right now.'); }
  }
  if (me !== seq) return; err = { text, detail: e.detail }; paint();
  // Ένα κανάλι που επιστρέφει παίζει μόνο του, χωρίς να πατήσεις τίποτα.
  if (live && e.kind !== 'format' && !['auth', 'blocked'].includes(e.code)) { err.auto = true; paint(); retryT = setTimeout(() => { if (me === seq && P.mode === 'live' && err) { drops = 3; attempt = know(P.ch.id).way || 0; tune(); } }, 20000); }
}
function probeText(r, def) {
  const s = r.status; if (!s) return def;
  if (s === 456 || s === 458 || s === 429 || s === 509) return tx('The subscription is already playing on another device and does not allow a second connection ({code}).', { code: s });
  if (s === 401 || s === 403) return tx('The server refused the stream ({code}). It may not be part of your subscription.', { code: s });
  if (s === 404 || s === 410) return tx('This stream no longer exists on the server ({code}).', { code: s }); if (s >= 500) return tx('The stream’s server has a problem ({code}). Try again in a little while.', { code: s });
  return s < 300 ? tx('The stream responds, but the TV cannot play it.') + (r.type ? ' (' + r.type + ')' : '') : def;
}
export function retry() { const at = P.mode === 'vod' ? Math.max(startPos, 0) : 0; reset(); root().classList.add('buffering'); paint(); if (P.mode === 'live') tune(); else startVod(at); }
export function stop() {
  savePos(true); reset(); if (be) be.stop(); if (lib.source) lib.source.playing = false; const was = P.mode; P.mode = null; P.ch = null; P.prog = null; full(false); root().className = ''; root().innerHTML = ''; list = null; app.resume(was);
}
export function leave() { if (P.mode === 'live' && P.state !== 'error' && ['live', 'guide'].includes(app.name)) { full(false); app.resume('live'); } else stop(); }
let sleepState = null;
export function onHide() { if (!P.mode) return; savePos(true); sleepState = { at: be ? be.pos : 0 }; seq++; if (be) be.stop(); }
export function onShow() { if (!sleepState || !P.mode) { sleepState = null; return; } const s = sleepState; sleepState = null; attempt = 0; if (P.mode === 'live') tune(); else startVod(P.mode === 'vod' ? s.at : 0); }

/* ---------- ό,τι φαίνεται πάνω στο βίντεο ---------- */
function osd(ms = 5000) { root().classList.add('osd'); paint(); clearTimeout(osdT); if (ms) osdT = setTimeout(() => { if (P.state === 'paused' || err) return osd(ms); root().classList.remove('osd'); }, ms); }
function paint() {
  const r = root(); if (!P.mode) return; if (!r.firstChild) r.innerHTML = '<div class="p-top"></div><div class="p-err"></div><div class="p-spin"><i></i></div><div class="p-osd"></div><div class="p-list"></div><div class="p-num"></div>';
  $('.p-err', r).innerHTML = err ? `<h2>${P.mode === 'live' ? tx('{name} is not playing', { name: esc(P.ch.n) }) : tx('The video is not playing')}</h2><p>${esc(err.text)}</p><small>${err.auto ? tx('It will keep trying on its own every 20 seconds.') : esc(err.detail || '')}</small><div class="btn foc">${tx('Try again')}</div>` : ''; r.classList.toggle('err', !!err);
  $('.p-top', r).innerHTML = `${reconnecting ? `<span class="rc">${tx('Reconnecting')}</span>` : facts().map((x) => `<span>${esc(x)}</span>`).join('')}<b>${hm(now())}</b>`;
  const o = $('.p-osd', r);
  if (P.mode === 'live') {
    const { cur, next } = epg.at(P.ch.id); const t = now(); const pc = cur ? clamp((t - cur.s) / (cur.e - cur.s), 0, 1) : 0;
    o.innerHTML = `<div class="o-ch"><div class="lg">${logo(P.ch, 1)}</div><div><em>${chNum(P.ch)}</em><strong>${esc(P.ch.n)}</strong>${favs.has('itv', P.ch.id) ? ico('staron', 'fav') : ''}</div></div><div class="o-now"><h1>${esc(cur ? cur.t : tx('No program information'))}</h1>${cur ? `<div class="bar"><i style="width:${pc * 100}%"></i></div><p><b>${span(cur)}</b>${next ? `<span>${tx('Next: {name}', { name: hm(next.s) + ' ' + esc(next.t) })}</span>` : ''}</p>` : ''}</div><div class="o-keys"><span><k>OK</k> ${tx('Channels')}</span><span><k>${ico('right')}</k> ${tx('Options')}</span><span><k>${ico('down')}</k> ${tx('Next channel')}</span></div>`;
  } else {
    const title = P.mode === 'archive' ? P.prog.t : P.it.t; const sub = P.mode === 'archive' ? P.ch.n + ', ' + hm(P.prog.s) : P.ep ? (P.season && P.seasons && P.seasons.length > 1 ? P.season.n + ', ' : '') + P.ep.t : [P.it.y, P.it.g].filter(Boolean).join(', ');
    const n = nextEp();
    o.innerHTML = `<div class="o-now"><h1>${esc(title)}</h1><p><span>${esc(sub)}</span></p><div class="o-scrub">${ico(P.state === 'paused' ? 'play' : 'pause', 'pp')}<b class="t0"></b><div class="bar big"><i></i><u></u></div><b class="t1"></b></div></div><div class="o-keys"><span><k>OK</k> ${P.state === 'paused' ? tx('Resume') : tx('Pause')}</span><span><k>${ico('left')}${ico('right')}</k> ${tx('Skip|seek')}</span><span><k>${ico('down')}</k> ${n ? tx('Audio, subtitles, next') : tx('Audio, subtitles')}</span></div>`; tickBar();
  }
}
function tickBar() { const r = root(); const b = $('.o-scrub', r); if (!b || !be) return; const T = total(); const p = seekTo === null ? be.pos : seekTo; $('.t0', b).textContent = dur(p); $('.t1', b).textContent = T ? dur(T) : ''; const pc = T ? clamp(p / T, 0, 1) * 100 : 0; $('i', b).style.width = pc + '%'; $('u', b).style.left = pc + '%'; }
export function logo(c, now_) { const u = lib.source ? lib.source.logo(c.logo) : ''; const t = esc(c.n.replace(/^[A-Z]{2,3}[:| ]+/, '').slice(0, 14)); return u ? `<img ${now_ ? 'src' : 'data-src'}="${esc(u)}" alt="" decoding="async" onerror="this.replaceWith(Object.assign(document.createElement('span'),{textContent:this.dataset.t}))" data-t="${t}">` : `<span>${t}</span>`; }
const commit = debounce(async () => { const t = seekTo; if (t === null) return; root().classList.add('buffering'); await be.seek(t); seekTo = null; seekN = 0; root().classList.remove('buffering'); tickBar(); }, 650);
function seekBy(d) { if (!be || P.state === 'opening') return; seekN++; const step = seekN < 4 ? 10 : seekN < 10 ? 30 : seekN < 20 ? 60 : 180; const T = total(); seekTo = clamp((seekTo === null ? be.pos : seekTo) + d * step, 0, T ? T - 5 : 1e9); osd(5000); tickBar(); commit(); }

/* ---------- λίστα καναλιών πάνω από το βίντεο ---------- */
function openList() {
  const box = $('.p-list', root()); box.innerHTML = '<div class="pl-h"></div><div class="pl-b"></div>'; list = { level: 'ch', g: null }; fillList(); root().classList.add('listing'); root().classList.remove('osd');
}
function fillList() {
  const box = root(); const head = $('.pl-h', box); const body = $('.pl-b', box); body.innerHTML = '';
  if (list.level === 'ch') {
    const l = visibleChannels(P.genre); head.innerHTML = `${ico('left')}<b>${esc(genreTitle(P.genre))}</b><span>${l.length}</span>`;
    list.g = new VGrid({ height: 924, itemH: 100, gapY: 4, mid: true, cls: 'chl', render: (i) => channelRow(l[i]), cls2: (i) => (P.ch && l[i].id === P.ch.id ? 'sel' : ''), onFocus: debounce(() => epg.need(l.slice(Math.max(0, list && list.g ? list.g.i - 5 : 0), (list && list.g ? list.g.i : 0) + 6).map((c) => c.id)), 200), onPick: () => listKey('enter') }); list.l = l;
    body.appendChild(list.g.el); list.g.set(l.length, Math.max(0, l.findIndex((c) => c.id === P.ch.id)));
  } else {
    const l = liveMenu(); head.innerHTML = `<b>${tx('Categories')}</b>`; list.l = l;
    list.g = new VGrid({ height: 924, itemH: 76, gapY: 4, mid: true, cls: 'cats', render: (i) => `<span>${esc(l[i].t)}</span><small>${l[i].n}</small>`, cls2: (i) => (l[i].id === P.genre ? 'sel' : ''), onPick: () => listKey('enter') });
    body.appendChild(list.g.el); list.g.set(l.length, Math.max(0, l.findIndex((c) => c.id === P.genre)));
  }
  list.g.setActive(true);
}
export function channelRow(c) {
  const { cur, next } = epg.at(c.id); const t = now(); const pc = cur ? ((t - cur.s) / (cur.e - cur.s)) * 100 : 0;
  return `<em>${chNum(c)}</em><div class="lg">${logo(c)}</div><div class="tx"><strong>${esc(c.n)}${favs.has('itv', c.id) ? ico('staron', 'fav') : ''}</strong><p>${cur ? esc(cur.t) : next ? hm(next.s) + ' ' + esc(next.t) : ''}</p>${cur ? `<div class="bar"><i style="width:${pc}%"></i></div>` : ''}</div>`;
}
function closeList() { if (list) { list = null; root().classList.remove('listing'); const b = $('.p-list', root()); if (b) b.innerHTML = ''; } }
function listKey(k) {
  const x = list.l[list.g.i];
  if (k === 'up' || k === 'down') list.g.move(k); else if (k === 'chup') list.g.page(-1); else if (k === 'chdown') list.g.page(1);
  else if (k === 'enter') { if (list.level === 'cat') { P.genre = x.id; list.level = 'ch'; fillList(); } else if (x) { if (x.id === P.ch.id) { closeList(); osd(); } else { playLive(x); root().classList.remove('osd'); list.g.refresh(); } } }
  else if (k === 'left') { if (list.level === 'ch') { list.level = 'cat'; fillList(); } } else if (k === 'right') { if (list.level === 'cat') { P.genre = x.id; list.level = 'ch'; fillList(); } else closeList(); } else if (k === 'hold' && list.level === 'ch' && x) channelMenu(x).then((r) => { if (r && list) fillList(); }); else if (k === 'back') closeList();
}

/* ---------- μενού ---------- */
// Το ίδιο μενού παντού όπου υπάρχει κανάλι: αγαπημένο, αφαίρεση, διόρθωση ώρας.
export async function channelMenu(c, o = {}) {
  const { cur } = epg.at(c.id); const sh = epg.getShift(c.id);
  const items = (o.before || []).concat([
    cur && { t: tx('Program details'), icon: 'info', v: 'info' }, cur && c.a && { t: tx('Watch the program from the start'), icon: 'replay', v: 'restart' },
    { t: favs.has('itv', c.id) ? tx('Remove from favorites') : tx('Add to favorites'), icon: favs.has('itv', c.id) ? 'staron' : 'star', v: 'fav' },
    { t: tx('Move in the list'), icon: 'move', v: 'move' }, { t: tx('Hide channel'), icon: 'eyeoff', v: 'hide', danger: true }, { t: tx('Hide the whole category'), sub: genreTitle(c.g), icon: 'eyeoff', v: 'hidecat', danger: true },
    { t: tx('Correct the guide time'), sub: shiftText(sh, tx('Time is correct')), icon: 'guide', v: 'shift' }]).filter(Boolean);
  const v = await menu({ title: c.n, items, side: true });
  if (v === 'info') { await programInfo(cur); return true; } if (v === 'restart') { playArchive(cur); return true; }
  if (v === 'fav') { toast(favs.toggle('itv', c) ? tx('Added to favorites') : tx('Removed from favorites'), { icon: 'star' }); return true; }
  if (v === 'move') { const g = o.genre || (P.mode === 'live' ? P.genre : c.g); if (P.full) leave(); app.go('tidy', { ch: c.id, g }); return false; }
  if (v === 'hide') { const playing = P.mode === 'live' && P.ch && P.ch.id === c.id; if (playing) { const l = visibleChannels(P.genre); if (l.length > 1) zap(1); else stop(); } hidden.set('itv', 'items', [{ id: c.id, t: c.n }], true); toast(tx('{name} is now under Hidden, in Organize.', { name: c.n }), { icon: 'eyeoff', ms: 4200 }); return true; }
  if (v === 'hidecat') { if (!genreTitle(c.g)) return false; const n = visibleChannels(c.g).length; if (!(await confirm(tx('Hide the category “{name}”?', { name: genreTitle(c.g) }), txn(n, '{n} channel will leave every list. You will find it in Organize, under Hidden.', '{n} channels will leave every list. You will find them in Organize, under Hidden.'), tx('Hide')))) return false; if (P.mode === 'live' && P.ch && P.ch.g === c.g) stop(); hidden.set('itv', 'cats', [{ id: c.g, t: genreTitle(c.g) }], true); if (P.genre === c.g) P.genre = '*'; return true; }
  if (v === 'shift') { const opts = [-4, -3, -2, -1, 0, 1, 2, 3, 4]; const r = await menu({ title: tx('Guide time'), sub: tx('If programs on {name} appear earlier or later than they should, move them.', { name: c.n }), items: opts.map((x) => ({ t: shiftText(x, tx('Time is correct')), v: x, on: x === sh })) }); if (r !== null) epg.setShift(c.id, r); return true; }
  return false;
}
export const PIC = { auto: txk('Automatic, as the stream says'), fit: txk('Whole picture, with black bars'), fill: txk('Fill the screen') };
export const shiftText = (x, none) => (x ? (x > 0 ? '+' : '−') + txn(Math.abs(x), '{n} hour', '{n} hours') : none);
// Η επιλογή γλώσσας και ανάλυσης κρατιέται για το κανάλι, και για όλα τα επεισόδια της σειράς.
const mine = () => (P.ch ? P.ch.id : P.it ? 'v' + P.it.type + P.it.id : 'x');
async function pickAudio() {
  const ses = sid;
  const a = be.tracks().audio; if (a.length < 2) { toast(a.length ? tx('The stream has only one audio track: {name}', { name: trackName(a[0], 0, tx('Audio')) }) : tx('The stream does not say which audio tracks it has.')); return; }
  const r = await menu({ title: tx('Audio language'), side: true, items: trackItems(a, tx('Audio')).map((x, i) => ({ ...x, on: a[i].on })) }); if (r === null || ses !== sid) return; const t = a.find((x) => x.i === r);
  if (be.select('audio', r)) { learn(mine(), { al: langCode(t.lang) || undefined }); fmt = { ...fmt, ac: t.note, ch: t.ch }; toast(tx('Audio: {name}', { name: trackName(t, a.indexOf(t), tx('Audio')) }), { icon: 'check' }); } else toast(tx('The TV did not accept this audio track.'));
}
async function pickSubs() {
  const ses = sid;
  const x = be.tracks().text; if (!x.length) { toast(tx('This stream has no subtitles.')); return; }
  const r = await menu({ title: tx('Subtitles'), side: true, items: [{ t: tx('No subtitles'), v: 'off', on: !subOn }].concat(trackItems(x, tx('Subtitles')).map((y) => ({ ...y, on: subOn === y.v })), { t: tx('Size'), sub: tx(SIZE[settings.subSize]), icon: 'subs', v: 'size' }) });
  if (r === null || ses !== sid) return; if (r === 'size') { const k = Object.keys(SIZE); const z = await menu({ title: tx('Subtitle size'), side: true, items: k.map((v) => ({ t: tx(SIZE[v]), v, on: v === settings.subSize })) }); if (z) { settings.subSize = z; subSize(); } return; }
  be.select('text', r === 'off' ? null : r); subOn = r === 'off' ? null : r; $('#subs').textContent = ''; const t = x.find((y) => y.i === r); learn(mine(), { sl: r === 'off' ? 'off' : langCode(t.lang) || undefined }); toast(r === 'off' ? tx('Subtitles off') : tx('Subtitles: {name}', { name: trackName(t, x.indexOf(t), tx('Subtitles')) }), { icon: 'check' });
}
export const SIZE = { s: txk('Small'), m: txk('Medium'), l: txk('Large') };
export function subSize() { $('#subs').className = settings.subSize; }
async function pickQuality() {
  const live = P.mode === 'live'; const me = sid; const now_ = quality(fmt); root().classList.add('buffering');
  const [lv, vs] = await Promise.all([be.rates().length > 1 ? streamLevels(masterUrl || lastUrl, { 'User-Agent': lastUa || navigator.userAgent }) : { list: [] }, live ? channelVersions(P.ch) : P.it ? titleVersions(P.it) : []]); root().classList.remove('buffering'); if (me !== sid) return;
  const items = []; const want = know(mine()).q || 0;
  if (lv.list.length > 1) { items.push({ t: tx('Automatic, the best'), sub: now_ && !want ? tx('Now {name}', { name: now_ }) : '', v: ['q', 0], on: !want }); lv.list.forEach((v) => items.push({ t: level(v), sub: v.h && v.bw ? nf(Math.round(v.bw / 1e5) / 10) + ' Mbps' : '', v: ['q', v.h || v.bw], on: want === (v.h || v.bw) })); }
  const self = live ? P.ch : P.it; vs.forEach((x) => items.push({ t: label(x.n || x.t).t, sub: x.n || x.t, icon: live ? 'live' : 'movie', v: ['x', x], on: x.id === self.id && lv.list.length < 2 }));
  if (items.length < 2) { toast(now_ ? tx('There is only one resolution, {name}. The provider offers no other.', { name: now_ }) : tx('There is only one resolution. The provider offers no other.'), { ms: 4500 }); return; }
  const r = await menu({ title: tx('Resolution'), side: true, items }); if (!r || me !== sid) return; const pos = live ? 0 : be.pos;
  if (r[0] === 'q') { learn(mine(), { q: r[1] || undefined }); again_(pos); return; } const x = r[1]; if (x.id === self.id) return;
  if (live) { const g = P.genre; playLive(x, { genre: g }); return; } if (!P.ep) { playVod(x, { start: pos }); return; }
  try { const ss = await lib.source.seasons(x); const s = ss.find((y) => y.s === P.season.s); const eps = s && (await lib.source.episodes(s)); if (me !== sid) return; const e = eps && eps.find((y) => y.n === P.ep.n); if (e) playVod(x, { ep: e, season: s, seasons: ss, start: pos }); else toast(tx('This version does not have the same episode.')); } catch (e) { toast(explain(e)); }
}
// Ξανανοίγει την ίδια ροή με τις νέες επιλογές, από το ίδιο σημείο.
function again_(pos) { seq++; clearTimeout(retryT); clearTimeout(stableT); if (be.state !== 'idle') { be.stop(); lastStop = Date.now(); } fmt = null; root().classList.add('buffering'); if (P.mode === 'live') tune(); else startVod(pos); }
async function options() {
  const live = P.mode === 'live'; const ses = sid; const n = nextEp(); const tr = be ? be.tracks() : { audio: [], text: [] }; const a = tr.audio.find((t) => t.on) || tr.audio[0]; const s = tr.text.find((t) => t.i === subOn); const asp = (live && know(P.ch.id).asp) || settings.aspect;
  const items = [n && { t: tx('Next episode'), sub: n.ep.t, icon: 'next', v: 'next' },
    { t: tx('Audio language'), sub: a ? trackName(a, tr.audio.indexOf(a), tx('Audio')) + (tr.audio.length > 1 ? ', ' + tx('{n} available', { n: tr.audio.length }) : '') : tx('As the stream provides it'), icon: 'sound', v: 'audio' },
    { t: tx('Subtitles'), sub: !tr.text.length ? tx('None here') : s ? trackName(s, tr.text.indexOf(s), tx('Subtitles')) : tx('Off, {n} available', { n: tr.text.length }), icon: 'subs', v: 'text' },
    { t: tx('Resolution'), sub: facts().slice(0, 2).join(', ') || tx('Whatever the provider gives'), icon: 'settings', v: 'quality' }, { t: tx('Picture'), sub: tx(PIC[asp]), icon: 'live', v: 'aspect' },
    !live && { t: tx('From the start'), icon: 'replay', v: 'zero' }, live && { t: tx('Guide for all channels'), icon: 'guide', v: 'guide' }, live && { t: tx('Channel options'), sub: tx('Favorite, order, hide'), icon: 'star', v: 'chan' }].filter(Boolean);
  const v = await menu({ title: live ? P.ch.n : P.it ? P.it.t : P.prog.t, side: true, items }); if (ses !== sid) return;
  if (v === 'chan') channelMenu(P.ch); else if (v === 'next') playVod(P.it, { ...n, seasons: P.seasons }); else if (v === 'zero') { startPos = 0; await be.seek(0); osd(); } else if (v === 'guide') { full(false); app.go('guide', { ch: P.ch.id }); }
  else if (v === 'audio') pickAudio(); else if (v === 'text') pickSubs(); else if (v === 'quality') pickQuality();
  else if (v === 'aspect') { const r = await menu({ title: tx('Picture'), side: true, sub: live ? tx('Applies to this channel only.') : '', items: Object.keys(PIC).map((x) => ({ t: tx(PIC[x]), v: x, on: asp === x })) }); if (r && ses === sid) { if (live) learn(P.ch.id, { asp: r }); else settings.aspect = r; be.aspect(r); } }
}
function digit(d) { digits = (digits + d).slice(-5); $('.p-num', root()).textContent = digits; clearTimeout(digT); digT = setTimeout(() => { const c = byNumber(+digits); const t = digits; digits = ''; const e = $('.p-num', root()); if (e) e.textContent = ''; if (c) { if (!visibleChannels(P.genre).includes(c)) P.genre = '*'; playLive(c); } else toast(tx('There is no channel {n}', { n: t })); }, 1500); }

export function playKey(k) {
  if (list) return listKey(k);
  if (err && (k === 'enter' || k === 'play' || k === 'playpause')) return retry();
  if (k === 'back' || k === 'stop') { return leave(); }
  if (P.mode === 'live') {
    if (k === 'up' || k === 'chup') return zap(k === 'up' ? -1 : 1); if (k === 'down' || k === 'chdown') return zap(k === 'down' ? 1 : -1);
    if (k === 'enter' || k === 'left' || k === 'list') return openList(); if (k === 'right') return options(); if (k === 'hold') return channelMenu(P.ch);
    if (k === 'info') return root().classList.contains('osd') ? (epg.at(P.ch.id).cur ? programInfo(epg.at(P.ch.id).cur) : 0) : osd(8000); if (k === 'guide') { full(false); return app.go('guide', { ch: P.ch.id }); }
    if (k === 'prev' && prevCh) return playLive(prevCh); if (/^d\d$/.test(k)) return digit(k[1]); if (k === 'playpause' || k === 'play' || k === 'pause') return osd(); return undefined;
  }
  if (k === 'enter' || k === 'playpause') { if (P.state === 'paused') be.play(); else be.pause(); return osd(); } if (k === 'play') { be.play(); return osd(); } if (k === 'pause') { be.pause(); return osd(); }
  if (k === 'left' || k === 'rw') return seekBy(-1); if (k === 'right' || k === 'ff') return seekBy(1); if (k === 'down' || k === 'hold' || k === 'up') return options(); if (k === 'info') return osd(8000); return undefined;
}
setInterval(() => { if (P.mode === 'live' && P.full && root().classList.contains('osd')) paint(); }, 20000);
