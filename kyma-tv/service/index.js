'use strict';
/* Kyma TV: η υπηρεσία που τρέχει μέσα στην τηλεόραση.
 * Μια εφαρμογή ιστού στο Tizen δεν μπορεί να στείλει τις κεφαλίδες Cookie και User-Agent που
 * ζητάει ένα Stalker portal. Τις στέλνει αυτή η υπηρεσία, μόνο για λογαριασμό της ίδιας της
 * τηλεόρασης: αιτήματα από άλλη συσκευή του δικτύου απορρίπτονται.
 */
import http from 'http';
import https from 'https';
import zlib from 'zlib';
import crypto from 'crypto';
import { StringDecoder } from 'string_decoder';
import { nameKeys } from '../src/shared/match.js';
import { slimChannels, slimEpg, limitEpg } from '../src/shared/slim.js';
import { xc, forget } from '../src/shared/xc.js';
import { variants } from '../src/shared/hls.js';

const PORT = Number((typeof process !== 'undefined' && process.env && process.env.KYMA_PORT) || 18477);
const DEV = !!(typeof process !== 'undefined' && process.env && process.env.KYMA_DEV);
const PROTO = 1;
const MAG_UA = 'Mozilla/5.0 (QtEmbedded; U; Linux; C) AppleWebKit/533.3 (KHTML, like Gecko) MAG200 stbapp ver: 4 rev: 2721 Mobile Safari/533.3';
const agents = {
  'http:': new http.Agent({ keepAlive: true, maxSockets: 6 }),
  'https:': new https.Agent({ keepAlive: true, maxSockets: 6 }),
};
const logs = [];
function log(line) { logs.push(new Date().toISOString().slice(11, 19) + ' ' + line); if (logs.length > 80) logs.shift(); }

function fail(code, message, extra) { const e = new Error(message); e.kind = code; if (extra) Object.assign(e, extra); return e; }

/* ---------- εξερχόμενα αιτήματα ---------- */
function open(url, opt, hops) {
  return new Promise((resolve, reject) => {
    let u;
    try { u = new URL(url); } catch (e) { return reject(fail('bad-url', 'bad url')); }
    const mod = u.protocol === 'https:' ? https : u.protocol === 'http:' ? http : null;
    if (!mod) return reject(fail('bad-url', 'unsupported scheme'));
    const headers = Object.assign({}, opt.headers);
    if (u.username) headers.Authorization = headers.Authorization || 'Basic ' + Buffer.from(decodeURIComponent(u.username) + ':' + decodeURIComponent(u.password)).toString('base64');
    const req = mod.request({
      method: 'GET', hostname: u.hostname.replace(/^\[|\]$/g, ''), port: u.port || undefined, path: u.pathname + u.search,
      headers, agent: opt.fresh ? false : agents[u.protocol], rejectUnauthorized: !opt.insecure, insecureHTTPParser: true,
    });
    let settled = false;
    const timer = setTimeout(() => { req.destroy(fail('timeout', 'timeout')); }, opt.timeout || 20000);
    req.on('error', (e) => { if (settled) return; settled = true; clearTimeout(timer); reject(e.kind ? e : fail(/CERT|SELF_SIGNED|UNABLE_TO_VERIFY|ALTNAME/i.test(String(e.code) + e.message) ? 'tls' : 'network', e.code || e.message)); });
    req.on('response', (res) => {
      if (settled) { res.destroy(); return; }
      settled = true;
      const loc = res.headers.location;
      if (loc && res.statusCode >= 300 && res.statusCode < 400) {
        clearTimeout(timer);
        res.resume();
        if (hops >= 6) return reject(fail('network', 'too many redirects'));
        let next;
        try { next = new URL(loc, u); } catch (e) { return reject(fail('bad-url', 'bad redirect')); }
        const o = Object.assign({}, opt);
        if (next.hostname !== u.hostname) {
          // Τα στοιχεία του portal δεν ακολουθούν μια ανακατεύθυνση σε άλλον διακομιστή.
          o.headers = Object.assign({}, opt.headers);
          delete o.headers.Cookie; delete o.headers.Authorization; delete o.headers.SN;
        }
        return resolve(open(next.href, o, hops + 1));
      }
      res.on('close', () => clearTimeout(timer));
      res.on('end', () => clearTimeout(timer));
      resolve({ res, req, url: u.href, stop: () => { clearTimeout(timer); req.destroy(); } });
    });
    req.end();
  });
}

