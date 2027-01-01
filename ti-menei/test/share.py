import pathlib; ROOT=str(pathlib.Path(__file__).resolve().parents[1])
import json
exec(open(ROOT+'/test/ui.py').read().split('with sync_playwright')[0])
B="window.__d=%s;window.__c=[];window.Android={load:()=>window.__d,save:t=>{window.__d=t},takeImport:()=>{const t=window.__p||null;window.__p=null;return t},tick(){},dim(){},shareText:t=>window.__c.push(['text',t]),shareFile:(n,t)=>window.__c.push([n,t]),exportFile(){},importFile(){}};"
N='\u00a0€'
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome'); errs=[]
    def pg(seed,w=412,h=835,dark=False,dpr=2):
        c=b.new_context(viewport=dict(width=w,height=h),device_scale_factor=dpr,has_touch=True,is_mobile=True,color_scheme='dark' if dark else 'light',locale='el-GR'); g=c.new_page(); g.clock.set_fixed_time('2026-12-31T10:00:00'); g.on('pageerror',lambda x:errs.append(str(x))); g.on('console',lambda m:errs.append(m.text) if m.type=='error' else None)
        g.add_init_script(B%json.dumps(json.dumps(seed) if seed else None)); g.goto(U); g.wait_for_timeout(300); return g
    def keys(g,t): [g.click(f'.key[data-k="{k}"]') for k in t]
    def shot(g,n): g.wait_for_timeout(300); g.screenshot(path=f'{O}/{n}.png')
    big=lambda g:g.inner_text('.sum .big')
    for (w,h) in ((412,835),(360,616)):
        T=f'-{w}'; g=pg(SEED,w,h); g.click('nav [data-t=group]'); shot(g,'g0'+T)
        g.click('[data-a=newgrp]'); g.fill('#gn','Νάξος'); g.click('[data-a=savegrp]'); assert 'Γράψε το όνομά σου' in g.inner_text('.sheet .err')
        m=g.locator('[data-n=mem]'); m.nth(0).fill('Νίκος'); g.click('[data-a=savegrp]'); assert 'ένα άτομο ακόμα' in g.inner_text('.sheet .err')
        m.nth(1).fill('Μαρία'); g.click('.btn[data-a=memadd]'); m.nth(2).fill('μαρία'); g.click('[data-a=savegrp]'); assert 'ίδιο όνομα' in g.inner_text('.sheet .err'); m.nth(2).fill('Γιώργος'); g.click('.btn[data-a=memadd]'); m.nth(3).fill('Ελένη'); shot(g,'g1'+T); g.click('[data-a=savegrp]')
        assert g.inner_text('.bar h1')=='Νάξος'
        # εγώ 100 για όλους
        g.click('.btn[data-a=gexp]'); g.click('[data-a=gcat][data-v=stay]'); keys(g,'100'); assert '25'+N in g.inner_text('#gline'),g.inner_text('#gline'); shot(g,'g2'+T); bb=g.locator('[data-a=savegexp]').bounding_box(); print(w,'κουμπί ορατό:',bb['y']+bb['height']<=h); g.click('[data-a=savegexp]'); assert big(g)=='75'+N
        # Μαρία 45,50 για Μαρία+Γιώργο
        g.click('.btn[data-a=gexp]'); keys(g,'45,5'); g.click('[data-a=gby]:has-text("Μαρία")'); g.click('[data-a=gpane]'); g.click('label:has-text("Εσύ")'); g.click('label:has-text("Ελένη")'); shot(g,'g3'+T); g.click('.btn[data-a=gpane]'); assert 'Μαρία, Γιώργος' in g.inner_text('#gline'); g.click('[data-a=savegexp]'); assert big(g)=='75'+N
        # με ποσά: Γιώργος 60 -> εσύ 10, Ελένη 50
        g.click('.btn[data-a=gexp]'); keys(g,'60'); g.click('[data-a=gby]:has-text("Γιώργος")'); g.click('[data-a=gcat][data-v=fuel]'); g.click('[data-a=gpane]'); g.click('[data-a=gmode][data-v=amt]')
        for k,v in enumerate(['10','0','0','40']): g.locator('[data-n=part]').nth(k).fill(v)
        assert 'Μένουν 10' in g.inner_text('#gres'); g.click('.btn[data-a=gpane]'); assert g.locator('#gres.err').count()==1; g.locator('[data-n=part]').nth(3).fill('50'); assert 'ακριβώς' in g.inner_text('#gres'); shot(g,'g4'+T); g.click('.btn[data-a=gpane]'); g.click('[data-a=savegexp]'); assert big(g)=='65'+N,big(g); shot(g,'g5'+T)
        d=json.loads(g.evaluate('__d')); assert d['me']=='Νίκος'
        # εξόφληση Ελένης
        rows=g.locator('[data-a=gpay]').all_inner_texts(); print(rows)
        g.click('[data-a=gpay]:has-text("Ελένη") >> nth=0'); shot(g,'g6'+T); g.click('[data-a=savegpay]'); print('μετά:',big(g),g.locator('.list').first.inner_text().replace('\n',' | '))
        g.evaluate("document.querySelector('main').scrollTop=9999"); shot(g,'g7'+T); g.click('[data-a=gtot]'); shot(g,'g8'+T); g.click('[data-a=close]')
        g.click('[data-a=gshare]'); shot(g,'g9'+T); g.click('[data-a=sendtext]'); g.click('[data-a=gshare]'); g.click('[data-a=sendfile]'); c=g.evaluate('__c'); 
        if w==412: print(c[0][1]); print(c[1][0], 'me' in json.loads(c[1][1])['group'])
        # μήνας: μετράει το μερίδιο 25+10
        g.click('nav [data-t=month]'); assert g.inner_text('.tile:has-text("Παρέες") b')=='35'+N; assert g.inner_text('.ring .big')=='371,88'+N,g.inner_text('.ring .big'); g.click('.ring'); g.wait_for_timeout(250); assert 'Νάξος' in g.inner_text('.sheet'); g.click('[data-a=togrp]'); assert g.inner_text('.bar h1')=='Νάξος'
        # δεύτερο κινητό (Μαρία)
        f=c[1][1]; g2=pg(None,w,h); g2.evaluate("t=>{__p=t;onImport()}",f); shot(g2,'g10'+T); g2.click('[data-a=iam]:has-text("Μαρία")'); print('Μαρία βλέπει:',g2.inner_text('.sum p'),big(g2)); g2.wait_for_timeout(100)
        g2.click('.btn[data-a=gexp]'); keys(g2,'20'); g2.click('[data-a=savegexp]'); g2.click('[data-a=gshare]'); g2.click('[data-a=sendfile]'); f2=g2.evaluate('__c')[-1][1]
        g.evaluate("t=>{__p=t;onImport()}",f2); print(g.inner_text('.toast span')); assert '1 νέο' in g.inner_text('.toast'); one=big(g); g.evaluate("t=>{__p=t;onImport()}",f2); assert 'ήδη' in g.inner_text('.toast') and big(g)==one
        assert g.evaluate("onBack()") and g.inner_text('.bar h1')=='Παρέες'; shot(g,'g11'+T)
        # κακόβουλο αρχείο
        g.evaluate("t=>{__p=t;onImport()}",json.dumps(dict(kind='group',group=dict(id='z',name='<img src=x onerror=__x=1>',members=[dict(id='a',name='<script>__x=1</script>'),dict(id='b"onclick="__x=1',name='Β')],items=[])))); g.wait_for_timeout(200); assert g.evaluate('window.__x')is None; g.click('[data-a=close]')
        # επενδύσεις
        g.click('nav [data-t=save]'); g.click('[data-a=seg][data-v=inv]'); shot(g,'i0'+T); g.click('[data-a=newinv]'); g.click('[data-a=ikind][data-v=crypto]'); g.fill('#in','Bitcoin'); g.fill('#ia','500'); g.fill('#iq','0,0075'); g.fill('#iw','620'); g.click('[data-a=iold][data-v="1"]'); shot(g,'i1'+T); g.click('[data-a=saveinv]'); assert '+120' in g.inner_text('.list') and '24%' in g.inner_text('.list'),g.inner_text('.list')
        g.click('[data-a=newinv]'); g.fill('#in','Μετοχή Α'); g.fill('#ia','200'); g.fill('#iq','25'); g.click('[data-a=saveinv]'); g.click('[data-a=inv]:has-text("Μετοχή Α")'); g.click('[data-a=invp]'); g.fill('#ip','7,2'); assert '180' in g.inner_text('#ires') and '−20' in g.inner_text('#ires'); shot(g,'i2'+T); g.click('[data-a=saveinvp]'); shot(g,'i3'+T)
        g.click('[data-a=invt][data-v=sell]'); g.fill('#ta','90'); g.fill('#tq','30'); g.click('[data-a=saveinvt]'); assert 'μόνο 25.' in g.inner_text('.sheet .err'); g.fill('#tq','10'); shot(g,'i4'+T); g.click('[data-a=saveinvt]'); assert '108'+N in g.inner_text('.val'),g.inner_text('.val'); g.click('[data-a=close]'); shot(g,'i5'+T)
        g.click('nav [data-t=month]'); q=g.inner_text('.ring .big'); print('μήνας',q); assert q=='256,88'+N  # 371,88 -5 (κοινό έξοδο Μαρίας) -200 +90
        shot(g,'m'+T)
        for t in ('month','inst','group','save'):
            g.click(f'nav [data-t={t}]'); g.wait_for_timeout(60); o=g.evaluate("[...document.querySelectorAll('main *,nav *')].filter(e=>e.getBoundingClientRect().right>innerWidth+1&&!e.closest('.chips')).length"); assert o==0,(t,o)
        d=g.evaluate('__d'); g3=pg(json.loads(d),w,h,True); assert g3.inner_text('.ring .big')=='256,88'+N; g3.click('nav [data-t=group]'); g3.click('[data-a=grp]'); shot(g3,'d1'+T); g3.click('nav [data-t=save]'); g3.click('[data-a=seg][data-v=inv]'); shot(g3,'d2'+T)
    print('errors',errs); b.close()
