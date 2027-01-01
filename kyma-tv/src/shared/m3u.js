// Λίστες M3U: διαβάζονται γραμμή γραμμή και χωρίζονται σε κανάλια, ταινίες και σειρές.
const VIDEO = /\.(mp4|mkv|avi|mov|wmv|m4v|webm|mpe?g|flv|divx)$/i;
const EP = /^(.*?)[\s._\-–|:(\[]*\bS(\d{1,3})\s*[._\- ]?\s*E(\d{1,4})\b[\s._\-–:)\]]*(.*)$/i;
// Σταθερό id από το όνομα και την κατηγορία: η διεύθυνση συχνά αλλάζει σε κάθε ανανέωση της λίστας.
function hash(s) { let a = 0xdeadbeef; let b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909); return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36); }
function attrs(s) { const o = {}; const re = /([\w-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g; let m; let end = 0; while ((m = re.exec(s))) { o[m[1].toLowerCase()] = (m[2] !== undefined ? m[2] : m[3]).trim(); end = re.lastIndex; } return [o, end]; }
const year = (t) => (/[([]((?:19|20)\d\d)[)\]]/.exec(t) || ['', ''])[1];

export class M3u {
  constructor(base) { this.base = base; this.live = []; this.vod = []; this.series = []; this.cats = { live: [], vod: [], series: [] }; this.epg = ''; this.head = {}; this.ok = false; this.single = false; this.ids = new Map(); this.groups = { live: new Map(), vod: new Map(), series: new Map() }; this.shows = new Map(); this.reset(); }
  reset() { this.x = null; this.grp = ''; this.ua = ''; }
  id(s) { const h = hash(s); const n = this.ids.get(h) || 0; this.ids.set(h, n + 1); return n ? h + '-' + n : h; }
  group(kind, t) { const m = this.groups[kind]; let id = m.get(t); if (!id) { id = t ? hash(t) : '-'; m.set(t, id); this.cats[kind].push({ id, t, cen: 0 }); } return id; }
  line(s) {
    s = s.trim(); if (!s) return;
    if (s[0] !== '#') { if (this.x) this.add(s); return; }
    if (/^#EXTINF/i.test(s)) {
      const [a, end] = attrs(s); const c = s.indexOf(',', end || 8); this.x = { a, t: (c < 0 ? '' : s.slice(c + 1)).replace(/\s+/g, ' ').trim(), sec: parseFloat(s.slice(8)) || 0 }; this.ok = true;
    } else if (/^#EXTM3U/i.test(s)) { this.head = attrs(s)[0]; this.ok = true; this.epg = (this.head['url-tvg'] || this.head['x-tvg-url'] || this.head['tvg-url'] || '').split(/[,\s]+/).find((u) => /^https?:/i.test(u)) || ''; }
    else if (/^#EXTGRP:/i.test(s)) this.grp = s.slice(8).trim(); else if (/^#EXTVLCOPT:http-user-agent=/i.test(s)) this.ua = s.slice(s.indexOf('=') + 1).trim();
    else if (/^#EXT-X-(TARGETDURATION|STREAM-INF|MEDIA-SEQUENCE)/i.test(s)) this.single = true; // ροή, όχι λίστα καναλιών
  }
  add(raw) {
    const { a, t, sec } = this.x; let ua = this.ua || a['user-agent'] || ''; const cut = raw.indexOf('|'); let url = raw;
    if (cut > 0) { url = raw.slice(0, cut); const m = /user-agent=([^&]+)/i.exec(raw.slice(cut)); if (m) try { ua = decodeURIComponent(m[1]); } catch (e) { ua = m[1]; } }
    if (!/^[a-z][\w+.-]*:/i.test(url)) try { url = new URL(url, this.base).href; } catch (e) { this.reset(); return; }
    const name = t || a['tvg-name'] || url.replace(/[?#].*$/, '').split('/').pop(); const g = (a['group-title'] || this.grp || '').split(';')[0].trim(); const path = url.replace(/[?#].*$/, ''); const img = a['tvg-logo'] || a.logo || '';
    const film = /\/movie\//i.test(path) || VIDEO.test(path); const ep = film || /\/series\//i.test(path) ? EP.exec(name) : null;
    if (ep || /\/series\//i.test(path)) this.episode(ep, name, g, img, url);
    else if (film) this.vod.push({ id: this.id('v|' + name + '|' + g), t: name, y: year(name), img, r: 0, d: '', g: '', cmd: url, cat: this.group('vod', g), at: -this.vod.length, dur: sec > 60 ? Math.round(sec / 60) : 0, ...(ua ? { ua } : {}) });
    else {
      const cu = (a.catchup || a['catchup-type'] || this.head.catchup || '').toLowerCase(); const src = a['catchup-source'] || this.head['catchup-source'] || ''; const d = Number(a['catchup-days'] || a['tvg-rec'] || a.timeshift || this.head['catchup-days']) || 0;
      this.live.push({ id: this.id('l|' + name + '|' + g), n: name, num: Number(a['tvg-chno'] || a['channel-number']) || 0, cmd: url, logo: img, g: this.group('live', g), a: cu || src || Number(a['tvg-rec']) ? (d || 3) * 24 : 0, x: a['tvg-id'] || '', cen: 0, hd: 0, tmp: 0, ...(a['tvg-name'] && a['tvg-name'] !== name ? { n2: a['tvg-name'] } : {}), ...(cu || src ? { cu: [cu || 'default', src] } : {}), ...(ua ? { ua } : {}) });
    }
    this.reset();
  }
  episode(m, name, g, img, url) {
    const t = (m && m[1].trim()) || name; const key = t.toLowerCase() + '|' + g; let s = this.shows.get(key);
    if (!s) { s = { id: this.id('s|' + key), t, y: year(t), img, r: 0, d: '', g: '', dir: '', act: '', cmd: '', cat: this.group('series', g), at: -this.series.length, ser: 1 }; this.shows.set(key, s); s.eps = []; this.series.push(s); }
    if (!s.img) s.img = img; s.eps.push({ s: m ? +m[2] : 1, n: m ? +m[3] : s.eps.length + 1, t: m ? m[4].trim() : '', u: url });
  }
  end() { this.by = new Map(this.series.map((s) => { const { eps } = s; delete s.eps; return [s.id, eps]; })); this.ids = this.groups = this.shows = null; return this; }
  seasons(id) { const by = {}; (this.by.get(String(id)) || []).forEach((e) => { (by[e.s] = by[e.s] || []).push({ n: e.n, t: e.t, id: '', ext: '', dur: 0, u: e.u }); }); return Object.keys(by).map(Number).sort((a, b) => a - b).map((s) => ({ s, n: '', eps: by[s].sort((a, b) => a.n - b.n) })); }
}

// Διεύθυνση για εκπομπή που πέρασε, με όποιον τρόπο δηλώνει η λίστα.
export function catchup(c, s, e, now) {
  const [type, src] = c.cu || ['', '']; const u = c.cmd; const d = new Date(s * 1000); const p = (n) => String(n).padStart(2, '0'); s = Math.floor(s); e = Math.floor(e); now = Math.floor(now); const len = e - s;
  const fill = (x) => x.replace(/\$?\{(utc|start|timestamp)\}/g, s).replace(/\$?\{(utcend|end)\}/g, e).replace(/\$?\{(lutc|now)\}/g, now).replace(/\$?\{offset(?::\d+)?\}/g, now - s).replace(/\$?\{duration:(\d+)\}/g, (m, k) => Math.ceil(len / k)).replace(/\$?\{duration\}/g, len).replace(/\{Y\}/g, d.getUTCFullYear()).replace(/\{m\}/g, p(d.getUTCMonth() + 1)).replace(/\{d\}/g, p(d.getUTCDate())).replace(/\{H\}/g, p(d.getUTCHours())).replace(/\{M\}/g, p(d.getUTCMinutes())).replace(/\{S\}/g, p(d.getUTCSeconds()));
  if (src) return /^https?:/i.test(src) && type !== 'append' ? fill(src) : u + fill(src);
  const x = /^(https?:\/\/[^/]+)\/(?:live\/)?([^/]+)\/([^/]+)\/(\d+)(?:\.\w+)?$/.exec(u);
  if (x && (type === 'xc' || type === 'default' || !type)) return `${x[1]}/timeshift/${x[2]}/${x[3]}/${Math.ceil(len / 60 + 2)}/${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}:${p(d.getUTCHours())}-${p(d.getUTCMinutes())}/${x[4]}.ts`;
  if (/^(flussonic|fs)/.test(type)) return u.replace(/\/(?:index|video|mono|playlist)?\.?m3u8|\/mpegts(?=$|\?)/i, `/archive-${s}-${len}.m3u8`);
  return u + (u.includes('?') ? '&' : '?') + 'utc=' + s + '&lutc=' + now;
}
