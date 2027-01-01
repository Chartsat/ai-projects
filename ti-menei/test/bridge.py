import pathlib; ROOT=str(pathlib.Path(__file__).resolve().parents[1])
# Η σελίδα όπως τη βλέπει το Android: με γέφυρα αντί για localStorage
import json
from playwright.sync_api import sync_playwright
M="window.__d=%s;window.__c=[];window.Android={load:()=>window.__d,save:t=>{window.__d=t},takeImport:()=>{const t=window.__p||null;window.__p=null;return t},exportFile:n=>window.__c.push(n),importFile:()=>window.__c.push('import')};"
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome'); errs=[]
    def pg(d): 
        g=b.new_page(viewport=dict(width=392,height=780)); g.on('pageerror',lambda x:errs.append(str(x))); g.add_init_script(M%json.dumps(d)); g.goto('file://'+ROOT+'/android/assets/index.html'); return g
    g=pg(None); g.click('.ring'); [g.click(f'.key[data-k="{k}"]') for k in '900']; g.click('[data-a=saveAmount]'); d=g.evaluate('__d'); print(d)
    g.click('.tile:has-text("Συνδρομές")'); g.click('[data-a=key][data-k="9"]'); g.click('.chip:has-text("Netflix")'); assert g.input_value('.tx')=='Netflix'; g.click('[data-a=saveEntry]')
    g.click('[data-a=settings]'); g.click('[data-a=export]'); g.click('[data-a=settings]'); g.click('[data-a=import]'); print(g.evaluate('__c'))
    d2=g.evaluate('__d'); g=pg(d); assert '900' in g.inner_text('.ring .big'); g.evaluate("t=>{__p=t;onImport()}",d2); assert g.evaluate("__d")==d; g.click("[data-a=restoreYes]"); assert '891' in g.inner_text('.ring .big'); assert g.evaluate('__d')==d2
    g.evaluate("()=>{__p='σκουπίδια';onImport()}"); print(g.inner_text('.toast')); assert g.evaluate('__d')==d2
    g=pg('{χαλασμένο'); assert 'Βάλε τον' in g.inner_text('.ring'); print('errors:',errs); b.close()
