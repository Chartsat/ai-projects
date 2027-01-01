import asyncio,json,sys,os,signal,subprocess,time
from playwright.async_api import async_playwright
URL='http://127.0.0.1:9912/index.html'; R=[]
def up(mode='full'): subprocess.run(['bash','test/serve.sh',mode]); time.sleep(1.2)
def down():
    for n in ('mock','svc','web'):
        try: os.kill(int(open(f'/tmp/{n}.pid').read()),signal.SIGTERM)
        except Exception: pass
    time.sleep(.4)
def ok(n,c,x=''): R.append(bool(c)); print(('ok   ' if c else 'FAIL ')+n,x if not c else '')
K={'U':'ArrowUp','D':'ArrowDown','L':'ArrowLeft','R':'ArrowRight','E':'Enter','B':'Escape'}
async def keys(pg,s,w=60):
    for c in s.split():
        n=1
        if '*' in c: c,n=c.split('*'); n=int(n)
        for _ in range(n):
            if c=='H': await pg.keyboard.down('Enter'); await pg.wait_for_timeout(620); await pg.keyboard.up('Enter')
            elif c[0]=='W' and c[1:].isdigit(): await pg.wait_for_timeout(int(c[1:]))
            else: await pg.keyboard.press(K.get(c,c))
            await pg.wait_for_timeout(w)
async def new(p,name='x'):
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--autoplay-policy=no-user-gesture-required']); c=await b.new_context(viewport={'width':1920,'height':1080},timezone_id='Europe/Athens'); pg=await c.new_page(); pg.errs=[]
    pg.on('pageerror',lambda e:(pg.errs.append(str(e)),print('PAGEERR',e,(e.stack or '')[:500]))); await pg.goto(URL); await pg.wait_for_timeout(500); return b,pg
async def setup(pg,url='http://127.0.0.1:9911/c/',mac='001a79000001'):
    await keys(pg,'U R D E W250'); await pg.fill('#modal input',url); await keys(pg,'Enter W60 E W300'); await keys(pg,'E W250'); await pg.fill('#modal input',mac); await keys(pg,'Enter W60 E W300')
