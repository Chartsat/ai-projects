// Εικονικό Stalker portal μέσω HTTP, που απαιτεί ό,τι και ένα πραγματικό (cookie mac, UA, token).
import http from 'http'; import fs from 'fs'; import zlib from 'zlib'; import path from 'path';
import { handle } from '../src/demo.js';
const PORT = Number(process.env.PORT || 9911); const MODE = process.env.MODE || 'full';
let token = null; export const seen = [];
const dir = path.dirname(new URL(import.meta.url).pathname);
http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x'); const q = Object.fromEntries(u.searchParams); const H = req.headers;
  const send = (c, b, t = 'text/javascript') => { res.writeHead(c, { 'Content-Type': t }); res.end(b); };
  if (u.pathname === '/_seen') return send(200, JSON.stringify(seen));
  if (u.pathname === '/_expire') { token = 'EXPIRED' + Math.random(); return send(200, 'ok'); }
  if (u.pathname.startsWith('/stream/')) {
    seen.push({ stream: u.pathname, ua: H['user-agent'] });
    if (MODE === 'badstream') return send(458, 'limit', 'text/plain');
    const f = path.join(dir, 'clip.webm'); const size = fs.statSync(f).size; const m = /bytes=(\d+)-(\d*)/.exec(H.range || '');
    const a = m ? +m[1] : 0; const b = m && m[2] ? +m[2] : size - 1;
    res.writeHead(m ? 206 : 200, { 'Content-Type': 'video/webm', 'Accept-Ranges': 'bytes', 'Content-Length': b - a + 1, ...(m ? { 'Content-Range': `bytes ${a}-${b}/${size}` } : {}), 'Access-Control-Allow-Origin': '*' });
    return fs.createReadStream(f, { start: a, end: b }).pipe(res);
  }
  if (u.pathname === '/epg.xml.gz') {
    const t0 = Math.floor(Date.now() / 1000 / 3600) * 3600; const f = (t) => new Date(t * 1000).toISOString().replace(/[-:T]/g, '').slice(0, 14) + ' +0000';
    let x = '<?xml version="1.0"?><tv><channel id="bouzouki.gr"><display-name>GR: Μπουζούκι FHD</display-name></channel><channel id="ryth"><display-name>Ρυθμός</display-name></channel><channel id="nope"><display-name>Άσχετο</display-name></channel>';
    for (const c of ['bouzouki.gr', 'ryth', 'nope']) for (let i = -2; i < 48; i++) x += `<programme start="${f(t0 + i * 3600)}" stop="${f(t0 + (i + 1) * 3600)}" channel="${c}"><title lang="el">Εκπομπή &amp; μουσική ${i + 3}</title><desc><![CDATA[Περιγραφή <b>${i}</b>]]></desc></programme>`;
    res.writeHead(200, { 'Content-Type': 'application/gzip' }); return res.end(zlib.gzipSync(x + '</tv>'));
  }
  if (u.pathname !== '/server/load.php' && !(MODE === 'panel' && u.pathname === '/portal.php')) return send(404, '<html>nginx 404</html>', 'text/html');
  if (MODE === 'panel' && u.pathname !== '/portal.php') return send(404, 'no');
  seen.push({ a: q.type + '/' + q.action, mac: /mac=([^;]+)/.exec(H.cookie || '')?.[1], ua: H['user-agent'], auth: H.authorization, p: q.p, cmd: q.cmd });
  if (!/mac=00%3A1A%3A79%3A/.test(H.cookie || '') || !/MAG200/.test(H['user-agent'] || '')) return send(200, 'Unauthorized request.');
  if (q.action === 'handshake') { token = token && q.token === token ? token : 'T' + Math.random().toString(36).slice(2).toUpperCase(); return send(200, JSON.stringify({ js: { token, random: 'x', not_valid: 0 } })); }
  if (H.authorization !== 'Bearer ' + token) return send(200, 'Authorization failed.');
  if (MODE === 'blocked' && q.action === 'get_profile') return send(200, JSON.stringify({ js: { status: 1, msg: 'Your STB is blocked.', block_msg: 'Call the provider' } }));
  if (MODE === 'login' && q.action === 'get_profile' && q.auth_second_step !== '1') return send(200, JSON.stringify({ js: { status: 2 } }));
  if (MODE === 'login' && q.action === 'do_auth') return send(200, JSON.stringify({ js: q.login === 'nikos' && q.password === 'test' }));
  if (MODE === 'big') { const r = big(q); if (r) return send(200, r); }
  send(200, JSON.stringify({ js: handle(q, `http://127.0.0.1:${PORT}`) }));
}).listen(PORT, () => console.log('mock', MODE, PORT));

let bigEpg = {};
function big(q) {
  const a = q.type + '/' + q.action;
  if (a === 'itv/get_genres') return JSON.stringify({ js: [{ id: '*', title: 'All' }].concat(Array.from({ length: 250 }, (_, i) => ({ id: String(i + 1), title: ['GR', 'DE', 'UK', 'IT', 'FR', 'TR', 'ES', 'US'][i % 8] + '| Κατηγορία ' + i }))) });
  if (a === 'itv/get_all_channels') return JSON.stringify({ js: { data: Array.from({ length: 15000 }, (_, i) => ({ id: String(i + 1), name: 'GR| Κανάλι ' + i + ' FHD', number: String(i + 1), cmd: 'ffmpeg http://localhost/ch/' + i + '_', logo: '', tv_genre_id: String(1 + (i % 250)), censored: 0, use_http_tmp_link: 1, enable_tv_archive: 0 })) } });
  if (a === 'itv/get_epg_info') { const t0 = Math.floor(Date.now() / 3600000) * 3600; const o = {}; for (let c = 1; c <= 15000; c += 2) o[c] = Array.from({ length: Math.min(168, q.period) }, (_, i) => ({ id: c + '-' + i, ch_id: c, name: 'Εκπομπή ' + i, descr: 'Περιγραφή '.repeat(22), start_timestamp: t0 + i * 3600, stop_timestamp: t0 + i * 3600 + 3600 })); return bigEpg[q.period] || (bigEpg[q.period] = JSON.stringify({ js: { data: o } })); }
  return null;
}
