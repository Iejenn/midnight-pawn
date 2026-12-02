"""v1.8.1 UI playtest (Soccie round 9). python tools/playtest_v181.py [mobile]
Forgery strip lines + table deselect + re-offer warning, one total, coin fire-sale warning, starter relic, legend frame + HUD chip,
size up a later buyer, one-shot buyer, curse warning, live hold hint, Codex district names."""
import sys, subprocess, time, json
from playwright.sync_api import sync_playwright
MOBILE = 'mobile' in sys.argv
SHOTS = '/workspace/grok-game-shots/'
PRE = 'v181-m-' if MOBILE else 'v181-'
PORT = '8797' if MOBILE else '8796'
srv = subprocess.Popen(['python3','-m','http.server',PORT],cwd='/workspace/grok-game',stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
time.sleep(0.8)
errs, notes, dialogs = [], [], []
def shot(pg, name, full=False):
    pg.wait_for_timeout(300); pg.screenshot(path=SHOTS + PRE + name + '.png', full_page=full)
    ov = pg.evaluate('document.documentElement.scrollWidth - document.documentElement.clientWidth')
    if ov > 1: errs.append(f'H-OVERFLOW {ov}px at {name}')
def click(pg, sel): pg.click(sel, force=True)
def rerender(pg): click(pg, '[data-act=menu]'); click(pg, '[data-act=closemodal]')
def need(pg, txt, where, sel='body'):
    if txt not in pg.inner_text(sel): errs.append(f'missing "{txt}" at {where}')
def price(pg, v): pg.fill('#priceNum', str(v)); pg.dispatch_event('#priceNum', 'input')
def fresh(pg, extra='{}'):
    pg.evaluate("x => { localStorage.setItem('midnightpawn.save.v1', JSON.stringify(Object.assign({seenHow:true, news:PAWN.VERSION}, x))); localStorage.removeItem('midnightpawn.run.v1'); }", json.loads(extra)); pg.reload(); pg.wait_for_timeout(300)
try:
  with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width':390,'height':900} if MOBILE else {'width':1100,'height':820}, is_mobile=MOBILE, has_touch=MOBILE, device_scale_factor=2 if MOBILE else 1)
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: errs.append('PAGEERR '+str(e)))
    pg.on('console', lambda m: errs.append('CONSOLE '+m.text) if m.type=='error' else None)
    def dlg(d): dialogs.append(d.message); d.accept()
    pg.on('dialog', dlg)
    pg.goto(f'http://localhost:{PORT}/index.html'); pg.evaluate("localStorage.clear()"); fresh(pg)
    # ---- Collector: forgery ----
    pg.goto(f'http://localhost:{PORT}/index.html?boss=1'); pg.wait_for_timeout(600)
    pg.evaluate("""()=>{const G=__pawn.G,E=PAWN.E; G.gold=G.boss.claimed; const it=E.genItem(G,6,'con'); it.real=false; it.appraised=false; it.cat=G.inv[0].cat; it.paid=10; it.name='Suspicious Vase'; G.inv.push(it);}"""); rerender(pg)
    fid = pg.evaluate("__pawn.G.inv.find(x=>!x.real && x.name==='Suspicious Vase').id")
    if not pg.evaluate(f"PAWN.E.bossTakes(__pawn.G, __pawn.G.inv.find(x=>x.id==={fid}))"): pg.evaluate(f"(()=>{{const G=__pawn.G; const it=G.inv.find(x=>x.id==={fid}); it.cat=Object.keys(PAWN.CATS).find(c=>!G.boss.owned.includes(c)); it.cursed=G.boss.variant==='widow';}})()"); rerender(pg)
    pg.evaluate("id => document.querySelector('[data-act=table][data-id=\"' + id + '\"]').click()", fid); price(pg, 40); click(pg, '[data-act=bossoffer]'); pg.wait_for_timeout(300)
    if pg.evaluate("__pawn.G.boss.offers") != 3: errs.append('forgery did not cost two offers: %s' % pg.evaluate("__pawn.G.boss.offers"))
    if fid in pg.evaluate("__pawn.ui.table"): errs.append('called-out fake stayed on the table')
    need(pg, 'forgery', 'strip forgery line', '.price-strip'); need(pg, 'every round', 'strip creep line', '.price-strip')
    need(pg, 'two offers', 'rules mention forgery = two offers', '.hint.rule')
    # re-offer warning
    pg.evaluate("id => document.querySelector('[data-act=table][data-id=\"' + id + '\"]').click()", fid); pg.wait_for_timeout(100); need(pg, 'known fake', 'known-fake line in total', '#bossTotal')
    n0 = len(dialogs); price(pg, 40); click(pg, '[data-act=bossoffer]'); pg.wait_for_timeout(200)
    if len(dialogs) == n0 or 'known fake' not in dialogs[-1]: errs.append('no warning on re-offering a known fake')
    pg.evaluate("id => document.querySelector('[data-act=table][data-id=\"' + id + '\"]').click()", fid) if fid in pg.evaluate("__pawn.ui.table") else None
    pg.evaluate("window.scrollTo(0,0)"); shot(pg, 'boss-forgery', full=True)
    # one total: accept sub-line
    if pg.evaluate("__pawn.G.phase") == 'boss':
        need(pg, 'total', 'one total', '#bossTotal')
        sub = pg.inner_text('#acceptSub') if pg.query_selector('#acceptSub') else ''
        notes.append('accept btn: ' + (pg.inner_text('.accept-btn') if pg.query_selector('.accept-btn') else 'none').replace('\n', ' '))
    # coin warning
    pg.goto(f'http://localhost:{PORT}/index.html?boss=1&h=1'); pg.wait_for_timeout(600)
    pg.evaluate("""()=>{const G=__pawn.G,E=PAWN.E,B=G.boss; G.gold=5000; let k=0; while(G.phase==='boss' && !B.coin && k++<5) E.bossOffer(G, Math.round(B.min*0.97), []); G.gold=5;}"""); rerender(pg)
    if pg.evaluate("__pawn.G.boss && __pawn.G.boss.coin"): need(pg, 'may force a fire sale', 'coin fire-sale warning')
    else: notes.append('no coin reached in this rehearsal')
    # ---- starter relic ----
    pg.goto(f'http://localhost:{PORT}/index.html'); pg.wait_for_timeout(300); fresh(pg)
    click(pg, '[data-act=setup]'); need(pg, 'Pick a starting relic', 'starter')
    shot(pg, 'starter-relic')
    click(pg, '[data-act=starter][data-id=lantern]'); pg.wait_for_timeout(200)
    if pg.evaluate("__pawn.save().equipped") != ['lantern']: errs.append('starter not equipped')
    if pg.query_selector('[data-act=starter]'): errs.append('starter offered twice')
    # ---- legend frame + chip ----
    pg.fill('#seed', 'v181leg'); click(pg, '[data-act=start]'); pg.wait_for_timeout(500)
    if 'lantern' not in pg.evaluate("__pawn.G.relics"): errs.append('starter relic not in run')
    pg.evaluate("""()=>{const G=__pawn.G,E=PAWN.E; if(!G.legend) G.legend={id:'crown',night:1,stage:0}; G.legend.night=G.night; G.legend.stage=0; G.phase='perk'; G.night--; E.startNight(G);}"""); rerender(pg)
    if not pg.query_selector('.legend-chip'): errs.append('no HUD legend chip')
    click(pg, '[data-act=open]'); pg.wait_for_timeout(300)
    for _ in range(6):
        if pg.evaluate("__pawn.G.phase") != 'buy' or pg.evaluate("__pawn.G.cur.sel.legend"): break
        click(pg, '[data-act=next]') if pg.query_selector('[data-act=next]') else click(pg, '[data-act=dismiss]') if pg.query_selector('[data-act=dismiss]') else None
        pg.wait_for_timeout(150)
    if pg.evaluate("__pawn.G.phase === 'buy' && !!__pawn.G.cur.sel.legend"):
        if not pg.query_selector('.frag-card'): errs.append('fragment card has no gold frame')
        need(pg, 'priceless together', 'fragment line')
        pg.evaluate("document.querySelector('.frag-card').scrollIntoView({block:'center'})"); shot(pg, 'fragment')
    else: errs.append('fragment seller not reached')
    # live hold hint
    pg.evaluate("()=>{const G=__pawn.G; G.hold=null; G.gold=Math.max(PAWN.E.holdDeposit(G)+1, Math.round(G.cur.sel.ask*0.5));}"); rerender(pg)
    if not pg.query_selector('.hint.iou.live'): errs.append('live hold hint missing')
    # ---- sell: size up later buyer, one-shot, curse warning ----
    pg.evaluate("""()=>{const G=__pawn.G,E=PAWN.E; G.inv=[]; for(let i=0;i<3;i++){const it=E.genItem(G,2,'honest'); it.real=true; it.cursed=i===2; it.seanced=true; it.paid=10; G.inv.push(it);} G.focus=0; G.used={}; G.ups={}; G.perks=[]; G.phase='sell'; E.beginSelling(G);}"""); rerender(pg)
    nb = pg.evaluate("__pawn.G.buyers.length"); notes.append('buyers %d' % nb)
    if nb > 1:
        if not pg.query_selector('[data-act=sizeupb]'): errs.append('no size-up buttons for later buyers')
        else:
            click(pg, '[data-act=sizeupb]'); pg.wait_for_timeout(200)
            if not pg.query_selector('.later.sized'): errs.append('later buyer not shown sized')
            need(pg, 'Each buyer buys at most one item', 'one item note')
            shot(pg, 'later-buyers')
    pg.evaluate("()=>{const G=__pawn.G; G.cur.patience=1;}"); rerender(pg); need(pg, 'one shot', 'one-shot tell')
    while pg.evaluate("__pawn.G.phase === 'sell' && __pawn.G.bIdx < __pawn.G.buyers.length - 1"):
        pg.evaluate("()=>{const G=__pawn.G; PAWN.E.skipBuyer(G); PAWN.E.next(G);}")
    rerender(pg)
    if pg.evaluate("__pawn.G.phase") == 'sell': need(pg, 'still on your shelves', 'curse warning on last buyer'); shot(pg, 'curse-warn')
    # codex names
    click(pg, '[data-act=book]'); pg.wait_for_timeout(200); need(pg, 'The Docks items', 'codex district names')
    b.close()
finally:
  srv.kill()
  for n in notes: print('note:', n)
  print('ERRORS', errs)
sys.exit(1 if errs else 0)
