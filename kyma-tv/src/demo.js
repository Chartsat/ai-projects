// Εικονικό portal: τα ίδια σχήματα απαντήσεων με ένα πραγματικό, για τη δοκιμή της εφαρμογής.
import { slimChannels, slimEpg } from './shared/slim.js';
import { Index } from './shared/find.js';
function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const svg = (w, h, body) => 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${body}</svg>`);
const PAL = [['#0B2A3C', '#E8A33D', '#F4E3C1'], ['#2B0F2E', '#F05D5E', '#F9D9C2'], ['#102A1E', '#8FC93A', '#F2F5DE'], ['#1A1B41', '#6290C8', '#F1F7ED'], ['#3A1410', '#E4572E', '#FFE0B5'], ['#08262B', '#2EC4B6', '#E0FBFC'], ['#261C15', '#C9A227', '#F5EFE0'], ['#1F1135', '#B388EB', '#F7E1FF']];
function poster(title, i) {
  const r = rng(i * 7919 + 13); const [bg, a, c] = PAL[i % PAL.length]; let art = '';
  const k = i % 6;
  if (k === 0) { const y = 250 + r() * 90; art = `<circle cx="${140 + r() * 120}" cy="${y}" r="${70 + r() * 40}" fill="${a}"/>` + [0, 1, 2, 3].map((n) => `<path d="M0 ${350 + n * 42} Q100 ${320 + n * 42 + r() * 40} 200 ${350 + n * 42} T400 ${350 + n * 42} V600 H0Z" fill="${c}" opacity="${0.12 + n * 0.1}"/>`).join(''); }
  if (k === 1) art = Array.from({ length: 7 }, (_, n) => `<rect x="${20 + n * 52}" y="${120 + r() * 200}" width="40" height="500" fill="${n % 3 === 1 ? a : c}" opacity="${n % 3 === 1 ? 1 : 0.18 + r() * 0.3}"/>`).join('');
  if (k === 2) art = `<path d="M0 420 L120 ${190 + r() * 60} L210 330 L300 ${140 + r() * 80} L400 400 V600 H0Z" fill="${a}"/><path d="M0 480 L150 360 L260 440 L400 340 V600 H0Z" fill="${c}" opacity=".35"/><circle cx="310" cy="110" r="34" fill="${c}"/>`;
  if (k === 3) art = Array.from({ length: 6 }, (_, n) => `<circle cx="200" cy="260" r="${30 + n * 34}" fill="none" stroke="${n % 2 ? a : c}" stroke-width="${10 - n}" opacity="${1 - n * 0.12}"/>`).join('') + `<circle cx="200" cy="260" r="14" fill="${a}"/>`;
  if (k === 4) art = `<path d="M200 90 L330 400 H70Z" fill="${a}"/><path d="M200 90 L250 400 H150Z" fill="${c}" opacity=".5"/><rect x="0" y="400" width="400" height="6" fill="${c}"/>`;
  if (k === 5) art = Array.from({ length: 26 }, () => `<circle cx="${r() * 400}" cy="${60 + r() * 360}" r="${3 + r() * 20}" fill="${r() > 0.6 ? a : c}" opacity="${0.25 + r() * 0.7}"/>`).join('');
  const words = title.split(' '); const lines = []; words.forEach((w) => { const l = lines[lines.length - 1]; if (l && (l + ' ' + w).length < 14) lines[lines.length - 1] = l + ' ' + w; else lines.push(w); });
  const fs = lines.some((l) => l.length > 11) ? 38 : 48;
  return svg(400, 600, `<rect width="400" height="600" fill="${bg}"/>${art}<linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset=".55" stop-color="${bg}" stop-opacity="0"/><stop offset=".85" stop-color="${bg}"/></linearGradient><rect width="400" height="600" fill="url(#g)"/>` + lines.map((l, n) => `<text x="30" y="${560 - (lines.length - 1 - n) * (fs + 4)}" font-family="sans-serif" font-weight="700" font-size="${fs}" fill="${c}">${l}</text>`).join(''));
}
function chLogo(txt, i) { const [, a, c] = PAL[i % PAL.length]; const s = Math.min(64, Math.floor(390 / txt.length)); return svg(240, 136, `<text x="120" y="${68 + s * 0.35}" text-anchor="middle" font-family="sans-serif" font-weight="800" font-size="${s}" fill="${i % 3 ? c : a}">${txt}</text>` + (i % 2 ? `<rect x="20" y="112" width="200" height="8" fill="${a}"/>` : '')); }

const GENRES = [['1', 'GR | Γενικά'], ['2', 'GR | Ενημέρωση'], ['3', 'GR | Σινεμά'], ['4', 'GR | Αθλητικά'], ['5', 'GR | Παιδικά'], ['6', 'GR | Μουσική'], ['7', 'GR | Ντοκιμαντέρ'], ['8', 'DE | Allgemein'], ['9', 'IT | Generale'], ['10', 'FR | Généraliste'], ['11', 'TR | Ulusal'], ['99', 'XXX | Adults', 1]];
const NAMES = {
  1: ['Κανάλι Ένα', 'Ορίζοντας FHD', 'Ορίζοντας SD', 'Μεσόγειος TV', 'Πανόραμα', 'Βήτα TV', 'Ακρόπολις 1', 'Δίαυλος', 'Νησί TV'], 2: ['Ώρα 24', 'Βήμα News', 'Αγορά Live', 'Κόσμος 24'], 3: ['Σινέ Αιγαίο', 'Σινέ Αττική', 'Σινέ Νύχτα', 'Κλακέτα', 'Σινέ Ρετρό'], 4: ['Γήπεδο 1', 'Γήπεδο 2', 'Γήπεδο 3', 'Στίβος', 'Παρκέ'],
  5: ['Σβούρα', 'Χαρταετός', 'Μπαλόνι'], 6: ['Μπουζούκι', 'Ρυθμός', 'Βινύλιο'], 7: ['Πυξίδα', 'Βυθός', 'Άγρια Φύση', 'Χρονομηχανή'], 8: ['Kanal Nord', 'Alpenblick', 'Stadtfunk'], 9: ['Canale Blu', 'Piazza TV'], 10: ['Canal Rivière', 'Télé Midi'], 11: ['Kanal Boğaz', 'Anadolu Bir'], 99: ['Night 1', 'Night 2'],
};
const SHOWS = {
  1: ['Καλημέρα με καφέ', 'Το τραπέζι της Κυριακής', 'Δύο δρόμοι', 'Πρωινή παρέα', 'Ειδήσεις', 'Η γειτονιά', 'Σπίτι στη θάλασσα', 'Βραδινό σαλόνι', 'Το στοίχημα', 'Μια φορά στην Αθήνα'], 2: ['Ειδήσεις', 'Κεντρικό δελτίο', 'Η ώρα της οικονομίας', 'Ανταποκρίσεις', 'Καιρός', 'Πρώτη σελίδα', 'Ο κόσμος σε 30 λεπτά'],
  3: ['Το τελευταίο φεριμπότ', 'Νύχτα στον Πειραιά', 'Ο κηπουρός', 'Χειμερινή διαδρομή', 'Αλάτι', 'Η κλειδαριά', 'Δωμάτιο με θέα'], 4: ['Ζωντανά: ποδόσφαιρο', 'Ο αγώνας από την αρχή', 'Παρκέ: η ανάλυση', 'Στιγμιότυπα', 'Τένις, ημιτελικός', 'Πριν τη σέντρα'],
  5: ['Ο Τάκης ο χελώνας', 'Παραμύθια', 'Μικροί εξερευνητές', 'Το τρενάκι', 'Ζωγραφίζω'], 6: ['Λαϊκές στιγμές', 'Συναυλία', 'Δίσκοι της δεκαετίας', 'Νέες κυκλοφορίες'], 7: ['Τα νησιά του βορρά', 'Βαθύ μπλε', 'Το ταξίδι του πελαργού', 'Πόλεις κάτω από τη γη', 'Ηφαίστεια'],
  8: ['Morgenrunde', 'Nachrichten', 'Tatort Hafen', 'Abendschau'], 9: ['Buongiorno', 'Telegiornale', 'Il giardino'], 10: ['Le journal', 'Matinée', 'Cuisine du sud'], 11: ['Sabah', 'Haberler', 'Akşam dizisi'], 99: ['Late show'],
};
const DESC = ['Μια παρέα φίλων ξαναβρίσκεται μετά από χρόνια και ένα παλιό μυστικό αλλάζει τα σχέδιά τους.', 'Όλα όσα έγιναν σήμερα, με ανταποκρίσεις από την Ελλάδα και τον κόσμο.', 'Μια διαδρομή σε μέρη που δεν υπάρχουν στους χάρτες, με οδηγό όσους ζουν εκεί.', 'Νέο επεισόδιο. Η Ελένη αποφασίζει να μείνει στο νησί και ο Νίκος ψάχνει το γράμμα.'];
let CH = null;
function channels() {
  if (CH) return CH; CH = []; let id = 100; let n = 1;
  GENRES.forEach(([g]) => NAMES[g].forEach((t, i) => { const gr = GENRES.find((x) => x[0] === g)[1].slice(0, 2); CH.push({ id: String(id), name: (+g < 8 ? '' : gr + ': ') + t + (i % 3 === 0 && g !== '99' ? ' HD' : ''), short: t, number: String(n++), cmd: 'ffrt http://localhost/ch/' + id + '_', logo: id % 9 === 4 ? '' : chLogo(t.replace(/ (FHD|SD)$/, ''), id), tv_genre_id: g, censored: g === '99' ? 1 : 0, use_http_tmp_link: 1, use_load_balancing: 0, enable_tv_archive: ['1', '2', '4'].includes(g) ? 1 : 0, tv_archive_duration: 72, xmltv_id: g === '7' ? '' : 'ch' + id, hd: i % 3 === 0 ? 1 : 0 }); id++; }));
  return CH;
}
function schedule(c, from, to) {
  const out = []; const day0 = Math.floor((from - 86400) / 86400) * 86400;
  for (let d = day0; d < to; d += 86400) {
    const r = rng(Number(c.id) * 97 + d / 86400); let t = d; const shows = SHOWS[c.tv_genre_id]; let k = Math.floor(r() * shows.length);
    while (t < d + 86400) {
      const len = [25, 30, 45, 60, 60, 90, 120][Math.floor(r() * 7)] * 60; const e = Math.min(d + 86400, t + len);
      if (e > from && t < to) out.push({ id: c.id + '' + t, real_id: c.id + '_' + t, ch_id: c.id, name: shows[k % shows.length], descr: DESC[(k + Number(c.id)) % DESC.length], start_timestamp: t, stop_timestamp: e, mark_archive: c.enable_tv_archive && e < Date.now() / 1000 && t > Date.now() / 1000 - 72 * 3600 ? 1 : 0 });
      t = e; k += 1 + Math.floor(r() * 3);
    }
  }
  return out;
}
const VCAT = [['10', 'Ελληνικές ταινίες'], ['11', 'Δράση'], ['12', 'Κωμωδία'], ['13', 'Δράμα'], ['14', 'Ντοκιμαντέρ'], ['15', 'Για παιδιά'], ['16', 'DE Filme'], ['98', 'Adults', 1]];
const VT = ['Το τελευταίο φεριμπότ', 'Αλάτι', 'Νύχτα στον Πειραιά', 'Ο κηπουρός', 'Χειμερινή διαδρομή', 'Δωμάτιο με θέα', 'Η κλειδαριά', 'Γραμμή 4', 'Πέτρα και φως', 'Το στοίχημα', 'Μικρή Άρκτος', 'Καλοκαίρι δίχως τέλος', 'Ο φάρος', 'Δέκα βήματα', 'Η σιωπή των γλάρων', 'Ανάποδα', 'Κόκκινη κλωστή', 'Οι γείτονες', 'Μετά τη βροχή', 'Το πηγάδι', 'Ταξίδι στα Κύθηρα 2', 'Ουρανός από χαρτί', 'Η τρίτη πόρτα', 'Νότιος άνεμος'];
const ST = ['Η γειτονιά', 'Σπίτι στη θάλασσα', 'Δύο δρόμοι', 'Τμήμα Λιμανιού', 'Οι Καλλέργηδες', 'Μακρινή ακτή', 'Ο κύκλος', 'Βόρειο πέρασμα', 'Το εργαστήριο', 'Εννέα ζωές', 'Μετέωρα', 'Η κληρονόμος'];
const SCAT = [['20', 'Ελληνικές σειρές'], ['21', 'Αστυνομικά'], ['22', 'Δράμα'], ['23', 'Κωμωδία']];
let V = null; let SE = null;
function vods() { if (V) return V; V = []; const r = rng(5); for (let i = 0; i < 168; i++) { const t = i === 30 ? 'Το τελευταίο φεριμπότ 4K' : i === 61 ? 'Το τελευταίο φεριμπότ 720p' : VT[i % VT.length] + (i >= VT.length ? ' ' + (1 + Math.floor(i / VT.length)) : ''); V.push({ id: String(5000 + i), name: t, o_name: t, description: DESC[i % 4] + ' ' + DESC[(i + 2) % 4], director: 'Μ. Αλεξίου', actors: 'Ε. Παππά, Ν. Ράλλης, Κ. Δημητρίου', year: i === 30 || i === 61 ? V[0].year : String(2026 - Math.floor(r() * 30)), genres_str: VCAT[i % 7][1], screenshot_uri: poster(t, i), time: 84 + Math.floor(r() * 60), rating_imdb: (5.5 + r() * 3.4).toFixed(1), cmd: '/media/' + (5000 + i) + '.mpg', series: [], category_id: VCAT[i % 7][0], hd: 1 }); } return V; }
function sers() { if (SE) return SE; SE = []; const r = rng(9); for (let i = 0; i < 36; i++) { const t = ST[i % ST.length] + (i >= ST.length ? ' ' + (1 + Math.floor(i / ST.length)) : ''); SE.push({ id: 8000 + i + ':' + (8000 + i), name: t, description: DESC[(i + 1) % 4], year: String(2012 + Math.floor(r() * 14)), genres_str: SCAT[i % 4][1], screenshot_uri: poster(t, i + 40), rating_imdb: (6 + r() * 3).toFixed(1), director: '', actors: 'Ε. Παππά, Ν. Ράλλης', category_id: SCAT[i % 4][0], series: [], cmd: '' }); } return SE; }
const fold = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
function paged(rows, p, per = 14) { p = Math.max(1, Number(p) || 1); return { total_items: rows.length, max_page_items: per, data: rows.slice((p - 1) * per, p * per) }; }

export function handle(q, streamBase) {
  const a = q.type + '/' + q.action; const t = Date.now() / 1000;
  switch (a) {
    case 'stb/handshake': return { token: 'DEMO' + Math.floor(t / 1e6), random: 'a1b2' };
    case 'stb/get_profile': return { id: 1, status: 0, watchdog_timeout: 120, timeslot: 30 };
    case 'stb/do_auth': return true;
    case 'watchdog/get_events': return { data: [] };
    case 'account_info/get_main_info': return { mac: '00:1A:79:00:00:01', phone: 'December 31, 2027, 11:59 pm' };
    case 'itv/get_genres': return [{ id: '*', title: 'All' }].concat(GENRES.map(([id, title, c]) => ({ id, title, censored: c ? 1 : 0 })));
    case 'itv/get_all_channels': return { total_items: channels().length, data: channels() };
    case 'itv/get_ordered_list': return paged(channels().filter((c) => !q.genre || q.genre === '*' || c.tv_genre_id === q.genre), q.p);
    case 'itv/get_epg_info': { const o = {}; channels().forEach((c) => { if (c.tv_genre_id !== '6') o[c.id] = schedule(c, t - 3600, t + Math.min(168, q.period) * 3600); }); return { data: o }; }
    case 'itv/get_short_epg': { const c = channels().find((x) => x.id === String(q.ch_id)); return c ? schedule(c, t, t + 86400).slice(0, q.size || 10) : []; }
    case 'epg/get_simple_data_table': { const c = channels().find((x) => x.id === String(q.ch_id)); const d = new Date(q.date + 'T00:00:00').getTime() / 1000; return paged(schedule(c, d, d + 86400), q.p, 10); }
    case 'vod/get_categories': return [{ id: '*', title: 'All' }].concat(VCAT.map(([id, title, c]) => ({ id, title, censored: c ? 1 : 0 })));
    case 'series/get_categories': return [{ id: '*', title: 'All' }].concat(SCAT.map(([id, title]) => ({ id, title })));
    case 'vod/get_ordered_list': case 'series/get_ordered_list': {
      const ser = q.type === 'series'; const mid = q.movie_id && q.movie_id !== '0' && q.movie_id !== 0;
      if (ser && mid) { const n = Number(q.movie_id); return paged([1, 2, 3].slice(0, 1 + (n % 3)).map((s) => ({ id: q.movie_id + ':' + s, name: 'Season ' + s, cmd: 'eyJzZXJpZXM' + n + 's' + s, series: Array.from({ length: 6 + ((n + s) % 5) }, (_, i) => i + 1) })), q.p); }
      let rows = (ser ? sers() : vods()).slice(); if (q.category && q.category !== '*') rows = rows.filter((v) => v.category_id === String(q.category));
      if (q.search) rows = rows.filter((v) => fold(v.name).includes(fold(q.search)));
      if (q.sortby === 'name') rows.sort((x, y) => x.name.localeCompare(y.name, 'el'));
      if (q.sortby === 'rating') rows.sort((x, y) => y.rating_imdb - x.rating_imdb);
      return paged(rows, q.p);
    }
    case 'itv/create_link': case 'vod/create_link': case 'tv_archive/create_link': return { id: 1, cmd: 'ffmpeg ' + (streamBase || 'http://demo.invalid') + '/stream/' + q.type + '/' + encodeURIComponent(String(q.cmd || '').replace(/\W+/g, '').slice(-16)) + (q.series ? '-' + q.series : '') + '.mp4', error: '' };
    default: return [];
  }
}
let IX = null;
export async function demoFind(q) { if (!IX) { IX = [new Index(vods(), (x) => x.name), new Index(sers(), (x) => x.name)]; await Promise.all(IX.map((i) => i.build())); } return IX.map((i) => i.find(q, 60).items); }
// Αντικαθιστά την υπηρεσία όταν επιλέγεις «Δοκιμή με δείγμα».
export async function demoCall(path, body) {
  await new Promise((r) => setTimeout(r, 40));
  if (path !== '/portal') return { status: 200, type: '', host: 'demo' };
  let js = handle(body.params);
  if (body.slim === 'channels') js = slimChannels(js); if (body.slim === 'epg') js = slimEpg(js, body.want);
  return { status: 200, url: body.endpoint, data: { js } };
}
