import pathlib; ROOT=str(pathlib.Path(__file__).resolve().parents[1])
import json,re,base64
exec(open(ROOT+'/test/ui.py').read().split('with sync_playwright')[0])
S=json.loads(json.dumps(SEED)); S['me']='Νίκος'
X=lambda id,amt,by,cat,d,note='',who='abcd',**k: dict(id=id,k='exp',amt=amt,by=by,cat=cat,note=note,d=d,u=int(d[-2:]),who=list(who),**k)
S['groups']=[dict(id='g1',name='Νάξος',type='trip',me='a',count=True,u=1,members=[dict(id='a',name='Νίκος'),dict(id='b',name='Μαρία'),dict(id='c',name='Γιώργος'),dict(id='d',name='Ελένη')],items=[X('1',24000,'a','stay','2026-12-27'),X('2',9640,'b','food','2026-12-28','Ταβέρνα'),X('3',6000,'c','fuel','2026-12-27'),X('4',4200,'b','drink','2026-12-28',who='bd')])]
D0=2026*12+11
S['inv']=[dict(id='i1',name='Bitcoin',kind='crypto',tx=[dict(id='t1',t='buy',amt=50000,qty=.0075,m=None,ts=1)],mark=dict(val=62000,price=62000/.75,at=2,d='2026-12-31')),dict(id='i2',name='Μετοχή Α',kind='stock',tx=[dict(id='t2',t='buy',amt=20000,qty=25,m=D0-1,ts=1)],mark=dict(val=18000,price=7.2,at=2,d='2026-12-31'))]
S=json.load(open('/tmp/final-seed.json'))
B="window.Android={load:()=>%s,save(){},takeImport:()=>null,tick(){},dim(){}}"%json.dumps(json.dumps(S))
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome'); errs=[]
    def pg(w=412,h=835,scale=100):
        c=b.new_context(viewport=dict(width=w,height=h),device_scale_factor=2.5,has_touch=True,is_mobile=True,locale='el-GR'); g=c.new_page(); g.on('pageerror',lambda x:errs.append(str(x))); g.add_init_script(B); g.goto(U)
        if scale!=100: g.evaluate(f"document.documentElement.style.setProperty('font-size','{scale}%','important')")
        g.wait_for_timeout(500); return g
    im=[]
    def cap(g,t): g.wait_for_timeout(350); im.append((t,base64.b64encode(g.screenshot()).decode()))
    g=pg(); cap(g,'Μήνας'); g.click('[data-a=cal]'); cap(g,'Ημερολόγιο πληρωμών'); g.click('[data-a=subback]'); g.click('[data-a=hist]'); g.click('[data-a=histc]:has-text("ΔΕΗ")'); cap(g,'Ιστορικό ανά κατηγορία'); g.click('nav [data-t=group]'); g.click('[data-a=grp]'); cap(g,'Παρέα: ποιος χρωστάει'); g.click('nav [data-t=save]'); g.click('[data-a=seg][data-v=inv]'); cap(g,'Επενδύσεις')
    face=re.search(r'<style>(.*?)\*\{',open(ROOT+'/out/index.html').read(),re.S).group(1)
    v=b.new_page(viewport=dict(width=2000,height=878),device_scale_factor=1.4); v.set_content(f'<style>{face}*{{margin:0;box-sizing:border-box}}body{{font-family:Commissioner;background:#DCE6F5;padding:32px 36px;display:flex;gap:28px;color:#15223B}}figure{{flex:1;min-width:0}}figcaption{{font-weight:700;font-size:21px;margin:0 0 14px 6px;white-space:nowrap}}img{{width:100%;display:block;border-radius:26px;border:6px solid #15223B}}</style>'+''.join(f'<figure><figcaption>{t}</figcaption><img src="data:image/png;base64,{i}"></figure>' for t,i in im)); v.wait_for_timeout(300); v.screenshot(path=ROOT+'/out/ti-menei-othones.png'); print(errs); b.close()