T=lambda pg,s: pg.evaluate("(s)=>{const e=document.querySelector(s);return e?e.innerText:''}",s)
J=lambda pg,e: pg.evaluate(e)
async def main():
    async with async_playwright() as p:
        up()
        b,pg=await new(p); await setup(pg); ok('η MAC μορφοποιείται','00:1A:79:00:00:01' in await T(pg,'.s-r'))
        await keys(pg,'D W100 E'); await pg.wait_for_function("window.kyma.app.ready",timeout=15000); await pg.wait_for_timeout(900)
        ok('βρήκε /server/load.php', (await J(pg,"kyma.L.lib.portal.conf.endpoint")).endswith('/server/load.php'))
        seen=await J(pg,"fetch('http://127.0.0.1:9911/_seen',{mode:'no-cors'}).then(()=>1)")
        import urllib.request; sn=lambda: json.load(urllib.request.urlopen('http://127.0.0.1:9911/_seen'))
        s=sn(); ok('στέλνει MAC, UA, Bearer', any(x.get('a')=='itv/get_all_channels' and x['mac']=='00%3A1A%3A79%3A00%3A00%3A01' and 'MAG200' in x['ua'] and x['auth'].startswith('Bearer T') for x in s))
        ok('41 κανάλια χωρίς ενηλίκων', await J(pg,"kyma.L.visibleChannels('*').length")==42, await J(pg,"kyma.L.visibleChannels('*').length"))
        ok('πρόγραμμα από το portal', (await J(pg,"kyma.epg.coverage().with"))==39, await J(pg,"kyma.epg.coverage()"))
        # αναπαραγωγή πραγματικής ροής
        await keys(pg,'E W2500'); ok('παίζει ζωντανά', await J(pg,"kyma.P.mode==='live'&&kyma.P.state==='playing'&&document.querySelector('#hv').currentTime>0.5"), await J(pg,"[kyma.P.mode,kyma.P.state]"))
        ch0=await J(pg,"kyma.P.ch.n"); await keys(pg,'D W1600'); ok('αλλαγή καναλιού', await J(pg,"kyma.P.ch.n")!=ch0 and await J(pg,"kyma.P.state")=='playing')
        await keys(pg,'5 W2600'); ok('αριθμός καναλιού', await J(pg,"kyma.P.ch.num")==5, await J(pg,"kyma.P.ch.num"))
        # αφαίρεση του καναλιού που παίζει
        n=await J(pg,"kyma.P.ch.n"); await keys(pg,'H W300'); t=await T(pg,'#modal'); i=[x for x in t.split('\n') if x.strip()].index('Απενεργοποίηση καναλιού')-1; await keys(pg,f'D*{i} E W900')
        ok('αφαίρεση καναλιού από τον player', await J(pg,f"!kyma.L.visibleChannels('*').some(c=>c.n==='{n}')") and await J(pg,"kyma.P.ch.num")==6, await J(pg,"kyma.P.ch.num"))
        await keys(pg,'B W400'); ok('πίσω στην αρχική σταματά', await J(pg,"kyma.P.mode")is None)
        # λήξη token στη μέση
        urllib.request.urlopen('http://127.0.0.1:9911/_expire').read(); r=await J(pg,"kyma.L.lib.portal.cats('vod').then(c=>c.length,e=>String(e))"); ok('ανανεώνει token που έληξε', r==8, r)
        # ταινία, συνέχεια
        await J(pg,"kyma.app.go('movies')"); await pg.wait_for_timeout(1200); await keys(pg,'D*3 R W600'); ok('φορτώνει κι άλλες σελίδες', await J(pg,"kyma.app.cur.cat.items.length")>40, await J(pg,"kyma.app.cur.cat.items.length"))
        await keys(pg,'E W500 E W2500 R*3 W1600'); pos=await J(pg,"document.querySelector('#hv').currentTime"); ok('μετακίνηση στην ταινία', pos>28, pos); await keys(pg,'B W500'); ok('θυμάται τη θέση', 'Συνέχεια από 0:3' in await T(pg,'.d-r .row'), await T(pg,'.d-r .row'))
        await keys(pg,'E W2000'); ok('συνεχίζει από εκεί', (await J(pg,"document.querySelector('#hv').currentTime"))>28); await keys(pg,'B W300')
        # αφαίρεση ταινίας
        t0=await T(pg,'.d-r h1'); await keys(pg,'R*3 E W300'); await keys(pg,'D E W500'); ok('αφαίρεση ταινίας', await J(pg,"kyma.app.name")=='movies' and not await J(pg,"(t)=>kyma.app.cur.cat.items.some(i=>i.t===t)" .replace('(t)=>','') .replace('===t',f"==={json.dumps(t0)}")))
        # σειρά
        await J(pg,"kyma.app.go('series')"); await pg.wait_for_timeout(1000); await keys(pg,'R E W900'); eps=await J(pg,"kyma.app.cur.seasons.map(s=>s.eps.length)"); ok('σεζόν και επεισόδια', len(eps)>=1 and eps[0]>=6, eps)
        await keys(pg,'E W2200'); ok('παίζει επεισόδιο', await J(pg,"kyma.P.ep&&kyma.P.ep.n===1&&kyma.P.state==='playing'")); s=sn(); ok('create_link με αριθμό επεισοδίου', any('/stream/vod/' in x.get('stream','') and x['stream'].endswith('-1.mp4') for x in s)); await J(pg,"document.querySelector('#hv').currentTime=119.5"); await pg.wait_for_timeout(3500); ok('αυτόματα το επόμενο επεισόδιο', await J(pg,"kyma.P.ep&&kyma.P.ep.n===2"), await J(pg,"kyma.P.ep&&kyma.P.ep.n")); await keys(pg,'B W300')
        # οδηγός: replay, υπενθύμιση
        await J(pg,"kyma.app.go('guide')"); await pg.wait_for_timeout(700); await keys(pg,'L*2 W900'); f=await J(pg,"(()=>{const f=kyma.app.cur.focus();return f&&{t:f.t,s:f.s,e:f.e,a:f.a}})()"); ok('πηγαίνει στο παρελθόν με αρχείο', f and f['e']<time.time(), f)
        await keys(pg,'E W2000'); ok('replay από το αρχείο', await J(pg,"kyma.P.mode")=='archive' and await J(pg,"kyma.P.state")=='playing', await J(pg,"[kyma.P.mode,kyma.P.state]")); await keys(pg,'B W400')
        await keys(pg,'R*4 W200 E W300 E W400'); ok('υπενθύμιση', await J(pg,"kyma.epg.reminders.list().length")==1)
        await J(pg,"(()=>{const l=kyma.S.get('reminders');l[0].s=Date.now()/1000-5;l[0].e=Date.now()/1000+900;l[0].t='ΤΕΣΤ';kyma.S.set('reminders',l)})()"); await pg.wait_for_timeout(16000); ok('η υπενθύμιση εμφανίζεται', 'ΤΕΣΤ' in await T(pg,'#modal')); await keys(pg,'B W300')
        # XMLTV σε gzip με ελληνικά/λατινικά ονόματα
        await J(pg,"kyma.settings.xmltv='http://127.0.0.1:9911/epg.xml.gz'"); await J(pg,"kyma.epg.loadXmltv()"); st=await J(pg,"[kyma.epg.stat.xml,kyma.epg.stat.xmlInfo,kyma.epg.coverage()]"); ok('XMLTV συμπληρώνει τα κενά', st[0]=='ok' and st[1]['matched']==2 and st[2]['with']==st[2]['of']-1 , st)
        ok('αποκωδικοποίηση κειμένου', await J(pg,"(()=>{const c=kyma.L.visibleChannels('*').find(c=>/Μπουζούκι/.test(c.n));const p=kyma.epg.at(c.id).cur;return p&&p.t.includes('Εκπομπή & μουσική')&&p.d.includes('Περιγραφή')})()"))
        # κράτα μόνο
        await J(pg,"kyma.app.go('tidy')"); await pg.wait_for_timeout(600); await keys(pg,'U*2 W100 R*2 E W300'); t=await T(pg,'#modal'); await keys(pg,'E W300'); await pg.fill('#modal input','gr, it'); await keys(pg,'Enter W60 E W400'); await keys(pg,'E W500'); g=await J(pg,"kyma.L.visibleGenres().map(g=>g.t.slice(0,2))"); ok('κράτα μόνο GR, IT', set(g)=={'GR','IT'}, [g,t])
        # επανεκκίνηση: όλα μένουν
        await pg.wait_for_timeout(600); await pg.reload(); await pg.wait_for_function("window.kyma&&window.kyma.app.ready",timeout=15000); ok('μένουν μετά από επανεκκίνηση', await J(pg,"kyma.L.visibleGenres().length")==8 and await J(pg,f"!kyma.L.visibleChannels('*').some(c=>c.n==='{n}')")); ok('ξεκινά κατευθείαν στην αρχική', await J(pg,"kyma.app.name")=='home')
        await J(pg,"kyma.app.go('tidy')"); await pg.wait_for_timeout(500); await keys(pg,'U*3 W80 R E W500 D W80 R E W300 E W500'); ok('επαναφορά όλων', await J(pg,"kyma.L.visibleChannels('*').length")==42)
        # αναζήτηση
        await J(pg,"kyma.app.go('search')"); await pg.wait_for_timeout(500); await pg.fill('.ask input','αλάτι'); await pg.wait_for_timeout(1500); t=await T(pg,'.hm-in'); ok('αναζήτηση χωρίς τόνους και πεζά', 'Ταινίες' in t and 'Αλάτι' in t, t[:200])
        ok('κανένα σφάλμα σελίδας', not pg.errs, pg.errs); await b.close(); down()
        for mode,mac,url,exp in [('panel','00:1A:79:00:00:01','127.0.0.1:9911',None),('blocked','00:1A:79:00:00:01','http://127.0.0.1:9911/c/','Your STB is blocked. Call the provider'),('full','AA:BB:CC:00:00:01','http://127.0.0.1:9911/c/','δεν δέχτηκε τη διεύθυνση MAC'),('login','00:1A:79:00:00:01','http://127.0.0.1:9911/c/','ζητά όνομα χρήστη'),('full','00:1A:79:00:00:01','http://127.0.0.1:9/c/','Δεν βρέθηκε το portal')]:
            up(mode); b,pg=await new(p); await setup(pg,url,mac); await keys(pg,'D W100 E'); await pg.wait_for_timeout(3500)
            if exp is None: ok('portal τύπου /portal.php χωρίς http://', await J(pg,"kyma.app.ready"), await T(pg,'.s-msg'))
            else: ok('μήνυμα: '+exp, exp in await T(pg,'.s-msg'), await T(pg,'.s-msg'))
            if mode=='login':
                await J(pg,"(()=>{const s=kyma.app.cur;s.v.login='nikos';s.v.password='test';s.connect()})()"); await pg.wait_for_timeout(2500); ok('σύνδεση με όνομα και κωδικό', await J(pg,"kyma.app.ready"), await T(pg,'.s-msg'))
            await b.close(); down()
        up('badstream'); b,pg=await new(p); await setup(pg); await keys(pg,'D W100 E'); await pg.wait_for_function("window.kyma.app.ready",timeout=15000); await keys(pg,'W900 E W9000'); ok('εξηγεί το όριο συνδέσεων', 'δεν επιτρέπει δεύτερη σύνδεση (458)' in await T(pg,'.p-err'), await T(pg,'.p-err')); await pg.screenshot(path='test/out/40err.png'); await b.close(); down()
    print(sum(R),'/',len(R)); sys.exit(0 if all(R) else 1)
asyncio.run(main())
