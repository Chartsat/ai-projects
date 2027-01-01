// Δείγμα με επινοημένα κανάλια, ταινίες και σειρές. Απαντά όπως ένας διακομιστής Xtream, οπότε η
// εφαρμογή τρέχει τον ίδιο ακριβώς κώδικα με μια κανονική σύνδεση.
import { xc } from './shared/xc.js';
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

const EL = {
GENRES: [['1', 'GR | Γενικά'], ['2', 'GR | Ενημέρωση'], ['3', 'GR | Σινεμά'], ['4', 'GR | Αθλητικά'], ['5', 'GR | Παιδικά'], ['6', 'GR | Μουσική'], ['7', 'GR | Ντοκιμαντέρ'], ['8', 'DE | Allgemein'], ['9', 'IT | Generale'], ['10', 'FR | Généraliste'], ['11', 'TR | Ulusal'], ['99', 'XXX | Adults', 1]],
NAMES: {
  1: ['Κανάλι Ένα', 'Ορίζοντας FHD', 'Ορίζοντας SD', 'Μεσόγειος TV', 'Πανόραμα', 'Βήτα TV', 'Ακρόπολις 1', 'Δίαυλος', 'Νησί TV'], 2: ['Ώρα 24', 'Βήμα News', 'Αγορά Live', 'Κόσμος 24'], 3: ['Σινέ Αιγαίο', 'Σινέ Αττική', 'Σινέ Νύχτα', 'Κλακέτα', 'Σινέ Ρετρό'], 4: ['Γήπεδο 1', 'Γήπεδο 2', 'Γήπεδο 3', 'Στίβος', 'Παρκέ'],
  5: ['Σβούρα', 'Χαρταετός', 'Μπαλόνι'], 6: ['Μπουζούκι', 'Ρυθμός', 'Βινύλιο'], 7: ['Πυξίδα', 'Βυθός', 'Άγρια Φύση', 'Χρονομηχανή'], 8: ['Kanal Nord', 'Alpenblick', 'Stadtfunk'], 9: ['Canale Blu', 'Piazza TV'], 10: ['Canal Rivière', 'Télé Midi'], 11: ['Kanal Boğaz', 'Anadolu Bir'], 99: ['Night 1', 'Night 2'],
},
SHOWS: {
  1: ['Καλημέρα με καφέ', 'Το τραπέζι της Κυριακής', 'Δύο δρόμοι', 'Πρωινή παρέα', 'Ειδήσεις', 'Η γειτονιά', 'Σπίτι στη θάλασσα', 'Βραδινό σαλόνι', 'Το στοίχημα', 'Μια φορά στην Αθήνα'], 2: ['Ειδήσεις', 'Κεντρικό δελτίο', 'Η ώρα της οικονομίας', 'Ανταποκρίσεις', 'Καιρός', 'Πρώτη σελίδα', 'Ο κόσμος σε 30 λεπτά'],
  3: ['Το τελευταίο φεριμπότ', 'Νύχτα στον Πειραιά', 'Ο κηπουρός', 'Χειμερινή διαδρομή', 'Αλάτι', 'Η κλειδαριά', 'Δωμάτιο με θέα'], 4: ['Ζωντανά: ποδόσφαιρο', 'Ο αγώνας από την αρχή', 'Παρκέ: η ανάλυση', 'Στιγμιότυπα', 'Τένις, ημιτελικός', 'Πριν τη σέντρα'],
  5: ['Ο Τάκης ο χελώνας', 'Παραμύθια', 'Μικροί εξερευνητές', 'Το τρενάκι', 'Ζωγραφίζω'], 6: ['Λαϊκές στιγμές', 'Συναυλία', 'Δίσκοι της δεκαετίας', 'Νέες κυκλοφορίες'], 7: ['Τα νησιά του βορρά', 'Βαθύ μπλε', 'Το ταξίδι του πελαργού', 'Πόλεις κάτω από τη γη', 'Ηφαίστεια'],
  8: ['Morgenrunde', 'Nachrichten', 'Revier Hafen', 'Abendschau'], 9: ['Buongiorno', 'Telegiornale', 'Il giardino'], 10: ['Le journal', 'Matinée', 'Cuisine du sud'], 11: ['Sabah', 'Haberler', 'Akşam dizisi'], 99: ['Late show'],
},
DESC: ['Μια παρέα φίλων ξαναβρίσκεται μετά από χρόνια και ένα παλιό μυστικό αλλάζει τα σχέδιά τους.', 'Όλα όσα έγιναν σήμερα, με ανταποκρίσεις από την Ελλάδα και τον κόσμο.', 'Μια διαδρομή σε μέρη που δεν υπάρχουν στους χάρτες, με οδηγό όσους ζουν εκεί.', 'Νέο επεισόδιο. Η Ελένη αποφασίζει να μείνει στο νησί και ο Νίκος ψάχνει το γράμμα.'],
VCAT: [['10', 'Ελληνικές ταινίες'], ['11', 'Δράση'], ['12', 'Κωμωδία'], ['13', 'Δράμα'], ['14', 'Ντοκιμαντέρ'], ['15', 'Για παιδιά'], ['16', 'DE Filme'], ['98', 'Adults', 1]],
VT: ['Το τελευταίο φεριμπότ', 'Αλάτι', 'Νύχτα στον Πειραιά', 'Ο κηπουρός', 'Χειμερινή διαδρομή', 'Δωμάτιο με θέα', 'Η κλειδαριά', 'Γραμμή 4', 'Πέτρα και φως', 'Το στοίχημα', 'Μικρή Άρκτος', 'Καλοκαίρι δίχως τέλος', 'Ο φάρος', 'Δέκα βήματα', 'Η σιωπή των γλάρων', 'Ανάποδα', 'Κόκκινη κλωστή', 'Οι γείτονες', 'Μετά τη βροχή', 'Το πηγάδι', 'Ταξίδι στα Κύθηρα 2', 'Ουρανός από χαρτί', 'Η τρίτη πόρτα', 'Νότιος άνεμος'],
ST: ['Η γειτονιά', 'Σπίτι στη θάλασσα', 'Δύο δρόμοι', 'Τμήμα Λιμανιού', 'Οι Καλλέργηδες', 'Μακρινή ακτή', 'Ο κύκλος', 'Βόρειο πέρασμα', 'Το εργαστήριο', 'Εννέα ζωές', 'Μετέωρα', 'Η κληρονόμος'],
SCAT: [['20', 'Ελληνικές σειρές'], ['21', 'Αστυνομικά'], ['22', 'Δράμα'], ['23', 'Κωμωδία']],
X: { cast: 'Ε. Παππά, Ν. Ράλλης, Κ. Δημητρίου', dir: 'Μ. Αλεξίου', ep: 'Το γράμμα', show: 'Σειρά', best: 'Το τελευταίο φεριμπότ' },
};
const EN = {
GENRES: [['1', 'UK | General'], ['2', 'UK | News'], ['3', 'UK | Cinema'], ['4', 'UK | Sports'], ['5', 'UK | Kids'], ['6', 'UK | Music'], ['7', 'UK | Documentaries'], ['8', 'DE | Allgemein'], ['9', 'IT | Generale'], ['10', 'FR | Généraliste'], ['11', 'TR | Ulusal'], ['99', 'XXX | Adults', 1]],
NAMES: {
  1: ['Harbor One', 'Skyline FHD', 'Skyline SD', 'Meridian TV', 'Panorama', 'Beta TV', 'Lantern 1', 'Junction', 'Island TV'], 2: ['Hour 24', 'Open Desk News', 'Market Live', 'World 24'], 3: ['Reel Coast', 'Reel City', 'Reel Night', 'Clapper', 'Reel Retro'], 4: ['Stadium 1', 'Stadium 2', 'Stadium 3', 'Track', 'Hardwood'],
  5: ['Spinning Top', 'Kite', 'Balloon'], 6: ['Strings', 'Rhythm', 'Vinyl'], 7: ['Compass', 'Deep Blue', 'Wild Ground', 'Time Machine'], 8: ['Kanal Nord', 'Alpenblick', 'Stadtfunk'], 9: ['Canale Blu', 'Piazza TV'], 10: ['Canal Rivière', 'Télé Midi'], 11: ['Kanal Boğaz', 'Anadolu Bir'], 99: ['Night 1', 'Night 2'],
},
SHOWS: {
  1: ['Coffee at Eight', 'The Sunday Table', 'Two Roads', 'Morning Company', 'News', 'The Neighborhood', 'House by the Sea', 'Late Lounge', 'The Wager', 'Once in the City'], 2: ['News', 'Evening Bulletin', 'The Money Hour', 'Field Reports', 'Weather', 'Front Page', 'The World in 30 Minutes'],
  3: ['The Last Ferry', 'Night at the Harbor', 'The Gardener', 'Winter Route', 'Salt Road', 'The Keyhole', 'Room Above the Bay'], 4: ['Live: football', 'The Match from the Start', 'Courtside Talk', 'Highlights', 'Tennis, semi-final', 'Before Kick-off'],
  5: ['Tommy the Tortoise', 'Bedtime Tales', 'Little Explorers', 'The Small Train', 'Let’s Draw'], 6: ['Folk Moments', 'In Concert', 'Records of the Decade', 'New Releases'], 7: ['Islands of the North', 'Below the Waves', 'Journey of the Stork', 'Cities Under Ground', 'Volcanoes'],
  8: ['Morgenrunde', 'Nachrichten', 'Revier Hafen', 'Abendschau'], 9: ['Buongiorno', 'Telegiornale', 'Il giardino'], 10: ['Le journal', 'Matinée', 'Cuisine du sud'], 11: ['Sabah', 'Haberler', 'Akşam dizisi'], 99: ['Late show'],
},
DESC: ['A group of friends meets again after many years, and an old secret changes their plans.', 'Everything that happened today, with reports from home and around the world.', 'A journey to places that are on no map, guided by the people who live there.', 'New episode. Helen decides to stay on the island while Nick looks for the letter.'],
VCAT: [['10', 'Independent films'], ['11', 'Action'], ['12', 'Comedy'], ['13', 'Drama'], ['14', 'Documentary'], ['15', 'For kids'], ['16', 'DE Filme'], ['98', 'Adults', 1]],
VT: ['The Last Ferry', 'Salt Road', 'Night at the Harbor', 'The Gardener', 'Winter Route', 'Room Above the Bay', 'The Keyhole', 'Platform 4', 'Stone and Light', 'The Wager', 'Little Bear', 'Endless August', 'The Lighthouse Keeper', 'Ten Steps', 'The Quiet of Gulls', 'Upside Down', 'Red Thread', 'The Neighbors', 'After the Rain', 'The Old Well', 'Trip to the Cape 2', 'Paper Sky', 'The Third Door', 'South Wind'],
ST: ['The Neighborhood', 'House by the Sea', 'Two Roads', 'Harbor Precinct', 'The Callaways', 'Far Shore', 'The Circle', 'Northern Pass', 'The Workshop', 'Nine Chances', 'High Rocks', 'The Heiress'],
SCAT: [['20', 'Local series'], ['21', 'Crime'], ['22', 'Drama'], ['23', 'Comedy']],
X: { cast: 'E. Parker, N. Reed, K. Dawson', dir: 'M. Alder', ep: 'The letter', show: 'Series', best: 'The Last Ferry' },
};
let { GENRES, NAMES, SHOWS, DESC, VCAT, VT, ST, SCAT, X } = EL;
// Ελληνικοί τίτλοι όταν η εφαρμογή είναι στα ελληνικά, αγγλικοί σε κάθε άλλη γλώσσα.
export function demoSpeaks(l) { ({ GENRES, NAMES, SHOWS, DESC, VCAT, VT, ST, SCAT, X } = l === 'el' ? EL : EN); CH = V = SE = null; }
let CH = null; let V = null; let SE = null;
function channels() {
  if (CH) return CH; CH = []; let id = 100; let n = 1;
  GENRES.forEach(([g]) => NAMES[g].forEach((t, i) => { const gr = GENRES.find((x) => x[0] === g)[1].slice(0, 2); CH.push({ id: String(id), g, short: t, num: n, name: (+g < 8 ? '' : gr + ': ') + t + (i % 3 === 0 && g !== '99' ? ' HD' : ''), logo: id % 9 === 4 ? '' : chLogo(t.replace(/ (FHD|SD)$/, ''), id), cen: g === '99' ? 1 : 0, arch: ['1', '2', '4'].includes(g) ? 1 : 0, x: g === '7' ? '' : 'ch' + id }); n++; id++; }));
  return CH;
}
// Το πρόγραμμα ενός καναλιού ως [αρχή, τέλος, τίτλος, περιγραφή, id, υπάρχει στο αρχείο].
function schedule(c, from, to) {
  const out = []; const day0 = Math.floor((from - 86400) / 86400) * 86400; const t0 = Date.now() / 1000;
  for (let d = day0; d < to; d += 86400) {
    const r = rng(Number(c.id) * 97 + d / 86400); let t = d; const shows = SHOWS[c.g]; let k = Math.floor(r() * shows.length);
    while (t < d + 86400) {
      const len = [25, 30, 45, 60, 60, 90, 120][Math.floor(r() * 7)] * 60; const e = Math.min(d + 86400, t + len);
      if (e > from && t < to) out.push([t, e, shows[k % shows.length], DESC[(k + Number(c.id)) % DESC.length], c.id + '' + t, c.arch && e < t0 && t > t0 - 72 * 3600 ? 1 : 0]);
      t = e; k += 1 + Math.floor(r() * 3);
    }
  }
  return out;
}
function vods() { if (V) return V; V = []; const r = rng(5); for (let i = 0; i < 168; i++) { const t = i === 30 ? X.best + ' 4K' : i === 61 ? X.best + ' 720p' : VT[i % VT.length] + (i >= VT.length ? ' ' + (1 + Math.floor(i / VT.length)) : ''); V.push({ num: i + 1, name: t, stream_type: 'movie', stream_id: 5000 + i, stream_icon: poster(t, i), plot: DESC[i % 4] + ' ' + DESC[(i + 2) % 4], year: i === 30 || i === 61 ? V[0].year : String(2026 - Math.floor(r() * 30)), genre: VCAT[i % 7][1], dur: 84 + Math.floor(r() * 60), rating: (5.5 + r() * 3.4).toFixed(1), added: String(1800000000 - i), category_id: VCAT[i % 7][0], container_extension: 'mkv' }); } return V; }
function sers() { if (SE) return SE; SE = []; const r = rng(9); for (let i = 0; i < 36; i++) { const t = ST[i % ST.length] + (i >= ST.length ? ' ' + (1 + Math.floor(i / ST.length)) : ''); SE.push({ num: i + 1, name: t, series_id: 8000 + i, plot: DESC[(i + 1) % 4], releaseDate: String(2012 + Math.floor(r() * 14)) + '-01-01', genre: SCAT[i % 4][1], cover: poster(t, i + 40), rating: (6 + r() * 3).toFixed(1), director: '', cast: X.cast, last_modified: String(1800000000 - i), category_id: SCAT[i % 4][0] }); } return SE; }
const cats = (l) => l.map(([id, t]) => ({ category_id: id, category_name: t, parent_id: 0 }));
const listing = (rows) => ({ epg_listings: rows.map((p) => ({ id: p[4], title: p[2], description: p[3], start_timestamp: String(p[0]), stop_timestamp: String(p[1]), has_archive: p[5] })) });
const t = () => Date.now() / 1000;

