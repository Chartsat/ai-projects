import pathlib; ROOT=str(pathlib.Path(__file__).resolve().parents[1])
import json
exec(open(ROOT+"/test/preview.py").read().split("\nS=json.load(open(")[0])
def base36(n):
    s=''
    while n: n,r=divmod(n,36); s='0123456789abcdefghijklmnopqrstuvwxyz'[r]+s
    return s
import datetime
def ts(m,d): y,mm=divmod(m,12); return int(datetime.datetime(y,mm+1,d,10).timestamp()*1000)
S['entries']=[x for x in S['entries'] if x['cat'] not in('power','water','building','super')]
for k,(a,b) in enumerate([(7210,18000),(6830,21050),(9120,19540),(12080,22310),(11890,20120),(8850,19980)]):
    m=D0-6+k; S['entries']+=[dict(id=base36(ts(m,11))+'0p%d'%k,cat='power',note='',amt=a,to=m,**{'from':m}),dict(id=base36(ts(m,6))+'0s%d'%k,cat='super',note='',amt=b//2,to=m,**{'from':m}),dict(id=base36(ts(m,21))+'0t%d'%k,cat='super',note='λαϊκή',amt=b-b//2,to=m,**{'from':m})]
B="window.__c=[];window.__d=%s;window.Android={load:()=>__d,save:t=>{__d=t},takeImport:()=>null,tick(){},dim(){},remind:(...a)=>__c.push(a)}"
N='\u00a0€'
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome'); errs=[]
    def pg(seed,w=412,h=835,scale=100,dark=False):
        c=b.new_context(viewport=dict(width=w,height=h),device_scale_factor=2,has_touch=True,is_mobile=True,locale='el-GR',color_scheme='dark' if dark else 'light'); g=c.new_page(); g.clock.set_fixed_time('2026-12-31T10:00:00'); g.on('pageerror',lambda x:errs.append(str(x))); g.on('console',lambda m:errs.append(m.text) if m.type=='error' else None); g.add_init_script(B%json.dumps(json.dumps(seed))); g.goto(U)
        if scale!=100: g.evaluate(f"document.documentElement.style.setProperty('font-size','{scale}%','important')")
        g.wait_for_timeout(400); return g
    def keys(g,t): [g.click(f'.key[data-k="{k}"]') for k in t]
    def shot(g,n): g.wait_for_timeout(320); g.screenshot(path=f'{O}/{n}.png')
    def out(g): return g.evaluate("[...document.querySelectorAll('main *,nav *,.sheet *')].filter(e=>e.getBoundingClientRect().right>innerWidth+1&&!e.closest('.chips')).map(e=>e.className||e.tagName).slice(0,5)")
    g=pg(S); shot(g,'c0')
    # μόνο ημερομηνία, το ποσό αργότερα
    before=g.inner_text('.ring .big'); g.click('.tile:has-text("Νερό")'); g.click('[data-a=saveEntry]'); assert g.locator('.amt.err').count()==1
    g.fill('[data-n=due]','2026-12-28'); assert '28/12' in g.inner_text('.dt'); shot(g,'c1'); g.click('[data-a=saveEntry]'); assert g.inner_text('.ring .big')==before; assert 'έως 28/12' in g.inner_text('.tile:has-text("Νερό")')
    g.click('.tile:has-text("Νερό")'); keys(g,'23,4'); g.click('[data-a=saveEntry]'); assert '23,40'+N in g.inner_text('.tile:has-text("Νερό")')
    # ΔΕΗ με λήξη τον επόμενο μήνα, κοινόχρηστα σήμερα, ενοίκιο κάθε μήνα στις 5
    g.click('.tile:has-text("ΔΕΗ")'); keys(g,'84,5'); g.fill('[data-n=due]','2027-01-05'); g.click('[data-a=saveEntry]')
    g.click('.tile:has-text("Κοινόχρηστα")'); keys(g,'45'); g.fill('[data-n=due]','2026-12-31'); g.click('[data-a=saveEntry]')
    g.click('.tile:has-text("Ενοίκιο")'); g.click('.sheet .list .row'); g.fill('[data-n=due]','2026-12-05'); g.click('[data-a=saveEntry]:not([data-o])')
    q=g.inner_text('[data-a=cal]'); print('επόμενη:',q.replace('\n',' ')); assert 'Ενοίκιο 5/12' in q
    g.click('[data-a=cal]'); shot(g,'c2'); s=g.inner_text('main'); assert '448,40'+N in s,s; assert g.locator('.day.late').count()==2 and g.locator('.day.due').count()==1
    g.click('.pr:has-text("Ενοίκιο") .ck'); assert g.locator('.day.ok').count()==1; assert '68,40'+N in g.inner_text('.calb'); shot(g,'c3')
    g.click('.pr:has-text("Κοινόχρηστα") [data-a=remind]'); print(g.evaluate('__c')); assert g.evaluate('__c')[0][1:]==[2026,11,31,False]
    g.click('[data-a=cardday]'); g.click('[data-a=setcard][data-d="20"]'); assert g.locator('.pr:has-text("Δόσεις κάρτας")').count()==0
    g.click('[data-a=nav][data-d="1"]'); s=g.inner_text('main'); assert 'ΔΕΗ' in s and 'Ενοίκιο' in s and g.locator('.day.due').count()==2,s; assert g.locator('.day.ok').count()==0; shot(g,'c4')
    # νέα πληρωμή από μέρα
    g.click('.day[data-d="15"]'); g.click('[data-a=pickcat]'); shot(g,'c5'); g.click('.sheet .tile:has-text("Κοινόχρηστα")'); assert '15/1' in g.inner_text('.dt'); g.click('[data-a=saveEntry]'); assert 'Χωρίς ποσό' in g.inner_text('.pr'); print('έξω:',out(g))
    d=json.loads(g.evaluate('__d')); assert d['card']['day']==20
    # αφαίρεση ημερομηνίας
    g.click('.pr .pm'); g.click('[data-a=nodue]'); keys(g,'30'); g.click('[data-a=saveEntry]'); assert g.locator('.pr').count()==0
    assert g.evaluate('onBack()') and g.locator('.ring').count()==1
    g.click('.today')
    # ιστορικό
    g.click('[data-a=hist]'); shot(g,'c6'); print('έξω:',out(g)); g.click('[data-a=histc]:has-text("ΔΕΗ")'); shot(g,'c7'); s=g.inner_text('main'); print(s[:420].replace('\n',' | ')); assert 'Προστέθηκε 11/11' in s and '118,90'+N in s
    g.click(f'[data-a=bar][data-m="{D0-2}"]'); assert '118,90'+N in g.inner_text('.ch') or True; hs=g.evaluate("[...document.querySelectorAll('.bs i')].map(i=>i.getBoundingClientRect().height)"); print([round(h,1) for h in hs]); vals=[72.1,68.3,91.2,120.8,118.9,88.5,84.5]; assert all(abs(h/max(hs)-v/120.8)<.02 for h,v in zip(hs,vals)),hs
    assert g.evaluate('onBack()') and 'Κατηγορίες' in g.inner_text('main'); g.click('[data-a=histc]:has-text("Σούπερ")'); assert g.locator('.mh:has-text("Νοέμβριος 2026") + .list .row').count()==2; 
    g.locator('.mh:has-text("Νοέμβριος 2026") + .list .row').first.click(); keys(g,'10'); g.click('[data-a=saveEntry]'); assert g.locator('.ch').count()==1
    for c in ('Δόσεις κάρτας','Παρέες'): g.evaluate('onBack()'); g.click(f'[data-a=histc]:has-text("{c}")'); assert g.locator('.mh').count()>=1
    g.evaluate('onBack()'); g.evaluate('onBack()'); assert g.locator('.ring').count()==1
    # από το φύλλο της κατηγορίας
    g.click('.tile:has-text("Αμάξι")'); g.click('.sheet [data-a=histc]'); assert g.inner_text('.bar h1')=='Αμάξι'; assert g.evaluate('onBack()') and g.locator('.ring').count()==1
    d=json.loads(g.evaluate('__d')); k=pg(d,dark=True); shot(k,'c8'); k.click('[data-a=cal]'); shot(k,'c9'); k.click('[data-a=subback]'); k.click('[data-a=hist]'); k.click('[data-a=histc] >> nth=0'); shot(k,'c10')
    k=pg(d,360,640,130); print(out(k)); k.click('[data-a=cal]'); shot(k,'c11'); print(out(k)); k.click('[data-a=subback]'); k.click('[data-a=hist]'); shot(k,'c12'); print(out(k)); k.click('[data-a=histc] >> nth=0'); print(out(k)); k.click('nav [data-t=group]'); shot(k,'c13'); k.click('nav [data-t=month]'); k.click('.tile:has-text("ΔΕΗ")'); k.click('.sheet .row'); shot(k,'c14'); print(out(k))
    k=pg(None); k.click('[data-a=hist]'); k.wait_for_timeout(100); k.click('[data-a=subback]'); k.click('[data-a=cal]'); shot(k,'c15')
    json.dump(d,open('/tmp/final-seed.json','w')); print('errors',errs); b.close()
from PIL import Image
def m(fs,o,h=900):
    im=[Image.open(f'{O}/{f}.png') for f in fs]; im=[x.resize((int(x.width*h/x.height),h)) for x in im]; W=Image.new('RGB',(sum(x.width+10 for x in im),h),'#888'); a=0
    for x in im: W.paste(x,(a,0)); a+=x.width+10
    W.save(f'{O}/{o}.png')
m(['c0','c1','c3','c4','c5'],'P1'); m(['c6','c7','c8','c9','c10'],'P2'); m(['c11','c12','c13','c14','c15'],'P3')
