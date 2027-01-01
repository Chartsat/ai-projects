// Κοινό για την εφαρμογή και την υπηρεσία: κανονικοποίηση ονομάτων καναλιών ώστε
// «GR| ΕΡΤ1 FHD», «ERT 1» και «ert1.gr» να ταιριάζουν μεταξύ τους.
const GR = { α: 'a', β: 'v', γ: 'g', δ: 'd', ε: 'e', ζ: 'z', η: 'i', θ: 'th', ι: 'i', κ: 'k', λ: 'l', μ: 'm', ν: 'n', ξ: 'x', ο: 'o', π: 'p', ρ: 'r', σ: 's', ς: 's', τ: 't', υ: 'y', φ: 'f', χ: 'x', ψ: 'ps', ω: 'o' };
const JUNK = /\b(hd|fhd|uhd|sd|4k|8k|hevc|h ?26[45]|raw|vip|backup|low|hq|full ?hd|ultra ?hd|\d{3,4}p|\d{2}fps)\b/g;

export function fold(s) {
  const t = String(s == null ? '' : s).toLowerCase();
  return /[^\x00-\x7f]/.test(t) ? t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ς/g, 'σ') : t;
}

export function normName(s) {
  let t = fold(s)
    .replace(/[α-ω]/g, (c) => GR[c] || c)
    .replace(/^[\s|[(]*[a-z]{2,3}[\s]*[|:\])•-]+\s*/, '')
    .replace(/\([^)]*\)|\[[^\]]*\]/g, ' ')
    .replace(/[ᴴᴰ⁴ᵏᵁ◉●★✦]/g, ' ')
    .replace(/\+/g, ' plus ')
    .replace(/[^a-z0-9\u0400-\u04ff\u0600-\u06ff]+/g, ' ');
  t = t.replace(JUNK, ' ').replace(/\s+/g, '');
  return t;
}

export function nameKeys(s) {
  const a = normName(s);
  const out = a ? [a] : [];
  const b = a.replace(/(tv|channel|gr)$/, '');
  if (b.length > 2 && b !== a) out.push(b);
  return out;
}
