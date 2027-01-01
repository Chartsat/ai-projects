import pathlib; ROOT=str(pathlib.Path(__file__).resolve().parents[1])
import json
exec(open(ROOT+'/test/ui.py').read().split('with sync_playwright')[0])
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome'); errs=[]
    def pg(dark=False,w=412,h=835,seed=SEED):
        c=b.new_context(viewport=dict(width=w,height=h),device_scale_factor=3.5,has_touch=True,is_mobile=True,color_scheme='dark' if dark else 'light'); g=c.new_page(); g.clock.set_fixed_time('2026-12-31T10:00:00'); g.on('pageerror',lambda x:errs.append(str(x)))
        g.add_init_script("window.__c=[];window.Android={load:()=>%s,save(){},takeImport:()=>null,tick:()=>__c.push('tick'),dim:x=>__c.push('dim '+x)}"%json.dumps(json.dumps(seed))); g.goto(U); g.wait_for_timeout(500); return g
    g=pg(); cdp=g.context.new_cdp_session(g)
    def drag(x0,y0,x1,y1):
        cdp.send('Input.dispatchTouchEvent',dict(type='touchStart',touchPoints=[dict(x=x0,y=y0)]))
        for k in range(1,9): cdp.send('Input.dispatchTouchEvent',dict(type='touchMove',touchPoints=[dict(x=x0+(x1-x0)*k/8,y=y0+(y1-y0)*k/8)])); g.wait_for_timeout(12)
        cdp.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[])); g.wait_for_timeout(120)
    T=lambda: g.inner_text('.bar h1')
    g.screenshot(path=f'{O}/s1.png')
    drag(330,640,120,650); assert T()=='Ιανουάριος 2027',T(); assert g.locator('.sheet').count()==0
    drag(100,640,320,640); assert T()=='Δεκέμβριος 2026'; drag(200,700,210,400); assert T()=='Δεκέμβριος 2026'; print('scroll',g.evaluate("document.querySelector('main').scrollTop"))
    drag(8,500,250,500); assert T()=='Δεκέμβριος 2026'
    g.wait_for_timeout(1200); g.evaluate("document.querySelector('main').scrollTop=0"); g.wait_for_timeout(200); g.tap('.ring'); g.wait_for_timeout(300); bx=g.locator('.sh').bounding_box(); drag(150,bx['y']+25,150,bx['y']+60); assert g.locator('.sheet').count()==1; drag(150,bx['y']+25,150,bx['y']+240); assert g.locator('.sheet').count()==0
    g.tap('.tile:has-text("Αμάξι")'); g.wait_for_timeout(300)
    for k in '45': g.tap(f'.key[data-k="{k}"]')
    g.tap('.chip:has-text("Βενζίνη")'); g.screenshot(path=f'{O}/s2.png'); bb=g.locator('[data-a=saveEntry]').bounding_box(); print('κουμπί ορατό:',bb['y']+bb['height']<=835)
    print(g.evaluate('__c')); g.tap('[data-a=close]')
    g.tap('nav button:nth-child(2)'); g.wait_for_timeout(100); g.screenshot(path=f'{O}/s3.png'); g.tap('nav button[data-t=save]'); g.wait_for_timeout(100); g.screenshot(path=f'{O}/s4.png')
    print('έξω από την άκρη:',g.evaluate("[...document.querySelectorAll('main *')].filter(e=>e.getBoundingClientRect().right>innerWidth+1).length"))
    g=pg(True); g.screenshot(path=f'{O}/s5.png'); g=pg(False,835,380); g.screenshot(path=f'{O}/s6.png')
    print('errors',errs); b.close()