function decoded(res) {
  const enc = String(res.headers['content-encoding'] || '').toLowerCase();
  if (enc === 'gzip' || enc === 'x-gzip' || enc === 'deflate') return res.pipe(zlib.createUnzip());
  if (enc === 'br' && zlib.createBrotliDecompress) return res.pipe(zlib.createBrotliDecompress());
  return res;
}

async function text(url, opt) {
  const r = await open(url, opt, 0);
  return new Promise((resolve, reject) => {
    const s = decoded(r.res);
    const parts = [];
    let size = 0;
    const bad = (e) => { r.stop(); reject(e.kind ? e : fail('network', e.code || e.message)); };
    s.on('data', (c) => { size += c.length; if (size > 160e6) return bad(fail('too-big', 'response too big')); parts.push(c); });
    s.on('end', () => resolve({ status: r.res.statusCode, url: r.url, text: Buffer.concat(parts).toString('utf8').replace(/^\uFEFF/, '') }));
    s.on('error', bad);
    r.res.on('error', bad);
    r.res.on('aborted', () => bad(fail('network', 'connection cut')));
  });
}

/* ---------- Stalker ---------- */
// Το cmd φτάνει στο portal όπως το είχε στείλει το ίδιο: ό,τι έχει ήδη %XX δεν κωδικοποιείται ξανά.
function encCmd(v) { return String(v).replace(/[^A-Za-z0-9\-._~%/:?=,@$[\]!*'()]/g, encodeURIComponent); }

function portalUrl(endpoint, params) {
  const q = Object.keys(params).filter((k) => params[k] !== undefined && params[k] !== null)
    .map((k) => encodeURIComponent(k) + '=' + (k === 'cmd' ? encCmd(params[k]) : encodeURIComponent(params[k])));
  if (!('JsHttpRequest' in params)) q.push('JsHttpRequest=1-xml');
  return endpoint.split('?')[0] + '?' + q.join('&');
}

function magHeaders(b) {
  const h = {
    'User-Agent': b.ua || MAG_UA, 'X-User-Agent': 'Model: MAG250; Link: WiFi',
    Cookie: 'mac=' + encodeURIComponent(b.mac) + '; stb_lang=en; timezone=' + encodeURIComponent(b.tz || 'Europe/Athens'),
    Accept: '*/*', 'Accept-Encoding': 'gzip, deflate', Referer: b.endpoint.replace(/(server\/load|portal)\.php.*$/, '') + 'c/',
  };
  if (b.token) h.Authorization = 'Bearer ' + b.token;
  if (b.sn) h.SN = b.sn;
  return h;
}

async function portal(b) {
  const params = Object.assign({}, b.params);
  if (params.prehash === true) params.prehash = crypto.createHash('sha1').update(String(b.mac).toUpperCase()).digest('hex').toUpperCase();
  const r = await text(portalUrl(b.endpoint, params), { headers: magHeaders(b), timeout: b.timeout || 20000, insecure: b.insecure });
  const what = (params.type || '') + '/' + (params.action || '');
  let body = r.text.trim();
  const head = '{"status":' + r.status + ',"url":' + JSON.stringify(r.url.split('?')[0]) + ',';
  let data;
  try { data = JSON.parse(body); } catch (e) {
    const i = body.indexOf('{"js"');
    if (i > 0) { body = body.slice(i); try { data = JSON.parse(body); } catch (e2) { data = undefined; } }
  }
  log(what + ' ' + r.status + ' ' + r.text.length + 'b' + (data === undefined ? ' όχι JSON' : ''));
  if (data === undefined) return head + '"text":' + JSON.stringify(body.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').slice(0, 300)) + '}';
  if (b.slim === 'channels') return head + '"data":' + JSON.stringify({ js: slimChannels(data && data.js) }) + '}';
  if (b.slim === 'epg') return head + '"data":' + JSON.stringify({ js: b.split ? split(slimEpg(data && data.js, b.want) || {}, 250) : slimEpg(data && data.js, b.want) }) + '}';
  return head + '"data":' + body + '}';
}

// Το πρόγραμμα όλων των καναλιών δίνεται σε κομμάτια, για να μη κολλά η οθόνη όσο το διαβάζει.
let held = null;
function split(map, size) {
  const ids = Object.keys(map); if (ids.length <= size) return map; const list = [];
  for (let i = 0; i < ids.length; i += size) { const o = {}; ids.slice(i, i + size).forEach((id) => { o[id] = map[id]; }); list.push(JSON.stringify(o)); }
  held = { id: String(Date.now()), list }; return { parts: list.length, id: held.id };
}
async function part(b) { if (!held || held.id !== b.id || !held.list[b.i]) throw fail('gone', 'no such part'); const s = held.list[b.i]; held.list[b.i] = ''; if (b.i === held.list.length - 1) held = null; return s; }
async function free() { forget(); held = null; return '{}'; }

/* ---------- Xtream ---------- */
async function xtream(b) {
  const r = await xc(b, async (url, timeout) => {
    const t = await text(url, { headers: { 'User-Agent': b.ua || 'KymaTV', Accept: '*/*', 'Accept-Encoding': 'gzip, deflate' }, timeout: timeout || 20000, insecure: b.insecure });
    log('xtream ' + b.op + (b.kind ? ' ' + b.kind : '') + ' ' + t.status + ' ' + t.text.length + 'b');
    if (t.status === 401 || t.status === 403) throw fail('auth', 'HTTP ' + t.status);
    try { return JSON.parse(t.text); } catch (e) { throw fail(t.status >= 500 ? 'reply' : 'not-xtream', 'HTTP ' + t.status); }
  });
  return JSON.stringify({ r });
}

/* ---------- XMLTV ---------- */
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
function unxml(s) {
  return s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e) => {
    if (e[0] === '#') { const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return n ? String.fromCodePoint(n) : ''; }
    return ENT[e.toLowerCase()] || m;
  }).replace(/\s+/g, ' ').trim();
}
function xmlTime(s) {
  const m = /^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)?\s*([+-]\d{4})?/.exec(s || '');
  if (!m) return 0;
  const off = m[7] ? (m[7][0] === '-' ? -1 : 1) * (Number(m[7].slice(1, 3)) * 60 + Number(m[7].slice(3))) : 0;
  return Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0)) / 1000 - off * 60;
}
function attr(tag, name) { const m = new RegExp('\\b' + name + '\\s*=\\s*("([^"]*)"|\'([^\']*)\')').exec(tag); return m ? unxml(m[2] !== undefined ? m[2] : m[3]) : ''; }
function inner(x, name) { const m = new RegExp('<' + name + '(?:\\s[^>]*)?>([\\s\\S]*?)</' + name + '>').exec(x); return m ? unxml(m[1]) : ''; }

