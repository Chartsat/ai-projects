# Γλώσσες ήχου και υποτίτλων από πραγματικά αρχεία MKV και MP4, σε τηλεόραση που δεν δίνει γλώσσα για κανένα κομμάτι.
from common import *
src=open('test/tizen.py').read(); SIM=src[src.index('SIM="""')+7:src.index('"""\n',src.index('SIM="""')+8)]
SUBS=[('eng',''),('gre',''),('eng','SDH'),('ger',''),('spa','Latino'),('fre',''),('ita',''),('tur',''),('',"Greek forced")]
def make():
    for i in range(len(SUBS)): open(f'/tmp/s{i}.srt','w').write('1\n00:00:01,000 --> 00:00:04,000\nΓεια\n')
    inp=['-f','lavfi','-i','testsrc2=s=320x180:r=25:d=40','-f','lavfi','-i','sine=f=220:d=40','-f','lavfi','-i','sine=f=330:d=40']; maps=['-map','0:v','-map','1:a','-map','2:a']; meta=['-metadata:s:a:0','language=eng','-metadata:s:a:1','language=gre']
    for i,(l,t) in enumerate(SUBS): inp+=['-i',f'/tmp/s{i}.srt']; maps+=['-map',f'{i+3}:s']; meta+=[f'-metadata:s:s:{i}',f'language={l}'] if l else []; meta+=[f'-metadata:s:s:{i}',f'title={t}'] if t else []
    for out,c in (('/tmp/kyma-subs.mkv',['-c:v','libvpx','-b:v','900k','-c:a','libvorbis','-c:s','srt']),('/tmp/kyma-subs.mp4',['-c:v','mpeg4','-b:v','900k','-c:a','aac','-c:s','mov_text'])): subprocess.run(['ffmpeg','-y','-loglevel','error']+inp+maps+meta+c+[out],check=True)
EMPTY="[{index:0,type:'VIDEO',extra_info:'{}'},"+",".join("{index:%d,type:'AUDIO',extra_info:'{\"language\":\"\",\"fourCC\":\"AACL\"}'}"%i for i in (1,2))+","+",".join("{index:%d,type:'TEXT',extra_info:'{\"track_num\":\"%d\",\"track_lang\":\"\",\"subtitle_type\":\"0\",\"fourCC\":\"\"}'}"%(i+3,i) for i in range(9))+"]"
a=SIM.index('getTotalTrackInfo(){return')+len('getTotalTrackInfo(){return'); b=SIM.index('},setSelectTrack',a); SIM=SIM[:a]+' '+EMPTY+SIM[b:]; SIM=SIM.replace('%VER%','9.0')
async def tv(p):
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome'); c=await b.new_context(viewport={'width':1920,'height':1080},locale='el-GR',timezone_id='Europe/Athens'); pg=await c.new_page(); pg.errs=[]; pg.on('pageerror',lambda e:pg.errs.append(str(e)+(e.stack or '')[:300]))
    async def nop(): pass
    await pg.expose_function('startSvc',nop); await pg.add_init_script(SIM); await pg.goto(URL); await pg.wait_for_timeout(700); await login(pg); await keys(pg,'E'); await pg.wait_for_function("!document.querySelector('.setup')&&document.querySelector('.hero h1')",timeout=20000); await pg.wait_for_timeout(900); return b,pg
