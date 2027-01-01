// Τι ανάλυση δηλώνει το όνομα ενός καναλιού ή μιας ταινίας.
import { tx } from '../i18n.js';
const TOK = [[/(^|[^a-z0-9])(8k|4320p?)(?![a-z0-9])/i, '8K', 6], [/(^|[^a-z0-9])(4k|uhd|2160p?)(?![a-z0-9])/i, '4K', 5], [/(^|[^a-z0-9])(fhd|full ?hd|1080[pi]?)(?![a-z0-9])/i, '1080p', 4], [/(^|[^a-z0-9])720p?(?![a-z0-9])/i, '720p', 3], [/(^|[^a-z0-9])(hd|hq)(?![a-z0-9])/i, 'HD', 3], [/(^|[^a-z0-9])(sd|lq|low|576p?|480p?|360p?)(?![a-z0-9])/i, 'SD', 1]];
const EXTRA = [[/hevc|h\.?265|x265/i, 'HEVC'], [/(^|[^a-z])raw([^a-z]|$)/i, 'RAW'], [/50 ?fps|60 ?fps/i, '50fps'], [/backup|(^|[^a-z])bk([^a-z]|$)/i, 'backup']];
export function label(name) { const t = TOK.find((x) => x[0].test(name)); const e = EXTRA.filter((x) => x[0].test(name)).map((x) => (x[1] === 'backup' ? tx('backup') : x[1])); return { t: [t ? t[1] : tx('Standard')].concat(e).join(' '), r: (t ? t[2] : 2) * 10 - e.length }; }
// Το όνομα χωρίς πρόθεμα χώρας, για αλφαβητική σειρά: «GR| Άλφα» πάει στο Α.
export const bare = (n) => String(n).replace(/^[\s|[(]*[A-Za-z]{2,3}\s*[|:\])•-]+\s*/, '').trim() || String(n);
