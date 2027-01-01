# 15.000 κανάλια και 360.000 εκπομπές με επεξεργαστή 4 φορές πιο αργό.
from common import *
async def m():
    async with async_playwright() as p:
        down(); up('huge'); b,pg=await new(p); cdp=await pg.context.new_cdp_session(pg); await cdp.send('Emulation.setCPUThrottlingRate',{'rate':4})
        await login(pg); t=time.time(); await keys(pg,'E'); await pg.wait_for_function("window.kyma.app.ready",timeout=60000); print('έτοιμο σε',round(time.time()-t,1),'s')
        await pg.wait_for_function("kyma.epg.stat.bulk!=='busy'&&kyma.epg.stat.bulk!=='idle'",timeout=120000); print('epg σε',round(time.time()-t,1),'s',await J(pg,"[kyma.epg.stat.bulk,kyma.epg.coverage(),Math.round(performance.memory.usedJSHeapSize/1e6)+'MB']"))
        await J(pg,"kyma.app.go('live')"); await pg.wait_for_timeout(1500)
        r=await J(pg,"""(async()=>{const out={};const t=(n,f)=>{const a=performance.now();f();out[n]=Math.round(performance.now()-a)};for(let i=0;i<30;i++)t('live↓',()=>kyma.app.key('down'));t('hide',()=>kyma.L.hidden.set('itv','items',[{id:'5',t:'x'}],true));t('guide',()=>kyma.app.go('guide'));for(let i=0;i<10;i++)t('guide↓',()=>kyma.app.key('down'));t('guide→',()=>kyma.app.key('right'));t('tidy',()=>kyma.app.go('tidy'));return out})()"""); print('ms με 4x βραδύτερη CPU',r)
        await b.close(); down(); print('σφάλματα',pg.errs)
asyncio.run(m())
