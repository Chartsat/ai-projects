# Χιλιάδες τυχαία πατήματα σε όλες τις οθόνες: καμία δεν πρέπει να πετάξει σφάλμα ή να χάσει την εστίαση.
import asyncio,os,random,sys
from playwright.async_api import async_playwright
async def run(p,seed):
    r=random.Random(seed); b=await p.chromium.launch(executable_path='/usr/bin/google-chrome'); c=await b.new_context(viewport={'width':1920,'height':1080},locale='el-GR'); pg=await c.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)+(e.stack or '')[:400]))
    await pg.goto('file://'+os.path.abspath('dist/app/index.html')+'?demo'); await pg.wait_for_function('window.kyma&&kyma.app.ready'); lost=0
    ks=['up','down','left','right']*6+['enter']*5+['hold']*2+['back']*2+['guide','list','info','chup','chdown','d3','playpause','ff','rw','stop','prev']
    for i in range(900):
        k=r.choice(ks); await pg.evaluate("(k)=>{const a=document.activeElement;if(a&&a.tagName==='INPUT'){if(!a.value)a.value='α';k=k==='back'?'ime-cancel':k==='enter'?'ime-done':k}kyma.app.key(k)}",k); await pg.wait_for_timeout(r.choice([5,5,20,120]))
        if i%40==39:
            await pg.wait_for_timeout(700); st=await pg.evaluate("()=>({n:kyma.app.name,full:kyma.P.full,rail:kyma.app.rail,ready:kyma.app.ready,modal:!!document.querySelector('.veil'),foc:document.querySelectorAll('.foc').length,inp:document.activeElement.tagName})")
            if st['ready'] and not st['full'] and not st['modal'] and not st['foc']: lost+=1; await pg.screenshot(path=f'/tmp/lost{seed}_{i}.png'); print('χωρίς εστίαση',seed,i,st)
            if not st['ready']: await pg.evaluate("kyma.app.cur.connect(true)"); await pg.wait_for_timeout(1200)
        if errs: print(seed,i,k,errs[0]); break
    await b.close(); return len(errs)+lost
async def main():
    async with async_playwright() as p: print('προβλήματα:',sum(await asyncio.gather(*[run(p,s) for s in range(int(sys.argv[1]),int(sys.argv[2]))])))
asyncio.run(main())
