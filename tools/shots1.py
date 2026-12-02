import sys, json
from playwright.sync_api import sync_playwright
import subprocess, time
srv = subprocess.Popen(['python3','-m','http.server','8765'],cwd='/workspace/grok-game',stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
time.sleep(1)
errs=[]
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    pg = b.new_page(viewport={'width':1100,'height':800})
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: errs.append(m.text) if m.type=='error' else None)
    pg.goto('http://localhost:8765/index.html')
    pg.wait_for_timeout(500); pg.screenshot(path='/workspace/grok-game-shots/01-title.png')
    pg.click('[data-act=setup]'); pg.wait_for_timeout(500); pg.screenshot(path='/workspace/grok-game-shots/02-setup.png')
    pg.fill('#seed','demo1'); pg.click('[data-act=start]'); pg.wait_for_timeout(500); pg.screenshot(path='/workspace/grok-game-shots/03-brief.png')
    pg.click('[data-act=open]'); pg.wait_for_timeout(500); pg.screenshot(path='/workspace/grok-game-shots/04-buy.png')
    b.close()
srv.kill()
print(errs)
