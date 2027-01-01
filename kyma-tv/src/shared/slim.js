// Μικραίνει τις μεγάλες απαντήσεις του portal πριν φτάσουν στην οθόνη.
function num(v) { const n = Number(v); return isFinite(n) ? n : 0; }
function flag(v) { return v === true || v === 1 || v === '1'; }

export function slimChannels(data) {
  const rows = Array.isArray(data) ? data : (data && Array.isArray(data.data) ? data.data : null);
  if (!rows) return null;
  const seen = new Set();
  const out = [];
  for (const c of rows) {
    if (!c || c.id == null || seen.has(String(c.id))) continue;
    seen.add(String(c.id));
    let cmd = c.cmd || '';
    if (!cmd && Array.isArray(c.cmds) && c.cmds[0]) cmd = c.cmds[0].url || c.cmds[0].cmd || '';
    const arch = flag(c.enable_tv_archive) || flag(c.archive) || flag(c.tv_archive) ? (num(c.tv_archive_duration) || 24) : 0;
    const known = 'use_http_tmp_link' in c || 'use_load_balancing' in c;
    out.push({
      id: String(c.id), n: String(c.name || '').trim(), num: num(c.number), cmd, logo: c.logo || '',
      g: String(c.tv_genre_id == null ? '' : c.tv_genre_id), a: arch, x: c.xmltv_id || '',
      cen: flag(c.censored) ? 1 : 0, hd: flag(c.hd) ? 1 : 0,
      tmp: known ? (flag(c.use_http_tmp_link) || flag(c.use_load_balancing) ? 1 : 0) : 1,
    });
  }
  return out;
}

// [έναρξη, λήξη, τίτλος, περιγραφή, id, υπάρχει στο αρχείο]
export function slimProgram(p) {
  let s = num(p.start_timestamp);
  let e = num(p.stop_timestamp);
  if (!s && p.time) s = Math.floor(Date.parse(String(p.time).replace(' ', 'T')) / 1000) || 0;
  if (!e && p.time_to && /\d{4}-/.test(p.time_to)) e = Math.floor(Date.parse(String(p.time_to).replace(' ', 'T')) / 1000) || 0;
  if (!e && s) e = s + num(p.duration);
  if (!s) return null;
  return [s, e, String(p.name || p.title || '').trim(), String(p.descr || p.description || '').trim().slice(0, 700), String(p.real_id || p.id || ''), flag(p.mark_archive) ? 1 : 0];
}

export function slimEpg(data, want) {
  const src = data && data.data ? data.data : data;
  if (!src || typeof src !== 'object') return null;
  const allow = want ? new Set(want.map(String)) : null;
  const out = {};
  if (Array.isArray(src)) {
    for (const p of src) {
      const id = p && String(p.ch_id || '');
      if (!id || (allow && !allow.has(id))) continue;
      const r = slimProgram(p);
      if (r) (out[id] = out[id] || []).push(r);
    }
  } else {
    for (const id of Object.keys(src)) {
      if (allow && !allow.has(id)) continue;
      const list = Array.isArray(src[id]) ? src[id] : Object.values(src[id] || {});
      const rows = [];
      for (const p of list) { const r = p && slimProgram(p); if (r) rows.push(r); }
      if (rows.length) out[id] = rows;
    }
  }
  return limitEpg(out, 90000);
}

// Σε τεράστιες λίστες κρατά λιγότερες ώρες για όλα τα κανάλια αντί για όλες τις ώρες σε λίγα.
// Οι επόμενες ημέρες έρχονται ανά κανάλι όταν τις ανοίγεις στον οδηγό.
export function limitEpg(map, max) {
  const ids = Object.keys(map); let n = 0; ids.forEach((id) => { n += map[id].length; });
  if (n <= max) return map;
  const hours = new Map(); ids.forEach((id) => map[id].forEach((p) => { const h = Math.floor(p[0] / 3600); hours.set(h, (hours.get(h) || 0) + 1); }));
  let sum = 0; let cut = Infinity; for (const h of [...hours.keys()].sort((a, b) => a - b)) { sum += hours.get(h); if (sum > max) { cut = h * 3600; break; } }
  ids.forEach((id) => { const l = map[id].filter((p) => p[0] < cut); l.forEach((p) => { if (p[3].length > 220) p[3] = p[3].slice(0, 219) + '…'; }); if (l.length) map[id] = l; else delete map[id]; });
  return map;
}
