import pathlib; ROOT=str(pathlib.Path(__file__).resolve().parents[1])
import json
exec(open(ROOT+'/test/ui.py').read().split('with sync_playwright')[0])
J=2027*12; N='\u00a0€'
OLD=dict(v=1,salary=[[J-1,85000]],inst=[],cats=[],off=[],on=[],start=0,entries=[{'id':'w','cat':'water','note':'','amt':7000,'from':J-1,'to':J-1,'due':{'day':8,'off':1}},{'id':'n','cat':'net','note':'','amt':2196,'from':J,'to':None,'due':{'day':22,'off':0}}])
B="window.__c=[];window.__a=null;window.__ok=%s;window.__d=%s;window.Android={load:()=>__d,save:t=>{__d=t},takeImport:()=>null,tick(){},dim(){},widget(){},pinWidget(){},alerts:t=>{__a=JSON.parse(t)},alertDone:k=>__c.push('done '+k),notifyTest:()=>__c.push('test'),notifyState:()=>__ok?'on':'off',notifyAsk:()=>{if(__ok)return true;__c.push('ask');return false}}"
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome'); errs=[]
    def pg(ok='false',seed=OLD,w=412,h=835,dark=True):
        c=b.new_context(viewport=dict(width=w,height=h),device_scale_factor=2,has_touch=True,is_mobile=True,locale='el-GR',timezone_id='Europe/Athens',color_scheme='dark' if dark else 'light'); g=c.new_page(); g.clock.set_fixed_time('2027-01-01T08:30:00Z'); g.on('pageerror',lambda x:errs.append(str(x))); g.on('console',lambda m:errs.append(m.text) if m.type=='error' else None); g.add_init_script(B%(ok,json.dumps(json.dumps(seed)))); g.goto(U); g.wait_for_timeout(350); return g
    shot=lambda g,n:(g.wait_for_timeout(320),g.screenshot(path=f'{O}/{n}.png'))
    g=pg(); assert g.inner_text('.ring .big')=='758,04'+N,g.inner_text('.ring .big'); assert '70'+N in g.inner_text('.tile:has-text("Νερό")') and '91,96'+N in g.inner_text('.g-bills h2'); g.evaluate("document.querySelector('main').scrollTop=140"); shot(g,'a0')
    g.click('[data-a=cal]'); assert '91,96'+N in g.inner_text('.calb') and 'Θέλεις ειδοποίηση' in g.inner_text('main'); shot(g,'a1'); assert g.evaluate('__a')==[]
    g.click('.pr:has-text("Νερό") .bell'); shot(g,'a2'); g.click('[data-a=alertSave]'); assert g.evaluate('__c')==['ask']; g.evaluate('onNotify(false)'); assert 'δεν επιτρέπει' in g.inner_text('.sheet .err')
    g.click('label:has-text("3 μέρες πριν")'); g.evaluate('__ok=true;onNotify(true)'); print(g.inner_text('.toast')); assert 'Θέλεις ειδοποίηση' not in g.inner_text('main'); shot(g,'a3')
    a=g.evaluate('__a'); print([(x['at'],x['t'],x['b']) for x in a[:6]]); assert [x['at'] for x in a[:6]]==['2027-01-05T09','2027-01-07T09','2027-01-08T09','2027-01-19T09','2027-01-21T09','2027-01-22T09']; json.dump(a,open('/tmp/a.json','w'))
    g.click('.pr:has-text("Ίντερνετ") .bell'); a=g.evaluate('__a'); assert all('Ίντερνετ' not in x['t'] for x in a) and g.locator('.pr:has-text("Ίντερνετ") .bell.on').count()==0; g.click('.pr:has-text("Ίντερνετ") .bell'); assert any('Ίντερνετ' in x['t'] for x in g.evaluate('__a'))
    g.click('.pr:has-text("Νερό") .ck'); assert all('Νερό' not in x['t'] for x in g.evaluate('__a')) and 'done water||2027-01-08' in g.evaluate('__c')
    d=json.loads(g.evaluate('__d')); w=[e for e in d['entries'] if e['cat']=='water'][0]; assert w['from']==J and w['due']['off']==0 and d['alert']['on']
    g.evaluate('onBack()'); g.click('[data-a=settings]'); assert 'στις 9:00' in g.inner_text('[data-a=alert]'); g.click('[data-a=alert]'); g.click('[data-a=ahour][data-v="18"]'); shot(g,'a4'); g.click('[data-a=alertSave]'); assert all(x['at'].endswith('T18') for x in g.evaluate('__a')); g.click('[data-a=settings]'); g.click('[data-a=alert]'); g.click('[data-a=alertTest]'); assert g.evaluate('__c')[-1]=='test'; g.click('[data-a=alertOff]'); assert g.evaluate('__a')==[]
    # νέος λογαριασμός που λήγει άλλο μήνα
    g=pg('true'); g.click('.tile:has-text("ΔΕΗ")'); g.click('.key[data-k="5"]'); g.click('.key[data-k="5"]'); g.fill('[data-n=due]','2027-02-03'); assert 'Φεβρουάριο 2027, τότε που πληρώνεται' in g.inner_text('.rp'); g.click('[data-a=saveEntry]'); assert 'Φεβρουάριο 2027' in g.inner_text('.toast'); g.click('[data-a=nav][data-d="1"]'); assert '55'+N in g.inner_text('.tile:has-text("ΔΕΗ")')
    print('errors',errs); b.close()
from PIL import Image
im=[Image.open(f'{O}/a{k}.png') for k in range(5)]; im=[x.resize((int(x.width*900/x.height),900)) for x in im]; W=Image.new('RGB',(sum(x.width+10 for x in im),900),'#888'); a=0
for x in im: W.paste(x,(a,0)); a+=x.width+10
W.save(f'{O}/AL.png')
