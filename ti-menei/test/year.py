import pathlib; ROOT=str(pathlib.Path(__file__).resolve().parents[1])
import json
exec(open(ROOT+'/test/preview.py').read().split("\nwith sync_playwright")[0])
S=json.load(open('/tmp/final-seed.json')); N='\u00a0€'; J=2027*12
B="window.__c=[];window.__w=null;window.__d=%s;window.Android={load:()=>__d,save:t=>{__d=t},takeImport:()=>null,tick(){},dim(){},remind:(...a)=>__c.push(a),widget:t=>{__w=JSON.parse(t)},pinWidget:()=>__c.push('pin'),takeOpen:()=>{const t=window.__o||null;window.__o=null;return t},shareText:t=>__c.push(t)}"
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome'); errs=[]
    def pg(seed,w=412,h=835,scale=100,dark=False,when='2027-01-01T08:00:00'):
        c=b.new_context(viewport=dict(width=w,height=h),device_scale_factor=2,has_touch=True,is_mobile=True,locale='el-GR',color_scheme='dark' if dark else 'light'); g=c.new_page(); g.clock.set_fixed_time(when); g.on('pageerror',lambda x:errs.append(str(x))); g.on('console',lambda m:errs.append(m.text) if m.type=='error' else None); g.add_init_script(B%json.dumps(json.dumps(seed) if seed else None)); g.goto(U)
        if scale!=100: g.evaluate(f"document.documentElement.style.setProperty('font-size','{scale}%','important')")
        g.wait_for_timeout(350); return g
    keys=lambda g,t:[g.click(f'.key[data-k="{k}"]') for k in t]
    def shot(g,n): g.wait_for_timeout(320); g.screenshot(path=f'{O}/{n}.png')
    out=lambda g:g.evaluate("[...document.querySelectorAll('main *,nav *,.sheet *')].filter(e=>e.getBoundingClientRect().right>innerWidth+1&&!e.closest('.chips')).map(e=>e.className||e.tagName).slice(0,5)")
    D=lambda g:json.loads(g.evaluate('__d'))
    g=pg(S); shot(g,'y0'); assert 'Ο απολογισμός 2026' in g.inner_text('main')
    # νερό ανά τρίμηνο, λήξη άλλο μήνα, άγνωστο ποσό
    g.click('.tile:has-text("Νερό")'); g.click('[data-a=rep][data-v="3"]'); assert 'Απρίλιο 2027' in g.inner_text('.rp'); g.fill('[data-n=due]','2027-02-20'); print(g.inner_text('.rp small')); assert 'Φεβρουάριο 2027, ξανά τον Μάιο 2027' in g.inner_text('.rp'); shot(g,'y1'); g.click('[data-a=saveEntry]'); print(g.inner_text('.toast span'))
    e=[x for x in D(g)['entries'] if x.get('every')==3][0]; assert e['from']==J+1 and e['due']=={'day':20,'off':0} and e['amt']==0
    # ετήσια συνδρομή
    g.click('.tile:has-text("Συνδρομές")'); g.click('.sheet .btn[data-a=tile]'); keys(g,'99'); g.click('.chip:has-text("Cloud")'); g.click('[data-a=rep][data-v="12"]'); assert 'Ανανέωση στις' in g.inner_text('.dt'); g.fill('[data-n=due]','2027-03-15'); shot(g,'y2'); g.click('[data-a=saveEntry]')
    w=g.evaluate('__w'); print('widget:',[(x['d'],x['t'],x['a'],x['r']) for x in w][:9]); assert any(x['t']=='Cloud' and x['d']=='2027-03-15' and x['r'] for x in w) and sum(x['t']=='Νερό' and x['d']>'2027' for x in w)==5
    # ξανά νερό τον Ιανουάριο: δείχνει το προγραμματισμένο
    g.click('.tile:has-text("Νερό")'); assert 'Επόμενο 20/2' in g.inner_text('.have'); g.click('.have'); assert g.locator('[data-a=rep][data-v="3"][aria-pressed=true]').count()==1; keys(g,'31,2'); shot(g,'y3'); assert g.locator('.btns .btn').first.inner_text()=='Αλλαγή μόνο για τον Φεβρουάριο'; g.click('.btns .btn >> nth=0')
    es=sorted([(x['from'],x['to'],x['amt'],x.get('every')) for x in D(g)['entries'] if x['cat']=='water' and x['from']>=J]); print(es); assert es==[(J+1,J+1,3120,None),(J+4,None,0,3)]
    # ημερολόγιο με προγραμματισμένα
    g.click('[data-a=cal]'); g.evaluate("document.querySelector('main').scrollTop=430"); shot(g,'y4'); s=g.inner_text('main'); assert 'ανανέωση 15/3' in s and 'επόμενο 20/5' in s,s; print('έξω:',out(g))
    g.click('[data-a=nav][data-d="1"]'); g.click('[data-a=nav][data-d="1"]'); assert 'Ανανέωση 15/3' in g.inner_text('.pr:has-text("Cloud")'); g.click('.pr:has-text("Cloud") [data-a=remind]'); r=g.evaluate('__c'); print(r); assert r[0][1:]==[2027,2,15,12]
    g.evaluate("onBack()"); g.evaluate("onBack()") if g.locator('.ring').count()==0 else None
    # παλιά ετήσια: περασμένη ημερομηνία θεωρείται πληρωμένη
    g.click('.today') if g.locator('.today').count() else None
    g.click('.tile:has-text("Αμάξι")'); keys(g,'310'); g.click('.chip:has-text("Ασφάλεια")'); g.click('[data-a=rep][data-v="12"]'); g.fill('[data-n=due]','2026-10-03'); g.click('[data-a=saveEntry]'); w=g.evaluate('__w'); print([x for x in D(g)['entries'] if x['cat']=='car'],[x for x in w if x['k'].startswith('car|')]); assert [x['d'] for x in w if x['k'].startswith('car|')]==['2027-10-03']
    # απολογισμός
    g.click('.ybn'); shot(g,'y5'); s=g.inner_text('main'); print(s[:330].replace('\n',' | ')); assert D(g)['seenYear']==2026; print('έξω:',out(g))
    hs=g.evaluate("[...document.querySelectorAll('.yb button')].map(b=>[...b.querySelectorAll('i')].map(i=>i.getBoundingClientRect().height))"); print([[round(v) for v in h] for h in hs])
    g.evaluate("document.querySelector('main').scrollTop=620"); shot(g,'y6'); g.evaluate("document.querySelector('main').scrollTop=1300"); shot(g,'y7')
    g.click('.btn[data-a=yshare]'); t=g.evaluate('__c')[-1]; print(t); 
    g.evaluate("document.querySelector('main').scrollTop=0"); g.click('[data-a=histc] >> nth=0'); g.evaluate('onBack()'); assert 'Απολογισμός' in g.inner_text('.bar h1'); g.click('[data-a=ynav][data-d="1"]'); assert 'ως τώρα' in g.inner_text('main'); shot(g,'y8'); g.click('[data-a=ynav][data-d="-1"]'); g.click('[data-a=ygo] >> nth=0'); assert g.locator('.ring').count()==1; g.click('.today'); assert g.locator('.ybn').count()==0
    g.click('[data-a=hist]'); g.click('.ybn'); assert '2026' in g.inner_text('.cm'); g.evaluate('onBack()'); assert g.inner_text('.bar h1')=='Ιστορικό'; g.evaluate('onBack()'); assert g.locator('.ring').count()==1
    g.click('[data-a=settings]'); shot(g,'y9'); g.click('[data-a=pin]'); assert g.evaluate('__c')[-1]=='pin'; g.evaluate("__o='cal';onOpen()"); assert g.inner_text('.bar h1')=='Πληρωμές'
    d=D(g); d['seenYear']=0; k=pg(d,360,640,130); shot(k,'y10'); print(out(k)); k.click('.ybn'); shot(k,'y11'); print(out(k)); k.evaluate("document.querySelector('main').scrollTop=760"); shot(k,'y12'); k.evaluate('onBack()'); k.click('.tile:has-text("Θέρμανση")'); k.click('[data-a=rep][data-v="2"]'); shot(k,'y13'); print(out(k))
    k=pg(d,dark=True); k.click('.ybn'); shot(k,'y14'); k=pg(None); assert k.locator('.ybn').count()==0
    json.dump(d,open('/tmp/seed-13.json','w')); print('errors',errs); b.close()
from PIL import Image
def m(fs,o,h=900):
    im=[Image.open(f'{O}/{f}.png') for f in fs]; im=[x.resize((int(x.width*h/x.height),h)) for x in im]; W=Image.new('RGB',(sum(x.width+10 for x in im),h),'#888'); a=0
    for x in im: W.paste(x,(a,0)); a+=x.width+10
    W.save(f'{O}/{o}.png')
m(['y0','y1','y2','y3','y4'],'Y1'); m(['y5','y6','y7','y8','y14'],'Y2'); m(['y10','y11','y12','y13','y9'],'Y3')
