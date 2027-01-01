// Μενού για ταινία ή σειρά: αγαπημένο, αφαίρεση, αφαίρεση κατηγορίας.
import { favs, hidden, lib, progress } from '../library.js';
import { menu, toast, confirm } from './modal.js';
export const kind = (it) => (it.ser ? 'series' : 'vod');
export async function itemMenu(it, o = {}) {
  const t = kind(it); const fav = favs.has(t, it.id); const cat = it.cat && [].concat(lib.cats[t] || [], lib.cats.vod || []).find((c) => c.id === it.cat); const what = it.ser ? 'σειράς' : 'ταινίας';
  const v = await menu({ title: it.t, side: true, items: [{ t: fav ? 'Βγάλ’ την από τα αγαπημένα' : 'Βάλ’ την στα αγαπημένα', icon: fav ? 'staron' : 'star', v: 'fav' }, o.cont && { t: 'Βγάλ’ την από το «Συνέχισε να βλέπεις»', icon: 'replay', v: 'cont' }, { t: 'Απενεργοποίηση ' + what, icon: 'eyeoff', v: 'hide', danger: true }, cat && { t: 'Απενεργοποίηση όλης της κατηγορίας', sub: cat.t, icon: 'eyeoff', v: 'cat', danger: true }].filter(Boolean) });
  if (v === 'fav') { toast(favs.toggle(t, it) ? 'Μπήκε στα αγαπημένα' : 'Βγήκε από τα αγαπημένα', { icon: 'star' }); return 'fav'; } if (v === 'cont') { progress.drop(o.cont); return 'cont'; }
  if (v === 'hide') { hidden.set(t, 'items', [{ id: it.id, t: it.t }], true); toast(it.t + ': πήγε στα Απενεργοποιημένα, στην Τακτοποίηση.', { icon: 'eyeoff', ms: 4200 }); return 'hide'; }
  if (v === 'cat' && (await confirm('Απενεργοποίηση της κατηγορίας «' + cat.t + '»;', 'Δεν θα εμφανίζεται πουθενά. Θα τη βρεις στην Τακτοποίηση, στα Απενεργοποιημένα.', 'Απενεργοποίηση'))) { hidden.set(t, 'cats', [{ id: cat.id, t: cat.t }], true); return 'hide'; } return null;
}
