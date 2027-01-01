import pathlib; ROOT=str(pathlib.Path(__file__).resolve().parents[1])
import json,re
from playwright.sync_api import sync_playwright
exec(open(ROOT+'/test/ui.py').read().split('with sync_playwright')[0])
def st(g): return json.loads(g.evaluate("localStorage.getItem('timenei')"))
def left(g): return g.inner_text('.ring .big')
def keys(g,t):
    for k in t: g.click(f'.key[data-k="{k}"]')
N='\u00a0€'
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome'); errs=[]
    def page(w=360,h=616,seed=None,scale=100,dark=False):
        c=b.new_context(viewport=dict(width=w,height=h),device_scale_factor=2,has_touch=True,is_mobile=True,color_scheme='dark' if dark else 'light'); g=c.new_page(); g.clock.set_fixed_time('2026-12-31T10:00:00'); g.on('pageerror',lambda x:errs.append(str(x))); g.goto(U)
        if seed: g.evaluate("s=>localStorage.setItem('timenei',s)",json.dumps(seed))
        g.reload(); 
        if scale!=100: g.add_style_tag(content=f'html{{font-size:{scale}%}}')
        g.wait_for_timeout(250); return g
    g=page()
    # πρώτη χρήση: μισθός -> έξοδο -> υπόλοιπο
    g.click('.ring'); g.wait_for_timeout(300); g.screenshot(path=f'{O}/20-salary.png'); keys(g,'1250'); g.click('[data-a=saveAmount]'); assert left(g)=='1.250'+N,left(g)
    g.click('.tile:has-text("ΔΕΗ")'); g.wait_for_timeout(300)
    box=g.locator('[data-a=saveEntry]').bounding_box(); print('κουμπί ορατό σε 360x616:',box['y']+box['height']<=616, box)
    g.screenshot(path=f'{O}/21-entry-small.png'); g.click('[data-a=saveEntry]'); assert g.locator('.amt.err').count()==1
    keys(g,'84,5'); g.click('[data-a=saveEntry]'); assert left(g)=='1.165,50'+N,left(g)
    g.click('.tile:has-text("Ίντερνετ")'); keys(g,'30'); assert g.get_attribute('[data-a=rep][data-v="1"]','aria-pressed')=='true'; g.click('[data-a=saveEntry]'); assert left(g)=='1.135,50'+N
    g.click('.tile:has-text("Σούπερ")'); keys(g,'50'); g.click('[data-a=saveEntry]'); g.click('.toast [data-a=undo]'); assert left(g)=='1.135,50'+N; assert g.locator('.toast').count()==0
    # δόση με σύνολο
    g.click('nav button:nth-child(2)'); g.wait_for_timeout(50); g.click('.btn[data-a=inst]'); g.fill('#fn','Ψυγείο <b>'); g.click('[data-a=mode][data-v=total]'); g.fill('#fa','599'); g.click('[data-a=step][data-n=paid][data-d="1"]'); t=g.inner_text('#res'); print(t); assert 'Μένουν 11 δόσεις' in t and '549,08' in t and 'Οκτώβριο 2027' in t
    g.wait_for_timeout(250); g.screenshot(path=f'{O}/22-inst-empty.png'); g.click('[data-a=saveInst]'); g.wait_for_timeout(100); assert '549,08' in g.inner_text('.sum .big'); assert 'Ψυγείο <b>' in g.inner_text('.inst')
    # αποταμίευση όλων
    g.click('nav button:nth-child(1)'); assert left(g)=='1.085,58'+N,left(g)
    g.click('.row:has-text("Βάλε στην άκρη")'); g.wait_for_timeout(300); g.screenshot(path=f'{O}/23-save.png'); g.click('[data-a=fill] >> nth=0'); g.click('[data-a=saveEntry]'); assert left(g)=='0'+N,left(g)
    # επόμενος μήνας: μένουν μόνο πάγια και δόση
    g.click('[data-a=nav][data-d="1"]'); assert 'Θα σου μείνουν' in g.inner_text('.ring'); assert left(g)=='1.170,08'+N,left(g); g.wait_for_timeout(500); g.screenshot(path=f'{O}/24-next.png')
    # αλλαγή παγίου μόνο για Ιανουάριο
    g.click('.tile:has-text("Ίντερνετ")'); g.wait_for_timeout(250); assert g.locator('.sheet .row').count()==1; g.click('.sheet .row'); keys(g,'40'); g.click('[data-a=saveEntry][data-o="1"]'); assert left(g)=='1.160,08'+N,left(g)
    g.click('[data-a=nav][data-d="1"]'); assert left(g)=='1.170,08'+N; g.click('.today')
    # πίσω του Android
    g.click('[data-a=settings]'); g.wait_for_timeout(300); g.screenshot(path=f'{O}/25-settings.png'); assert g.evaluate('onBack()')==True; assert g.locator('.sheet').count()==0; assert g.evaluate('onBack()')==False
    # κατηγορίες
    g.click('[data-a=settings]'); g.click('[data-a=cats]'); g.wait_for_timeout(300); g.screenshot(path=f'{O}/26-cats.png'); g.click('label:has-text("Κατοικίδιο")'); g.click('label:has-text("Θέρμανση")'); g.click('.sheet [data-a=newcat]'); g.fill('#cn','Κομμωτήριο'); g.click('[data-a=pick] >> nth=8'); g.wait_for_timeout(200); g.screenshot(path=f'{O}/27-newcat.png'); g.click('[data-a=saveCat]'); g.click('[data-a=close]')
    assert g.locator('.tile:has-text("Κατοικίδιο")').count()==1 and g.locator('.tile:has-text("Θέρμανση")').count()==0 and g.locator('.tile:has-text("Κομμωτήριο")').count()==1
    # πρόωρη εξόφληση
    g.click('nav button:nth-child(2)'); g.click('.inst'); g.wait_for_timeout(300); g.screenshot(path=f'{O}/28-instedit.png'); g.click('[data-a=payoff]'); g.click('nav button:nth-child(1)'); assert 'Λείπουν' in g.inner_text('.ring'),g.inner_text('.ring'); assert left(g)=='499,16'+N,left(g); g.wait_for_timeout(500); g.screenshot(path=f'{O}/29-neg.png')
    # αντίγραφο και επαναφορά
    before=st(g)
    with g.expect_download() as d: g.click('[data-a=settings]'); g.click('[data-a=export]')
    f=d.value.path(); print(d.value.suggested_filename); txt=open(f).read(); assert json.loads(txt)==before
    g.click('[data-a=settings]'); g.click('[data-a=wipe]'); g.click('[data-a=wipeYes]'); assert 'Βάλε τον' in g.inner_text('.ring'); 
    g.evaluate("t=>{window.Android={load:()=>null,save(){},takeImport:()=>t}}",txt); 
    g.click('.toast [data-a=undo]'); assert st(g)==before; g.reload(); assert left(g)=='499,16'+N
    # μεγάλα γράμματα και στενές οθόνες: τίποτα να μη βγαίνει έξω
    for w,h,sc,dk in((320,568,100,False),(360,640,130,False),(392,780,130,True),(800,1100,100,False)):
        g=page(w,h,SEED,sc,dk)
        for t in(1,2,3):
            g.click(f'nav button:nth-child({t})'); g.wait_for_timeout(80); o=g.evaluate("[...document.querySelectorAll('main *')].filter(e=>e.getBoundingClientRect().right>innerWidth+1&&!e.closest('.chips')).length"); print(w,sc,'οθόνη',t,'έξω από την άκρη:',o); g.screenshot(path=f'{O}/3{t}-{w}-{sc}.png')
        g.click('nav button:nth-child(1)'); g.click('.tile:has-text("Αμάξι")'); g.wait_for_timeout(300); g.screenshot(path=f'{O}/34-{w}-{sc}.png')
    print('errors:',errs); b.close()
