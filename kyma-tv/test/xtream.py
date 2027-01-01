import re
src=open('test/flow.py').read().replace('asyncio.run(main())',''); exec(src)
import urllib.request
XP='http://127.0.0.1:9921'
def upx(mode='ok',svc=True):
    subprocess.run('mkdir -p /tmp/k; MODE=%s PORT=9921 node mock/xtream.mjs > /tmp/mock.log 2>&1 < /dev/null & echo $! > /tmp/mock.pid'%mode,shell=True)
    if svc: subprocess.run('KYMA_DEV=1 node dist/app/service/index.js > /tmp/svc.log 2>&1 < /dev/null & echo $! > /tmp/svc.pid',shell=True)
    subprocess.run('cd dist/app && python3 -m http.server 9912 > /tmp/web.log 2>&1 < /dev/null & echo $! > /tmp/web.pid',shell=True); time.sleep(1.3)
def seenx(): return json.load(urllib.request.urlopen(XP+'/_seen'))
async def login(pg,url=XP,u='nikos',pw='Te$t/12+3'):
    await keys(pg,'E W250'); await pg.fill('#modal input',url); await keys(pg,'Enter W60 E W300')
    if 'username=' not in url:
        await keys(pg,'E W250'); await pg.fill('#modal input',u); await keys(pg,'Enter W60 E W300'); await keys(pg,'E W250'); await pg.fill('#modal input',pw); await keys(pg,'Enter W60 E W300')
