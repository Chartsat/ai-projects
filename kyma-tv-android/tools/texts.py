"""Finds every text of the app and checks it against the translations. Texts shared with the Samsung version live in ../kyma-tv/lang, the rest in core/assets/more."""
import glob, json, re, sys
src = '\n'.join(open(f, encoding='utf8').read() for f in glob.glob('core/tv/kyma/*.kt') + glob.glob('app/src/main/kotlin/**/*.kt', recursive=True))
en = set(re.findall(r'"([^"\\$\n]*)"', src)); used = set()
for m in re.finditer(r'\btx\("([^"]*)"', src): used.add(m.group(1))
for m in re.finditer(r'"([A-Z][A-Za-z ]+)" to (?:"\$|rate\.|decoders|Sound\.|it\)|listOf|vdec|adec|"Media)', src): used.add(m.group(1))
for m in re.finditer(r'\btxn\([^"]*"([^"]*)", "([^"]*)"', src): used.update(m.groups())
shared = {l: json.load(open(f'../kyma-tv/lang/{l}.json', encoding='utf8')) for l in 'el de es fr it pt tr'.split()}
# Και όσα περνούν από πίνακες: ό,τι μοιάζει με κείμενο και υπάρχει ήδη στις μεταφράσεις ή είναι δηλωμένο στα more.
more = {}
for l in shared:
    try: more[l] = json.load(open(f'core/assets/more/{l}.json', encoding='utf8'))
    except FileNotFoundError: more[l] = {}
known = set(shared['el']) | set(more['el']); bad = 0
for k in sorted(used):
    if k not in known: print('NEW ', k); bad += 1
for l in shared:
    for k in known:
        if k in more['el'] and k not in more[l]: print(l, 'missing', k); bad += 1
for x in sorted(en):
    if re.match(r'^[A-Z][a-z’]+ [a-z]', x) and x not in known and x not in used: print('TABLE', x); bad += 1
sys.exit(1 if bad else 0)