async function xmltv(b) {
  const byId = new Map(); const byName = new Map();
  for (const w of b.want || []) {
    if (w.x) { const k = w.x.toLowerCase(); byId.set(k, (byId.get(k) || []).concat(w.id)); }
    for (const n of w.n || []) byName.set(n, (byName.get(n) || []).concat(w.id));
  }
  const target = new Map(); // κανάλι XMLTV -> κανάλια του portal
  const claimed = new Set();
  const names = [];
  const out = {};
  let total = 0; let count = 0;
  function resolveChannel(id, display) {
    let hit = byId.get(id.toLowerCase());
    const first = hit; hit = undefined;
    for (const d of display.concat(id.replace(/\.[a-z]{2,3}$/i, ''))) { for (const k of nameKeys(d)) { if (byName.has(k)) { hit = byName.get(k); break; } } if (hit) break; }
    hit = (first || []).concat((hit || []).filter((h) => !claimed.has(h) && (first || []).indexOf(h) < 0));
    if (hit.length) { target.set(id, hit); hit.forEach((h) => claimed.add(h)); }
  }
  function take(kind, x) {
    const end = x.indexOf('>');
    const tag = x.slice(0, end);
    if (kind === 'channel') {
      total++;
      const id = attr(tag, 'id');
      const d = []; const re = /<display-name[^>]*>([\s\S]*?)<\/display-name>/g; let m;
      while ((m = re.exec(x))) d.push(unxml(m[1]));
      if (names.length < 6000) names.push([id, d[0] || id]);
      resolveChannel(id, d);
      return;
    }
    const id = attr(tag, 'channel');
    if (!target.has(id)) { if (total === 0) { target.set(id, null); resolveChannel(id, []); } }
    const hit = target.get(id);
    if (!hit) return;
    const s = xmlTime(attr(tag, 'start')); const e = xmlTime(attr(tag, 'stop'));
    if (!s || (e && e < b.from) || s > b.to) return;
    const row = [s, e, inner(x, 'title'), inner(x, 'desc').slice(0, 700), '', 0];
    count++;
    for (const h of hit) (out[h] = out[h] || []).push(row);
  }
  const r = await open(b.url, { headers: { 'User-Agent': b.ua || 'KymaTV', Accept: '*/*', 'Accept-Encoding': 'gzip' }, timeout: b.timeout || 240000, insecure: b.insecure }, 0);
  if (r.res.statusCode >= 400) { r.stop(); throw fail('http', 'HTTP ' + r.res.statusCode); }
  await new Promise((resolve, reject) => {
    const dec = new StringDecoder('utf8');
    let buf = ''; const open_ = /<(channel|programme)[\s>]/g;
    let sawXml = false;
    const bad = (e) => { r.stop(); reject(e.kind ? e : fail('network', e.code || e.message)); };
    function feed(str) {
      buf += str;
      let pos = 0;
      for (;;) {
        open_.lastIndex = pos;
        const m = open_.exec(buf);
        if (!m) { buf = buf.slice(Math.max(pos, buf.length - 16)); break; }
        sawXml = true;
        const close = '</' + m[1] + '>';
        const end = buf.indexOf(close, m.index);
        if (end < 0) { buf = buf.slice(m.index); if (buf.length > 4e6) buf = ''; break; }
        take(m[1], buf.slice(m.index, end));
        pos = end + close.length;
      }
    }
    const src = decoded(r.res);
    src.on('error', bad); r.res.on('error', bad); r.res.on('aborted', () => bad(fail('network', 'connection cut')));
    src.once('data', (first) => {
      src.pause();
      src.unshift(first);
      const gz = first[0] === 0x1f && first[1] === 0x8b;
      const s = gz ? src.pipe(zlib.createGunzip()) : src;
      if (gz) s.on('error', bad);
      s.on('data', (c) => feed(dec.write(c)));
      s.on('end', () => { feed(dec.end()); if (sawXml) resolve(); else bad(fail('not-xmltv', 'not xmltv')); });
      if (!gz) src.resume();
    });
    src.once('end', () => { if (!sawXml) setTimeout(() => bad(fail('not-xmltv', 'empty')), 50); });
  });
  log('xmltv ' + total + ' κανάλια, ' + claimed.size + ' ταίριαξαν, ' + count + ' εκπομπές');
  const small = limitEpg(out, 90000);
  return JSON.stringify({ programs: b.split ? split(small, 250) : small, matched: claimed.size, channels: total, count });
}

