// Μενού για ταινία ή σειρά: αγαπημένο, αφαίρεση, αφαίρεση κατηγορίας.
import { favs, hidden, lib, progress } from '../library.js';
import { menu, toast, confirm } from './modal.js';
import { tx } from '../i18n.js';
export const kind = (it) => (it.ser ? 'series' : 'vod');
export async function itemMenu(it, o = {}) {
  const t = kind(it); const fav = favs.has(t, it.id); const cat = it.cat && [].concat(lib.cats[t] || [], lib.cats.vod || []).find((c) => c.id === it.cat);
  const v = await menu({ title: it.t, side: true, items: [{ t: fav ? tx('Remove from favorites') : tx('Add to favorites'), icon: fav ? 'staron' : 'star', v: 'fav' }, o.cont && { t: tx('Remove from “Continue watching”'), icon: 'replay', v: 'cont' }, { t: it.ser ? tx('Hide series') : tx('Hide movie'), icon: 'eyeoff', v: 'hide', danger: true }, cat && { t: tx('Hide the whole category'), sub: cat.t, icon: 'eyeoff', v: 'cat', danger: true }].filter(Boolean) });
  if (v === 'fav') { toast(favs.toggle(t, it) ? tx('Added to favorites') : tx('Removed from favorites'), { icon: 'star' }); return 'fav'; } if (v === 'cont') { progress.drop(o.cont); return 'cont'; }
  if (v === 'hide') { hidden.set(t, 'items', [{ id: it.id, t: it.t }], true); toast(tx('{name} is now under Hidden, in Organize.', { name: it.t }), { icon: 'eyeoff', ms: 4200 }); return 'hide'; }
  if (v === 'cat' && (await confirm(tx('Hide the category “{name}”?', { name: cat.t }), tx('It will not appear anywhere. You will find it in Organize, under Hidden.'), tx('Hide')))) { hidden.set(t, 'cats', [{ id: cat.id, t: cat.t }], true); return 'hide'; } return null;
}
