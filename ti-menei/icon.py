import re
from playwright.sync_api import sync_playwright
face=re.search(r'<style>(.*?)\*\{',open('out/index.html').read(),re.S).group(1)
def art(mono): 
    c=['#fff']*4 if mono else ['#FFFFFF','#F0A23A','#FFFFFF','#4FC9B0']
    L=2*3.14159265*21
    seg=[(0,.40,'#FFFFFF'),(.40,.24,'#F2A33C'),(.64,.12,'#57D0B7')]
    s=''.join(f'<circle cx="54" cy="54" r="21" fill="none" stroke="{"#fff" if mono else k}" stroke-width="7" stroke-dasharray="{(b*L-1.6):.2f} 999" stroke-dashoffset="{-a*L:.2f}"/>' for a,b,k in seg)
    t='' if mono else f'<circle cx="54" cy="54" r="21" fill="none" stroke="#fff" stroke-opacity=".25" stroke-width="7"/>'
    return f'<g transform="rotate(-90 54 54)">{t}{s}</g><text x="54" y="62.2" text-anchor="middle" font-size="23" font-weight="800" fill="#fff" style="font-family:Commissioner;font-variation-settings:\'FLAR\' 100,\'VOLM\' 100">€</text>'
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome'); g=b.new_page()
    def shot(px,svg,out):
        g.set_viewport_size(dict(width=px,height=px)); g.set_content(f'<style>{face}*{{margin:0}}svg{{display:block}}</style>{svg}'); g.evaluate('document.fonts.load("800 20px Commissioner","€")'); g.wait_for_timeout(200); g.screenshot(path=out,omit_background=True)
    f=lambda px,m:f'<svg width="{px}" height="{px}" viewBox="0 0 108 108">{art(m)}</svg>'
    shot(432,f(432,False),'android/res/drawable-xxxhdpi/ic_fg.png'); shot(432,f(432,True),'android/res/drawable-xxxhdpi/ic_mono.png')
    leg=lambda px:f'<svg width="{px}" height="{px}" viewBox="18 18 72 72"><circle cx="54" cy="54" r="34" fill="#1F4F96"/>{art(False)}</svg>'
    shot(192,leg(192),'android/res/mipmap-xxxhdpi/ic_launcher.png'); shot(96,leg(96),'android/res/mipmap-xhdpi/ic_launcher.png'); shot(512,leg(512),'test/shots/icon.png'); b.close()
