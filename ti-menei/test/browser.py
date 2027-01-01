import pathlib; ROOT=str(pathlib.Path(__file__).resolve().parents[1])
import json,os,threading,http.server,functools
from playwright.sync_api import sync_playwright
O=ROOT+'/test/shots'; R=ROOT+'/out/browser'
open(R+'/frame.html','w').write('<!DOCTYPE html><body style="margin:0"><iframe sandbox="allow-scripts allow-forms" src="index.html" style="border:0;width:100vw;height:100vh"></iframe>')
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',8931),functools.partial(H,directory=R)); threading.Thread(target=srv.serve_forever,daemon=True).start()
U='http://localhost:8931/index.html'; N='\u00a0€'
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome'); errs=[]
    def ctx(w,h,mob=True,dark=False,clip=True,url=U,theme=None,when=None):
        c=b.new_context(viewport=dict(width=w,height=h),device_scale_factor=2,has_touch=mob,is_mobile=mob,color_scheme='dark' if dark else 'light',locale='el-GR',permissions=['clipboard-read','clipboard-write'] if clip else []); g=c.new_page()
        g.on('pageerror',lambda x:errs.append(str(x))); g.on('console',lambda m:errs.append(m.text) if m.type=='error' else None)
        if when: g.clock.set_fixed_time(when)
        g.goto(url); g.wait_for_timeout(400)
        if theme: g.evaluate(f"document.documentElement.dataset.theme='{theme}'")
        return g
    def shot(g,n): g.wait_for_timeout(500); g.screenshot(path=f'{O}/{n}.png')
    out=lambda g:g.evaluate("[...document.querySelectorAll('#app *')].filter(e=>{const r=e.getBoundingClientRect(),a=document.querySelector('#app').getBoundingClientRect();return r.right>a.right+1&&!e.closest('.chips')}).map(e=>e.className||e.tagName).slice(0,4)")
    keys=lambda g,t:[g.click(f'.key[data-k="{k}"]') for k in t]
    g=ctx(390,760); assert 'Δες το με παράδειγμα' in g.inner_text('.sheet'); shot(g,'w0'); g.click('[data-a=demoYes]'); shot(g,'w1'); print('παράδειγμα:',g.inner_text('.ring').replace('\n',' '),out(g)); assert g.is_visible('#demo')
    g.click('[data-a=cal]'); shot(g,'w2'); print(g.inner_text('.calb')[-60:].replace('\n',' ')); g.click('[data-a=subback]'); g.click('[data-a=hist]'); g.wait_for_timeout(100); shot(g,'w3'); g.click('nav [data-t=group]'); g.click('[data-a=grp]')
    # στείλε κωδικό -> δεύτερος browser
    g.click('[data-a=gshare]'); g.wait_for_timeout(200); shot(g,'w4'); g.click('[data-a=sendtext]'); t=g.evaluate('navigator.clipboard.readText()'); assert 'Νάξος' in t and '→' in t
    g.click('[data-a=gshare]'); g.wait_for_timeout(200); g.click('[data-a=sendfile]'); msg=g.evaluate('navigator.clipboard.readText()'); print('μήνυμα:',len(msg),msg[:150].replace('\n',' | '))
    f=ctx(390,760); f.click('.sheet .btn[data-a=close]'); f.click('nav [data-t=group]'); f.click('[data-a=import]'); f.click('[data-a=pasteGo]'); assert 'επικόλληση' in f.inner_text('.sheet .err'); f.fill('#pt','TM1.abc'); f.click('[data-a=pasteGo]'); f.wait_for_timeout(200); assert 'ολόκληρο' in f.inner_text('.sheet .err')
    f.fill('#pt',msg[:-60]+'\n'+msg[-60:]+'\n\nok see you'.replace('ok see you','τα λέμε')); shot(f,'w5'); f.click('[data-a=pasteGo]'); f.wait_for_timeout(300); f.click('[data-a=iam]:has-text("Ελένη")'); print('Ελένη:',f.inner_text('.sum p'),f.inner_text('.sum .big'))
    f.click('.btn[data-a=gexp]'); keys(f,'12'); f.click('[data-a=savegexp]'); f.click('[data-a=gshare]'); f.wait_for_timeout(200); f.click('[data-a=sendfile]'); m2=f.evaluate('navigator.clipboard.readText()')
    old=g.inner_text('.sum .big'); g.click('[data-a=grpback]'); g.click('[data-a=import]'); g.fill('#pt',m2); g.click('[data-a=pasteGo]'); g.wait_for_timeout(300); assert '1 νέο' in g.inner_text('.toast'),g.inner_text('.toast'); print(old,'->',g.inner_text('.sum .big'))
    # αποθήκευση, δικά μου, αντίγραφο
    g.reload(); g.wait_for_timeout(300); assert g.is_visible('#demo') and g.locator('.sheet').count()==0; g.click('[data-a=mine]'); assert not g.is_visible('#demo') and 'Βάλε τον' in g.inner_text('.ring')
    g.click('.ring'); keys(g,'900'); g.click('[data-a=saveAmount]'); g.reload(); g.wait_for_timeout(300); assert '900' in g.inner_text('.ring .big') and g.locator('.sheet').count()==0
    g.click('[data-a=settings]'); g.wait_for_timeout(200); shot(g,'w6'); g.click('[data-a=export]'); c=g.evaluate('navigator.clipboard.readText()'); f.click('nav [data-t=month]'); f.click('[data-a=settings]'); f.click('[data-a=import]'); f.fill('#pt',c); f.click('[data-a=pasteGo]'); f.wait_for_timeout(300); f.click('[data-a=restoreYes]'); assert '900' in f.inner_text('.ring .big')
    # αρχείο από την εφαρμογή Android
    open('/tmp/b.json','w').write(open('/tmp/final-seed.json').read()); f.click('[data-a=settings]'); f.click('[data-a=import]')
    with f.expect_file_chooser() as fc: f.click('[data-a=pickfile]')
    fc.value.set_files('/tmp/b.json'); f.wait_for_timeout(200); f.click('[data-a=restoreYes]'); print('από Android:',f.inner_text('.ring .big'))
    # χωρίς πρόχειρο, χωρίς αποθήκευση
    k=ctx(390,760,url='http://localhost:8931/frame.html',clip=False); q=k.frames[1]; assert 'δεν κρατάει' in q.inner_text('.sheet'); q.click('[data-a=demoYes]'); q.click('nav [data-t=group]'); q.click('[data-a=grp]'); q.click('[data-a=gshare]'); q.wait_for_timeout(200); q.click('[data-a=sendfile]'); q.wait_for_timeout(200); assert 'TM1.' in q.input_value('.sheet textarea')
    errs[:]=[e for e in errs if 'ermission' not in e and 'sandboxed' not in e and 'lipboard' not in e]
    # υπολογιστής, θέματα, μέρες του μήνα
    d=ctx(1366,768,False); d.click('[data-a=demoYes]'); shot(d,'w7'); d.click('.tile:has-text("Αμάξι")'); d.keyboard.type('25,5'); assert '25,5' in d.inner_text('.amt'); shot(d,'w8'); d.click('[data-a=saveEntry]'); print(out(d))
    d=ctx(800,900,False,False,theme='dark'); d.click('[data-a=demoYes]'); shot(d,'w9'); d=ctx(390,760,True,True,theme='light'); d.click('[data-a=demoYes]'); assert d.evaluate("getComputedStyle(document.body).getPropertyValue('--page')").strip()=='#F4F7FC'
    for w in ('2027-01-01T09:00:00','2027-02-28T12:00:00','2027-03-15T12:00:00'):
        d=ctx(360,640,when=w); d.click('[data-a=demoYes]'); print(w[:10],d.inner_text('.ring').replace('\n',' '),d.inner_text('[data-a=cal]').replace('\n',' '),out(d))
    print('errors',errs); b.close()
os.remove(R+'/frame.html')
from PIL import Image
def m(fs,o,h=900):
    im=[Image.open(f'{O}/{f}.png') for f in fs]; im=[x.resize((int(x.width*h/x.height),h)) for x in im]; W=Image.new('RGB',(sum(x.width+10 for x in im),h),'#888'); a=0
    for x in im: W.paste(x,(a,0)); a+=x.width+10
    W.save(f'{O}/{o}.png')
m(['w0','w1','w2','w3','w4','w6'],'W1'); m(['w7','w9'],'W2')
