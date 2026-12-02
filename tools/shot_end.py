import subprocess, time
from playwright.sync_api import sync_playwright
srv = subprocess.Popen(['python3','-m','http.server','8772'],cwd='/workspace/grok-game',stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
time.sleep(0.6)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    pg = b.new_page(viewport={'width':1100,'height':800})
    pg.goto('http://localhost:8772/')
    pg.click('[data-act=setup]'); pg.fill('#seed','endshot'); pg.click('[data-act=start]')
    # force a win result to preview the end layout
    pg.evaluate("""() => {
      const G = __pawn.G;
      G.phase = 'win';
      G.result = {win:true,score:500,ink:40,nights:7,profit:300,gold:200,rep:6};
      G.inv = [{id:1,icon:'💍',name:'Test Ring',cat:'jewelry',condLabel:'Good',paid:20,est:[30,50],appraised:true,real:true,cursed:false,tells:[],seanced:true,base:40}];
      G.settled = true;
      __pawn.ui.screen = 'game';
    }""")
    # trigger re-render via mute+mute or closemodal no... click menu then we need render. Use a harmless act after patching by clicking mute on a fake?
    # force render by opening and closing is hard. Click the menu button after setting phase - but gameScreen early-returns end only after render.
    pg.evaluate("""() => { document.querySelector('[data-act=menu]').click(); }""")
    # now close and... wait, game still has old innerHTML until click handler render. The click already rendered with G.phase=win if we set it before click.
    pg.wait_for_timeout(300)
    pg.screenshot(path='/workspace/grok-game-shots/v11-end-forced.png')
    has_hud = pg.query_selector('.hud') is not None
    has_shelf = pg.query_selector('.shelf') is not None
    print('end has hud', has_hud, 'shelf', has_shelf, 'text', pg.inner_text('body')[:200].replace('\n',' | '))
    # mobile
    ctx = b.new_context(viewport={'width':390,'height':844}, is_mobile=True, has_touch=True, device_scale_factor=2)
    m = ctx.new_page()
    m.goto('http://localhost:8772/')
    m.click('[data-act=setup]'); m.fill('#seed','endshot'); m.click('[data-act=start]')
    m.evaluate("""() => {
      const G = __pawn.G;
      G.phase = 'win';
      G.result = {win:true,score:500,ink:40,nights:7,profit:300,gold:200,rep:6};
      G.settled = true;
    }""")
    m.click('[data-act=menu]')
    m.wait_for_timeout(300)
    m.screenshot(path='/workspace/grok-game-shots/v11-m-end-forced.png')
    print('mobile end hud', m.query_selector('.hud') is not None, 'shelf', m.query_selector('.shelf') is not None)
    b.close()
srv.kill()
