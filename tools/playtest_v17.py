"""v1.7 UI playtest. python tools/playtest_v17.py [mobile]
District select + unlock, omen brief / tomorrow teaser / HUD chip, fog Appraise, waterlogged tag, missed-pass recap,
hold hint, upgrades locked before night 3, Collector rehearsal (?boss=1 and Back Room), weekly district, discovery counts."""
import sys, subprocess, time
from playwright.sync_api import sync_playwright
MOBILE = 'mobile' in sys.argv
SHOTS = '/workspace/grok-game-shots/'
PRE = 'v17-m-' if MOBILE else 'v17-'
PORT = '8777' if MOBILE else '8776'
srv = subprocess.Popen(['python3','-m','http.server',PORT],cwd='/workspace/grok-game',stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
time.sleep(0.8)
errs, notes = [], []
def shot(pg, name, full=False):
    pg.wait_for_timeout(300); pg.screenshot(path=SHOTS + PRE + name + '.png', full_page=full)
    ov = pg.evaluate('document.documentElement.scrollWidth - document.documentElement.clientWidth')
    if ov > 1: errs.append(f'H-OVERFLOW {ov}px at {name}')
def click(pg, sel): pg.click(sel, force=True)
def rerender(pg):
    click(pg, '[data-act=menu]')
    if not pg.query_selector('[data-act=closemodal]'): errs.append('rerender failed ' + str(errs[-2:])); raise SystemExit(2)
    click(pg, '[data-act=closemodal]')
def need(pg, txt, where, sel='body'):
    if txt not in pg.inner_text(sel): errs.append(f'missing "{txt}" at {where}')
def fresh(pg, extra='{}'):
    pg.evaluate("x => localStorage.setItem('midnightpawn.save.v1', JSON.stringify(Object.assign({seenHow:true, news:'1.7'}, x)))", __import__('json').loads(extra)); pg.reload(); pg.wait_for_timeout(300)

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width':390,'height':900} if MOBILE else {'width':1100,'height':820}, is_mobile=MOBILE, has_touch=MOBILE, device_scale_factor=2 if MOBILE else 1)
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: errs.append('PAGEERR '+str(e)))
    pg.on('console', lambda m: errs.append('CONSOLE '+m.text) if m.type=='error' else None)
    pg.on('dialog', lambda d: d.accept())
    pg.goto(f'http://localhost:{PORT}/index.html'); pg.evaluate("localStorage.clear()")
    fresh(pg, '{"ink": 30}')
    need(pg, 'Discovered:', 'title'); need(pg, '/110', 'title items total')
    shot(pg, 'title')
    # ---- district select + unlock ----
    click(pg, '[data-act=setup]')
    n = pg.evaluate("document.querySelectorAll('.district').length"); locked = pg.evaluate("document.querySelectorAll('.district.locked').length")
    if n != 4 or locked != 2: errs.append(f'districts {n}, locked {locked} (want 4, 2)')
    click(pg, '.district[data-id=docks]'); click(pg, '.district[data-id=docks]')  # v2.1: two taps instead of confirm()
    if not pg.evaluate("__pawn.save().districts.docks"): errs.append('Docks unlock with 25 Ink failed')
    if pg.evaluate("__pawn.save().ink") != 5: errs.append('ink after unlock: %s' % pg.evaluate("__pawn.save().ink"))
    need(pg, 'The Docks', 'start button', '[data-act=start]')
    pg.evaluate("document.querySelector('.districts').scrollIntoView({block:'start'})")
    shot(pg, 'district-select')
    pg.fill('#seed', 'v17docks'); click(pg, '[data-act=start]'); pg.wait_for_timeout(800)
    if pg.evaluate("__pawn.G.district") != 'docks': errs.append('run not in the Docks')
    need(pg, 'waterlogged', 'night-1 quirk hint'); need(pg, 'open on night 3', 'upgrades locked note')
    shot(pg, 'brief-night1')
    # ---- night-1 dusk: hold hint, wet tag, missed pass ----
    click(pg, '[data-act=open]'); pg.wait_for_timeout(300)
    pg.evaluate("""()=>{const G=__pawn.G, c=G.cur; G.gold=Math.max(5, Math.round(c.ask*0.6));}"""); rerender(pg)
    if pg.evaluate("__pawn.G.gold >= PAWN.E.holdDeposit(__pawn.G)"):
        if not pg.query_selector('.hint.iou'): errs.append('hold hint not shown when short of the ask')
    shot(pg, 'hold-hint')
    pg.evaluate("""()=>{const G=__pawn.G, E=PAWN.E; G.gold=400; const it=E.genItem(G,1,'honest','relics',{wet:true}); it.paid=20; G.inv.push(it);
       const c=G.cur; c.sel.item.real=true; c.sel.item.cursed=false; c.sel.reserve=Math.min(c.sel.reserve, 20); G.buyers.push({id:G.buyers.length,type:'fence',name:'Long John Fence',mult:0.85,patience:2,dress:'smart'});}""")
    rerender(pg); need(pg, '💧 waterlogged', 'wet tag on shelf')
    click(pg, '[data-act=dismiss]')
    for _ in range(10):
        if pg.evaluate("__pawn.G.phase") != 'buy': break
        if pg.query_selector('[data-act=next]'): click(pg, '[data-act=next]')
        elif pg.query_selector('[data-act=dismiss]'): click(pg, '[data-act=dismiss]')
    for _ in range(12):
        if pg.evaluate("__pawn.G.phase") != 'sell': break
        if pg.query_selector('[data-act=next]'): click(pg, '[data-act=next]')
        elif pg.query_selector('[data-act=skipbuyer]'): click(pg, '[data-act=skipbuyer]')
    if pg.evaluate("__pawn.G.phase") == 'midnight':
        m = pg.evaluate("__pawn.G.nightStats.missed")
        notes.append('missed: %s' % m)
        if not m: errs.append('no missed chance recorded after passing a cheap flip')
        elif m['kind'] == 'pass': need(pg, 'you passed on', 'recap pass line')
        shot(pg, 'recap-pass')
    else: errs.append('did not reach midnight: ' + pg.evaluate("__pawn.G.phase"))
    # ---- omen: tomorrow teaser, brief banner, HUD chip, fog ----
    pg.evaluate("()=>{const G=__pawn.G; G.nmods[2]='fog'; G.mid.event=null; G.mid.resolved=true;}"); rerender(pg)
    need(pg, 'Tomorrow night', 'midnight omen teaser'); need(pg, 'Pea-Souper Fog', 'teaser name')
    pg.evaluate("()=>{const G=__pawn.G; G.phase='perk'; PAWN.E.startNight(G); G.phase='brief';}"); rerender(pg)
    need(pg, 'Tonight: Pea-Souper Fog', 'omen brief banner'); 
    if not pg.query_selector('.chip.omen'): errs.append('no omen chip in HUD')
    pg.evaluate("window.scrollTo(0,0)"); shot(pg, 'omen-brief')
    click(pg, '[data-act=open]'); pg.wait_for_timeout(300); need(pg, 'Too foggy to appraise', 'fog appraise'); shot(pg, 'fog-buy')
    # a Blood Moon brief for the docs
    pg.evaluate("()=>{const G=__pawn.G; G.nmods[3]='bloodmoon'; G.phase='perk'; PAWN.E.startNight(G); G.phase='brief';}"); rerender(pg)
    need(pg, 'Tonight: Blood Moon', 'blood moon brief'); pg.evaluate("window.scrollTo(0,0)"); shot(pg, 'omen-bloodmoon')
    # ---- weekly district ----
    click(pg, '[data-act=menu]'); click(pg, '[data-act=title]')
    click(pg, '[data-act=weekly]'); wd = pg.evaluate("PAWN.E.weeklySpec(PAWN.E.isoWeek(new Date())).district")
    need(pg, pg.evaluate("n => PAWN.DISTRICTS[n].name", wd), 'weekly briefing district', '.modal'); shot(pg, 'weekly-brief')
    click(pg, '[data-act=closemodal]')
    # ---- rehearsal via Back Room ----
    runs0 = pg.evaluate("__pawn.save().runs"); ink0 = pg.evaluate("__pawn.save().ink")
    click(pg, '[data-act=back]'); need(pg, 'Rehearse the Collector', 'back room'); click(pg, '[data-act=practice][data-h="0"]'); pg.wait_for_timeout(500)
    if pg.evaluate("__pawn.G.phase") != 'boss': errs.append('Back Room rehearsal did not start at the Collector')
    shot(pg, 'rehearsal')
    pg.evaluate("()=>{const G=__pawn.G; let g=0; while(G.phase==='boss'&&g++<10) PAWN.E.bossOffer(G, G.gold, []); if(G.phase==='boss') PAWN.E.bossWalk(G); __pawn.ui.rentShown=true;}"); rerender(pg)
    if pg.query_selector('[data-act=afterrent]'): click(pg, '[data-act=afterrent]')
    need(pg, 'Rehearsal over', 'rehearsal end'); shot(pg, 'rehearsal-end')
    if pg.evaluate("__pawn.save().runs") != runs0 or pg.evaluate("__pawn.save().ink") != ink0: errs.append('rehearsal changed runs/ink')
    # ---- ?boss=1 ----
    pg.goto(f'http://localhost:{PORT}/index.html?boss=1&h=1'); pg.wait_for_timeout(700)
    if pg.evaluate("__pawn.G && __pawn.G.phase") != 'boss' or pg.evaluate("__pawn.G.asc") != 1: errs.append('?boss=1&h=1 did not open an H1 rehearsal')
    else: notes.append('?boss=1&h=1: %s, gold %s, items %s, claim %s' % (pg.evaluate("PAWN.E.bossVariant(__pawn.G).name"), pg.evaluate("__pawn.G.gold"), pg.evaluate("__pawn.G.inv.length"), pg.evaluate("__pawn.G.boss.claimed")))
    if pg.evaluate("localStorage.getItem('midnightpawn.run.v1')") and 'practice' in (pg.evaluate("localStorage.getItem('midnightpawn.run.v1')") or '') and '"practice":true' in pg.evaluate("localStorage.getItem('midnightpawn.run.v1')"): errs.append('rehearsal overwrote the saved run')
    pg.goto(f'http://localhost:{PORT}/index.html'); pg.wait_for_timeout(400)
    click(pg, '[data-act=news]'); need(pg, 'v1.7', 'news'); shot(pg, 'news'); click(pg, '[data-act=closemodal]')
    click(pg, '[data-act=stats]'); need(pg, 'Discovered', 'stats'); seen = pg.inner_text('.discover.in-stats'); notes.append('discovery: ' + seen.replace('\n', ' ')); click(pg, '[data-act=closemodal]')
    b.close()
srv.kill()
for n in notes: print('note:', n)
print('ERRORS', errs)
sys.exit(1 if errs else 0)
