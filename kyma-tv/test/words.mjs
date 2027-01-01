// Κάθε μήνυμα του κώδικα υπάρχει σε κάθε μετάφραση, με τα ίδια σημεία {…}, και τίποτα δεν περισσεύει.
import { readFileSync, readdirSync } from 'fs';
const files = (d) => readdirSync(d, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(d + '/' + f.name) : /\.js$/.test(f.name) ? [d + '/' + f.name] : []));
const keys = new Set(); const un = (s) => s.replace(/\\(.)/g, '$1'); const Q = "'((?:[^'\\\\]|\\\\.)*)'";
files('src').forEach((f) => { const s = readFileSync(f, 'utf8'); for (const m of s.matchAll(new RegExp('\\btxk?\\(' + Q, 'g'))) keys.add(un(m[1])); for (const m of s.matchAll(new RegExp('\\btxn\\((?:[^(),\']|\\([^()]*\\))*(?:\\([^()]*\\))?,\\s*' + Q + ',\\s*' + Q, 'g'))) { keys.add(un(m[1])); keys.add(un(m[2])); } });
const holes = (s) => (s.match(/\{\w+\}/g) || []).sort().join(); let bad = 0;
if (process.argv.includes('--list')) { console.log(JSON.stringify([...keys], null, 1)); process.exit(0); }
readdirSync('lang').forEach((f) => {
  const d = JSON.parse(readFileSync('lang/' + f, 'utf8')); const no = [...keys].filter((k) => !d[k]); const extra = Object.keys(d).filter((k) => !keys.has(k)); const wrong = [...keys].filter((k) => d[k] && holes(k) !== holes(d[k]) && !/^\{n\}/.test(k)); bad += no.length + extra.length + wrong.length;
  console.log(no.length + extra.length + wrong.length ? 'FAIL' : 'ok  ', f, Object.keys(d).length + ' μηνύματα', no.length ? '\n  λείπουν: ' + no.join(' ¦ ') : '', extra.length ? '\n  περισσεύουν: ' + extra.join(' ¦ ') : '', wrong.length ? '\n  λάθος {…}: ' + wrong.join(' ¦ ') : '');
});
process.exit(bad ? 1 : 0);
