# Αλλαγή γλώσσας χωρίς επανεκκίνηση, και αναβάθμιση από παλιότερη έκδοση χωρίς να χαθεί τίποτα.
from common import *
async def main():
    async with async_playwright() as p:
        down(); up(); b,pg=await new(p,'nl-NL'); ok('άγνωστη γλώσσα: αγγλικά','Username and password' in await T(pg,'.setup'),await T(pg,'.setup'))
        await keys(pg,'D*3 R R E W300'); t=await T(pg,'#modal'); await keys(pg,'D E W600'); ok('γλώσσα από τη σύνδεση','Ελληνικά' in t and 'Λίστα M3U' in await T(pg,'.setup'),await T(pg,'.setup'))
        await keys(pg,'U*4 W50 D W50'); await login(pg); await keys(pg,'E'); await ready(pg); await pg.wait_for_timeout(1200); ok('μένει μετά τη σύνδεση','Πρόγραμμα' in await T(pg,'#rail'))
        await J(pg,"kyma.app.go('settings')"); await keys(pg,'U*5 D*3 R W100 E W300 D E W900'); ok('αλλαγή από τις ρυθμίσεις','Einstellungen' in await T(pg,'.sets') and 'Sender' in await T(pg,'#rail') and await J(pg,"document.documentElement.lang")=='de',await T(pg,'.sets'))
        await keys(pg,'D E W500'); ok('12ωρο ρολόι',re.search(r'[AP]M',await T(pg,'#clock')),await T(pg,'#clock')); await J(pg,"kyma.app.go('live')"); await pg.wait_for_timeout(500); ok('κανάλια και πρόγραμμα μένουν',await J(pg,"kyma.L.visibleChannels('*').length")==42 and await J(pg,"kyma.epg.coverage().with")>=34)
        await pg.wait_for_timeout(500); await pg.reload(); await ready(pg); ok('μένει μετά την επανεκκίνηση','Sender' in await T(pg,'#rail')); ok('χωρίς σφάλματα',not pg.errs,pg.errs); await b.close()
        # αποθηκευμένα όπως τα άφηνε η 1.2.0
        b,pg=await new(p); await J(pg,"(()=>{const S=kyma.S;S.set('conf',{type:'xtream',url:'"+XP+"',login:'nikos',password:'Te$t/12+3',endpoint:'"+XP+"',formats:['m3u8','ts'],fmt:'m3u8'});S.set('settings',{epgFirst:'portal',ua:'mag',subLang:'el',accent:'sea'});S.set('hidden',{itv:{cats:{'2':'GR | Ενημέρωση'},items:{'100':'x'}}});S.set('shelf',{vod:'top'});return S.flush()})()"); await pg.wait_for_timeout(500); await pg.reload(); await ready(pg); await pg.wait_for_function("['ok','fail','none'].includes(kyma.epg.stat.bulk)",timeout=20000)
        ok('αναβάθμιση: συνδεδεμένος, με τα απενεργοποιημένα του',await J(pg,"kyma.L.visibleChannels('*').length")==37,await J(pg,"kyma.L.visibleChannels('*').length")); await keys(pg,'E W2000'); ok('παίζει',await J(pg,"kyma.P.state")=='playing'); await keys(pg,'B W300'); await J(pg,"kyma.app.go('movies')"); await pg.wait_for_timeout(900); ok('ταινίες με παλιά ταξινόμηση',await J(pg,"kyma.app.cur.cat.items.length")>10 and 'undefined' not in await T(pg,'.shelf header'),await T(pg,'.shelf header')); await J(pg,"kyma.app.go('settings')"); 
        for g in range(5): await keys(pg,'U*6 '+(f'D*{g} ' if g else '')+'W100'); t=await T(pg,'.sets'); ok(f'ρυθμίσεις {g+1}','undefined' not in t and 'null' not in t,t)
        ok('χωρίς σφάλματα μετά την αναβάθμιση',not pg.errs,pg.errs); await b.close(); down()
    done()
asyncio.run(main())
