// Εικονικός διακομιστής Xtream Codes, με επινοημένο περιεχόμενο από το δείγμα.
import http from 'http'; import fs from 'fs'; import path from 'path';
import zlib from 'zlib'; import { api, programs } from '../src/demo.js';
const PORT = Number(process.env.PORT || 9921); const MODE = process.env.MODE || 'ok'; const U = 'nikos'; const P = 'Te$t/12+3'; const seen = [];
const dir = path.dirname(new URL(import.meta.url).pathname); const b64 = (s) => Buffer.from(s).toString('base64');
const CH = api({ action: 'get_live_streams' }); const x = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;'); const when = (t) => new Date(t * 1000).toISOString().replace(/[-:T]/g, '').slice(0, 14) + ' +0000';
const encode = (r) => ({ epg_listings: r.epg_listings.map((p) => ({ ...p, title: b64(p.title), description: b64(p.description) })) });
// huge: 15.000 κανάλια σε 250 κατηγορίες, τα μισά με πρόγραμμα δύο ημερών (360.000 εκπομπές).
const HUGE = MODE === 'huge'; const N = 15000;
async function hugeEpg(res) {
  res.writeHead(200, { 'Content-Type': 'text/xml' }); const w = (s) => (res.write(s) ? null : new Promise((r) => res.once('drain', r))); const t0 = Math.floor(Date.now() / 3600000) * 3600; const d = 'Περιγραφή '.repeat(22);
  await w('<?xml version="1.0" encoding="UTF-8"?><tv>'); for (let c = 1; c <= N; c += 2) await w(`<channel id="k${c}"><display-name>K ${c}</display-name></channel>`);
  for (let c = 1; c <= N; c += 2) { let o = ''; for (let i = 0; i < 48; i++) o += `<programme start="${when(t0 + i * 3600)}" stop="${when(t0 + i * 3600 + 3600)}" channel="k${c}"><title>Εκπομπή ${i}</title><desc>${d}</desc></programme>`; await w(o); } res.end('</tv>');
}
// Ξεχωριστή λίστα XMLTV, συμπιεσμένη και με λατινικά ονόματα, για τα κανάλια που ο πάροχος αφήνει χωρίς πρόγραμμα.
function extraEpg() { const t0 = Math.floor(Date.now() / 3600000) * 3600; let o = '<?xml version="1.0" encoding="UTF-8"?><tv>'; [['mp.gr', 'ΜΠΟΥΖΟΥΚΙ HD'], ['rithmos.gr', 'Ρυθμός'], ['allo.gr', 'Άλλο κανάλι']].forEach(([id, n]) => { o += `<channel id="${id}"><display-name lang="el">${n}</display-name></channel>`; for (let i = -2; i < 30; i++) o += `<programme start="${when(t0 + i * 3600)}" stop="${when(t0 + i * 3600 + 3600)}" channel="${id}"><title lang="el">Εκπομπή &amp; μουσική ${i}</title><desc><![CDATA[Περιγραφή <${i}>]]></desc></programme>`; }); return zlib.gzipSync(o + '</tv>'); }
let bigV = null; const big = () => bigV || (bigV = JSON.stringify(Array.from({ length: 120000 }, (_, i) => ({ num: i + 1, name: 'Ταινία ' + i + ' (20' + String(i % 27).padStart(2, '0') + ')', stream_type: 'movie', stream_id: 100000 + i, stream_icon: 'http://127.0.0.1:1/p/' + i + '.jpg', rating: String((i % 100) / 10), rating_5based: 2, added: String(1700000000 + i), category_id: String(1 + (i % 120)), container_extension: 'mkv', custom_sid: null, direct_source: '' }))));
// Η ίδια ύλη ως λίστα M3U, με κανάλια, ταινίες και σειρές μαζί.
function list() {
  const at = `http://127.0.0.1:${PORT}`; const c = `${encodeURIComponent(U)}/${encodeURIComponent(P)}`; const cats = (a) => Object.fromEntries(api({ action: a }).map((x) => [x.category_id, x.category_name])); const q = (v) => String(v).replace(/"/g, '');
  const G = cats('get_live_categories'); const M = cats('get_vod_categories'); const Z = cats('get_series_categories'); let o = `#EXTM3U url-tvg="${at}/xmltv.php?username=${U}&password=${encodeURIComponent(P)}&past=1"\r\n`;
  CH.forEach((x) => { o += `#EXTINF:-1 tvg-id="${x.epg_channel_id || ''}" tvg-logo="${q(x.stream_icon)}" group-title="${q(G[x.category_id])}"${x.tv_archive ? ' catchup="xc" catchup-days="3"' : ''},${x.name}\r\n${at}/live/${c}/${x.stream_id}.ts\r\n`; });
  api({ action: 'get_vod_streams' }).forEach((x) => { o += `#EXTINF:-1 tvg-logo="${q(x.stream_icon)}" group-title="${q(M[x.category_id])}",${x.name} (${x.year})\n${at}/movie/${c}/${x.stream_id}.mkv\n`; });
  api({ action: 'get_series' }).slice(0, 12).forEach((x) => { const e = api({ action: 'get_series_info', series_id: x.series_id }).episodes; Object.keys(e).forEach((s) => e[s].forEach((y) => { o += `#EXTINF:-1 tvg-logo="${q(x.cover)}" group-title="${q(Z[x.category_id])}",${x.name} S0${s} E0${y.episode_num}\n${at}/series/${c}/${y.id}.mp4\n`; })); });
  return o;
}
http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x'); const q = Object.fromEntries(u.searchParams); const cors = { 'Access-Control-Allow-Origin': '*' };
  const send = (c, b, t = 'application/json') => { res.writeHead(c, { 'Content-Type': t, ...cors }); res.end(typeof b === 'string' ? b : JSON.stringify(b)); };
  if (u.pathname === '/_seen') return send(200, seen);
  if (u.pathname === '/list.m3u') return send(200, list(), 'audio/x-mpegurl'); if (u.pathname === '/page.html') return send(200, '<html>no</html>', 'text/html'); if (u.pathname === '/dead.m3u') return send(404, '');
  if (u.pathname === '/epg.xml.gz') { seen.push({ a: '/epg.xml.gz' }); res.writeHead(200, { 'Content-Type': 'application/gzip' }); return res.end(extraEpg()); }
  const m = /^\/(live|movie|series|timeshift)\/([^/]+)\/([^/]+)\/(.+)$/.exec(u.pathname);
  if (m) {
    seen.push({ path: u.pathname, ua: req.headers['user-agent'], range: req.headers.range }); if (decodeURIComponent(m[2]) !== U || decodeURIComponent(m[3]) !== P) return send(403, ''); if (MODE === 'tsonly' && /m3u8$/.test(m[4])) return send(404, ''); if (MODE === 'limit') return send(458, '');
    if (MODE === 'abr' && m[1] === 'live' && /^\d+\.m3u8$/.test(m[4]) && !req.headers['sec-fetch-dest']) return send(200, '#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=6200000,RESOLUTION=1920x1080\nv1080_' + m[4] + '\n#EXT-X-STREAM-INF:BANDWIDTH=3100000,RESOLUTION=1280x720\nv720_' + m[4] + '\n', 'application/x-mpegURL');
    if (MODE === 'stuck' && m[1] !== 'live') return undefined; const f = MODE === 'subs' && m[1] === 'movie' ? '/tmp/kyma-subs.mkv' : MODE === 'subs' && m[1] === 'series' ? '/tmp/kyma-subs.mp4' : path.join(dir, 'clip.webm'); const size = fs.statSync(f).size; const r = /bytes=(\d+)-(\d*)/.exec(req.headers.range || ''); const a = r ? +r[1] : 0; const b = r && r[2] ? +r[2] : size - 1;
    res.writeHead(r ? 206 : 200, { 'Content-Type': 'video/webm', 'Accept-Ranges': 'bytes', 'Content-Length': b - a + 1, ...(r ? { 'Content-Range': `bytes ${a}-${b}/${size}` } : {}), ...cors }); return fs.createReadStream(f, { start: a, end: b }).pipe(res);
  }
  if (u.pathname !== '/player_api.php' && u.pathname !== '/xmltv.php') return send(404, '<html>404</html>', 'text/html');
  seen.push({ a: u.pathname + ' ' + (q.action || ''), ua: req.headers['user-agent'] });
  if (q.username !== U || q.password !== P) return send(200, { user_info: { auth: 0 } });
  if (u.pathname === '/xmltv.php') {
    if (MODE === 'noepg') return send(404, ''); if (HUGE) return hugeEpg(res); const t = Date.now() / 1000; const all = programs(t - (q.past ? 48 : 1) * 3600, t + 168 * 3600); let o = '<?xml version="1.0" encoding="UTF-8"?><!DOCTYPE tv SYSTEM "xmltv.dtd"><tv>'; const has = CH.filter((c) => c.epg_channel_id);
    has.forEach((c) => { o += `<channel id="${c.epg_channel_id}"><display-name>${x(c.name)}</display-name></channel>`; }); has.forEach((c) => (all[c.stream_id] || []).forEach((p) => { o += `<programme start="${when(p[0])}" stop="${when(p[1])}" start_timestamp="${p[0]}" channel="${c.epg_channel_id}" ><title>${x(p[2])}</title><desc>${x(p[3])}</desc></programme>`; })); return send(200, o + '</tv>', 'text/xml');
  }
  switch (q.action) {
    case undefined: { const t = Math.floor(Date.now() / 1000); return send(200, { user_info: { username: U, password: P, auth: 1, status: MODE === 'expired' ? 'Expired' : 'Active', exp_date: MODE === 'expired' ? '1760000000' : '1830000000', is_trial: '0', active_cons: '0', max_connections: '1', allowed_output_formats: ['m3u8', 'ts', 'rtmp'] }, server_info: { url: '127.0.0.1', port: String(PORT), https_port: '443', server_protocol: 'http', rtmp_port: '1', timezone: 'Europe/London', timestamp_now: t, time_now: new Date(t * 1000).toISOString().slice(0, 19).replace('T', ' ') } }); }
    case 'get_live_categories': return send(200, HUGE ? Array.from({ length: 250 }, (_, i) => ({ category_id: String(i + 1), category_name: 'Κατηγορία ' + (i + 1) })) : api(q));
    case 'get_live_streams': return send(200, HUGE ? Array.from({ length: N }, (_, i) => ({ num: i + 1, name: 'GR| Κανάλι ' + i + ' FHD', stream_type: 'live', stream_id: i + 1, stream_icon: '', epg_channel_id: i % 2 ? null : 'k' + (i + 1), category_id: String(1 + (i % 250)), tv_archive: 0 })) : CH);
    case 'get_vod_categories': return send(200, MODE === 'big' ? Array.from({ length: 120 }, (_, i) => ({ category_id: String(i + 1), category_name: 'Κατηγορία ' + i })) : api(q));
    case 'get_vod_streams': return send(200, MODE === 'big' ? big() : api(q).map((v) => ({ ...v, plot: undefined, year: undefined, genre: undefined, dur: undefined })));
    case 'get_short_epg': return send(200, CH.some((c) => String(c.stream_id) === q.stream_id && c.category_id === '6') ? { epg_listings: [] } : encode(api(q)));
    case 'get_simple_data_table': return send(200, encode(api(q)));
    default: return send(200, api(q));
  }
}).listen(PORT, () => console.log('xtream', MODE, PORT));
