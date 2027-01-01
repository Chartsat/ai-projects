// Μόνιμη αποθήκευση πάνω στην τηλεόραση (IndexedDB), με αντίγραφο στη μνήμη.
import { debounce } from './util.js';
const DB = 'kyma'; const mem = {}; let db = null;
function openDb() {
  return new Promise((res) => {
    try {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore('kv');
      r.onsuccess = () => res(r.result); r.onerror = () => res(null); r.onblocked = () => res(null);
    } catch (e) { res(null); }
    setTimeout(() => res(null), 4000);
  });
}
export async function initStore() {
  db = await openDb();
  for (const k of ['conf', 'draft', 'last', 'settings', 'hidden', 'favs', 'progress', 'recent', 'reminders', 'shift', 'tune', 'searches', 'order', 'seen', 'shelf']) mem[k] = await get(k);
}
export function get(k) {
  return new Promise((res) => {
    if (!db) { try { return res(JSON.parse(localStorage.getItem('kyma.' + k))); } catch (e) { return res(null); } }
    try { const r = db.transaction('kv').objectStore('kv').get(k); r.onsuccess = () => res(r.result === undefined ? null : r.result); r.onerror = () => res(null); } catch (e) { res(null); }
  });
}
export function put(k, v) {
  return new Promise((res) => {
    if (!db) { try { localStorage.setItem('kyma.' + k, JSON.stringify(v)); } catch (e) { /* γεμάτο */ } return res(); }
    try { const t = db.transaction('kv', 'readwrite'); if (v === null) t.objectStore('kv').delete(k); else t.objectStore('kv').put(v, k); t.oncomplete = () => res(true); t.onerror = t.onabort = () => res(false); } catch (e) { res(false); }
  });
}
const saves = {};
export const S = {
  get(k, d) { return mem[k] == null ? d : mem[k]; },
  set(k, v) { mem[k] = v; (saves[k] = saves[k] || debounce(() => put(k, mem[k]), 250))(); },
  async flush() { await Promise.all(Object.keys(saves).map((k) => put(k, mem[k]))); },
};
const DEF = { accent: 'fuchsia', adult: false, shift: 0, xmltv: '', epgFirst: 'provider', epgEvery: 24, ua: 'tv', format: 'auto', buffer: 'auto', aspect: 'auto', audioLang: 'auto', subLang: 'auto', lang: 'auto', hours: 'auto', subSize: 'm', maxH: 0, renum: false, insecure: true, autoplay: true, clock: true, resumeLive: false };
export const settings = new Proxy({}, {
  get(_, k) { const s = S.get('settings', {}); return k in s ? s[k] : DEF[k]; },
  set(_, k, v) { S.set('settings', { ...S.get('settings', {}), [k]: v }); return true; },
});
