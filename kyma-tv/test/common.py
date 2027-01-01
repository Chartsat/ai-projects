# Κοινά για όλες τις δοκιμές: διακομιστές, browser, πλήκτρα τηλεχειριστηρίου, σύνδεση.
import asyncio,json,os,re,signal,subprocess,sys,time,urllib.request
from playwright.async_api import async_playwright
URL='http://127.0.0.1:9912/index.html'; XP='http://127.0.0.1:9921'; R=[]
def up(mode='ok',svc=True):
    subprocess.run('MODE=%s PORT=9921 node mock/xtream.mjs > /tmp/mock.log 2>&1 < /dev/null & echo $! > /tmp/mock.pid'%mode,shell=True)
    if svc: subprocess.run('KYMA_DEV=1 node dist/app/service/index.js > /tmp/svc.log 2>&1 < /dev/null & echo $! > /tmp/svc.pid',shell=True)
    subprocess.run('cd dist/app && python3 -m http.server 9912 > /tmp/web.log 2>&1 < /dev/null & echo $! > /tmp/web.pid',shell=True); time.sleep(1.3)
def down():
    for n in ('mock','svc','web'):
        try: os.kill(int(open(f'/tmp/{n}.pid').read()),signal.SIGTERM); os.remove(f'/tmp/{n}.pid')
        except Exception: pass
    time.sleep(.4)
def seen(): return json.load(urllib.request.urlopen(XP+'/_seen'))
def ok(n,c,x=''): R.append(bool(c)); print(('ok   ' if c else 'FAIL ')+n,x if not c else '')
def shot(name): d=os.environ.get('SHOTS','test/shots'); os.makedirs(d,exist_ok=True); return f'{d}/{name}.png'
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
async def new(p,locale='el-GR'):
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--autoplay-policy=no-user-gesture-required']); c=await b.new_context(viewport={'width':1920,'height':1080},locale=locale,timezone_id='Europe/Athens'); pg=await c.new_page(); pg.errs=[]
    pg.on('pageerror',lambda e:(pg.errs.append(str(e)),print('PAGEERR',e,(e.stack or '')[:500]))); await pg.goto(URL); await pg.wait_for_timeout(500); return b,pg
async def login(pg,url=XP,u='nikos',pw='Te$t/12+3'):
    await keys(pg,'E W250'); await pg.fill('#modal input',url); await keys(pg,'Enter W60 E W300')
    if 'username=' not in url:
        await keys(pg,'E W250'); await pg.fill('#modal input',u); await keys(pg,'Enter W60 E W300'); await keys(pg,'E W250'); await pg.fill('#modal input',pw); await keys(pg,'Enter W60 E W300')
ready=lambda pg: pg.wait_for_function("window.kyma.app.ready",timeout=60000)
T=lambda pg,s: pg.evaluate("(s)=>{const e=document.querySelector(s);return e?e.innerText:''}",s)
J=lambda pg,e: pg.evaluate(e)
def done(): print(sum(R),'/',len(R)); sys.exit(0 if all(R) else 1)
