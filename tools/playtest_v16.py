"""v1.6 UI playtest. python tools/playtest_v16.py [mobile]
Scenario-driven (state set up through __pawn / PAWN.E) so each v1.6 surface is reached on purpose:
 request warning modal + Sell anyway, buyer tells + Size up, dusk credit line, night recap,
 empty-shelf fire sale with the marker, card/end-screen death night + epitaph + hooks, weekly Continue/Restart."""
import sys, subprocess, time
from playwright.sync_api import sync_playwright
MOBILE = 'mobile' in sys.argv
SHOTS = '/workspace/grok-game-shots/'
PRE = 'v16-m-' if MOBILE else 'v16-'
PORT = '8775' if MOBILE else '8774'
srv = subprocess.Popen(['python3','-m','http.server',PORT],cwd='/workspace/grok-game',stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
time.sleep(0.8)
errs, notes = [], []
def shot(pg, name):
    pg.wait_for_timeout(300); pg.screenshot(path=SHOTS + PRE + name + '.png', full_page=False)
    ov = pg.evaluate('document.documentElement.scrollWidth - document.documentElement.clientWidth')
    if ov > 1: errs.append(f'H-OVERFLOW {ov}px at {name}')
def click(pg, sel): pg.click(sel, force=True)
def rerender(pg):
    click(pg, '[data-act=menu]')
    if not pg.query_selector('[data-act=closemodal]'): print('RERENDER FAIL', errs[-3:]); raise SystemExit(2)
    click(pg, '[data-act=closemodal]')
def need(pg, txt, where, sel='body'):
    if txt not in pg.inner_text(sel): errs.append(f'missing "{txt}" at {where}')
def setprice(pg, v):
    pg.evaluate("v => { const n=document.getElementById('priceNum'); if(n){n.value=v; n.dispatchEvent(new Event('input',{bubbles:true}));} __pawn.ui.price=v; }", int(v))
def new_run(pg, seed):
    pg.evaluate("localStorage.setItem('midnightpawn.save.v1', JSON.stringify({seenHow:true, news:'1.6'}))"); pg.reload()
    click(pg, '[data-act=setup]'); pg.fill('#seed', seed); click(pg, '[data-act=start]'); pg.wait_for_timeout(900)

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width':390,'height':900} if MOBILE else {'width':1100,'height':820}, is_mobile=MOBILE, has_touch=MOBILE, device_scale_factor=2 if MOBILE else 1)
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: errs.append('PAGEERR '+str(e)))
    pg.on('console', lambda m: errs.append('CONSOLE '+m.text) if m.type=='error' else None)
    pg.on('dialog', lambda d: d.accept())
    pg.goto(f'http://localhost:{PORT}/index.html'); pg.evaluate("localStorage.clear()")
    # ---- 1. dusk: credit line + tells in the brief ----
    new_run(pg, 'v16a')
    if pg.evaluate("__pawn.G.buyers.some(b=>b.type==='tourist'&&b.want&&!b.regId)"):
        need(pg, 'has a favourite kind', 'brief (tourist tell)')
    click(pg, '[data-act=open]')
    need(pg, 'Credit tonight', 'dusk credit line'); need(pg, 'marker', 'dusk credit line')
    need(pg, 'Second look is free', 'tool note')
    shot(pg, 'dusk-credit')
    # ---- 2. midnight: request warning, size up, tells ----
    pg.evaluate("""()=>{const G=__pawn.G, E=PAWN.E; const it=E.genItem(G,3,'honest'); it.real=true; it.cursed=false; it.appraised=true; it.paid=40; it.name='Relic of St. Vellum'; G.inv.push(it);
      G.quests=[{id:'qtest', regId:'pemberton', cat:it.cat, due:5, state:'open', genuine:true}];
      E.beginSelling(G); let guard=0; while(G.cur && !['tourist','fence','junk'].includes(G.cur.b.type) && guard++<10){ E.skipBuyer(G); E.next(G);} G.cur.b.regId=null; G.focus=Math.max(G.focus,2); __pawn.ui.sel=it.id;}""")
    rerender(pg)
    if pg.evaluate("__pawn.G.phase") != 'sell': errs.append('could not reach a tourist/fence/junk buyer: ' + pg.evaluate("__pawn.G.phase"))
    else:
        if not pg.query_selector('.pat-tell'): errs.append('patience not shown as a tell before Size up')
        need(pg, 'would pay ~', 'sell panel request hint')
        if not pg.query_selector('.qflag'): errs.append('📜 flag missing on request shelf item')
        shot(pg, 'sell-tells')
        pg.evaluate("document.querySelector('[data-act=sizeup]').scrollIntoView({block:'center'})"); pg.wait_for_timeout(200)
        click(pg, '[data-act=sizeup]')
        if not pg.evaluate('__pawn.G.cur.sized'): errs.append('Size up click did not register')
        if pg.query_selector('.pat-tell'): errs.append('patience pips not shown after Size up')
        need(pg, 'up to', 'sized-up prices'); shot(pg, 'sizeup')
        qpay = pg.evaluate("PAWN.E.questFor(__pawn.G, __pawn.G.inv.find(x=>x.id===__pawn.ui.sel)).pay")
        setprice(pg, 10); click(pg, '[data-act=offersell]')
        if pg.evaluate("__pawn.ui.modal") != 'qwarn': errs.append('no request warning on offer (modal %s)' % pg.evaluate("__pawn.ui.modal"))
        else:
            need(pg, 'Pemberton would pay', 'request warning', '.modal'); need(pg, 'Sell anyway', 'request warning', '.modal')
            shot(pg, 'request-warning'); notes.append('warning: ' + pg.inner_text('.modal').replace('\n', ' ')[:160])
            click(pg, '[data-act=sellanyway]')
            cur = pg.evaluate("(()=>{const c=__pawn.G.cur; return {done:c.done, out:c.outcome, counter:c.counter}})()")
            notes.append('after Sell anyway: %s' % cur)
            if cur['counter'] and not cur['done']: click(pg, '[data-act=acceptcounter]')
            if pg.evaluate("__pawn.ui.modal") == 'qwarn': errs.append('warning shown twice for the same item')
        # finish the night to see the recap
        for _ in range(12):
            ph = pg.evaluate("__pawn.G.phase")
            if ph != 'sell': break
            if pg.query_selector('[data-act=next]'): click(pg, '[data-act=next]')
            elif pg.query_selector('[data-act=skipbuyer]'): click(pg, '[data-act=skipbuyer]')
        ph = pg.evaluate("__pawn.G.phase")
        if ph != 'midnight': errs.append('not at midnight after selling: ' + ph)
        else:
            need(pg, "Tonight’s recap", 'midnight recap'); need(pg, 'Missed', 'midnight recap')
            if pg.evaluate("!!(__pawn.G.nightStats.missed&&__pawn.G.nightStats.missed.kind==='quest')"): need(pg, 'under Prof. Pemberton', 'recap missed')
            shot(pg, 'recap'); notes.append('recap: ' + pg.inner_text('.recap').replace('\n', ' | '))
    # ---- 3. empty shelf fire sale -> marker ----
    pg.evaluate("""()=>{const G=__pawn.G; G.inv=[]; G.hold=null; G.loan=null; G.markerUsed=false; G.gold=Math.max(0, PAWN.E.rentFor(G,G.night)-15); G.phase='midnight'; if (G.mid) { G.mid.event=null; G.mid.resolved=true; }}""")
    rerender(pg)
    btn = pg.query_selector('[data-act=dawn]')
    if not btn: errs.append('no pay-rent button at midnight'); 
    else:
        btn.click(force=True); pg.wait_for_timeout(200)
        if pg.evaluate("__pawn.G.phase") != 'firesale': errs.append('empty shelf did not open fire sale: ' + pg.evaluate("__pawn.G.phase"))
        else:
            need(pg, 'marker', 'fire sale marker'); need(pg, 'Hand over the keys', 'fire sale give-up'); shot(pg, 'fire-marker')
            click(pg, '[data-act=marker]')
            if pg.evaluate("__pawn.G.phase") not in ('rent',) and not pg.evaluate("__pawn.ui.rentShown"): errs.append('marker did not settle rent: ' + pg.evaluate("__pawn.G.phase"))
            else: notes.append('marker settled rent; rep now %s' % pg.evaluate("__pawn.G.rep"))
    # ---- 4. death night 6: card vs end screen ----
    new_run(pg, 'v16d')
    pg.evaluate("""()=>{const G=__pawn.G; G.night=6; G.nightsDone=5; G.inv=[]; G.hold=null; G.markerUsed=true; G.loan=null; PAWN.E.beginMidnight(G); G.mid.event=null; G.mid.resolved=true; G.inv=[]; G.gold=PAWN.E.rentFor(G,6)-5;
      G.bestFlip={name:'Music Box',icon:'🎶',paid:22,price:95,profit:73,night:3}; G.regs=G.regs||{}; G.regs.marrow={rel:2,met:3};}""")
    rerender(pg)
    (pg.query_selector('[data-act=dawn]')).click(force=True); pg.wait_for_timeout(300)
    if pg.query_selector('[data-act=afterrent]'): click(pg, '[data-act=afterrent]')
    r = pg.evaluate("__pawn.G.result")
    if not r or r.get('diedNight') != 6: errs.append('result diedNight wrong: %s' % (r and r.get('diedNight')))

    need(pg, 'Night 6 was one too many', 'end screen'); need(pg, 'measly gold', 'end screen epitaph')
    shot(pg, 'end-night6')
    click(pg, '[data-act=card]'); pg.wait_for_timeout(400)
    if pg.evaluate("(__pawn.ui.cardUrl||'').length") < 20000: errs.append('card empty')
    shot(pg, 'share-card')
    pg.evaluate("""()=>{const a=document.createElement('a'); a.id='cardimg'; a.href=__pawn.ui.cardUrl; document.body.appendChild(a);}""")
    pg.evaluate("""async()=>{}""")
    url = pg.evaluate("__pawn.ui.cardUrl")
    import base64; open(SHOTS + PRE + 'card.png', 'wb').write(base64.b64decode(url.split(',')[1]))
    click(pg, '[data-act=closemodal]')
    # ---- 5. weekly continue / restart ----
    pg.evaluate("localStorage.setItem('midnightpawn.save.v1', JSON.stringify({seenHow:true, news:'1.6'}))"); pg.reload()
    click(pg, '[data-act=weekly]'); click(pg, '[data-act=weeklygo]')
    pg.evaluate("()=>{__pawn.G.gold+=7; __pawn.save && 0}")
    click(pg, '[data-act=menu]'); click(pg, '[data-act=title]')
    click(pg, '[data-act=continue]')
    if pg.evaluate("__pawn.ui.modal") != 'weekly': errs.append('continue on weekly run did not show the briefing')
    else:
        need(pg, 'Continue (night', 'weekly continue', '.modal'); need(pg, 'Restart', 'weekly restart', '.modal'); shot(pg, 'weekly-continue')
        g0 = pg.evaluate("__pawn.G.gold"); click(pg, '[data-act=weeklycont]')
        if pg.evaluate("__pawn.ui.screen") != 'game' or pg.evaluate("__pawn.G.gold") != g0: errs.append('weekly Continue did not resume the run')
        click(pg, '[data-act=menu]'); click(pg, '[data-act=title]'); click(pg, '[data-act=continue]'); click(pg, '[data-act=weeklyrestart]')
        if pg.evaluate("__pawn.G.gold") == g0: errs.append('weekly Restart did not reset the run')
        else: notes.append('weekly restart ok (%s → %s gold)' % (g0, pg.evaluate("__pawn.G.gold")))
    click(pg, '[data-act=menu]'); click(pg, '[data-act=title]'); click(pg, '[data-act=news]'); need(pg, 'v1.6', 'news'); shot(pg, 'news')
    b.close()
srv.kill()
for n in notes: print('note:', n)
print('ERRORS', errs)
sys.exit(1 if errs else 0)
