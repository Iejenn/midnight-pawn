"""v2.0 The Long Lease UI playtest. python tools/playtest_v20.py [mobile]
Lease screen -> sign -> play week 1 through the Collector -> week-end interlude (relic, district with omens, clause, letter)
-> week 2 night 1 -> reload + Continue from the title. Then the debug jumps: ?boss=inspector|rival|landlord|death."""
import sys, subprocess, time, json
from playwright.sync_api import sync_playwright
MOBILE = 'mobile' in sys.argv
SHOTS = '/workspace/grok-game-shots/'
PRE = 'v20-m-' if MOBILE else 'v20-'
PORT = '8799' if MOBILE else '8798'
srv = subprocess.Popen(['python3', '-m', 'http.server', PORT], cwd='/workspace/grok-game', stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(0.8)
errs, notes, dialogs = [], [], []
U = f'http://localhost:{PORT}/index.html'
def shot(pg, name, full=False):
    pg.wait_for_timeout(250); pg.screenshot(path=SHOTS + PRE + name + '.png', full_page=full)
    ov = pg.evaluate('document.documentElement.scrollWidth - document.documentElement.clientWidth')
    if ov > 1: errs.append(f'H-OVERFLOW {ov}px at {name}')
def act(pg, sel):
    if not pg.evaluate("s => { const e = document.querySelector(s); if (!e || e.disabled) return false; e.click(); return true; }", sel): errs.append('cannot click ' + sel + ' in ' + str(pg.evaluate('__pawn.G && __pawn.G.phase')))
    pg.wait_for_timeout(60)
def has(pg, sel): return pg.evaluate("s => { const e = document.querySelector(s); return !!e && !e.disabled; }", sel)
def need(pg, txt, where, sel='body'):
    if txt not in pg.inner_text(sel): errs.append(f'missing "{txt}" at {where}')
def price(pg, v): pg.fill('#priceNum', str(v)); pg.dispatch_event('#priceNum', 'input')
GJ = "(()=>{const G=__pawn.G; return G?{phase:G.phase,night:G.night,len:G.len,gold:G.gold,week:G.campaign&&G.campaign.week,rent:__pawn.ui.rentShown,cur:!!G.cur,done:!!(G.cur&&G.cur.done),inv:G.inv.length}:null})()"
try:
  with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 390, 'height': 900} if MOBILE else {'width': 1100, 'height': 820}, is_mobile=MOBILE, has_touch=MOBILE, device_scale_factor=2 if MOBILE else 1)
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: errs.append('PAGEERR ' + str(e)))
    pg.on('console', lambda m: errs.append('CONSOLE ' + m.text) if m.type == 'error' else None)
    def dlg(d): dialogs.append(d.message); d.accept()
    pg.on('dialog', dlg)
    pg.goto(U); pg.evaluate("localStorage.clear(); localStorage.setItem('midnightpawn.save.v1', JSON.stringify({seenHow:true, news:PAWN.VERSION, relics:{glass:1}, equipped:['glass'], starterTaken:'glass'}))"); pg.reload(); pg.wait_for_timeout(300)
    need(pg, 'The Long Lease', 'title button')
    act(pg, '[data-act=lease]'); shot(pg, 'lease-start', full=True)
    need(pg, 'Inspector Grimshaw', 'lease screen bosses'); need(pg, 'Death', 'lease screen death note')
    act(pg, '[data-act=leasego]'); pg.wait_for_timeout(200)
    G = pg.evaluate(GJ)
    if not G or G['week'] != 1 or G['len'] != 5: errs.append('lease did not start at week 1 / 5 nights: %s' % G)
    need(pg, 'W1/4', 'HUD week chip'); need(pg, 'Week 1 of 4', 'week intro')
    if pg.evaluate("document.querySelectorAll('.nights i').length") != 5: errs.append('night dots != 5')
    shot(pg, 'week1-night1')
    stored = pg.evaluate("!!localStorage.getItem('midnightpawn.lease.v1') && !!localStorage.getItem('midnightpawn.lease.week.v1')")
    if not stored: errs.append('campaign not saved at start')
    # ---- play week 1 through the UI ----
    steps, saw_end = 0, False
    while steps < 400:
        steps += 1
        G = pg.evaluate(GJ); ph = G['phase']
        if G['week'] == 2 and ph == 'brief': break
        if G['rent']: act(pg, '[data-act=afterrent]'); continue
        if ph == 'brief': act(pg, '[data-act=open]'); continue
        if ph == 'buy':
            if G['done']: act(pg, '[data-act=next]'); continue
            ask = pg.evaluate("__pawn.G.cur.ask")
            if ask <= G['gold'] * 0.45 and G['inv'] < 4 and has(pg, '[data-act=payask]'): act(pg, '[data-act=payask]')
            else: act(pg, '[data-act=dismiss]')
            continue
        if ph == 'sell':
            if G['done']: act(pg, '[data-act=next]'); continue
            act(pg, '[data-act=skipbuyer]'); continue
        if ph == 'midnight':
            if has(pg, '[data-act=event]'): act(pg, '[data-act=event]'); continue
            pg.evaluate("(()=>{const G=__pawn.G; G.gold=Math.max(G.gold, PAWN.E.dueFor(G,G.night)+60);})()")
            if G['night'] == G['len']: pg.evaluate("__pawn.G.gold = Math.max(__pawn.G.gold, 420)")
            act(pg, '[data-act=dawn]'); continue
        if ph == 'perk': act(pg, '[data-act=perk]'); continue
        if ph == 'firesale': act(pg, '[data-act=fire]'); continue
        if ph == 'boss':
            B = pg.evaluate("(()=>{const B=__pawn.G.boss; return {ask:B.ask, round:B.round, af:PAWN.E.acceptFrom(__pawn.G), c:B.countered}})()")
            if B['c'] and B['round'] + 1 >= B['af'] and has(pg, '[data-act=bossaccept]'): act(pg, '[data-act=bossaccept]'); continue
            price(pg, min(G['gold'], B['ask'])); act(pg, '[data-act=bossoffer]'); continue
        if ph == 'win':
            if not saw_end:
                saw_end = True
                need(pg, 'Week 1 survived', 'week-end title'); need(pg, 'lease deposit', 'deposit line'); need(pg, 'A letter under the door', 'letter')
                if pg.evaluate("document.querySelectorAll('.district .omens').length") != 2: errs.append('district omen strips missing')
                if has(pg, '[data-act=nextweek]'): errs.append('next week enabled before picks')
                act(pg, '[data-act=wpick][data-kind=relic]'); act(pg, '[data-act=wpick][data-kind=district]'); act(pg, '[data-act=wpick][data-kind=clause]')
                shot(pg, 'week-end-clause', full=True)
                if pg.evaluate("document.querySelectorAll('[data-act=wpick][data-kind=clause]').length") != 3: errs.append('interlude: not 3 clauses')
                rt = pg.evaluate("[...document.querySelectorAll('[data-act=wpick][data-kind=relic] .relic-boss')].map(e=>e.textContent).join(' | ')"); notes.append('interlude relic tags: ' + rt)
                if 'Collector' in rt: errs.append('Collector relic offered after week 1')
                notes.append('week-end: ' + pg.evaluate("(()=>{const W=__pawn.G.weekEnd; return 'sale '+W.sale+'g, before '+W.before+', kept '+W.kept+', deposit '+W.deposit+', picks '+JSON.stringify(W.pick)})()"))
            act(pg, '[data-act=nextweek]'); continue
        if ph == 'over': errs.append('lost week 1 in the UI run'); break
        errs.append('stuck in ' + ph); break
    G = pg.evaluate(GJ)
    if not (G and G['week'] == 2 and G['len'] == 6 and G['phase'] == 'brief'): errs.append('did not reach week 2 night 1: %s' % G)
    else:
        need(pg, 'W2/4', 'HUD week 2'); need(pg, 'Lease clause', 'clause note in brief')
        notes.append('week 2 starts: gold %s, relics %s, clause %s, district %s' % (G['gold'], pg.evaluate("__pawn.G.relics"), pg.evaluate("__pawn.G.campaign.clause"), pg.evaluate("__pawn.G.district")))
        shot(pg, 'week2-start')
    # reload + continue from title
    pg.reload(); pg.wait_for_timeout(300)
    if not has(pg, '[data-act=leasecont]'): errs.append('no Continue for the lease on the title')
    else:
        need(pg, 'Week 2 of 4', 'continue label'); act(pg, '[data-act=leasecont]')
        G = pg.evaluate(GJ)
        if not (G and G['week'] == 2 and G['phase'] == 'brief'): errs.append('continue did not resume week 2: %s' % G)
    # ---- Inspector ----
    pg.goto(U + '?boss=inspector'); pg.wait_for_timeout(400)
    if pg.evaluate("__pawn.G.phase") != 'inspector': errs.append('?boss=inspector did not open the audit')
    need(pg, 'Swear it', 'audit buttons'); shot(pg, 'inspector', full=True)
    if not pg.query_selector('.slot.audit-now'): errs.append('audited item not highlighted on the shelf')
    k = 0
    while pg.evaluate("__pawn.G.phase") == 'inspector' and not pg.evaluate("__pawn.G.audit.done") and k < 8:
        act(pg, '[data-act=audit][data-how=%s]' % ('vouch' if k % 2 == 0 else 'declare')); k += 1
    need(pg, 'due now', 'audit summary'); shot(pg, 'inspector-summary', full=True)
    pg.evaluate("__pawn.G.gold = 999"); pg.evaluate("__pawn.act.menu(); __pawn.act.closemodal()")
    act(pg, '[data-act=dawn]'); pg.wait_for_timeout(100)
    need(pg, 'Grimshaw signs off', 'audit rent line')
    act(pg, '[data-act=afterrent]'); need(pg, 'Week 2 survived', 'inspector week end')
    # ---- Rival ----
    pg.goto(U + '?boss=rival'); pg.wait_for_timeout(400)
    need(pg, 'the auction', 'rival brief'); act(pg, '[data-act=open]')
    if pg.evaluate("__pawn.G.phase") != 'rival': errs.append('?boss=rival did not open the auction')
    if has(pg, '[data-act=tool][data-id=read]'): act(pg, '[data-act=tool][data-id=read]'); need(pg, 'her limit is somewhere between', 'Read Her')
    pg.evaluate("__pawn.G.gold = 2000"); pg.evaluate("__pawn.act.menu(); __pawn.act.closemodal()")
    act(pg, '[data-act=bidmin]'); shot(pg, 'rival', full=True)
    for lot in range(3):
        g = 0
        while not pg.evaluate("__pawn.G.cur.done") and g < 20:
            if lot == 1: act(pg, '[data-act=fold]')
            else: act(pg, '[data-act=bidmin]')
            g += 1
        act(pg, '[data-act=lotnext]')
    need(pg, 'The hammer falls', 'auction summary'); shot(pg, 'rival-summary', full=True)
    notes.append('auction: ' + pg.evaluate("__pawn.G.rival.lots.map(l=>l.state+' '+(l.paid||l.bid)).join(', ')") + ' | ' + pg.evaluate("__pawn.G.rival.poachMsg"))
    act(pg, '[data-act=rivalclose]')
    if pg.evaluate("__pawn.G.phase") != 'sell': errs.append('auction did not lead to the midnight trade')
    # ---- Landlord ----
    pg.goto(U + '?boss=landlord'); pg.wait_for_timeout(400)
    if pg.evaluate("__pawn.G.phase") != 'finale': errs.append('?boss=landlord did not open the finale')
    need(pg, 'The Landlord', 'landlord panel')
    if pg.query_selector('[data-act=fgive]'): act(pg, '[data-act=fgive]')
    shot(pg, 'landlord', full=True)
    pg.evaluate("__pawn.G.gold = 5000"); pg.evaluate("__pawn.act.menu(); __pawn.act.closemodal()")
    act(pg, '[data-act=ftalk]')  # v2.1: the talk
    for _ in range(6):
        if has(pg, '[data-act=fresp][data-how=concede]'): act(pg, '[data-act=fresp][data-how=concede]')
    act(pg, '[data-act=fpay]'); act(pg, '[data-act=frenew][data-how=renew]'); act(pg, '[data-act=afterrent]')
    need(pg, 'The Long Lease is yours', 'lease ending'); need(pg, 'weeks survived', 'end summary')
    shot(pg, 'finale-end', full=True)
    act(pg, '[data-act=card]'); pg.wait_for_timeout(400); shot(pg, 'card')
    act(pg, '[data-act=closemodal]') if pg.query_selector('[data-act=closemodal]') else None
    # ---- Death (v2.1: a card duel) ----
    pg.goto(U + '?boss=death'); pg.wait_for_timeout(400)
    need(pg, 'Death', 'death panel'); need(pg, 'Hand back your curses', 'death curses')
    if pg.query_selector('[data-act=fgive]'): act(pg, '[data-act=fgive]')
    shot(pg, 'death', full=True)
    act(pg, '[data-act=fdeck]')
    for _ in range(6):
        if pg.evaluate("__pawn.G.finale.stage") != 'duel': break
        act(pg, 'button.dcard.mine:not([disabled])')
    act(pg, '[data-act=fpay]'); act(pg, '[data-act=afterrent]')
    if not any(t in pg.inner_text('body') for t in ['Taken by Death', 'You beat Death at cards']): errs.append('death ending missing')
    shot(pg, 'death-end', full=True)
    # normal runs still fine
    pg.goto(U); pg.wait_for_timeout(300); act(pg, '[data-act=setup]'); act(pg, '[data-act=start]')
    if pg.evaluate("__pawn.G.len") != 7 or pg.evaluate("document.querySelectorAll('.nights i').length") != 7: errs.append('normal run not 7 nights')
    b.close()
finally:
    srv.kill()
print('NOTES'); [print(' -', n) for n in notes]
print('DIALOGS', len(dialogs))
print('ERRORS', errs)
