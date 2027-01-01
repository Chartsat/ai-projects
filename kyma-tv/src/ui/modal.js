// Παράθυρα, μενού, εισαγωγή κειμένου και μικρά μηνύματα.
import { esc, h, ico, $, $$ } from '../util.js';
import { tx } from '../i18n.js';
const stack = [];
export const modalOpen = () => stack.length > 0;
export function modalKey(k) { const m = stack[stack.length - 1]; if (!m) return false; m.key(k); return true; }
function open(el, api) {
  $('#modal').appendChild(el); requestAnimationFrame(() => el.classList.add('in')); const m = { el, ...api };
  m.close = (v) => { const i = stack.indexOf(m); if (i < 0) return; stack.splice(i, 1); el.classList.remove('in'); setTimeout(() => el.remove(), 160); m.done(v); };
  stack.push(m); return m;
}
// Μενού επιλογών. items: [{ t, sub, icon, v, on, danger }]
export function menu({ title, sub, items, side, at = 0 }) {
  return new Promise((done) => {
    const el = h(`<div class="veil ${side ? 'side' : ''}"><div class="sheet" role="dialog">${title ? `<h2>${esc(title)}</h2>` : ''}${sub ? `<p>${esc(sub)}</p>` : ''}<div class="opts"><div class="opts-in">${items.map((i, n) => `<div class="opt ${i.danger ? 'danger' : ''} ${i.on ? 'sel' : ''}" data-n="${n}">${i.icon ? ico(i.icon) : ''}<span>${esc(i.t)}${i.sub ? `<small>${esc(i.sub)}</small>` : ''}</span>${i.on ? ico('check', 'tick') : ''}</div>`).join('')}</div></div></div></div>`);
    const sel = items.findIndex((i) => i.on); let n = sel >= 0 ? sel : at;
    const os = $$('.opt', el); const inn = $('.opts-in', el); const box = $('.opts', el);
    const mark = () => { os.forEach((o, i) => o.classList.toggle('foc', i === n)); const o = os[n]; if (!o) return; const max = Math.max(0, inn.scrollHeight - box.clientHeight); const y = Math.max(0, Math.min(max, o.offsetTop - box.clientHeight / 2 + o.offsetHeight / 2)); inn.style.transform = `translateY(${-y}px)`; };
    const m = open(el, { done, key(k) { if (k === 'up') { n = (n - 1 + items.length) % items.length; mark(); } else if (k === 'down') { n = (n + 1) % items.length; mark(); } else if (k === 'enter') m.close(items[n].v === undefined ? n : items[n].v); else if (k === 'back' || (side && k === 'left')) m.close(null); } });
    os.forEach((o, i) => o.addEventListener('click', () => { n = i; m.close(items[n].v === undefined ? n : items[n].v); }));
    mark();
  });
}
export const confirm = (title, sub, yes, no) => menu({ title, sub, items: [{ t: yes, v: true }, { t: no || tx('Cancel'), v: false }] }).then((v) => v === true);
export function input({ title, sub, value = '', type = 'text', hint = '', ok }) {
  return new Promise((done) => {
    const el = h(`<div class="veil"><div class="sheet wide" role="dialog"><h2>${esc(title)}</h2>${sub ? `<p>${esc(sub)}</p>` : ''}<input type="${type}" value="${esc(value)}" placeholder="${esc(hint)}" autocomplete="off" spellcheck="false"><div class="row"><div class="btn" data-b="1">${ok || tx('Save')}</div><div class="btn" data-b="0">${tx('Cancel')}</div></div></div></div>`);
    const f = $('input', el); const bs = $$('.btn', el); let at = 0; // 0 πεδίο, 1-2 κουμπιά
    const mark = () => { bs.forEach((b, i) => b.classList.toggle('foc', at === i + 1)); f.classList.toggle('foc', at === 0); if (at === 0) { f.focus(); const v = f.value; f.value = ''; f.value = v; } else f.blur(); };
    const m = open(el, { done, key(k) {
      if (k === 'ime-done') { at = 1; mark(); } else if (k === 'ime-cancel') { if (at === 0 && document.activeElement === f) { at = 2; mark(); } else m.close(null); } else if (k === 'down') { if (at === 0) { at = 1; mark(); } } else if (k === 'up') { at = 0; mark(); } else if (k === 'right' && at === 1) { at = 2; mark(); } else if (k === 'left' && at === 2) { at = 1; mark(); } else if (k === 'enter') { if (at === 0) mark(); else m.close(at === 1 ? f.value.trim() : null); } else if (k === 'back') m.close(null);
    } });
    bs.forEach((b, i) => b.addEventListener('click', () => m.close(i === 0 ? f.value.trim() : null)));
    setTimeout(mark, 60);
  });
}
// Ελεύθερο παράθυρο με δικά του πλήκτρα (π.χ. πληροφορίες εκπομπής).
export function panel(html, keyFn) { return new Promise((done) => { const el = h(`<div class="veil">${html}</div>`); const m = open(el, { done, key: (k) => keyFn(k, m) }); m.ready = true; setTimeout(() => keyFn('init', m), 0); }); }
export function toast(t, { icon = 'info', ms = 3200, one = false } = {}) { if (one) $$('#toasts .one').forEach((x) => x.remove()); const el = h(`<div class="toast ${one ? 'one' : ''}">${ico(icon)}<span>${esc(t)}</span></div>`); $('#toasts').appendChild(el); requestAnimationFrame(() => el.classList.add('in')); setTimeout(() => { el.classList.remove('in'); setTimeout(() => el.remove(), 250); }, ms); }
export function closeAll() { stack.slice().forEach((m) => m.close(null)); }
