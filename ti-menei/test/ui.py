import pathlib; ROOT=str(pathlib.Path(__file__).resolve().parents[1])
import json,sys,os
from playwright.sync_api import sync_playwright
U='file://'+ROOT+'/out/index.html'; O=ROOT+'/test/shots'; os.makedirs(O,exist_ok=True)
D=2026*12+11
def e(id,cat,amt,fr=D,to=D,note=''): return dict(id=id,cat=cat,note=note,amt=amt,**{'from':fr,'to':to})
SEED=dict(v=1,salary=[[D-3,125000]],start=50000,cats=[dict(id='cx',name='Κομμωτήριο',icon='scissors')],off=[],on=[],
 entries=[e('a','rent',38000,D-3,None),e('b','power',8450),e('c','net',2990,D-3,None),e('d','phone',1500,D-3,None),e('f','subs',1399,D-3,None,'Netflix'),e('g','subs',699,D-3,None,'Spotify'),e('h','super',6240),e('i','super',7815),e('j','super',5530),e('k','car',5000,note='Βενζίνη'),e('l','food',4200,note='Καφές'),e('m','building',4500),e('n','super',21000,D-1,D-1),e('o','_save',10000),e('p','_save',15000,D-1,D-1),e('q','_inc',20000,note='Δώρο Χριστουγέννων')],
 inst=[dict(id='x',name='Πλυντήριο',total=59880,count=12,first=D-4,closed=None),dict(id='y',name='Κινητό',total=71976,count=24,first=D-14,closed=None),dict(id='z',name='Ελαστικά',total=24000,count=6,first=D-9,closed=None)])
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome')
    errs=[]
    def page(dark=False,w=392,h=780,seed=None):
        c=b.new_context(viewport=dict(width=w,height=h),device_scale_factor=2,color_scheme='dark' if dark else 'light',has_touch=True,is_mobile=True,locale='el-GR'); g=c.new_page()
        g.on('pageerror',lambda x:errs.append(str(x))); g.on('console',lambda m:errs.append(m.text) if m.type=='error' else None)
        g.goto(U)
        if seed: g.evaluate("s=>localStorage.setItem('timenei',s)",json.dumps(seed)); g.reload()
        g.wait_for_timeout(500); return g
    g=page(); g.screenshot(path=f'{O}/00-first.png')
    g=page(seed=SEED); g.screenshot(path=f'{O}/01-month.png')
    g.evaluate("document.querySelector('main').scrollTop=520"); g.screenshot(path=f'{O}/02-month2.png')
    g.click('nav button:nth-child(2)'); g.wait_for_timeout(100); g.screenshot(path=f'{O}/03-inst.png')
    g.click('nav button[data-t=save]'); g.wait_for_timeout(100); g.screenshot(path=f'{O}/04-save.png')
    g.click('nav button:nth-child(1)'); g.click('.tile:has-text("Αμάξι")'); g.wait_for_timeout(350); g.click('.key:has-text("4")'); g.click('.key:has-text("5")'); g.click('.key:has-text(",")'); g.click('.key:has-text("5")'); g.screenshot(path=f'{O}/05-entry.png')
    g.click('[data-a=close]'); g.click('.ring'); g.wait_for_timeout(350); g.screenshot(path=f'{O}/06-all.png')
    g.click('[data-a=close]'); g.click('nav button:nth-child(2)'); g.click('.btn[data-a=inst]'); g.wait_for_timeout(350); g.fill('#fn','Ψυγείο'); g.fill('#fa','49,90'); g.screenshot(path=f'{O}/07-newinst.png')
    g.click('[data-a=close]'); g.click('nav button:nth-child(1)'); g.click('.tile:has-text("Ίντερνετ")'); g.wait_for_timeout(200); g.click('.sheet .row'); g.wait_for_timeout(300); g.screenshot(path=f'{O}/08-edit.png')
    g=page(True,seed=SEED); g.screenshot(path=f'{O}/10-dark.png'); g.click('nav button:nth-child(2)'); g.wait_for_timeout(100); g.screenshot(path=f'{O}/11-dark-inst.png'); g.click('nav button:nth-child(1)'); g.click('.tile:has-text("ΔΕΗ")'); g.wait_for_timeout(350); g.screenshot(path=f'{O}/12-dark-entry.png')
    print('errors:',errs); b.close()
