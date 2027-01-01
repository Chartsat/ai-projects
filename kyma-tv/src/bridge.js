// Εντοπίζει και ξεκινά την υπηρεσία της εφαρμογής μέσα στην τηλεόραση.
import { isTizen, sleep } from './util.js';
const PORT = 18477; const PROTO = 1;
export const info = { base: null, node: null, started: false, error: null, tizen: null, model: null, firmware: null, ip: null };
let starting = null;

export function readTv() {
  if (!isTizen) return;
  try { info.tizen = tizen.systeminfo.getCapability('http://tizen.org/feature/platform.version'); } catch (e) { /* άγνωστο */ }
  try { info.model = webapis.productinfo.getRealModel(); } catch (e) { try { info.model = webapis.productinfo.getModel(); } catch (e2) { /* άγνωστο */ } }
  try { info.firmware = webapis.productinfo.getFirmware(); } catch (e) { /* άγνωστο */ }
  try { info.ip = webapis.network.getIp(); } catch (e) { /* άγνωστο */ }
}
function post(base, path, body, timeout, method = 'POST') {
  return new Promise((res, rej) => {
    const x = new XMLHttpRequest();
    x.open(method, base + path, true);
    x.timeout = timeout || 30000;
    x.onload = () => { try { res(JSON.parse(x.responseText)); } catch (e) { rej(new Error('bad-reply')); } };
    x.onerror = () => rej(new Error('unreachable')); x.ontimeout = () => rej(new Error('service-timeout'));
    x.send(body ? JSON.stringify(body) : null);
  });
}
function bases() {
  const b = ['http://127.0.0.1:' + PORT];
  if (info.ip && info.ip !== '127.0.0.1') b.push('http://' + info.ip + ':' + PORT);
  if (info.base) { b.unshift(info.base); }
  return b.filter((x, i) => b.indexOf(x) === i);
}
async function ping() {
  const r = await Promise.all(bases().map((b) => post(b, '/ping', null, 2500, 'GET').then((p) => (p.app === 'kyma' ? { b, p } : null), () => null)));
  return r.find(Boolean) || null;
}
// Από το Tizen 9 μια υπηρεσία ιστού ξεκινά από το module wrt:service, παλιότερα με app control.
function wrtService() {
  if (parseInt(info.tizen, 10) < 9) return Promise.resolve(null);
  return new Promise((res) => {
    window.kymaService = res; setTimeout(res, 3000, null);
    const s = document.createElement('script'); s.type = 'module'; s.onerror = () => res(null);
    s.textContent = "import { Service } from 'wrt:service'; kymaService(Service);"; document.body.appendChild(s);
  });
}
async function launch() {
  const id = tizen.application.getCurrentApplication().appInfo.packageId + '.service';
  const Svc = await wrtService();
  if (Svc) { try { await Promise.race([Promise.resolve(new Svc(id).start()), sleep(4000)]); return; } catch (e) { info.error = 'wrt:service: ' + (e && e.message || e); } }
  await new Promise((res) => {
    const plain = () => { try { tizen.application.launch(id, res, (e) => { info.error = 'launch: ' + e.message; res(); }); } catch (e) { info.error = 'launch: ' + e.message; res(); } };
    try { tizen.application.launchAppControl(new tizen.ApplicationControl('http://tizen.org/appcontrol/operation/service'), id, res, plain); } catch (e) { plain(); }
    setTimeout(res, 5000);
  });
}
export function ensureService(force) {
  if (info.base && !force) return Promise.resolve(true);
  if (starting) return starting;
  starting = (async () => {
    let hit = await ping();
    if (hit && hit.p.proto !== PROTO) { await post(hit.b, '/quit', {}, 2000).catch(() => {}); await sleep(900); hit = await ping(); }
    if (!hit && isTizen) {
      const t0 = Date.now(); let n = 0;
      await launch();
      while (!hit && Date.now() - t0 < 30000) { hit = await ping(); if (!hit) { await sleep(400); if (++n === 24) await launch(); } }
    }
    info.base = hit ? hit.b : null; info.node = hit ? hit.p.node : null; info.started = !!hit;
    if (hit) info.error = null; else if (!info.error) info.error = 'Η υπηρεσία δεν απάντησε';
    return !!hit;
  })();
  starting.then(() => { starting = null; }, () => { starting = null; });
  return starting;
}
export async function callService(path, body, timeout) {
  if (!(await ensureService())) { const e = new Error(info.error || 'service'); e.kind = 'service'; throw e; }
  let r;
  try { r = await post(info.base, path, body, timeout); } catch (e) {
    // Η τηλεόραση μπορεί να έκλεισε την υπηρεσία στην αναμονή: ξεκινά ξανά, μία φορά.
    if (e.message !== 'unreachable' || !(await ensureService(true))) { const x = new Error(e.message); x.kind = e.message === 'service-timeout' ? 'timeout' : 'service'; throw x; }
    r = await post(info.base, path, body, timeout);
  }
  if (r.error) { const e = new Error(r.message || r.error); e.kind = r.error; throw e; }
  return r;
}
export const serviceLog = () => callService('/log', {}, 4000).catch(() => []);
