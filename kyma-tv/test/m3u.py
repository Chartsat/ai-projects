# Σύνδεση με λίστα M3U: κανάλια, ταινίες, σειρές, πρόγραμμα, replay, αναζήτηση και μηνύματα λάθους.
from common import *
async def enter(pg,url,epg=''):
    await keys(pg,'U R W100 D E W250'); await pg.fill('#modal input',url); await keys(pg,'Enter W60 E W300'); await keys(pg,'E W250'); await pg.fill('#modal input',epg); await keys(pg,'Enter W60 E W300 E')
async def main():
    async with async_playwright() as p:
        for svc in (True,False):
            w='' if svc else ' (χωρίς υπηρεσία)'; down(); up(svc=svc); b,pg=await new(p); await enter(pg,XP+'/list.m3u'); await ready(pg); await pg.wait_for_function("['ok','fail','none'].includes(kyma.epg.stat.bulk)",timeout=20000); await pg.wait_for_timeout(800)
            ok('42 κανάλια'+w,await J(pg,"kyma.L.visibleChannels('*').length")==42,await J(pg,"kyma.L.visibleChannels('*').length")); ok('κατηγορίες με τη σειρά της λίστας'+w,await J(pg,"kyma.L.visibleGenres()[0].t")=='GR | Γενικά')
            if svc: ok('πρόγραμμα από τη διεύθυνση μέσα στη λίστα',(await J(pg,"kyma.epg.coverage().with"))>=34,await J(pg,"[kyma.epg.coverage(),kyma.epg.stat]"))
            await keys(pg,'E W2000'); ok('παίζει ζωντανά'+w,await J(pg,"kyma.P.state")=='playing' and any(re.search(r'/live/.*/100[.]ts$',x.get('path','')) for x in seen()),seen()[-3:]); await keys(pg,'B W300')
            await J(pg,"kyma.app.go('movies')"); await pg.wait_for_timeout(1300); ok('168 ταινίες'+w,await J(pg,"kyma.app.cur.cat.total")==168,await J(pg,"kyma.app.cur.cat.total")); await keys(pg,'E W700 E W2200'); ok('παίζει ταινία'+w,any('/movie/' in x.get('path','') for x in seen()) and await J(pg,"kyma.P.state")=='playing'); await keys(pg,'B W400')
            await J(pg,"kyma.app.go('series')"); await pg.wait_for_timeout(1000); ok('12 σειρές από τα επεισόδια'+w,await J(pg,"kyma.app.cur.cat.total")==12,await J(pg,"kyma.app.cur.cat.total")); await keys(pg,'R E W900'); ok('σεζόν και επεισόδια'+w,await J(pg,"kyma.app.cur.seasons.length")>=1 and 'Επεισόδιο 1' in await T(pg,'.d-e'),await T(pg,'.d-e')); await keys(pg,'E W2000'); ok('παίζει επεισόδιο'+w,any('/series/' in x.get('path','') for x in seen()) and await J(pg,"kyma.P.state")=='playing'); await keys(pg,'B W300')
            await J(pg,"kyma.app.go('search')"); await pg.wait_for_timeout(400); await pg.fill('.ask input','feribot'); await pg.wait_for_timeout(1500); t=await T(pg,'.hm-in'); ok('αναζήτηση'+w,'Ταινίες' in t and 'φεριμπότ' in t,t[:200])
            if svc:
                await J(pg,"kyma.app.go('guide')"); await pg.wait_for_timeout(600); await keys(pg,'L*3 W900 E W1800'); s=[x['path'] for x in seen() if '/timeshift/' in x.get('path','')]; ok('replay',s and await J(pg,"kyma.P.state")=='playing',s); await keys(pg,'B W300')
                cid=await J(pg,"kyma.L.visibleChannels('*')[2].id"); await J(pg,f"kyma.L.hidden.set('itv','items',[{{id:'{cid}',t:'x'}}],true)"); await pg.wait_for_timeout(4500); await pg.reload(); await ready(pg); await pg.wait_for_timeout(1500); ok('τα απενεργοποιημένα μένουν μετά την ανανέωση της λίστας',await J(pg,"kyma.L.visibleChannels('*').length")==41,await J(pg,"kyma.L.visibleChannels('*').length"))
                await J(pg,"kyma.app.go('settings')"); await pg.wait_for_timeout(300); t=await T(pg,'.sets'); ok('ρυθμίσεις: λίστα, χωρίς κωδικούς','Λίστα M3U' in t and 'Te%24' not in t and 'nikos' not in t,t)
            ok('χωρίς σφάλματα'+w,not pg.errs,pg.errs); await b.close(); down()
        up()
        for url,exp in [(XP+'/page.html','δεν υπάρχει λίστα M3U'),(XP+'/dead.m3u','δεν είναι διαθέσιμη'),('http://127.0.0.1:9/x.m3u','Δεν βρέθηκε ο διακομιστής'),(XP+'/get.php?username=nikos&password=Te%24t%2F12%2B3&type=m3u_plus','xtream')]:
            b,pg=await new(p); await enter(pg,url); await pg.wait_for_timeout(3500)
            if exp=='xtream': ok('σύνδεσμος m3u με λογαριασμό γίνεται Xtream',await J(pg,"kyma.app.ready&&kyma.L.lib.source.kind")=='xtream',await T(pg,'.s-msg'))
            else: ok('μήνυμα: '+exp,exp in await T(pg,'.s-msg'),await T(pg,'.s-msg'))
            await b.close()
        b,pg=await new(p); await enter(pg,XP+'/list.m3u',XP+'/epg.xml.gz'); await ready(pg); await pg.wait_for_function("['ok','fail','none'].includes(kyma.epg.stat.bulk)",timeout=20000); ok('δικό μου XMLTV, ταίριασμα με το όνομα',await J(pg,"kyma.epg.coverage().with")==2,await J(pg,"[kyma.epg.coverage(),kyma.epg.stat]")); await b.close(); down()
    done()
asyncio.run(main())
