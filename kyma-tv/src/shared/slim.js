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