/* ---------- γιατί δεν παίζει μια ροή ---------- */
async function probe(b) {
  const r = await open(b.url, { headers: Object.assign({ Accept: '*/*' }, b.headers), timeout: 9000, insecure: true, fresh: true }, 0);
  const out = { status: r.res.statusCode, type: String(r.res.headers['content-type'] || ''), host: new URL(r.url).host };
  r.stop();
  return JSON.stringify(out);
}

// Μόνο τα πρώτα KB: αν η διεύθυνση δώσει βίντεο αντί για λίστα, σταματά αμέσως.
async function levels(b) {
  const r = await open(b.url, { headers: Object.assign({ Accept: '*/*' }, b.headers), timeout: 7000, insecure: true, fresh: true }, 0);
  const body = await new Promise((resolve) => { let t = ''; const end = () => { r.stop(); resolve(t); }; r.res.on('data', (c) => { t += c.toString('utf8'); if (t.length > 2e5 || !/^\uFEFF?\s*#EXTM3U/.test(t.slice(0, 20))) end(); }); r.res.on('end', () => resolve(t)); r.res.on('error', end); r.res.on('aborted', end); });
  return JSON.stringify(variants(body, r.url));
}

/* ---------- διακομιστής ---------- */
// Δέχεται μόνο όποιον τρέχει πάνω στην ίδια την τηλεόραση: loopback, ή αίτημα από τη δική της IP προς
// τον εαυτό της (στο Tizen 10 η σελίδα ίσως φτάνει εδώ μόνο έτσι). Ιστοσελίδες του browser απορρίπτονται.
function allowed(req) {
  const clean = (a) => String(a || '').replace(/^::ffff:/i, '');
  const from = clean(req.socket.remoteAddress);
  if (from !== '127.0.0.1' && from !== '::1' && from !== clean(req.socket.localAddress)) return false;
  const o = req.headers.origin;
  return DEV || !o || !/^https?:/i.test(o);
}
const routes = { '/portal': portal, '/xc': xtream, '/xmltv': xmltv, '/probe': probe, '/variants': levels, '/part': part, '/free': free };

const server = http.createServer((req, res) => {
  const path = req.url.split('?')[0];
  const send = (code, body) => {
    const buf = Buffer.from(body, 'utf8');
    res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': buf.length, 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Cache-Control': 'no-store' });
    res.end(buf);
  };
  if (!allowed(req)) return send(403, '{"error":"forbidden"}');
  if (req.method === 'OPTIONS') return send(200, '{}');
  if (path === '/ping') return send(200, JSON.stringify({ app: 'kyma', proto: PROTO, node: process.version, uptime: Math.round(process.uptime()) }));
  if (path === '/log') return send(200, JSON.stringify(logs));
  if (path === '/quit' && req.method === 'POST') { send(200, '{}'); setTimeout(quit, 50); return; }
  const fn = routes[path];
  if (!fn || req.method !== 'POST') return send(404, '{"error":"not-found"}');
  const parts = [];
  req.on('data', (c) => parts.push(c));
  req.on('end', () => {
    let body;
    try { body = JSON.parse(Buffer.concat(parts).toString('utf8')); } catch (e) { return send(400, '{"error":"bad-request"}'); }
    fn(body).then((out) => send(200, out), (e) => { log(path + ' σφάλμα ' + (e.kind || '') + ' ' + e.message); send(200, JSON.stringify({ error: e.kind || 'internal', message: String(e.message) })); });
  });
});
server.timeout = 0;
server.requestTimeout = 0;
let listening = false; let tries = 0;
function listen() { if (!listening) { try { server.listen(PORT, '0.0.0.0'); } catch (e) { /* ακούει ήδη */ } } }
server.on('listening', () => { listening = true; tries = 0; log('έτοιμη στη θύρα ' + PORT); });
server.on('error', (e) => { listening = false; log('listen ' + e.code); if (++tries < 40) setTimeout(listen, 1000); });
function stop() { try { server.close(); } catch (e) { /* έκλεισε ήδη */ } listening = false; }
function quit() { stop(); try { tizen.application.getCurrentApplication().exit(); } catch (e) { if (DEV) process.exit(0); } }
listen();
try { process.on('uncaughtException', (e) => log('σφάλμα ' + (e && e.message))); } catch (e) { /* χωρίς process */ }

export const onStart = listen;
export const onRequest = listen;
export const onStop = stop;
export const onExit = stop;
