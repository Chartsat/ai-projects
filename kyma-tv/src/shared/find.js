// Ευρετήριο αναζήτησης. Κάθε τίτλος έχει δύο κλειδιά: όπως γράφεται (χωρίς τόνους) και όπως ακούγεται,
// ώστε «feribot», «φεριμποτ» και «ΦΕΡΙΜΠΌΤ» να βρίσκουν το ίδιο πράγμα.
import { fold } from './match.js';
const DI = { ου: 'ou', αι: 'e', ει: 'i', οι: 'i', υι: 'i', μπ: 'b', ντ: 'd', γκ: 'g', γγ: 'g', αυ: 'av', ευ: 'ev' };
const ONE = { α: 'a', β: 'v', γ: 'g', δ: 'd', ε: 'e', ζ: 'z', η: 'i', θ: 'th', ι: 'i', κ: 'k', λ: 'l', μ: 'm', ν: 'n', ξ: 'ks', ο: 'o', π: 'p', ρ: 'r', σ: 's', τ: 't', υ: 'i', φ: 'f', χ: 'h', ψ: 'ps', ω: 'o' };
const words = (s) => fold(s).replace(/[^a-z0-9\u03b1-\u03c9\u0400-\u04ff\u0600-\u06ff\u3040-\u9fff]+/g, ' ').trim();
export function phon(w) {
  return w.replace(/ου|αι|ει|οι|υι|μπ|ντ|γκ|γγ|αυ|ευ/g, (m) => DI[m]).replace(/[α-ω]/g, (c) => ONE[c] || c).replace(/w/g, 'o')
    .replace(/ph/g, 'f').replace(/ch/g, 'h').replace(/ou/g, 'w').replace(/([ae])[vuyf]/g, '$1f').replace(/w/g, 'u').replace(/ai/g, 'e').replace(/ei|oi/g, 'i').replace(/mp/g, 'b').replace(/nt/g, 'd').replace(/gk/g, 'g').replace(/ck|c|q/g, 'k').replace(/y/g, 'i').replace(/x/g, 'ks').replace(/([a-z])\1+/g, '$1');
}
export function keyOf(title) { const a = words(title); const b = phon(a); return b === a ? [' ' + a + ' ', null] : [' ' + a + ' ', ' ' + b + ' ']; }
// Στα greeklish το ίδιο γράμμα σημαίνει πολλά: x = χ ή ξ, h = η ή χ, b = β ή μπ, 8 = θ, 3 = ξ.
function variants(t) {
  const out = new Set([phon(t)]); if (!/^[a-z0-9]+$/.test(t)) return [...out]; const add = (r, x) => { [...out, t].forEach((w) => { if (r.test(w)) out.add(phon(w.replace(r, x))); }); };
  if (/x/.test(t)) out.add(phon(t.replace(/x/g, 'h'))); if (/h/.test(t) && !/[tcps]h/.test(t)) out.add(phon(t.replace(/h/g, 'i'))); if (/b/.test(t)) add(/b/g, 'v'); if (/[a-z]8|8[a-z]/.test(t)) out.add(phon(t.replace(/8/g, 'th'))); if (/[a-z]3|3[a-z]/.test(t)) out.add(phon(t.replace(/3/g, 'ks'))); if (/u/.test(t)) add(/u/g, 'i'); if (/d/.test(t)) add(/d/g, 'nt');
  return [...out].slice(0, 8);
}
export function parse(q) { const a = words(q); return { text: a, tokens: a ? a.split(' ').slice(0, 6).map((t) => ({ t, v: variants(t), near: null })) : [] }; }
// 0 = δεν ταιριάζει. Ολόκληρη λέξη > αρχή λέξης > μέσα σε λέξη > ηχητικά > κοντινή λέξη.
export function score(k, q) {
  const a = k[0]; const b = k[1] || a; let s = 0;
  for (const x of q.tokens) {
    let p = 0; const i = a.indexOf(' ' + x.t);
    if (i >= 0) p = a[i + 1 + x.t.length] === ' ' || a.indexOf(' ' + x.t + ' ') >= 0 ? 30 : 22; else if (x.t.length > 2 && a.indexOf(x.t) >= 0) p = 9;
    if (p < 14) for (const v of x.v) { if (v.length > 1 && b.indexOf(' ' + v) >= 0) { p = Math.max(p, 14); break; } if (v.length > 3 && b.indexOf(v) >= 0) p = Math.max(p, 5); }
    if (!p && x.near) for (const v of x.near) if (b.indexOf(' ' + v + ' ') >= 0) { p = 3; break; }
    if (!p) return 0; s += p;
  }
  if (a === ' ' + q.text + ' ') s += 90; else if (a.startsWith(' ' + q.text)) s += 40; else if (q.tokens.length > 1 && a.indexOf(' ' + q.text) >= 0) s += 25;
  return s + Math.max(0, 6 - a.length / 16);
}
// Έως ένα λάθος σε μεσαίες λέξεις, δύο σε μεγάλες (και αντιμετάθεση γραμμάτων).
function close(a, b, max) {
  const n = a.length; const m = b.length; if (Math.abs(n - m) > max) return false; let p2 = null; let p = []; for (let j = 0; j <= m; j++) p[j] = j;
  for (let i = 1; i <= n; i++) { const c = [i]; let low = i; for (let j = 1; j <= m; j++) { let v = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); if (p2 && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, p2[j - 2] + 1); c[j] = v; if (v < low) low = v; } if (low > max) return false; p2 = p; p = c; }
  return p[m] <= max;
}
export class Index {
  constructor(items, text, tie) { this.items = items; this.text = text; this.tie = tie || (() => 0); this.k = new Array(items.length); this.done = 0; this.vocab = null; this.job = null; }
  // Χτίζεται σε κομμάτια, για να μη σταματά ό,τι άλλο τρέχει.
  build(step = 1500) {
    if (!this.job) this.job = (async () => { while (this.done < this.items.length) { const e = Math.min(this.items.length, this.done + step); for (let i = this.done; i < e; i++) this.k[i] = keyOf(this.text(this.items[i])); this.done = e; if (e < this.items.length) await new Promise((r) => setTimeout(r, 0)); } return this; })();
    return this.job;
  }
  run(q, limit, ok) {
    const out = []; for (let i = 0; i < this.done; i++) { const s = score(this.k[i], q); if (s && (!ok || ok(this.items[i]))) out.push([s, i]); }
    const all = this.items; out.sort((a, b) => Math.round(b[0]) - Math.round(a[0]) || this.tie(all[b[1]]) - this.tie(all[a[1]])); return { total: out.length, items: out.slice(0, limit).map((x) => all[x[1]]) };
  }
  find(text, limit = 40, ok) {
    const q = parse(text); if (!q.tokens.length) return { total: 0, items: [] }; const r = this.run(q, limit, ok); if (r.total > 2 || !q.tokens.some((t) => t.t.length > 4 && !/\d/.test(t.t))) return r;
    if (!this.vocab) { const v = new Set(); for (let i = 0; i < this.done; i++) (this.k[i][1] || this.k[i][0]).split(' ').forEach((w) => { if (w.length > 3) v.add(w); }); this.vocab = [...v]; }
    q.tokens.forEach((t) => { if (t.t.length < 5 || /\d/.test(t.t)) return; const w = t.v[0]; const max = w.length > 7 ? 2 : 1; t.near = this.vocab.filter((x) => close(w, x, max)).slice(0, 12); });
    const f = this.run(q, limit, ok); const have = new Set(r.items); return { total: f.total, items: r.items.concat(f.items.filter((x) => !have.has(x))).slice(0, limit), fuzzy: f.total > r.total };
  }
}