ranges=lambda kind: [x['range'] for x in seen() if x.get('path','').startswith('/'+kind) and x.get('range')]
async def movies(pg): await keys(pg,'L W250 U*8 D*3 E W1300')
async def main():
    make()
    async with async_playwright() as p:
        down(); up('subs'); b,pg=await tv(p); LG=lambda: J(pg,"__log.slice()")
        await movies(pg); await keys(pg,'E W700'); n=len(await LG()); t=time.time(); await keys(pg,'E'); await pg.wait_for_function("(n)=>__log.slice(n).includes('play@READY')",arg=n,timeout=9000); took=time.time()-t; await pg.wait_for_timeout(1500); lg=(await LG())[n:]
        ok('διαβάζει μόνο την αρχή του αρχείου, μία φορά',ranges('movie')==['bytes=0-131071'],ranges('movie')); print('   ταινία ξεκινά σε',round(took,1),'s')
        ok('ανοίγει μόνη της τους ελληνικούς',any(x=='track TEXT4' for x in lg),lg[-8:])
        await keys(pg,'D W400'); t=await T(pg,'#modal'); await pg.screenshot(path=shot('tracks1')); ok('επιλογές: ήχος και υπότιτλοι με όνομα','Αγγλικά, AAC' in t and 'Ελληνικά' in t,t); i=[x for x in t.split('\n') if x.strip()].index('Υπότιτλοι')
        await keys(pg,'D*1 W100 E W400'); t=await T(pg,'#modal'); await pg.screenshot(path=shot('tracks2')); ok('υπότιτλοι με γλώσσα αντί για αριθμό','Υπότιτλοι 1' not in t and all(x in t for x in ['Ελληνικά','Αγγλικά, SDH','Γερμανικά','Ισπανικά','Latino','Γαλλικά','Ιταλικά','Τουρκικά','Ελληνικά, μόνο ξένοι διάλογοι']),t); await keys(pg,'B W200 B W300')
        await keys(pg,'E W2500'); ok('η ίδια ταινία δεν ξαναδιαβάζεται',len(ranges('movie'))==1,ranges('movie')); await keys(pg,'B W300 B W300')
        await keys(pg,'L*3 W250 U*8 D*4 E W1300 R E W900 E W2600'); await keys(pg,'D W400'); t=await T(pg,'#modal'); await keys(pg,'D*2 E W400'); t2=await T(pg,'#modal'); ok('το ίδιο και σε επεισόδιο MP4',len(ranges('series'))>=1 and 'Ελληνικά' in t2+t and 'Υπότιτλοι 1' not in t2,[ranges('series'),t2]); await keys(pg,'B W200 B W200 B W300'); lg=json.load(urllib.request.urlopen('http://127.0.0.1:18477/log')); ok('στη διάγνωση φαίνονται οι γλώσσες, όχι ο σύνδεσμος',any('tracks mkv a:eng a:gre t:eng t:gre' in x for x in lg) and 'nikos' not in ' '.join(lg),lg[-4:]); ok('χωρίς σφάλματα',not pg.errs,pg.errs); await b.close(); down()
        # διακομιστής που δεν απαντά στην ανάγνωση: η ταινία ξεκινά κανονικά
        up('stuck'); b,pg=await tv(p); await movies(pg); await keys(pg,'E W700'); n=len(await J(pg,"__log")); t=time.time(); await keys(pg,'E'); await pg.wait_for_function("(n)=>__log.slice(n).includes('play@READY')",arg=n,timeout=9000); took=time.time()-t; ok('χωρίς απάντηση ξεκινά σε λίγα δευτερόλεπτα',took<5.5,took); await keys(pg,'D W300 D*1 E W300'); ok('με αριθμούς όπως πριν','Υπότιτλοι 1' in await T(pg,'#modal')); await b.close(); down()
        # πάροχος που μετρά την ανάγνωση ως σύνδεση: μετά από δύο φορές σταματά να διαβάζει
        up('subs'); b,pg=await tv(p); await movies(pg)
        for k in range(3):
            await keys(pg,'E W600'); 
            if k<2: await J(pg,"window.__fail=1")
            await keys(pg,'E W14500'); await keys(pg,'B W300 B W300 R W200')
        ok('αν ο πάροχος το βλέπει ως δεύτερη σύνδεση, το σταματά',len(ranges('movie'))==2,ranges('movie')); await b.close(); down()
    done()
asyncio.run(main())
