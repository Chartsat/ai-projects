# Οι εικόνες των οδηγιών, από το δείγμα: docs/screens.png (αγγλικά) και docs/othones.png (ελληνικά).
from common import *
from PIL import Image
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        for loc,out in (('en-US','screens'),('el-GR','othones')):
            c=await b.new_context(viewport={'width':1920,'height':1080},locale=loc,timezone_id='Europe/Athens'); pg=await c.new_page(); await pg.goto('file://'+os.path.abspath('dist/app/index.html')+'?demo'); await ready(pg); await pg.wait_for_timeout(2500); l=loc[:2]; f=[]
            async def snap(n): await pg.wait_for_timeout(500); await pg.screenshot(path=shot(f'{l}-{n}')); f.append(shot(f'{l}-{n}'))
            await keys(pg,'R W700'); await snap('1-home')
            await J(pg,"kyma.app.go('guide')"); await pg.wait_for_timeout(600); await keys(pg,'D*2 R'); await snap('2-guide')
            await J(pg,"kyma.app.go('movies')"); await pg.wait_for_timeout(900); await keys(pg,'R*2'); await snap('3-movies')
            await J(pg,"kyma.app.go('tidy')"); await pg.wait_for_timeout(700); await keys(pg,'R D*3 H W300 E W200 U*2'); await snap('4-organize'); await keys(pg,'E W200')
            await J(pg,"kyma.app.go('search')"); await pg.wait_for_timeout(500); await pg.fill('.ask input','harbr' if l=='en' else 'feribot'); await pg.wait_for_timeout(1300); await snap('5-search')
            await J(pg,"kyma.app.go('live')"); await pg.wait_for_timeout(600); await snap('6-channels')
            w,h,g=960,540,20; s=Image.new('RGB',(w*2+g*3,h*2+g*3),'#24222a')
            for i,x in enumerate(f[:4]): s.paste(Image.open(x).convert('RGB').resize((w,h),Image.LANCZOS),(g+(i%2)*(w+g),g+(i//2)*(h+g)))
            s.save(f'docs/{out}.png',optimize=True); await c.close()
        await b.close()
asyncio.run(main())
