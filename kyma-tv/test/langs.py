# Κάθε οθόνη σε κάθε γλώσσα: κανένα κείμενο κομμένο, έξω από την οθόνη ή πάνω σε άλλο, και κανένα αμετάφραστο.
from common import *
CHECK="""()=>{const out=[];const vis=(e)=>{const r=e.getBoundingClientRect();const s=getComputedStyle(e);return r.width>1&&r.height>1&&s.visibility!=='hidden'&&s.display!=='none'&&+s.opacity>0.05};
const all=[...document.querySelectorAll('#ui *,#modal *,#pui *,.setup *')].filter(vis);
for(const e of all){const own=[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim());if(!own)continue;const s=getComputedStyle(e);const r=e.getBoundingClientRect();const t=e.textContent.trim().slice(0,60);
 const el=s.textOverflow==='ellipsis'||s.webkitLineClamp!=='none';const mine=e.closest('.gc,.chl,.cc,.pp,.po,.td,.cats,.p-list,.h-tide,.vg,.rw,.tide');
 if(e.scrollWidth>e.clientWidth+2&&s.display!=='inline'&&!el&&!mine)out.push('ΚΟΒΕΤΑΙ '+t);if((r.right>1922||r.left<-2)&&!mine&&!e.closest('.rows,.row-in,.r-in,.hm-in'))out.push('ΕΞΩ '+t);}
const B=[...document.querySelectorAll('.btn,.tab,.sel,.find,.td-t p,.st span,.st b,header h2,header span,.g-src,#clock span,#clock b,.o-keys span')].filter(vis);for(let i=0;i<B.length;i++)for(let j=i+1;j<B.length;j++){if(B[i].contains(B[j])||B[j].contains(B[i]))continue;const a=B[i].getBoundingClientRect(),b=B[j].getBoundingClientRect();const w=Math.min(a.right,b.right)-Math.max(a.left,b.left),h=Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top);if(w>3&&h>3)out.push('ΠΑΝΩ ΣΕ ΑΛΛΟ '+B[i].textContent.trim().slice(0,30)+' ¦ '+B[j].textContent.trim().slice(0,30))}
return [...new Set(out)]}"""
LOC={'en':'en-US','el':'el-GR','de':'de-DE','es':'es-ES','fr':'fr-FR','it':'it-IT','pt':'pt-BR','tr':'tr-TR'}
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        for l in (sys.argv[1:] or LOC):
            c=await b.new_context(viewport={'width':1920,'height':1080},locale=LOC[l],timezone_id='Europe/Athens'); pg=await c.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e))); bad={}
            async def look(n):
                await pg.wait_for_timeout(350); r=await pg.evaluate(CHECK); 
                if r: bad[n]=r
                await pg.screenshot(path=shot(f'{l}-{n}'))
            await pg.goto('file://'+os.path.abspath('dist/app/index.html')); await pg.wait_for_selector('.setup'); got=await J(pg,"document.documentElement.lang"); await look('setup'); await keys(pg,'U R W100'); await look('setup-m3u'); await keys(pg,'D D'); await look('setup-m3u2'); await keys(pg,'D R E'); await ready(pg); await pg.wait_for_timeout(1800); await look('home')
            await keys(pg,'L W300'); await look('rail'); await keys(pg,'R W100')
            for s in ('live','guide','movies','series','search'): await J(pg,f"kyma.app.go('{s}')"); await pg.wait_for_timeout(700); await look(s)
            await J(pg,"kyma.app.go('movies')"); await pg.wait_for_timeout(600); await keys(pg,'E W700'); await look('detail'); await J(pg,"kyma.app.go('series')"); await pg.wait_for_timeout(600); await keys(pg,'R E W700'); await look('detail-series')
            await J(pg,"kyma.app.go('guide')"); await pg.wait_for_timeout(500); await keys(pg,'R E W400'); await look('program'); await keys(pg,'B W200')
            await J(pg,"kyma.app.go('tidy')"); await pg.wait_for_timeout(700); await look('tidy'); await keys(pg,'R W100'); await look('tidy-item'); await keys(pg,'H W300'); await look('tidy-hold'); await keys(pg,'B W200'); await J(pg,'void kyma.app.cur.sort()'); await look('tidy-sort'); await keys(pg,'B W200'); await J(pg,'void kyma.app.cur.bulk()'); await look('tidy-bulk'); await keys(pg,'D*1 E W300'); await look('tidy-all'); await keys(pg,'B W200'); await J(pg,"(kyma.L.hidden.set('itv','cats',[{id:'2',t:'x'}],true),kyma.app.go('tidy',{off:true}))"); await pg.wait_for_timeout(600); await look('tidy-off')
            await J(pg,"kyma.app.go('settings')"); await pg.wait_for_timeout(300)
            for g in range(5):
                await look(f'set{g}'); await keys(pg,'R W80'); n=await J(pg,"kyma.app.cur.R.length")
                for i in range(n): 
                    r=await pg.evaluate(CHECK); 
                    if r: bad.setdefault(f'set{g}d',[]).extend(r)
                    await keys(pg,'D',20)
                await keys(pg,'L D W80')
            await J(pg,"kyma.app.go('live')"); await pg.wait_for_timeout(500); await keys(pg,'E W1200'); await look('osd'); await keys(pg,'R W300'); await look('osd-menu'); await keys(pg,'B W200 H W300'); await look('osd-hold'); await keys(pg,'B W200 B W200')
            await J(pg,"kyma.app.go('movies')"); await pg.wait_for_timeout(500); await keys(pg,'E W500 E W1200'); await look('osd-movie')
            print(l,got,'σφάλματα' if errs else 'ok',errs[:2]); [print('   ',k,v[:6]) for k,v in bad.items()]; R.append(got==l and not errs and not bad); await c.close()
        await b.close()
    done()
asyncio.run(main())
