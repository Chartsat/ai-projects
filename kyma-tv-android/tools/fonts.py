"""Makes the four static weights that the app uses from the variable Commissioner font (SIL Open Font License)."""
import sys
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools import subset
src, out = sys.argv[1:3]
WEIGHTS = {400: 'w400', 500: 'w500', 600: 'w600', 650: 'w650', 700: 'w700'}
RANGES = [(0x20, 0x24F), (0x2B0, 0x2FF), (0x300, 0x36F), (0x370, 0x3FF), (0x400, 0x4FF), (0x1E00, 0x1FFF), (0x2000, 0x206F), (0x20A0, 0x20BF), (0x2100, 0x214F), (0x2190, 0x2193), (0x2212, 0x2212), (0x25B2, 0x25BC)]
for w, name in WEIGHTS.items():
    f = TTFont(src); axes = {a.axisTag: a.defaultValue for a in f['fvar'].axes}; axes['wght'] = w
    f = instantiateVariableFont(f, axes)
    o = subset.Options(); o.layout_features = ['kern', 'mark', 'mkmk', 'ccmp', 'locl', 'tnum', 'liga']; o.name_IDs = ['*']; o.notdef_outline = True; o.hinting = False
    s = subset.Subsetter(o); s.populate(unicodes=[c for a, b in RANGES for c in range(a, b + 1)]); s.subset(f)
    # Ψηφία ίδιου πλάτους παντού: οι ώρες και οι αριθμοί δεν χορεύουν.
    gsub = f['GSUB'].table; cmap = f['cmap']; swap = {}
    for r in gsub.FeatureList.FeatureRecord:
        if r.FeatureTag == 'tnum':
            for i in r.Feature.LookupListIndex:
                for t in gsub.LookupList.Lookup[i].SubTable: swap.update(getattr(t, 'mapping', None) or getattr(getattr(t, 'ExtSubTable', None), 'mapping', {}))
    for t in cmap.tables:
        for c, g in list(t.cmap.items()):
            if 0x30 <= c <= 0x39 and g in swap: t.cmap[c] = swap[g]
    f.save(f'{out}/{name}.ttf'); print(name, len(swap), 'tabular glyphs')
