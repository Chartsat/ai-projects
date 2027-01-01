import re,base64,pathlib,os
os.chdir(pathlib.Path(__file__).resolve().parent)
W=pathlib.Path('web');NM=pathlib.Path('node_modules')
app=(W/'app.js').read_text();core=(W/'core.js').read_text();css=(W/'style.css').read_text()
for f in('history.js','year.js','alerts.js','groups.js','invest.js'): app=app.replace(f'/*@{f}*/',(W/f).read_text())
# κάθε λέξη σε εισαγωγικά που είναι όνομα εικονιδίου
names={n for n in re.findall(r"'([a-z][a-z0-9-]*)'",app) if (NM/'lucide-static/icons'/f'{n}.svg').exists()}
ic={}
for n in sorted(names):
    s=(NM/'lucide-static/icons'/f'{n}.svg').read_text(); ic[n]=re.sub(r'\s+',' ',re.search(r'<svg[^>]*>(.*)</svg>',s,re.S).group(1)).strip()
import json
F=NM/'@fontsource-variable/commissioner/files'; idx=(NM/'@fontsource-variable/commissioner/full.css').read_text()
face=''
for sub in('greek','latin'):
    b=next(x for x in re.findall(r'@font-face \{.*?\}',idx,re.S) if f'commissioner-{sub}-full-normal' in x)
    rng=re.search(r'unicode-range:\s*([^;]+);',b).group(1); wt=re.search(r'font-weight:\s*([^;]+);',b).group(1)
    face+="@font-face{font-family:Commissioner;font-weight:%s;font-display:block;src:url(data:font/woff2;base64,%s) format('woff2');unicode-range:%s}\n"%(wt,base64.b64encode((F/f'commissioner-{sub}-full-normal.woff2').read_bytes()).decode(),rng)
import hashlib
js=[f'const ICONS={json.dumps(ic)};',core,app]
csp="default-src 'none';style-src 'unsafe-inline';font-src data:;script-src "+' '.join("'sha256-%s'"%base64.b64encode(hashlib.sha256(x.encode()).digest()).decode() for x in js)
html=f'''<!DOCTYPE html>
<html lang="el"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="{csp}"><title>Τι μένει</title>
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<style>{face}{css}</style></head><body><main></main><nav aria-label="Οθόνες"></nav><div id="sheet"></div>
{''.join('<script>'+x+'</script>' for x in js)}</body></html>'''
pathlib.Path('out').mkdir(exist_ok=True); pathlib.Path('out/index.html').write_text(html); pathlib.Path('android/assets').mkdir(exist_ok=True); print(len(html)//1024,'KB',len(ic),'icons')
# --- έκδοση για browser (σελίδα στο claude.ai): χωρίς δικό της CSP, με διακόπτη θέματος
app=(W/'app.js').read_text()
for f in('history.js','year.js','alerts.js','groups.js','invest.js','browser.js'): app=app.replace(f'/*@{f}*/',(W/f).read_text())
names={n for n in re.findall(r"'([a-z][a-z0-9-]*)'",app) if (NM/'lucide-static/icons'/f'{n}.svg').exists()}
ic={n:re.sub(r'\s+',' ',re.search(r'<svg[^>]*>(.*)</svg>',(NM/'lucide-static/icons'/f'{n}.svg').read_text(),re.S).group(1)).strip() for n in sorted(names)}
dark=re.search(r'@media \(prefers-color-scheme:dark\)\{:root\{(.*?)\}\}',css,re.S); knob='.sw input::after{background:#0E1523}.sw input:not(:checked)::after{background:#A3B1CA}'
assert dark and knob in css
c=css.replace(dark.group(0),'@media (prefers-color-scheme:dark){:root:not([data-theme=light]){'+dark.group(1)+'}}\n:root[data-theme=dark]{color-scheme:dark;'+dark.group(1)+'}:root[data-theme=light]{color-scheme:light}')
c=c.replace('@media (prefers-color-scheme:dark){'+knob+'}','@media (prefers-color-scheme:dark){'+''.join(':root:not([data-theme=light]) '+x for x in re.findall(r'\.sw[^}]*\}',knob))+'}'+''.join(':root[data-theme=dark] '+x for x in re.findall(r'\.sw[^}]*\}',knob)))
c+=(W/'browser.css').read_text()
html=f'''<!DOCTYPE html>
<html lang="el"><head><meta charset="utf-8"><title>Τι μένει</title>
<meta name="claude:search" content="Εφαρμογή στα ελληνικά για μισθό και έξοδα: βάζεις τον καθαρό μισθό και τα έξοδα του μήνα και βλέπεις τι σου μένει σε ένα δαχτυλίδι. Κρατάει δόσεις κάρτας, ημερολόγιο πληρωμών, ιστορικό ανά κατηγορία, κοινά έξοδα παρέας με το ποιος χρωστάει σε ποιον, αποταμίευση και επενδύσεις. Expense tracker, budget app, bill splitter.">
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>{face}{c}</style></head><body><section id="side"><h1>Τι μένει</h1><p>Βάζεις μισθό και έξοδα και βλέπεις τι σου μένει τον μήνα.</p><p>Κρατάει δόσεις κάρτας, ημερομηνίες πληρωμών, ιστορικό, κοινά έξοδα με φίλους, αποταμίευση και επενδύσεις.</p><p>Ό,τι γράφεις μένει μόνο σε αυτόν τον browser.</p></section>
<div id="app"><div id="demo" hidden></div><main></main><nav aria-label="Οθόνες"></nav><div id="sheet"></div></div>
<script>const ICONS={json.dumps(ic)};</script>
<script>{core}</script>
<script>{app}</script></body></html>'''
pathlib.Path('out/browser').mkdir(exist_ok=True); pathlib.Path('out/browser/index.html').write_text(html); print('browser',len(html)//1024,'KB')
