// Διαβάζει ένα master m3u8: ποιες αναλύσεις προσφέρει η ροή.
export function variants(text, base) {
  const lines = String(text || '').split(/\r?\n/); const out = []; let audio = false;
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i]; if (/^#EXT-X-MEDIA:.*TYPE=AUDIO/.test(l) && /URI=/.test(l)) audio = true;
    if (!/^#EXT-X-STREAM-INF:/.test(l)) continue; let u = ''; for (let j = i + 1; j < lines.length; j++) { const t = lines[j].trim(); if (t && t[0] !== '#') { u = t; break; } }
    if (!u) continue; const r = /RESOLUTION=(\d+)x(\d+)/i.exec(l); const b = /[:,]BANDWIDTH=(\d+)/.exec(l); let url; try { url = new URL(u, base).href; } catch (e) { continue; }
    out.push({ w: r ? +r[1] : 0, h: r ? +r[2] : 0, bw: b ? +b[1] : 0, url });
  }
  out.sort((a, b) => b.h - a.h || b.bw - a.bw); const seen = new Set();
  return { audio, list: out.filter((v) => { const k = v.h || v.bw; if (seen.has(k)) return false; seen.add(k); return true; }) };
}
