import pathlib; ROOT=str(pathlib.Path(__file__).resolve().parents[1])
import json
exec(open(ROOT+'/test/ui.py').read().split('with sync_playwright')[0])
J=2027*12; N='\u00a0€'
E=lambda id,cat,amt,due=None,to=J,note='',**k: {'id':id,'cat':cat,'note':note,'amt':amt,'from':J,'to':to,**({'due':{'day':due,'off':0}} if due else {}),**k}
SD=dict(v=1,salary=[[J,85000]],inst=[],cats=[],off=[],on=[],start=0,seenYear=2026,alert=dict(on=True,days=[1,0],hour=9),entries=[E('w','water',7000,8),E('n','net',2196,22,None),E('s1','subs',1399,None,None,'Netflix'),E('s2','subs',9900,15,None,'Cloud',every=12),E('b','super',4000),E('k','car',31000,20,J,'Ασφάλεια')])
B="window.__c=[];window.__a=null;window.__d=%s;window.Android={load:()=>__d,save:t=>{__d=t},takeImport:()=>null,tick:()=>__c.push('tick'),dim(){},widget:t=>{__w=JSON.parse(t)},alerts:t=>{__a=JSON.parse(t)},alertDone:k=>__c.push('done '+k),notifyState:()=>'on',notifyAsk:()=>true}"
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome'); errs=[]
    def pg(w=412,h=835,dark=True,scale=100):
        c=b.new_context(viewport=dict(width=w,height=h),device_scale_factor=2,has_touch=True,is_mobile=True,locale='el-GR',timezone_id='Europe/Athens',color_scheme='dark' if dark else 'light'); g=c.new_page(); g.clock.set_fixed_time('2027-01-01T08:50:00Z'); g.on('pageerror',lambda x:errs.append(str(x))); g.on('console',lambda m:errs.append(m.text) if m.type=='error' else None); g.add_init_script(B%json.dumps(json.dumps(SD))); g.goto(U)
        if scale!=100: g.evaluate(f"document.documentElement.style.setProperty('font-size','{scale}%','important')")
        g.wait_for_timeout(350); g.cdp=c.new_cdp_session(g); return g
    def touch(g,kind,x=0,y=0): g.cdp.send('Input.dispatchTouchEvent',dict(type=kind,touchPoints=[] if kind=='touchEnd' else [dict(x=x,y=y)]))
    def swipe(g,sel,dx,dy=0,hold=None):
        g.wait_for_timeout(300); r=g.locator(sel).first.bounding_box(); x,y=r['x']+70,r['y']+r['height']/2; touch(g,'touchStart',x,y)
        for k in range(1,11): touch(g,'touchMove',x+dx*k/10,y+dy*k/10); g.wait_for_timeout(14)
        if hold: g.screenshot(path=f'{O}/{hold}.png')
        touch(g,'touchEnd'); g.wait_for_timeout(260)
    shot=lambda g,n:(g.wait_for_timeout(320),g.screenshot(path=f'{O}/{n}.png'))
    paid=lambda g,i:(json.loads(g.evaluate('__d'))['entries'][[e['id'] for e in json.loads(g.evaluate('__d'))['entries']].index(i)]).get('paid',[])
    g=pg(); before=g.inner_text('.ring .big'); g.click('.tile:has-text("Νερό")'); assert 'Έως 8/1' in g.inner_text('.swp'),g.inner_text('.swp'); assert 'Σύρε δεξιά' in g.inner_text('.sheet'); shot(g,'p0')
    swipe(g,'.swp',60); assert g.locator('.ask').count()==0 and g.locator('.sheet').count()==1          # λίγο: τίποτα
    swipe(g,'.swp',-200); assert g.locator('.ask').count()==0                                              # αριστερά: τίποτα
    swipe(g,'.swp',190,hold='p1'); assert 'Πλήρωσες τα 70' in g.inner_text('.ask'); shot(g,'p2'); assert paid(g,'w')==[]
    g.click('[data-a=payNo]'); assert g.locator('.swp').count()==1 and paid(g,'w')==[]
    swipe(g,'.swp',190); g.wait_for_timeout(150); g.tap('[data-a=payYes]'); g.wait_for_timeout(150); assert paid(g,'w')==[J] and g.locator('.sheet').count()==0; print(g.inner_text('.toast').replace('\n',' | ')); assert g.locator('.tile:has-text("Νερό") .pd').count()==1; assert g.inner_text('.ring .big')==before
    assert all('Νερό' not in x['t'] for x in g.evaluate('__a')) and all(x['t']!='Νερό' for x in g.evaluate('__w')) and 'done water||2027-01-08' in g.evaluate('__c'); shot(g,'p3')
    g.click('.toast [data-a=undo]'); assert paid(g,'w')==[] and g.locator('.tile:has-text("Νερό") .pd').count()==0
    # με το κουτάκι, και πίσω σε απλήρωτο
    g.click('.tile:has-text("Νερό")'); g.click('.swp .ck'); g.click('[data-a=payYes]'); g.click('.tile:has-text("Νερό")'); assert 'Πληρώθηκε' in g.inner_text('.swp .pm'); shot(g,'p4'); swipe(g,'.swp',190); assert 'απλήρωτο' in g.inner_text('.ask'); g.click('[data-a=payYes]'); assert paid(g,'w')==[] and g.locator('.sheet').count()==1; g.click('[data-a=close]')
    # πολλές συνδρομές: μένει ανοιχτό μέχρι την τελευταία, και μόνο ο Ιανουάριος πληρώνεται
    g.click('.tile:has-text("Συνδρομές")'); assert g.locator('.swp').count()==2; swipe(g,'.swp:has-text("Netflix")',190); g.click('[data-a=payYes]'); assert g.locator('.sheet').count()==1 and g.locator('.pr.done').count()==1; shot(g,'p5'); swipe(g,'.swp:has-text("Cloud")',190); g.click('[data-a=payYes]'); assert g.locator('.sheet').count()==0
    g.click('[data-a=nav][data-d="1"]'); assert g.locator('.tile:has-text("Συνδρομές") .pd').count()==0; g.click('.today')
    # κάθετα: κύλιση, όχι πληρωμή. Το σούπερ δεν έχει «πληρώθηκε». Η ασφάλεια έχει.
    g.click('.tile:has-text("Ίντερνετ")'); swipe(g,'.swp',60,-160); assert g.locator('.ask').count()==0; g.click('.swp .pm'); assert g.locator('.pad').count()==1; g.click('[data-a=close]')
    g.click('.tile:has-text("Σούπερ")'); assert g.locator('.pad').count()==1; g.click('.have'); assert g.locator('.swp').count()==0; g.click('[data-a=close]'); g.click('.tile:has-text("Αμάξι")'); assert g.locator('.swp').count()==1; g.click('[data-a=close]')
    k=pg(360,640,False,130); k.click('.tile:has-text("Νερό")'); shot(k,'p6'); k.click('.swp .ck'); shot(k,'p7'); print(k.evaluate("[...document.querySelectorAll('.sheet *')].filter(e=>e.getBoundingClientRect().right>innerWidth+1).length"))
    print('errors',errs); b.close()
from PIL import Image
im=[Image.open(f'{O}/p{k}.png') for k in range(8)]; im=[x.resize((int(x.width*800/x.height),800)) for x in im]; W=Image.new('RGB',(sum(x.width+8 for x in im),800),'#888'); a=0
for x in im: W.paste(x,(a,0)); a+=x.width+8
W.save(f'{O}/PAY.png')
