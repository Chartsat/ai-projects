// Ποια κομμάτια ήχου και υποτίτλων έχει ένα αρχείο MKV ή MP4 και σε ποια γλώσσα, όπως τα γράφει το ίδιο.
// Το read(από, μήκος) δίνει ένα κομμάτι του αρχείου: συνήθως φτάνει το πρώτο.
const FIRST = 131072; const NEXT = 65536;
class View {
  constructor(read) { this.read = read; this.at = 0; this.b = new Uint8Array(0); this.n = 0; }
  async need(pos, len) {
    if (pos >= this.at && pos + len <= this.at + this.b.length) return;
    if (++this.n > 24 || len > 3e6) throw new Error('too far'); this.b = await this.read(pos, Math.max(len, this.n === 1 ? FIRST : NEXT)); this.at = pos; if (this.b.length < len) throw new Error('end of file');
  }
  u8(p) { return this.b[p - this.at]; }
  uint(p, n) { let v = 0; for (let i = 0; i < n; i++) v = v * 256 + this.u8(p + i); return v; }
  text(p, n) { let s = ''; for (let i = 0; i < n; i++) { const c = this.u8(p + i); if (!c) break; s += String.fromCharCode(c); } try { return decodeURIComponent(escape(s)); } catch (e) { return s; } }
}

/* ---------- MKV, WebM ---------- */
// Αριθμός μεταβλητού μήκους: τα μηδενικά της αρχής λένε πόσα byte πιάνει.
function vint(v, p, mask) { const a = v.u8(p); let n = 1; while (n <= 8 && !(a & (256 >> n))) n++; if (n > 8) throw new Error('bad ebml'); let x = mask ? a & ((256 >> n) - 1) : a; let ones = mask && x === (256 >> n) - 1; for (let i = 1; i < n; i++) { const c = v.u8(p + i); if (c !== 255) ones = false; x = x * 256 + c; } return [ones ? -1 : x, n]; }
function element(v, p) { const [id, a] = vint(v, p, false); const [size, b] = vint(v, p + a, true); return { id, size, p: p + a + b }; }
function each(v, p, end, f) { while (p < end) { const e = element(v, p); if (e.size < 0) return; f(e); p = e.p + e.size; } }
async function mkv(v) {
  await v.need(0, 12); let e = element(v, 0); let p = e.p + e.size; await v.need(p, 12); e = element(v, p); if (e.id !== 0x18538067) throw new Error('no segment');
  const base = e.p; let hint = 0; p = base;
  for (let i = 0; i < 40; i++) {
    await v.need(p, 12); e = element(v, p);
    if (e.id === 0x1654ae6b) { await v.need(e.p, e.size); return entries(v, e); }
    if (e.id === 0x114d9b74) { await v.need(e.p, e.size); each(v, e.p, e.p + e.size, (s) => { let id = 0; let at = 0; if (s.id === 0x4dbb) each(v, s.p, s.p + s.size, (x) => { if (x.id === 0x53ab) id = v.uint(x.p, x.size); if (x.id === 0x53ac) at = v.uint(x.p, x.size); }); if (id === 0x1654ae6b) hint = base + at; }); }
    if (e.id === 0x1f43b675 || e.size < 0) { if (!hint) throw new Error('no tracks'); p = hint; hint = 0; } else p = e.p + e.size;
  }
  throw new Error('no tracks');
}
function entries(v, tracks) {
  const out = [];
  each(v, tracks.p, tracks.p + tracks.size, (t) => {
    if (t.id !== 0xae) return; const x = { type: 0, lang: '', name: '', codec: '' }; let old = ''; let bcp = '';
    each(v, t.p, t.p + t.size, (c) => {
      if (c.id === 0x83) x.type = v.uint(c.p, c.size); else if (c.id === 0x86) x.codec = v.text(c.p, c.size); else if (c.id === 0x536e) x.name = v.text(c.p, c.size).trim(); else if (c.id === 0x22b59c) old = v.text(c.p, c.size); else if (c.id === 0x22b59d) bcp = v.text(c.p, c.size);
      else if (c.id === 0x55aa && v.uint(c.p, c.size)) x.forced = 1; else if (c.id === 0x55ab && v.uint(c.p, c.size)) x.sdh = 1; else if (c.id === 0x55af && v.uint(c.p, c.size)) x.com = 1;
    });
    // Όταν λείπει η γλώσσα, το πρότυπο λέει αγγλικά. Σημειώνεται ως υπόθεση, γιατί ο τίτλος μπορεί να λέει άλλη.
    x.lang = bcp || old || 'eng'; if (!bcp && !old) x.guess = 1; x.type = x.type === 2 ? 'audio' : x.type === 17 ? 'text' : ''; if (x.type) out.push(x);
  });
  return out;
}

/* ---------- MP4 ---------- */
async function box(v, p) { await v.need(p, 16); let size = v.uint(p, 4); const type = String.fromCharCode(v.u8(p + 4), v.u8(p + 5), v.u8(p + 6), v.u8(p + 7)); let h = 8; if (size === 1) { size = v.uint(p + 8, 8); h = 16; } return { type, p: p + h, end: size ? p + size : Infinity }; }
async function find(v, p, end, want) { while (p + 8 <= end) { const b = await box(v, p); if (b.type === want) return b; if (!isFinite(b.end) || b.end <= p) return null; p = b.end; } return null; }
async function mp4(v) {
  const moov = await find(v, 0, Infinity, 'moov'); if (!moov) throw new Error('no moov'); const out = []; let p = moov.p;
  while (p + 8 <= moov.end) {
    const t = await box(v, p); p = t.end; if (!isFinite(p)) break; if (t.type !== 'trak') continue;
    const m = await find(v, t.p, t.end, 'mdia'); if (!m) continue; const d = await find(v, m.p, m.end, 'mdhd'); const h = await find(v, m.p, m.end, 'hdlr'); if (!d || !h) continue;
    await v.need(h.p, 12); const kind = v.text(h.p + 8, 4); const type = kind === 'soun' ? 'audio' : /^(sbtl|subt|text|clcp)$/.test(kind) ? 'text' : ''; if (!type) continue;
    await v.need(h.p, Math.min(h.end - h.p, 200)); const raw = v.text(h.p + 24, Math.max(0, Math.min(h.end - h.p, 200) - 24)); await v.need(d.p, 34); const c = v.uint(d.p + (v.u8(d.p) === 1 ? 32 : 20), 2);
    const lang = c ? String.fromCharCode(((c >> 10) & 31) + 96, ((c >> 5) & 31) + 96, (c & 31) + 96) : ''; let codec = ''; const mi = await find(v, m.p, m.end, 'minf'); const st = mi && (await find(v, mi.p, mi.end, 'stbl')); const sd = st && (await find(v, st.p, st.end, 'stsd')); if (sd) { await v.need(sd.p, 16); codec = v.text(sd.p + 12, 4); }
    out.push({ type, lang: /^[a-z]{3}$/.test(lang) ? lang : '', name: /handler|^\W*$|gpac|isom|mainconcept/i.test(raw) ? '' : raw.trim(), codec });
  }
  return out;
}

export async function readTracks(read) {
  const v = new View(read); await v.need(0, 12); if (v.uint(0, 4) === 0x1a45dfa3) return { kind: 'mkv', tracks: await mkv(v) };
  if (/^(ftyp|moov|free|skip|wide|mdat|pnot)$/.test(v.text(4, 4))) return { kind: 'mp4', tracks: await mp4(v) }; return { kind: '', tracks: [] };
}
