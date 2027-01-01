// Παράθυρο εκπομπής: τι είναι, πότε παίζει, και τι μπορείς να κάνεις μ’ αυτήν.
import { esc, hm, now, dayName, mins, $$, ico } from '../util.js';
import { panel, toast } from './modal.js';
import { reminders } from '../epg.js';
import { lib } from '../library.js';
import { playLive, playArchive, logo } from '../play.js';
import { tx, span } from '../i18n.js';
export function canReplay(p) { const c = lib.byId.get(p.ch); return !!(c && c.a && p.s < now() && p.s > now() - Math.max(24, c.a) * 3600); }
export async function programInfo(p, { genre } = {}) {
  const c = lib.byId.get(p.ch); const t = now(); const live = p.s <= t && p.e > t; const acts = [];
  if (live) acts.push(['live', tx('Watch now'), 'play']); if (canReplay(p)) acts.push(['replay', live ? tx('From the start') : tx('Watch the program'), 'replay']); if (p.s > t) acts.push(['bell', reminders.has(p) ? tx('Cancel reminder') : tx('Remind me'), 'bell'], ['chan', tx('Open the channel'), 'live']); if (!live && p.s < t && !canReplay(p)) acts.push(['chan', tx('Open the channel'), 'live']);
  let n = 0;
  const html = `<div class="sheet prog" role="dialog"><div class="ph"><div class="lg">${logo(c, 1)}</div><span>${esc(c.n)}</span></div><h2>${esc(p.t)}</h2><p class="when">${dayName(p.s)}, ${span(p)} <i>${mins((p.e - p.s) / 60)}</i></p><p class="desc">${esc(p.d || tx('There is no description for this program.'))}</p><div class="row">${acts.map((a) => `<div class="btn">${ico(a[2])}${a[1]}</div>`).join('')}</div></div>`;
  const r = await panel(html, (k, m) => { const bs = $$('.btn', m.el); if (k === 'left') n = Math.max(0, n - 1); else if (k === 'right') n = Math.min(acts.length - 1, n + 1); else if (k === 'enter') return m.close(acts[n][0]); else if (k === 'back') return m.close(null); else if (k === 'init') bs.forEach((b, i) => b.addEventListener('click', () => m.close(acts[i][0]))); bs.forEach((b, i) => b.classList.toggle('foc', i === n)); return undefined; });
  if (r === 'live' || r === 'chan') playLive(c, { genre }); else if (r === 'replay') playArchive(p); else if (r === 'bell') toast(reminders.toggle(p) ? tx('You will be reminded at {time}, while Kyma TV is open', { time: hm(p.s) }) : tx('Reminder canceled'), { icon: 'bell' });
  return r;
}
