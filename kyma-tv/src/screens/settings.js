// Ρυθμίσεις και διάγνωση.
import { $, $$, esc, h, ico, plural, longDate, hm } from '../util.js';
import { S, settings } from '../store.js';
import { lib, hidden, dropCache, bus } from '../library.js';
import * as epg from '../epg.js';
import { menu, input, confirm, toast } from '../ui/modal.js';
import { explain } from '../errors.js';
import { info, serviceLog, ensureService } from '../bridge.js';
import { PIC, SIZE, subSize } from '../play.js';
import { app, ACCENTS } from '../app.js';
const G = [['conn', 'Σύνδεση'], ['epg', 'Πρόγραμμα καναλιών'], ['play', 'Αναπαραγωγή'], ['look', 'Εμφάνιση'], ['diag', 'Διάγνωση']];
const MH = { 0: 'Η καλύτερη', 1080: 'Έως 1080p', 720: 'Έως 720p', 576: 'Έως 576p' }; const AL = { auto: 'Όπως το δίνει η ροή', el: 'Ελληνικά, αν υπάρχουν', en: 'Αγγλικά, αν υπάρχουν' }; const SL = { el: 'Ελληνικοί, αν υπάρχουν', en: 'Αγγλικοί, αν υπάρχουν', off: 'Κλειστοί' };
const FM = { auto: 'Αυτόματα', m3u8: 'HLS (.m3u8)', ts: 'MPEG-TS (.ts)' };
const UA = { tv: 'Ως τηλεόραση', vlc: 'Ως VLC' };
export class Settings {
  constructor() { this.g = app.mem.set || 0; this.i = 0; this.z = 0; this.log = []; this.el = h('<section class="sets"><div class="c1"><h2>Ρυθμίσεις</h2><div class="gs"></div></div><div class="c2"></div></section>'); this.off = epg.ebus.on('status', () => this.draw()); this.draw(); }
  destroy() { this.off(); }
  rows() {
    const c = S.get('conf') || {}; const p = lib.source; const yn = (v) => (v ? 'Ναι' : 'Όχι'); const s = epg.stat;
    if (G[this.g][0] === 'conn') return [
      { t: c.name || 'Ο πάροχός μου', v: c.demo ? 'Δείγμα χωρίς πραγματικά κανάλια' : (c.endpoint || '').replace(/^https?:\/\/([^/]+).*/, '$1') }, p && p.account.end && { t: 'Λήξη συνδρομής', v: p.account.end }, p && p.account.cons && { t: 'Επιτρέπει', v: p.account.cons }, { t: 'Περιεχόμενο', v: plural(lib.channels.length, 'κανάλι', 'κανάλια') + (lib.cats.vod ? ', ' + plural(lib.cats.vod.length, 'κατηγορία ταινιών', 'κατηγορίες ταινιών') : '') },
      { t: 'Ανανέωση λιστών', b: 1, f: async () => { toast('Ανανεώνει τις λίστες'); try { lib.cats = { vod: null, series: null }; const n = await app.loadChannels(); toast('Έτοιμο: ' + plural(n, 'κανάλι', 'κανάλια'), { icon: 'check' }); } catch (e) { toast(explain(e), { ms: 6000 }); } } },
      { t: 'Να δέχεται μη έγκυρα πιστοποιητικά', v: yn(settings.insecure), f: () => { settings.insecure = !settings.insecure; if (p) p.insecure = settings.insecure; }, d: 'Πολλοί πάροχοι με https έχουν ληγμένο πιστοποιητικό. Κλείσε το αν ο δικός σου έχει σωστό.' },
      { t: c.demo ? 'Σύνδεση με τον πάροχό μου' : 'Αλλαγή στοιχείων σύνδεσης', b: 1, f: async () => { if (c.demo || await confirm('Αλλαγή σύνδεσης;', 'Η τακτοποίηση και τα αγαπημένα σου μένουν αποθηκευμένα.', 'Αλλαγή')) app.forget(); } }].filter(Boolean);
    if (G[this.g][0] === 'epg') { const cv = epg.coverage(); return [
      { t: 'Κανάλια με πρόγραμμα τώρα', v: cv.with + ' από ' + cv.of }, { t: 'Από τον πάροχο', v: s.bulk === 'busy' ? 'Ενημερώνεται…' : s.bulk === 'fail' ? 'Δεν απάντησε' : s.bulk === 'none' ? 'Μόνο ανά κανάλι' : s.bulkAt ? 'Ενημερώθηκε στις ' + hm(s.bulkAt) : 'Όχι ακόμη' },
      { t: 'Πηγή XMLTV', v: settings.xmltv ? settings.xmltv.replace(/^https?:\/\//, '') : 'Καμία', d: 'Συμπληρώνει όσα κανάλια δεν έχουν πρόγραμμα από τον πάροχο. Δέχεται .xml και .xml.gz. Τα ονόματα ταιριάζουν αυτόματα, ελληνικά ή λατινικά.', f: async () => { const v = await input({ title: 'Πηγή XMLTV', sub: 'Διεύθυνση αρχείου .xml ή .xml.gz. Άφησέ το κενό για να την αφαιρέσεις.', value: settings.xmltv || 'http://', hint: 'http://…' }); if (v === null) return; settings.xmltv = v === 'http://' ? '' : v; if (settings.xmltv) epg.loadXmltv(); } },
      settings.xmltv && { t: 'Αποτέλεσμα XMLTV', v: s.xml === 'busy' ? 'Κατεβαίνει…' : s.xml === 'fail' ? (s.xmlError && s.xmlError.kind === 'not-xmltv' ? 'Το αρχείο δεν είναι XMLTV' : 'Δεν κατέβηκε') : s.xmlInfo ? 'Ταίριαξαν ' + s.xmlInfo.matched + ' κανάλια' : 'Αναμονή' },
      { t: 'Προτεραιότητα', v: settings.epgFirst === 'xmltv' ? 'Πρώτα το XMLTV' : 'Πρώτα ο πάροχος', f: async () => { settings.epgFirst = settings.epgFirst === 'xmltv' ? 'provider' : 'xmltv'; epg.refreshAll(); } },
      { t: 'Διόρθωση ώρας για όλα', v: settings.shift ? (settings.shift > 0 ? '+' : '') + settings.shift + ' ώρες' : 'Καμία', d: 'Για ένα μόνο κανάλι: κράτα πατημένο το OK πάνω του.', f: async () => { const r = await menu({ title: 'Διόρθωση ώρας για όλα τα κανάλια', items: [-4, -3, -2, -1, 0, 1, 2, 3, 4].map((x) => ({ t: x ? (x > 0 ? '+' : '') + x + (Math.abs(x) === 1 ? ' ώρα' : ' ώρες') : 'Καμία', v: x, on: x === Number(settings.shift) })) }); if (r !== null) { settings.shift = r; epg.reshift(); } } },
      { t: 'Υπενθυμίσεις', v: String(epg.reminders.list().length), f: async () => { const l = epg.reminders.list(); if (!l.length) { toast('Δεν έχεις υπενθυμίσεις. Βάλε μία από το Πρόγραμμα.'); return; } const r = await menu({ title: 'Υπενθυμίσεις', sub: 'Πάτα OK σε μία για να τη σβήσεις.', items: l.map((x, n) => ({ t: x.t, sub: longDate(new Date(x.s * 1000)) + ', ' + hm(x.s), icon: 'bell', v: n })) }); if (r !== null) epg.reminders.drop(l[r]); } },
      { t: 'Ανανέωση τώρα', b: 1, f: () => epg.refreshAll() }].filter(Boolean); }
    if (G[this.g][0] === 'play') return [
      { t: 'Απόθεμα πριν ξεκινήσει το κανάλι', v: settings.buffer === 'auto' ? 'Αυτόματα' : settings.buffer + ' δευτ.', d: 'Στο αυτόματο ξεκινά με 4 δευτερόλεπτα και τα αυξάνει μόνο στα κανάλια που κολλάνε.', f: async () => { const r = await menu({ title: 'Απόθεμα', sub: 'Περισσότερο απόθεμα σημαίνει λιγότερα κολλήματα αλλά πιο αργή αλλαγή καναλιού.', items: ['auto', 4, 6, 10, 15, 25].map((x) => ({ t: x === 'auto' ? 'Αυτόματα' : x + ' δευτ.', v: x, on: String(x) === String(settings.buffer) })) }); if (r) settings.buffer = r; } },
      { t: 'Ανάλυση όταν υπάρχει επιλογή', v: MH[settings.maxH], d: 'Για κανάλια και ταινίες που δίνουν πολλές αναλύσεις μαζί. Μικρότερη βοηθά σε αργό internet.', f: async () => { const r = await menu({ title: 'Ανάλυση όταν υπάρχει επιλογή', items: [0, 1080, 720, 576].map((x) => ({ t: MH[x], v: x, on: x === Number(settings.maxH) })) }); if (r !== null) settings.maxH = r; } },
      { t: 'Γλώσσα ήχου', v: AL[settings.audioLang], d: 'Όταν ένα κανάλι ή μια ταινία έχει πολλά κομμάτια ήχου.', f: () => { const o = Object.keys(AL); settings.audioLang = o[(o.indexOf(settings.audioLang) + 1) % 3]; } }, { t: 'Υπότιτλοι', v: SL[settings.subLang], d: 'Ανοίγουν μόνοι τους όταν υπάρχουν μέσα στο αρχείο και ο ήχος είναι σε άλλη γλώσσα.', f: () => { const o = Object.keys(SL); settings.subLang = o[(o.indexOf(settings.subLang) + 1) % 3]; } }, { t: 'Μέγεθος υπότιτλων', v: SIZE[settings.subSize], f: () => { const o = Object.keys(SIZE); settings.subSize = o[(o.indexOf(settings.subSize) + 1) % 3]; subSize(); } },
      { t: 'Πώς συστήνεται στον διακομιστή', v: UA[settings.ua] || UA.tv, d: 'Αν κάποιος πάροχος δεν παίζει καθόλου, δοκίμασε άλλη επιλογή. Η εφαρμογή δοκιμάζει και μόνη της.', f: async () => { const r = await menu({ title: 'Πώς συστήνεται στον διακομιστή', items: Object.keys(UA).map((x) => ({ t: UA[x], v: x, on: x === settings.ua })) }); if (r) settings.ua = r; } },
      p && { t: 'Μορφή ζωντανής ροής', v: FM[settings.format] + (settings.format === 'auto' && p.fmt ? ', τώρα ' + (p.fmt === 'ts' ? 'TS' : 'HLS') : ''), d: 'Στο αυτόματο δοκιμάζει και τις δύο και θυμάται ποια παίζει. Άλλαξέ το μόνο αν έχεις κολλήματα.', f: async () => { const r = await menu({ title: 'Μορφή ζωντανής ροής', items: Object.keys(FM).map((x) => ({ t: FM[x], v: x, on: x === settings.format })) }); if (r) settings.format = r; } },
      { t: 'Εικόνα', v: PIC[settings.aspect], f: () => { const o = Object.keys(PIC); settings.aspect = o[(o.indexOf(settings.aspect) + 1) % 3]; } },
      { t: 'Αυτόματα το επόμενο επεισόδιο', v: yn(settings.autoplay), f: () => { settings.autoplay = !settings.autoplay; } }, { t: 'Ξεκίνα με το τελευταίο κανάλι', v: yn(settings.resumeLive), f: () => { settings.resumeLive = !settings.resumeLive; } }].filter(Boolean);
    if (G[this.g][0] === 'look') return [
      { t: 'Χρώμα', v: (ACCENTS[settings.accent] || ACCENTS.fuchsia)[0], f: async () => { const r = await menu({ title: 'Χρώμα', items: Object.keys(ACCENTS).map((k) => ({ t: ACCENTS[k][0], v: k, on: k === settings.accent })) }); if (r) { settings.accent = r; app.accent(); } } },
      { t: 'Κατηγορίες ενηλίκων', v: settings.adult ? 'Εμφανίζονται' : 'Κρυφές', f: () => { settings.adult = !settings.adult; dropCache(); bus.emit('library'); } }, { t: 'Απενεργοποιημένα', v: hidden.count().cats + ' κατηγορίες, ' + hidden.count().items + ' τίτλοι', f: () => app.go('tidy', { off: true }) }, { t: 'Αρίθμηση καναλιών', v: settings.renum ? '1, 2, 3 με τη σειρά μου' : 'Του παρόχου', f: () => { settings.renum = !settings.renum; dropCache(); bus.emit('library'); } }];
    return [{ t: 'Έκδοση', v: __VERSION__ }, { t: 'Τηλεόραση', v: [info.model, info.tizen && 'Tizen ' + info.tizen].filter(Boolean).join(', ') || 'Υπολογιστής' }, { t: 'Λογισμικό τηλεόρασης', v: info.firmware || 'Άγνωστο' }, { t: 'Υπηρεσία', v: app.demo ? 'Δεν χρειάζεται στο δείγμα' : info.started ? 'Τρέχει, ' + info.base.replace('http://', '') + ', Node ' + info.node : info.error || 'Δεν τρέχει' }, { t: 'Σημείο σύνδεσης', v: app.demo ? 'Δείγμα' : p ? 'Xtream API, ' + p.conf.endpoint.split(':')[0] : 'Κανένα' }, { t: 'Τελευταία αιτήματα', b: 1, f: async () => { await ensureService(); this.log = app.demo ? [] : await serviceLog(); } }].concat(this.log.slice(-7).map((x) => ({ log: x })));
  }
  draw() {
    this.R = this.rows(); this.i = Math.min(this.i, this.R.length - 1); const ok = (x) => x && x.f; if (this.z && !ok(this.R[this.i])) { const n = this.R.findIndex(ok); if (n >= 0) this.i = n; }
    $('.gs', this.el).innerHTML = G.map((g, i) => `<div class="gi ${i === this.g ? 'sel' : ''} ${this.on && !this.z && i === this.g ? 'foc' : ''}">${g[1]}</div>`).join('');
    $('.c2', this.el).innerHTML = this.R.map((r, i) => (r.log ? `<code>${esc(r.log)}</code>` : `<div class="st ${r.f ? 'can' : ''} ${this.on && this.z && i === this.i ? 'foc' : ''}" data-i="${i}"><b>${esc(r.t)}</b><span>${esc(r.v || '')}${r.f && !r.b ? ico('right') : ''}</span>${r.d && this.on && this.z && i === this.i ? `<p>${esc(r.d)}</p>` : ''}</div>`)).join('');
    $$('.gi', this.el).forEach((e, i) => e.addEventListener('click', () => { this.g = i; this.z = 0; this.i = 0; this.draw(); })); $$('.st.can', this.el).forEach((e) => e.addEventListener('click', () => { this.z = 1; this.i = +e.dataset.i; this.key('enter'); }));
  }
  active(v) { this.on = v; this.draw(); } refresh() { this.draw(); } onLibrary() { this.draw(); }
  step(d) { let i = this.i + d; while (this.R[i] && !this.R[i].f) i += d; if (this.R[i]) this.i = i; }
  key(k) {
    if (!this.z) { if (k === 'up') { this.g = Math.max(0, this.g - 1); app.mem.set = this.g; this.draw(); return true; } if (k === 'down') { this.g = Math.min(G.length - 1, this.g + 1); app.mem.set = this.g; this.draw(); return true; } if (k === 'right' || k === 'enter') { this.z = 1; this.i = 0; this.draw(); return true; } return false; }
    if (k === 'up') { this.step(-1); this.draw(); return true; } if (k === 'down') { this.step(1); this.draw(); return true; } if (k === 'left') { this.z = 0; this.draw(); return true; } if (k === 'enter') { const r = this.R[this.i]; if (r && r.f) Promise.resolve(r.f()).then(() => { if (this.el.isConnected) this.draw(); }); return true; } return false;
  }
}
