import { build } from 'esbuild';
import { mkdirSync, rmSync, cpSync, writeFileSync, readFileSync, readdirSync } from 'fs';
const out = 'dist/app';
rmSync(out, { recursive: true, force: true });
mkdirSync(out + '/service', { recursive: true });
cpSync('app', out, { recursive: true });
const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
await build({ entryPoints: ['src/main.js'], bundle: true, format: 'iife', target: 'chrome76', outfile: out + '/app.js', minify: process.argv.includes('--min'), define: { __VERSION__: JSON.stringify(pkg.version) }, charset: 'utf8', legalComments: 'none' });
await build({ entryPoints: ['src/style.css'], bundle: true, target: 'chrome76', outfile: out + '/app.css', external: ['*.woff2'], minify: process.argv.includes('--min') });
const r = await build({ entryPoints: ['service/index.js'], bundle: true, format: 'cjs', platform: 'node', target: 'node10', write: false, charset: 'utf8' });
// Ένα αρχείο, χωρίς τίποτα δηλωμένο στο ανώτατο επίπεδο: έτσι ξεκινά και στο Tizen 9/10.
const code = r.outputFiles[0].text;
writeFileSync(out + '/service/index.js', `(function (require, host) {\nvar module = { exports: {} }, exports = module.exports;\n${code}\nif (host && host.exports) for (var k in module.exports) host.exports[k] = module.exports[k];\n})(typeof require === 'function' ? require : null, typeof module === 'object' ? module : null);\n`);
// Κάθε μετάφραση σε δικό της αρχείο: η τηλεόραση διαβάζει μόνο αυτήν που χρειάζεται.
mkdirSync(out + '/lang');
readdirSync('lang').forEach((f) => writeFileSync(out + '/lang/' + f.replace('.json', '.js'), 'KYMA_LANG=' + JSON.stringify(JSON.parse(readFileSync('lang/' + f, 'utf8')))));
const cfg = readFileSync('app/config.xml', 'utf8').replace('__VERSION__', pkg.version);
writeFileSync(out + '/config.xml', cfg);
console.log('built', pkg.version);