// Όλο το πρόγραμμα μαζί. Τα μουσικά κανάλια λείπουν επίτηδες, για να φαίνεται και η άλλη διαδρομή.
export function programs(from, to) { const o = {}; channels().forEach((c) => { if (c.g !== '6') o[c.id] = schedule(c, from, to); }); return o; }
// Οι απαντήσεις του player_api.php για το δείγμα.
export function api(q) {
  switch (q.action) {
    case 'get_live_categories': return cats(GENRES);
    case 'get_vod_categories': return cats(VCAT);
    case 'get_series_categories': return cats(SCAT);
    case 'get_live_streams': return channels().map((c) => ({ num: c.num, name: c.name, stream_type: 'live', stream_id: +c.id, stream_icon: c.logo, epg_channel_id: c.x || null, is_adult: String(c.cen), category_id: c.g, tv_archive: c.arch, tv_archive_duration: c.arch ? 3 : 0 }));
    case 'get_vod_streams': return vods();
    case 'get_vod_info': { const v = vods().find((x) => String(x.stream_id) === String(q.vod_id)); return v ? { info: { plot: v.plot, director: X.dir, cast: X.cast, genre: v.genre, releasedate: v.year + '-03-01', duration_secs: v.dur * 60, rating: v.rating, movie_image: v.stream_icon }, movie_data: { stream_id: v.stream_id, container_extension: 'mkv' } } : {}; }
    case 'get_series': return sers();
    case 'get_series_info': {
      const n = Number(q.series_id); const eps = {}; const ss = [1, 2, 3].slice(0, 1 + (n % 3));
      ss.forEach((s) => { eps[s] = Array.from({ length: 6 + ((n + s) % 5) }, (_, i) => ({ id: String(n * 100 + (s - 1) * 20 + i + 1), episode_num: i + 1, title: `${X.show} - S0${s}E0${i + 1} - ${i === 1 ? X.ep : ''}`, container_extension: 'mp4', season: s, info: { duration_secs: 2700 } })); });
      return { seasons: ss.map((s) => ({ season_number: s, name: 'Season ' + s })), info: {}, episodes: eps };
    }
    case 'get_short_epg': { const c = channels().find((x) => x.id === String(q.stream_id)); return listing(c ? schedule(c, t(), t() + 86400).slice(0, Number(q.limit) || 4) : []); }
    case 'get_simple_data_table': { const c = channels().find((x) => x.id === String(q.stream_id)); return listing(c ? schedule(c, t() - 3 * 86400, t() + 2 * 86400) : []); }
    default: return { user_info: { auth: 1, status: 'Active', exp_date: '1830000000', max_connections: '1', active_cons: '0', allowed_output_formats: ['m3u8', 'ts'] }, server_info: { timezone: 'Europe/Athens' } };
  }
}
export const DEMO = { type: 'xtream', url: 'http://demo.invalid', login: 'demo', password: 'demo' };
const json = async (url) => api(Object.fromEntries(new URL(url).searchParams));
// Αντικαθιστά την υπηρεσία όταν επιλέγεις «Δοκιμή με δείγμα».
export async function demoCall(path, body) {
  await new Promise((r) => setTimeout(r, 40));
  if (path === '/xc') return { r: await xc(body, json) };
  if (path === '/xmltv') return { programs: programs(body.from, body.to), matched: channels().length, channels: channels().length, count: 0 };
  if (path === '/variants') return { audio: false, list: [[1920, 1080, 6200000], [1280, 720, 3100000], [854, 480, 1400000]].map(([w, h, bw]) => ({ w, h, bw, url: body.url })) };
  return { status: 200, type: '', host: 'demo' };
}
