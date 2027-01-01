# εικόνα του widget για τη λίστα widget του κινητού, με τα ίδια μεγέθη όπως το layout
import re,sys
from playwright.sync_api import sync_playwright
def html(rows,dark=False,w=330,h=176):
    c=dict(p='#141D2E',i='#ECF1FA',j='#A3B1CA',n='#8DB4F5',b='#FF8DA1') if dark else dict(p='#FFFFFF',i='#15223B',j='#55637D',n='#1F4F96',b='#B32540')
    V=lambda f:re.findall(r'pathData="([^"]+)"',open(f'android/res/drawable/{f}.xml').read())
    R=''
    for name,when,ren,days in rows:
        col=c['b'] if days<0 else c['i'] if days<=3 else c['j']; ic=c['b'] if days<0 else c['j']
        R+=f'<div class=r><svg width=18 height=18 viewBox="0 0 24 24" fill=none stroke="{ic}" stroke-width=2 stroke-linecap=round stroke-linejoin=round>'+''.join(f'<path d="{p}"/>' for p in V('w_ren' if ren else 'w_cal'))+f'</svg><span>{name}</span><b style="color:{col};font-weight:{700 if days<=3 else 400}">{when}</b></div>'
    return f'<style>*{{margin:0;box-sizing:border-box}}body{{font-family:Roboto,"Noto Sans","DejaVu Sans",sans-serif}}.w{{width:{w}px;height:{h}px;background:{c["p"]};border-radius:24px;padding:12px 16px 8px;overflow:hidden}}h6{{color:{c["n"]};font-size:15px;line-height:20px;padding-bottom:2px}}.r{{display:flex;align-items:center;min-height:34px;color:{c["i"]};font-size:16px;white-space:pre}}.r svg{{margin-right:10px;flex:none}}.r span{{flex:1}}.r b{{font-size:15px;margin-left:8px}}</style><div class=w><h6>Πληρωμές</h6>{R}</div>'
EX=[('Κοινόχρηστα  45 €','Αύριο',0,1),('ΔΕΗ  84,50 €','σε 4 μέρες',0,4),('Νερό','σε 12 μέρες',0,12),('Cloud  24 €','18 Σεπ',1,200)]
if __name__=='__main__':
    with sync_playwright() as p:
        b=p.chromium.launch(executable_path='/usr/bin/google-chrome'); g=b.new_page(viewport=dict(width=330,height=176),device_scale_factor=2); g.set_content(html(EX)); g.screenshot(path='android/res/drawable-nodpi/w_preview.png',omit_background=True); b.close()
