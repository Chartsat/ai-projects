# Μετρήσεις με επεξεργαστή 6 φορές πιο αργό: καρέ, μεγαλύτερο κόλλημα, στοιχεία σελίδας, μνήμη.
import re,sys
src=open('test/flow.py').read().replace('asyncio.run(main())',''); exec(src)
src2=open('test/xtream.py').read().split('ready=lambda')[0].split('exec(src)',1)[1]; exec(src2)
ready=lambda pg: pg.wait_for_function("window.kyma.app.ready",timeout=60000)
REC="""(()=>{window.fr=[];let l=performance.now();const f=(t)=>{fr.push(t-l);l=t;window.__r=requestAnimationFrame(f)};window.__r=requestAnimationFrame(f)})()"""
STOP="""(()=>{cancelAnimationFrame(__r);const a=fr.slice(2);const s=a.slice().sort((x,y)=>x-y);return {καρέ:a.length,'>34ms':a.filter(x=>x>34).length,μέγιστο:Math.round(s[s.length-1]||0),στοιχεία:document.querySelectorAll('*').length,MB:Math.round(performance.memory.usedJSHeapSize/1e6)}})()"""
async def main():
    async with async_playwright() as p:
        down(); upx(sys.argv[1] if len(sys.argv)>1 else 'ok'); b,pg=await new(p); cdp=await pg.context.new_cdp_session(pg); await login(pg); await cdp.send('Emulation.setCPUThrottlingRate',{'rate':6}); await J(pg,REC); t=time.time(); await keys(pg,'E'); await ready(pg); await pg.wait_for_timeout(5000); print('άνοιγμα   ',await J(pg,STOP))
        for name,act,k in [('αρχική','home','D*6 U*6'),('κανάλια','live','D*25'),('οδηγός','guide','D*12 R*10 U*8'),('ταινίες','movies','D*12 R*4 U*8'),('μενού','home','B W200 B W200 L W200 R')]:
            await J(pg,f"kyma.app.go('{act}')"); await pg.wait_for_timeout(1500); await J(pg,REC); await keys(pg,k,90); await pg.wait_for_timeout(250); print(name.ljust(10),await J(pg,STOP))
        await b.close(); down()
asyncio.run(main())
