# Προσομοίωση του περιβάλλοντος Tizen: AVPlay με αυστηρό έλεγχο καταστάσεων και εκκίνηση υπηρεσίας.
src=open('test/flow.py').read().replace('asyncio.run(main())',''); exec(src)
SIM="""
window.__log=[];window.__launch=[];
window.tizen={systeminfo:{getCapability:()=>'%VER%'},tvinputdevice:{registerKey:k=>{if(k==='Guide')throw new Error('no key')}},ApplicationControl:function(o){this.o=o},
 application:{getCurrentApplication:()=>({appInfo:{packageId:'KymaTVapp1',id:'KymaTVapp1.KymaTV'},exit(){__log.push('exit')}}),launchAppControl:(a,id,ok)=>{__launch.push(a.o+' '+id);startSvc().then(ok)},launch:(id,ok)=>{__launch.push('plain '+id);ok()}}};
(function(){let st='NONE',L={},pos=0,tm,len=0;const need=(n,...a)=>{__log.push(n+'@'+st);if(!a.includes(st)){__log.push('BAD '+n+' in '+st);const e=new Error(n);e.name='InvalidStateError';throw e}};
 const av={open(u){need('open','NONE','IDLE');st='IDLE';av.url=u;__log.push('url '+u)},close(){need('close','IDLE','READY','PLAYING','PAUSED');st='NONE';clearInterval(tm)},setListener(l){L=l},
 setDisplayRect(){need('rect','IDLE','READY','PLAYING','PAUSED')},setDisplayMethod(m){need('method','IDLE','READY','PLAYING','PAUSED')},setStreamingProperty(k,v){need('prop','IDLE');__log.push(k+'='+v)},setTimeoutForBuffering(){},setBufferingParam(){need('buf','IDLE')},
 prepareAsync(ok,bad){need('prepare','IDLE');setTimeout(()=>{if(window.__fail>0){__fail--;bad({name:'PLAYER_ERROR_CONNECTION_FAILED'});return}if(st!=='IDLE')return;st='READY';len=5400000;ok()},150)},getDuration(){return len},
 play(){need('play','READY','PLAYING','PAUSED');st='PLAYING';clearInterval(tm);tm=setInterval(()=>{pos+=500;L.oncurrentplaytime(pos)},500);if(!window.__s){window.__s=1;setTimeout(()=>L.onsubtitlechange('2000','Γεια<br>σου','',[]),300)}},pause(){need('pause','PLAYING');st='PAUSED';clearInterval(tm)},stop(){need('stop','READY','PLAYING','PAUSED');st='IDLE';pos=0;clearInterval(tm)},
 seekTo(ms,ok){need('seek','READY','PLAYING','PAUSED');__log.push('seekTo '+ms);setTimeout(()=>{pos=ms;ok()},100)},getCurrentStreamInfo(){return[{index:1,type:'AUDIO'}]},getTotalTrackInfo(){return[{index:0,type:'VIDEO',extra_info:'{}'},{index:1,type:'AUDIO',extra_info:'{"language":"gre","fourCC":"AACL"}'},{index:2,type:'AUDIO',extra_info:'{"language":"eng","fourCC":"ac-3"}'},{index:3,type:'TEXT',extra_info:'{"track_lang":"gre"}'}]},setSelectTrack(t,i){__log.push('track '+t+i)},setSilentSubtitle(v){__log.push('silent '+v)}};
 window.webapis={avplay:av,network:{getIp:()=>'192.168.1.50'},productinfo:{getRealModel:()=>'QE55S90DAEXXH',getFirmware:()=>'T-TEST'},appcommon:{AppCommonScreenSaverState:{SCREEN_SAVER_ON:1,SCREEN_SAVER_OFF:0},setScreenSaver:v=>__log.push('saver '+v)}};
})();"""
TZ={'B':10009}
async def m():
    async with async_playwright() as p:
        for ver in ('8.0','9.0'):
            down(); up(); os.kill(int(open('/tmp/svc.pid').read()),signal.SIGTERM); time.sleep(.3); srv=[]
            async def start():
                if not srv: srv.append(subprocess.Popen(['node','dist/app/service/index.js'],env={**os.environ,'KYMA_DEV':'1'},stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL))
            b=await p.chromium.launch(executable_path='/usr/bin/google-chrome'); c=await b.new_context(viewport={'width':1920,'height':1080}); pg=await c.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)+(e.stack or '')[:300]))
            await pg.expose_function('startSvc',start); await pg.add_init_script(SIM.replace('%VER%',ver)); 
            if ver=='9.0': await pg.add_init_script("new MutationObserver((m,o)=>{if(!document.head)return;o.disconnect();const s=document.createElement('script');s.type='importmap';s.textContent=JSON.stringify({imports:{'wrt:service':'data:text/javascript,'+encodeURIComponent('export class Service{constructor(i){this.i=i}start(){__launch.push(\"wrt \"+this.i);return startSvc()}}')}});document.head.prepend(s)}).observe(document,{childList:true,subtree:true})")
            await pg.goto(URL); await pg.wait_for_timeout(600)
            await setup(pg); await keys(pg,'D W100 E'); await pg.wait_for_timeout(7000 if ver=='9.0' else 3500)
            inn=await T(pg,'#screen'); ok(ver+' ξεκινά την υπηρεσία και συνδέεται','Δες το τώρα' in inn,inn[:200]); print('   ',await J(pg,"__launch"))
            await keys(pg,'E W900'); lg=await J(pg,"__log"); ok(ver+' παίζει με AVPlay', 'play@READY' in lg and any(x.startswith('USER_AGENT=') for x in lg), lg[-12:]); await pg.wait_for_timeout(400)
            ok(ver+' υπότιτλοι στην οθόνη','Γεια' in await T(pg,'#subs'),await T(pg,'#subs'))
            await keys(pg,'R W300'); t=await T(pg,'#modal'); ok(ver+' μενού ήχου','Ελληνικά, AAC' in t,t); await keys(pg,'E W300 D E W300'); ok(ver+' αλλάζει ήχο','track AUDIO2' in await J(pg,"__log"))
            await J(pg,"window.__fail=2"); await keys(pg,'D W4500'); lg=await J(pg,"__log"); ok(ver+' ξαναδοκιμάζει μόνο του', lg[-1]!='x' and await J(pg,"!document.querySelector('#pui').classList.contains('err')&&!document.querySelector('#pui').classList.contains('buffering')"), lg[-15:])
            await pg.evaluate("()=>{Object.defineProperty(document,'hidden',{value:true,configurable:true});document.dispatchEvent(new Event('visibilitychange'))}"); await pg.wait_for_timeout(300); n=len(await J(pg,"__log")); await pg.evaluate("()=>{Object.defineProperty(document,'hidden',{value:false,configurable:true});document.dispatchEvent(new Event('visibilitychange'))}"); await pg.wait_for_timeout(1500); ok(ver+' επιστρέφει μετά από άλλη εφαρμογή','play@READY' in (await J(pg,"__log"))[n:])
            await pg.evaluate("()=>document.dispatchEvent(Object.assign(new KeyboardEvent('keydown',{bubbles:true}),{}))"); bad=[x for x in await J(pg,"__log") if x.startswith('BAD') and 'stop in' not in x and 'close in' not in x]; ok(ver+' καμία κλήση σε λάθος κατάσταση',not bad,bad); ok(ver+' χωρίς σφάλματα',not errs,errs); await b.close(); [s.terminate() for s in srv]
        down(); print(sum(R),'/',len(R))
asyncio.run(m())
