import subprocess,time,json
from playwright.sync_api import sync_playwright
srv = subprocess.Popen(['python3','-m','http.server','8767'],cwd='/workspace/grok-game',stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
errs=[]
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox']); pg=b.new_page(viewport={'width':1000,'height':800})
    pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('http://localhost:8767/'); pg.click('[data-act=daily]'); pg.click('[data-act=open]')
    pg.click('[data-act=payask]'); 
    before=pg.evaluate("[__pawn.G.gold,__pawn.G.inv.length,__pawn.G.sIdx,__pawn.G.seedStr]")
    pg.reload(); pg.wait_for_timeout(300)
    assert pg.query_selector('[data-act=continue]'), 'no continue'
    pg.click('[data-act=continue]')
    after=pg.evaluate("[__pawn.G.gold,__pawn.G.inv.length,__pawn.G.sIdx,__pawn.G.seedStr]")
    print(before,after, before==after)
    pg.click('[data-act=menu]'); pg.wait_for_timeout(300); pg.screenshot(path='/tmp/menu.png')
    pg.click('[data-act=how]'); pg.wait_for_timeout(300); pg.screenshot(path='/workspace/grok-game-shots/how-to-play.png')
    b.close()
srv.kill(); print(errs)
