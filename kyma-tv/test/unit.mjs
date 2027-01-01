import { build } from 'esbuild'; import { writeFileSync, mkdirSync, readFileSync } from 'fs'; import assert from 'assert';
mkdirSync('dist/test', { recursive: true }); writeFileSync('dist/test/in.js', "export { Index } from '../../src/shared/find.js'; export { variants } from '../../src/shared/hls.js'; export { bareTitle, label, langName, choose } from '../../src/quality.js'; export * from '../../src/i18n.js'; export { M3u, catchup } from '../../src/shared/m3u.js';");
globalThis.window = { addEventListener() {}, KYMA_LANGS: { el: JSON.parse(readFileSync('lang/el.json', 'utf8')) } }; globalThis.document = { documentElement: {} }; await build({ entryPoints: ['dist/test/in.js'], bundle: true, format: 'esm', outfile: 'dist/test/out.mjs', logLevel: 'error' }); const M = await import('../dist/test/out.mjs'); await M.setLang('el');
let ok = 0; const t = (n, f) => { try { f(); ok++; console.log('ok  ', n); } catch (e) { console.log('FAIL', n, e.message.slice(0, 200)); } };
const T = ['Το τελευταίο φεριμπότ', 'Ευτυχία', 'Ο Χάρτινος Ουρανός', 'GR: Έξοδος 1826 (2017)', 'The Matrix', 'Matrix Reloaded', 'Ψυχή βαθιά', 'Το ξέφρενο ταξίδι', 'Λούφα και Παραλλαγή', 'Spider-Man: No Way Home', 'Breaking Bad', 'Μπαμπάς με δόσεις', 'Θηλυκός εγκέφαλος', 'Η άγνωστος', 'Aliens', 'Alien', 'Σπίτι δίπλα στο ποτάμι'];
const ix = new M.Index(T.map((x, i) => ({ t: x, i })), (x) => x.t); await ix.build(); const f = (q) => ix.find(q).items.map((x) => x.t);
t('τόνοι και κεφαλαία', () => assert.equal(f('ΦΕΡΙΜΠΟΤ')[0], T[0])); t('greeklish', () => { assert.equal(f('feribot')[0], T[0]); assert.equal(f('eytyxia')[0], T[1]); assert.equal(f('hartinos ouranos')[0], T[2]); assert.equal(f('xartinos')[0], T[2]); assert.equal(f('psixi')[0], T[6]); assert.equal(f('loufa')[0], T[8]); assert.equal(f('mpampas')[0], T[11]); assert.equal(f('thilikos')[0], T[12]); assert.equal(f('ksefreno')[0], T[7]); });
t('σειρά λέξεων δεν μετρά', () => assert.equal(f('home spider')[0], T[9])); t('ακριβής τίτλος πρώτος', () => { assert.equal(f('alien')[0], 'Alien'); assert.equal(f('matrix')[0] === 'The Matrix' || f('matrix')[0] === 'Matrix Reloaded', true); }); t('μισή λέξη', () => assert.equal(f('brea ba')[0], T[10])); t('ορθογραφικό λάθος', () => { assert.equal(f('matirx')[0].includes('Matrix'), true); assert.equal(f('breking')[0], T[10]); assert.equal(f('παραλαγη')[0], T[8]); }); t('άσχετο δεν βγάζει τίποτα', () => assert.equal(f('ποδόσφαιρο').length, 0)); t('αριθμός', () => assert.equal(f('1826')[0], T[3]));
t('master m3u8', () => { const v = M.variants('#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=800000,RESOLUTION=640x360\nlow.m3u8\n#EXT-X-STREAM-INF:AVERAGE-BANDWIDTH=1,BANDWIDTH=6000000,RESOLUTION=1920x1080,CODECS="avc1"\nhi/i.m3u8?a=1\n#EXT-X-STREAM-INF:BANDWIDTH=3000000,RESOLUTION=1280x720\nmid.m3u8', 'http://h:80/x/m.m3u8'); assert.deepEqual(v.list.map((x) => x.h), [1080, 720, 360]); assert.equal(v.list[0].url, 'http://h/x/hi/i.m3u8?a=1'); assert.equal(M.choose(v, 720, 0).h, 720); assert.equal(M.choose(v, 0, 900).h, 720); assert.equal(M.choose(v, 0, 0), null); });
t('ετικέτες ανάλυσης', () => { assert.equal(M.label('GR| ΕΡΤ1 FHD').t, '1080p'); assert.equal(M.label('SPORT 4K HEVC').t, '4K HEVC'); assert.equal(M.label('Κανάλι').t, 'Κανονική'); assert.equal(M.bareTitle('EN - Dune (2021) [4K HDR10]'), 'Dune'); assert.equal(M.bareTitle('Αλάτι 1080p'), 'Αλάτι'); });
t('γλώσσες', () => { assert.equal(M.langName('gre'), 'Ελληνικά'); assert.equal(M.langName('eng'), 'Αγγλικά'); assert.equal(M.langName('und'), ''); });
const big = Array.from({ length: 120000 }, (_, i) => ({ t: ['Ταξίδι', 'The Lost', 'Νύχτα', 'Return of', 'Σκιά'][i % 5] + ' ' + (i * 7919 % 99991).toString(36) + ' ' + ['ήλιος', 'river', 'πόλη'][i % 3] })); const B = new M.Index(big, (x) => x.t); let a = performance.now(); await B.build(4000); const b1 = performance.now() - a; a = performance.now(); for (const q of ['ταξ', 'ταξίδι ήλ', 'lost river', 'skia poli']) B.find(q); const b2 = (performance.now() - a) / 4; a = performance.now(); B.find('ταχιδι'); console.log(`     120.000 τίτλοι: ευρετήριο ${Math.round(b1)} ms, αναζήτηση ${Math.round(b2)} ms, με λάθος ${Math.round(performance.now() - a)} ms`);
// M3U
const L = new M.M3u('http://h/p/list.m3u'); `#EXTM3U url-tvg="http://g/epg.xml.gz,http://g/b.xml" catchup="shift"
#EXTINF:-1 tvg-id="one.gr" tvg-name="One TV" tvg-logo="http://l/1.png" group-title="News;GR" tvg-chno="7",One, the channel
http://h/live/1.m3u8|User-Agent=Box%2F1&Referer=http://x
#EXTINF:-1 group-title='Κινηματογράφος',Ταινία (2019)
http://h/movie/u/p/5.mkv
#EXTINF:-1 group-title="Shows",My Show S01 E02 - Second
http://h/series/u/p/12.mp4
#EXTINF:-1 group-title="Shows",My Show S01E01
http://h/series/u/p/11.mp4
#EXTINF:-1,Plain
#EXTGRP:Other
#EXTVLCOPT:http-user-agent=VLC/3
../rel/2.ts
#EXTINF:-1 group-title="News;GR",One, the channel
http://h/live/1b.m3u8`.split('\n').forEach((x) => L.line(x + '\r')); L.end();
t('M3U: κανάλια, κόμμα στο όνομα, δικό τους user agent', () => { const c = L.live[0]; assert.equal(L.live.length, 3); assert.equal(c.n, 'One, the channel'); assert.equal(c.cmd, 'http://h/live/1.m3u8'); assert.equal(c.ua, 'Box/1'); assert.equal(c.num, 7); assert.equal(c.x, 'one.gr'); assert.equal(c.a, 72); assert.equal(L.cats.live[0].t, 'News'); assert.notEqual(c.id, L.live[2].id); assert.equal(L.epg, 'http://g/epg.xml.gz'); });
t('M3U: σχετική διεύθυνση και #EXTGRP', () => { const c = L.live[1]; assert.equal(c.cmd, 'http://h/rel/2.ts'); assert.equal(c.ua, 'VLC/3'); assert.equal(L.cats.live[1].t, 'Other'); });
t('M3U: ταινίες και σειρές χωριστά', () => { assert.equal(L.vod[0].t, 'Ταινία (2019)'); assert.equal(L.vod[0].y, '2019'); assert.equal(L.series.length, 1); assert.equal(L.series[0].t, 'My Show'); const s = L.seasons(L.series[0].id); assert.deepEqual(s[0].eps.map((e) => [e.n, e.t]), [[1, ''], [2, 'Second']]); });
t('M3U: replay', () => { const at = Date.UTC(2027, 0, 1, 18, 0) / 1000; const f = (cu, cmd) => M.catchup({ cu, cmd }, at, at + 3600, at + 9000); assert.equal(f(['shift', ''], 'http://h/a.m3u8'), `http://h/a.m3u8?utc=${at}&lutc=${at + 9000}`); assert.equal(f(['default', 'http://h/x?s={utc}&d={duration}&o=${offset}'], ''), `http://h/x?s=${at}&d=3600&o=9000`); assert.equal(f(['append', '?a={Y}{m}{d}'], 'http://h/a.ts'), 'http://h/a.ts?a=20270101'); assert.equal(f(['xc', ''], 'http://h:80/u/p/44'), 'http://h:80/timeshift/u/p/62/2027-01-01:18-00/44.ts'); assert.equal(f(['flussonic', ''], 'http://h/one/index.m3u8?t=1'), `http://h/one/archive-${at}-3600.m3u8?t=1`); });
// γλώσσα
t('γλώσσα και ώρα', () => { assert.equal(M.tx('Home'), 'Αρχική'); assert.equal(M.txn(1, '{n} channel', '{n} channels'), '1 κανάλι'); assert.equal(M.txn(1200, '{n} channel', '{n} channels'), '1.200 κανάλια'); assert.match(M.hm(0), /^\d\d:\d\d$/); });
await M.setLang('en', '12'); t('αγγλικά, 12ωρο, κλειδί με |', () => { assert.equal(M.tx('Off|subtitles'), 'Off'); assert.equal(M.tx('Home'), 'Home'); assert.match(M.hm(0), /^\d+:\d\d [AP]M$/); });
console.log(ok, '/ 17'); process.exit(ok === 17 ? 0 : 1);