ready=lambda pg: pg.wait_for_function("window.kyma.app.ready",timeout=20000)
async def main():
    async with async_playwright() as p:
        down(); upx(); b,pg=await new(p); await pg.screenshot(path='test/shots-c/x1setup.png'); await login(pg); await pg.screenshot(path='test/shots-c/x2filled.png')
        ok('ο κωδικός δεν φαίνεται στην οθόνη','Te$t' not in await T(pg,'.s-r')); await keys(pg,'E'); await ready(pg); await pg.wait_for_function("['ok','fail','none'].includes(kyma.epg.stat.bulk)",timeout=20000); await pg.wait_for_timeout(600)
        ok('41 κανάλια χωρίς ενηλίκων',await J(pg,"kyma.L.visibleChannels('*').length")==42); ok('πρόγραμμα από xmltv.php',(await J(pg,"kyma.epg.coverage().with"))>=34,await J(pg,"[kyma.epg.coverage(),kyma.epg.stat]")); ok('λήξη συνδρομής',re.match(r'\d+/\d+/2027',await J(pg,"kyma.L.lib.portal.account.end") or ''),await J(pg,"kyma.L.lib.portal.account"))
        await keys(pg,'E W2000'); s=[x['path'] for x in seenx() if 'path' in x]; ok('ζωντανό κανάλι, πρώτα HLS',s and re.match(r'/live/nikos/Te%24t%2F12%2B3/100\.m3u8',s[0]) and await J(pg,"kyma.P.state")=='playing',s); await keys(pg,'B W300')
        # κανάλι χωρίς epg_channel_id -> get_short_epg
        cid=await J(pg,"kyma.L.visibleChannels('*').find(c=>/Πυξίδα/.test(c.n)).id"); await J(pg,f"kyma.epg.need(['{cid}'])"); await pg.wait_for_timeout(900); ok('πρόγραμμα ανά κανάλι με base64',await J(pg,f"(()=>{{const c=kyma.epg.at('{cid}').cur;return c&&/[α-ω]/.test(c.t)&&/[α-ω]/.test(c.d)}})()"))
        await J(pg,"kyma.app.go('guide')"); await pg.wait_for_timeout(600); await keys(pg,'L*3 W900'); f=await J(pg,"(()=>{const f=kyma.app.cur.focus();return f&&{t:f.t,s:f.s,e:f.e,gap:f.gap}})()"); ok('παρελθόν στον οδηγό',f and not f.get('gap') and f['e']<time.time(),f); await keys(pg,'E W1800'); s=[x['path'] for x in seenx() if '/timeshift/' in x.get('path','')]; want=time.strftime('%Y-%m-%d:%H-%M',time.gmtime(f['s'])); ok('replay με ώρα διακομιστή',s and want in s[-1] and await J(pg,"kyma.P.state")=='playing',[want,s]); await keys(pg,'B W300')
        await J(pg,"kyma.app.go('movies')"); await pg.wait_for_timeout(1200); ok('168 ταινίες, όχι των ενηλίκων',await J(pg,"kyma.app.cur.cat.total")==168,await J(pg,"kyma.app.cur.cat.total")); await keys(pg,'E W800'); ok('περιγραφή και διάρκεια έρχονται',len(await T(pg,'.desc'))>40 and 'λ.' in await T(pg,'.meta'),await T(pg,'.meta')); await pg.screenshot(path='test/shots-c/x3detail.png')
        await keys(pg,'E W2200 R*3 W1500'); ok('παίζει ταινία mkv',[x for x in seenx() if re.search(r'/movie/nikos/.*/5000\.mkv',x.get('path',''))] and await J(pg,"document.querySelector('#hv').currentTime")>25); await keys(pg,'B W400'); ok('θυμάται τη θέση','Συνέχεια από 0:3' in await T(pg,'.d-r .row'),await T(pg,'.d-r .row'))
        await J(pg,"kyma.app.go('series')"); await pg.wait_for_timeout(900); await keys(pg,'R E W900'); t=await T(pg,'.d-e'); ok('επεισόδια με τίτλους','Το γράμμα' in t and 'Επεισόδιο 1' in t,t[:200]); await pg.screenshot(path='test/shots-c/x4series.png'); await keys(pg,'E W1800'); ok('παίζει επεισόδιο',await J(pg,"kyma.P.state")=='playing' and any('/series/nikos/' in x.get('path','') for x in seenx())); await keys(pg,'B W300')
        # αφαίρεση κατηγορίας ταινιών φαίνεται στο «Όλες»
        await J(pg,"kyma.L.hidden.set('vod','cats',[{id:'11',t:'Δράση'}],true)"); await J(pg,"kyma.app.go('movies')"); await pg.wait_for_timeout(900); ok('αφαιρεμένη κατηγορία φεύγει και από το «Όλες»',await J(pg,"kyma.app.cur.cat.total")==144,await J(pg,"kyma.app.cur.cat.total"))
        await J(pg,"kyma.app.go('search')"); await pg.wait_for_timeout(500); await pg.fill('.ask input','ΦΕΡΙΜΠΟΤ'); await pg.wait_for_timeout(900); ok('αναζήτηση','Ταινίες' in await T(pg,'.hm-in')); await J(pg,"kyma.app.go('settings')"); await pg.wait_for_timeout(300); await pg.screenshot(path='test/shots-c/x5settings.png'); txt=await T(pg,'.sets'); ok('τα στοιχεία δεν φαίνονται στις ρυθμίσεις','nikos' not in txt and 'Te$t' not in txt,txt)
        lg=json.load(urllib.request.urlopen(urllib.request.Request('http://127.0.0.1:18477/log'))); ok('ούτε στο αρχείο αιτημάτων','Te' not in ' '.join(lg) and 'nikos' not in ' '.join(lg),lg[-3:])
        await pg.wait_for_timeout(400); await pg.reload(); await ready(pg); await pg.wait_for_timeout(500); ok('ξανανοίγει συνδεδεμένο',await J(pg,"kyma.app.name")=='home' and await J(pg,"kyma.L.lib.portal.kind")=='xtream'); ok('χωρίς σφάλματα',not pg.errs,pg.errs); await b.close(); down()
        for mode,kw,exp in [('ok',dict(pw='lathos'),'δεν δέχτηκε το Username'),('expired',{},'έληξε στις'),('ok',dict(url='http://127.0.0.1:9'),'Δεν βρέθηκε ο διακομιστής'),('ok',dict(url='127.0.0.1:9921'),None),('ok',dict(url=XP+'/get.php?username=nikos&password=Te%24t%2F12%2B3&type=m3u_plus&output=ts'),None)]:
            upx(mode); b,pg=await new(p); await login(pg,**kw); await keys(pg,'E W3000')
            if exp: ok('μήνυμα: '+exp,exp in await T(pg,'.s-msg'),await T(pg,'.s-msg'))
            else: ok('δέχεται '+kw['url'][:40],await J(pg,"kyma.app.ready"),await T(pg,'.s-msg'))
            await b.close(); down()
        upx('tsonly'); b,pg=await new(p); await login(pg); await keys(pg,'E'); await ready(pg); await pg.wait_for_timeout(900); await keys(pg,'E W4000'); ok('γυρίζει μόνο του σε TS',await J(pg,"kyma.P.state")=='playing',await J(pg,"kyma.P.state")); await pg.wait_for_timeout(11500); ok('θυμάται τη μορφή που έπαιξε',await J(pg,"kyma.S.get('conf').fmt")=='ts'); await b.close(); down()
        upx('ok',svc=False); b,pg=await new(p); await login(pg); await keys(pg,'E'); await ready(pg); await pg.wait_for_timeout(1800); ok('δουλεύει και χωρίς την υπηρεσία',await J(pg,"kyma.L.visibleChannels('*').length")==42 and await J(pg,"kyma.app.cur.rows.length")>=3); await keys(pg,'E W1800'); ok('και παίζει',await J(pg,"kyma.P.state")=='playing'); await keys(pg,'B W300'); await J(pg,"kyma.app.go('live')"); await pg.wait_for_timeout(1500); ok('με πρόγραμμα ανά κανάλι',await J(pg,"kyma.epg.coverage().with")>5,await J(pg,"kyma.epg.coverage()")); await b.close(); down()
        upx('big'); b,pg=await new(p); await login(pg); await keys(pg,'E'); await ready(pg); t=time.time(); await J(pg,"kyma.app.go('movies')"); await pg.wait_for_function("kyma.app.cur.cat&&kyma.app.cur.cat.items.length>0",timeout=60000); print('   120.000 ταινίες σε',round(time.time()-t,1),'s'); t=time.time(); n=await J(pg,"kyma.L.lib.portal.list('vod',{search:'119999'}).then(r=>r.total)"); ok('αναζήτηση σε 120.000',n==1,n); print('   αναζήτηση σε',round(time.time()-t,2),'s'); await b.close(); down()
    print(sum(R),'/',len(R))
asyncio.run(main())
