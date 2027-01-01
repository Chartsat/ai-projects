import pathlib; ROOT=str(pathlib.Path(__file__).resolve().parents[1])
import sys,json; sys.path.insert(0,ROOT)
exec(open(ROOT+'/test/preview.py').read().split("\nwith sync_playwright")[0])
from widget_preview import html,EX
S=json.load(open('/tmp/seed-13.json')); S['seenYear']=2026
# τελικό παράδειγμα χωρίς τους μισούς μήνες των δοκιμών
S['salary']=[[2026*12+5,125000]]
B="window.Android={load:()=>%s,save(){},takeImport:()=>null,tick(){},dim(){}}"%json.dumps(json.dumps(S))
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome'); im=[]
    c=b.new_context(viewport=dict(width=412,height=835),device_scale_factor=2.5,has_touch=True,is_mobile=True,locale='el-GR'); g=c.new_page(); g.clock.set_fixed_time('2027-01-01T08:00:00'); g.add_init_script(B); g.goto(U); g.wait_for_timeout(500)
    def cap(t): g.wait_for_timeout(350); im.append((t,base64.b64encode(g.screenshot()).decode()))
    g.click('.tile:has-text("Συνδρομές")'); g.click('.sheet .btn[data-a=tile]'); [g.click(f'.key[data-k="{k}"]') for k in '24']; g.click('.chip:has-text("Cloud")'); g.click('[data-a=rep][data-v="12"]'); g.fill('[data-n=due]','2027-09-18'); cap('Επανάληψη ανά χρόνο'); g.click('[data-a=close]')
    g.click('[data-a=cal]'); g.evaluate("document.querySelector('main').scrollTop=560"); cap('Τι είναι προγραμματισμένο'); g.click('[data-a=subback]'); g.click('[data-a=hist]'); g.click('.ybn'); g.click('[data-a=ynav][data-d="-1"]') if '2027' in g.inner_text('.cm') else None; cap('Ετήσιος απολογισμός'); g.evaluate("document.querySelector('main').scrollTop=1030"); cap('Έξοδα ανά κατηγορία')
    w=b.new_page(viewport=dict(width=372,height=184),device_scale_factor=3); w.set_content(html(EX,w=372,h=184)+'<style>body{background:transparent}</style>'); W=base64.b64encode(w.screenshot(omit_background=True)).decode()
    w.set_content(html([('Νερό  23,40 €','Πέρασε',0,-4)]+EX[:3],True,372,184)+'<style>body{background:transparent}</style>'); W2=base64.b64encode(w.screenshot(omit_background=True)).decode()
    face=re.search(r'<style>(.*?)\*\{',open(ROOT+'/out/index.html').read(),re.S).group(1)
    v=b.new_page(viewport=dict(width=2000,height=878),device_scale_factor=1.4)
    fig=''.join(f'<figure><figcaption>{t}</figcaption><img src="data:image/png;base64,{i}"></figure>' for t,i in im)+f'<figure><figcaption>Widget στην αρχική οθόνη</figcaption><div class=home><img src="data:image/png;base64,{W}"><img src="data:image/png;base64,{W2}"><p>Φωτεινό και σκούρο, ακολουθεί το κινητό</p></div></figure>'
    v.set_content(f'<style>{face}*{{margin:0;box-sizing:border-box}}body{{font-family:Commissioner;background:#DCE6F5;padding:32px 36px;display:flex;gap:28px;color:#15223B}}figure{{flex:1;min-width:0;display:flex;flex-direction:column}}figcaption{{font-weight:700;font-size:21px;margin:0 0 14px 6px;white-space:nowrap}}figure>img,.home{{width:100%;display:block;border-radius:26px;border:6px solid #15223B}}.home{{aspect-ratio:412/820;background:#3E6FB0;padding:56px 14px;display:flex;flex-direction:column;gap:22px}}.home img{{width:100%}}.home p{{color:#fff;text-align:center;font-size:17px}}</style>'+fig); v.wait_for_timeout(300); v.screenshot(path=ROOT+'/out/ti-menei-othones.png'); b.close()
