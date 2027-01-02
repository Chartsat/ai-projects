"""Διαβάζει τις εικόνες από τον εξομοιωτή όπως θα τις διάβαζε ένας άνθρωπος: υπάρχουν τα σωστά κείμενα, οι αφίσες και το βίντεο;"""
import subprocess, sys, unicodedata
from PIL import Image
D = sys.argv[1]; bad = 0
def words(f, box=None):
    im = Image.open(f'{D}/{f}.png').convert('L'); im = im.crop(box) if box else im; im = im.resize((im.width * 2, im.height * 2)).point(lambda v: 255 - v); im.save('/tmp/ocr.png')
    t = subprocess.run(['tesseract', '/tmp/ocr.png', '-', '-l', 'eng+ell', '--psm', '11'], capture_output=True, text=True).stdout
    return ' '.join(unicodedata.normalize('NFC', t).split())
def near(im, c, tol=14): return sum(1 for p in im.resize((480, 270)).getdata() if all(abs(a - b) <= tol for a, b in zip(p, c)))
def check(name, ok, more=''):
    global bad; bad += not ok; print(('ok   ' if ok else 'FAIL ') + name, '' if ok else more[:400])
SHOTS = {
    '01-setup': ['Kyma TV', 'Username', 'Connect', 'sample'], '02-keyboard': ['Host'], '04-home': ['Search', 'Guide', 'Channels', 'Movies', 'Series', 'Watch now', 'Κανάλι'],
    '05-channels': ['All channels', 'Ορίζοντας', 'Hold OK'], '07-osd': ['Channels', 'Options', 'Next channel', '720p', 'fps'], '09-list': ['All channels', 'Ορίζοντας'], '10-options': ['Audio language', 'Subtitles', 'Resolution', 'Picture'],
    '12-error': ['is not playing', 'every 20 seconds'], '14-guide': ['Today', 'All channels', 'On now', 'ends in'], '16-movies': ['Movies', 'Newest first', 'Αλάτι'], '17-title': ['IMDb', 'Hide', '2016'], '19-film-options': ['Subtitles', 'Resolution', 'Picture', 'From the start'], '20-audio': ['DTS', 'Dolby Digital', 'Greek', 'French'],
    '23-series': ['Season', 'Episode'], '24-search': ['Channels'], '25-tidy': ['Active', 'Hidden', 'Sort', 'In bulk'], '26-diagnostics': ['Version', 'Device', 'Screen', 'Video decoders'],
}
for f, want in SHOTS.items():
    try: t = words(f)
    except FileNotFoundError: check(f, False, 'λείπει η εικόνα'); continue
    low = t.lower().replace(' ', ''); miss = [w for w in want if w.lower().replace(' ', '') not in low]; check(f'{f}: {", ".join(want)}', len(miss) * 3 <= len(want), f'λείπουν {miss}, διαβάστηκαν: {t}')
im = Image.open(f'{D}/16-movies.png').convert('RGB').crop((520, 120, 1900, 1040)); n = [near(im, c) for c in [(232, 163, 61), (240, 93, 94), (143, 201, 58), (98, 144, 200)]]; check('οι αφίσες φορτώθηκαν', sum(1 for x in n if x > 40) >= 3, str(n))
im = Image.open(f'{D}/05-channels.png').convert('RGB').crop((600, 130, 780, 1040)); n = len(set(im.resize((60, 300)).getdata())); check('τα λογότυπα φορτώθηκαν', n > 60, str(n))
for f in ['06-live', '08-hls', '18-film', '11-mpeg2']:
    a, b = [Image.open(f'{D}/{x}.png').convert('RGB').crop((200, 180, 1720, 640)).resize((304, 92)) for x in (f, f + '-b')]; pa = list(a.getdata()); lit = sum(1 for p in pa if max(p) > 60) / len(pa); moved = sum(1 for p, q in zip(pa, b.getdata()) if max(abs(x - y) for x, y in zip(p, q)) > 24) / len(pa)
    check(f'{f}: το βίντεο φαίνεται και κινείται ({lit:.0%} φωτεινό, {moved:.1%} άλλαξε)', lit > .05 and moved > .003)
im = Image.open(f'{D}/18-film.png').convert('RGB'); top = im.crop((0, 0, 1920, 90)).getextrema(); check('ταινία 2.39:1 με μαύρες μπάρες πάνω και κάτω', all(hi < 12 for lo, hi in top), str(top))
print(f'--- {bad} προβλήματα στις εικόνες'); sys.exit(1 if bad else 0)
