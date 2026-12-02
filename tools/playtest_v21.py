"""v2.1 UI playtest (Soccie round 10). python tools/playtest_v21.py [mobile]
Docks two-tap unlock; Bestiary count; ?lease=w4 (atonement box, ledger, sins chip); the sins confirm; Deliver on the buyer card
and the shelf; the size-up chooser; Grimshaw's live projection; Vex's wanted lot; the Landlord fight (demands, co-signer cards,
argue, pay, buy/renew) and eviction label; the Death duel (curses, cut the deck with odds, play to the end); ?lease=w2/w3."""
import sys, subprocess, time, re
from playwright.sync_api import sync_playwright
MOBILE = 'mobile' in sys.argv
SHOTS = '/workspace/grok-game-shots/'
PRE = 'v21-m-' if MOBILE else 'v21-'
PORT = '8801' if MOBILE else '8800'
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
def ev(pg, js): return pg.evaluate(js)
def scroll_to(pg, sel): pg.evaluate("s => { const e = document.querySelector(s); if (e) e.scrollIntoView({block:'center'}); }", sel); pg.wait_for_timeout(150)
BASE = "localStorage.clear(); localStorage.setItem('midnightpawn.save.v1', JSON.stringify({seenHow:true, news:PAWN.VERSION, ink:453, relics:{glass:1}, equipped:['glass'], starterTaken:'glass', codex:{types:{tourist:{met:3,demeanors:['calm','up for auction','bogus']}}}}))"
# a midnight trade with a buyer, set up through the engine
SELL = """(o) => { const G = __pawn.G, E = PAWN.E; G.phase = 'sell'; G.mid = null; G.reviews = G.reviews || []; G.troubles = G.troubles || []; G.buyers = o.buyers; G.bIdx = -1; E.next(G); __pawn.ui.screen = 'game'; __pawn.ui.modal = null; __pawn.render(); }"""
try:
  with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 390, 'height': 900} if MOBILE else {'width': 1100, 'height': 820}, is_mobile=MOBILE, has_touch=MOBILE, device_scale_factor=2 if MOBILE else 1)
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: errs.append('PAGEERR ' + str(e) + ' ' + (e.stack or '')[:400]))
    pg.on('console', lambda m: errs.append('CONSOLE ' + m.text) if m.type == 'error' else None)
    def dlg(d): dialogs.append(d.message); d.accept()
    pg.on('dialog', dlg)
    pg.goto(U); pg.evaluate(BASE); pg.reload(); pg.wait_for_timeout(300)
    # ---- Docks: two-tap unlock, persists ----
    act(pg, '[data-act=setup]')
    need(pg, 'tap to unlock (you have 453)', 'docks unlock hint')
    act(pg, '[data-act=buydistrict][data-id=docks]'); need(pg, 'Tap again to unlock', 'docks armed')
    act(pg, '[data-act=buydistrict][data-id=docks]')
    pg.reload(); pg.wait_for_timeout(300)
    if not ev(pg, "!!__pawn.save().districts.docks") or ev(pg, "__pawn.save().ink") != 453 - ev(pg, "PAWN.DISTRICTS.docks.unlock.ink"): errs.append('docks unlock did not persist / ink not spent')
    act(pg, '[data-act=setup]')
    if 'Unlock for' in pg.inner_text('body') and 'Docks' in pg.inner_text('body') and ev(pg, "!!document.querySelector('[data-act=buydistrict][data-id=docks]')"): errs.append('docks still shows a lock')
    shot(pg, 'setup-docks')
    # ---- Bestiary count ----
    pg.goto(U); pg.wait_for_timeout(300); act(pg, '[data-act=codex]')
    for m in re.findall(r'(\d+)\s*/\s*(\d+)', pg.inner_text('body')):
        if int(m[0]) > int(m[1]): errs.append('Bestiary count over max: %s/%s' % m)
    act(pg, '[data-act=title]') if has(pg, '[data-act=title]') else None
    # ---- ?lease=w4: atonement, sins chip, ledger ----
    pg.goto(U + '?lease=w4'); pg.wait_for_timeout(400)
    G = ev(pg, "({w:__pawn.G.campaign.week, ph:__pawn.G.phase, len:__pawn.G.len, url:location.search, saved:!!localStorage.getItem('midnightpawn.dev.lease.v1') && !localStorage.getItem('midnightpawn.lease.v1')})")
    if G['w'] != 4 or G['ph'] != 'brief' or G['len'] != 7 or G['url'] != '?dev=1' or not G['saved']: errs.append('?lease=w4 wrong: %s' % G)
    need(pg, 'Sins', 'sins chip'); need(pg, 'Atone', 'atonement box in week 4')
    notes.append('w4 sins chip: ' + ev(pg, "(document.querySelector('.chip.sins')||{}).textContent") + ' | title: ' + str(ev(pg, "(document.querySelector('.chip.sins')||{}).title")))
    shot(pg, 'w4-brief', full=True)
    act(pg, '[data-act=menu]'); act(pg, '[data-act=ledger]'); need(pg, 'Lease ledger', 'ledger modal'); need(pg, 'W3', 'ledger rows')
    shot(pg, 'ledger'); act(pg, '[data-act=closemodal]')
    # ---- the sins confirm ----
    act(pg, '[data-act=open]')
    cid = ev(pg, """(() => { const G = __pawn.G, E = PAWN.E; const it = E.genItem(G, 3, 'honest', null, {real:true, cursed:true}); it.seanced = true; it.paid = 10; G.inv.push(it); return it.id; })()""")
    pg.evaluate(SELL, {'buyers': [{'id': 50, 'type': 'tourist', 'regId': None, 'name': 'A tourist', 'want': None, 'mult': 1.4, 'patience': 3, 'dress': 'smart'}, {'id': 51, 'type': 'collector', 'regId': None, 'name': 'A collector', 'want': 'clocks', 'mult': 1.2, 'patience': 3, 'dress': 'smart'}]})
    act(pg, f'[data-act=selitem][data-id="{cid}"]')
    need(pg, 'sin', 'sin hint in the price box')
    sins0 = ev(pg, "PAWN.E.campSins(__pawn.G.campaign, __pawn.G)")
    act(pg, '[data-act=offersell]')
    if ev(pg, "__pawn.ui.modal") != 'sinwarn': errs.append('no sins confirm on a known curse')
    need(pg, 'Sell anyway (+1 sin)', 'sins modal'); shot(pg, 'sins-confirm')
    act(pg, '[data-act=closemodal]')
    if ev(pg, "__pawn.G.inv.some(i => i.id === %d)" % cid) is not True: errs.append('Keep it did not keep the item')
    # ---- size-up chooser (2 buyers in line) ----
    if not has(pg, '[data-act=sizeupb]'): errs.append('no later-buyer size-up chip')
    else:
        act(pg, '[data-act=sizeupb]')
        if not ev(pg, "__pawn.G.buyers[1].sized") or ev(pg, "!!__pawn.G.cur.sized"): errs.append('size-up hit the wrong buyer')
    act(pg, '[data-act=offersell]'); act(pg, '[data-act=sinanyway]'); pg.wait_for_timeout(200)
    sins1 = ev(pg, "PAWN.E.campSins(__pawn.G.campaign, __pawn.G)")
    if ev(pg, "__pawn.G.inv.some(i => i.id === %d)" % cid) is not False and ev(pg, "!__pawn.G.cur.done"): notes.append('cursed item not sold at that price (fine): ' + str(ev(pg, "__pawn.G.cur.counter")))
    notes.append('sins %s -> %s' % (sins0, sins1))
    # ---- Deliver on the buyer card and the shelf ----
    q = ev(pg, """(() => { const G = __pawn.G, E = PAWN.E; const it = E.genItem(G, 2, 'honest', null, {real:true, cursed:false}); it.cat = 'toys'; it.paid = 15; G.inv.push(it);
       G.regs.pemberton = G.regs.pemberton || {rel:1, mem:'', met:2}; G.quests = (G.quests||[]).filter(q => q.regId !== 'pemberton'); G.quests.push({id: 77, regId:'pemberton', cat:'toys', due: G.night + 1, state:'open', posted: G.night}); return it.id; })()""")
    pg.evaluate(SELL, {'buyers': [{'id': 60, 'type': 'collector', 'regId': 'pemberton', 'name': 'Prof. Pemberton', 'want': 'clocks', 'mult': 1.2, 'patience': 3, 'dress': 'smart'}]})
    if not has(pg, '.buyer-deliver [data-act=deliver], [data-act=deliver].deliver-btn'): errs.append('no Deliver on the requester\u2019s card')
    act(pg, f'[data-act=selitem][data-id="{q}"]')
    if 'won\u2019t buy' in pg.inner_text('body'): errs.append('requester still WON\u2019T BUY the requested item')
    scroll_to(pg, '[data-act=deliver]'); shot(pg, 'deliver-card')
    act(pg, '[data-act=deliver]')
    if ev(pg, "__pawn.G.quests.find(q => q.id === 77).state") != 'done': errs.append('Deliver did not fill the request')
    # shelf deliver in the brief
    pg.evaluate("""(() => { const G = __pawn.G, E = PAWN.E; const it = E.genItem(G, 2, 'honest', null, {real:true, cursed:false}); it.cat = 'toys'; G.inv.push(it); G.quests.push({id: 78, regId:'pemberton', cat:'toys', due: G.night + 2, state:'open', posted: G.night}); G.phase = 'brief'; G.cur = null; __pawn.render(); })()""")
    if not has(pg, '.slot-deliver'): errs.append('no Deliver button on the shelf item')
    else: scroll_to(pg, '.slot-deliver'); shot(pg, 'deliver-shelf')
    # ---- Grimshaw projection ----
    pg.goto(U + '?boss=inspector'); pg.wait_for_timeout(400)
    need(pg, 'Bill at dawn so far', 'Grimshaw live projection'); shot(pg, 'inspector', full=True)
    # ---- Vex wanted lot ----
    pg.goto(U + '?boss=rival'); pg.wait_for_timeout(400)
    if ev(pg, "__pawn.G.phase") == 'brief': act(pg, '[data-act=open]')
    for _ in range(3):
        if ev(pg, "__pawn.G.rival && PAWN.E.rivalLot(__pawn.G) && PAWN.E.rivalLot(__pawn.G).wanted"): break
        if has(pg, '[data-act=rivalfold]'): act(pg, '[data-act=rivalfold]')
        if has(pg, '[data-act=lotnext]'): act(pg, '[data-act=lotnext]')
    if ev(pg, "!!(__pawn.G.rival && __pawn.G.rival.lots.some(l => l.wanted))"):
        if ev(pg, "!!PAWN.E.rivalLot(__pawn.G).wanted"): need(pg, 'Vex wants this one', 'wanted lot'); shot(pg, 'vex-wanted', full=True)
    else: errs.append('no Vex-wanted lot')
    # ---- the Landlord fight ----
    pg.goto(U + '?boss=landlord'); pg.wait_for_timeout(400)
    if ev(pg, "__pawn.G.phase") != 'finale': errs.append('?boss=landlord did not open the finale')
    need(pg, 'co-signer', 'landlord co-signers', 'body')
    if ev(pg, "document.body.innerText.includes('undefined')"): errs.append('"undefined" on the Landlord panel')
    while has(pg, '[data-act=fgive]:not(.sel)') and ev(pg, "__pawn.G.finale.demands.some(d => !d.item)"):
        before = ev(pg, "__pawn.G.finale.demands.filter(d => d.item).length"); act(pg, '[data-act=fgive]:not(.sel)')
        if ev(pg, "__pawn.G.finale.demands.filter(d => d.item).length") == before: break
    shot(pg, 'landlord-demands', full=True)
    pg.evaluate("__pawn.G.gold = 5000; __pawn.render()")
    act(pg, '[data-act=ftalk]')
    if ev(pg, "__pawn.G.finale.stage") != 'haggle': errs.append('no haggle after the talk')
    if has(pg, '[data-act=fcard]'): act(pg, '[data-act=fcard]')
    else: errs.append('no co-signer card to play')
    need(pg, 'Argue', 'argue button'); need(pg, '% to win', 'argue odds')
    shot(pg, 'landlord-fight', full=True)
    act(pg, '[data-act=fresp][data-how=argue]')
    for _ in range(6):
        if ev(pg, "__pawn.G.finale.stage") != 'haggle': break
        act(pg, '[data-act=fresp][data-how=concede]')
    notes.append('landlord log: ' + ' | '.join(ev(pg, "(__pawn.G.finale.log||[]).map(l => l.txt || l)")[-4:]))
    act(pg, '[data-act=fpay]')
    need(pg, 'Buy the shop', 'renew/buy choice'); shot(pg, 'landlord-renew', full=True)
    act(pg, '[data-act=frenew][data-how=buy]')
    if has(pg, '[data-act=afterrent]'): act(pg, '[data-act=afterrent]')
    end = ev(pg, "__pawn.G.campaign.ending"); notes.append('landlord ending: ' + str(end))
    if end not in ('deed', 'lease'): errs.append('bad landlord ending ' + str(end))
    shot(pg, 'landlord-end', full=True)
    # eviction: night 7/7
    pg.goto(U + '?boss=landlord'); pg.wait_for_timeout(400)
    pg.evaluate("__pawn.G.gold = 0; __pawn.G.inv = []; __pawn.render()")
    act(pg, '[data-act=ftalk]')
    for _ in range(6):
        if ev(pg, "__pawn.G.finale.stage") != 'haggle': break
        act(pg, '[data-act=fresp][data-how=concede]')
    act(pg, '[data-act=fpay]')
    if has(pg, '[data-act=afterrent]'): act(pg, '[data-act=afterrent]')
    if ev(pg, "__pawn.G.campaign.ending") != 'evicted': errs.append('broke but not evicted')
    need(pg, 'night 7/7', 'eviction night label')
    # ---- the Death duel ----
    pg.goto(U + '?boss=death'); pg.wait_for_timeout(400)
    need(pg, 'Hand back your curses', 'death curses'); need(pg, 'Cut the deck', 'cut button')
    if ev(pg, "document.body.innerText.includes('undefined')"): errs.append('"undefined" on the Death panel')
    n0 = ev(pg, "__pawn.G.inv.length")
    if has(pg, '[data-act=fgive]'):
        act(pg, '[data-act=fgive]')
        if ev(pg, "__pawn.G.inv.length") != n0 - 1: errs.append('returned curse still on the shelf')
    act(pg, 'button.dcard.mine:not([disabled])')
    shot(pg, 'death-duel', full=True)
    if not re.search(r'Cut the deck: draw 1–\d+.*\d+% to win', pg.inner_text('body')): errs.append('no cut odds shown')
    act(pg, '[data-act=fdeck]')
    for _ in range(6):
        if ev(pg, "__pawn.G.finale.stage") != 'duel': break
        act(pg, 'button.dcard.mine:not([disabled])')
    notes.append('duel: me %s him %s won %s' % tuple(ev(pg, "[__pawn.G.finale.me, __pawn.G.finale.him, __pawn.G.finale.won]")))
    shot(pg, 'death-result', full=True)
    act(pg, '[data-act=fpay]')
    if has(pg, '[data-act=afterrent]'): act(pg, '[data-act=afterrent]')
    if not any(t in pg.inner_text('body') for t in ['Taken by Death', 'You beat Death at cards']): errs.append('death ending missing')
    # ---- ?lease=w2 / w3 ----
    for w in (2, 3):
        pg.goto(U + f'?lease=w{w}'); pg.wait_for_timeout(400)
        g = ev(pg, "({w:__pawn.G.campaign.week, ph:__pawn.G.phase, n:__pawn.G.night})")
        if g != {'w': w, 'ph': 'brief', 'n': 1}: errs.append(f'?lease=w{w}: {g}')
        need(pg, f'W{w}/4', f'week chip w{w}')
    pg.goto(U + '?dev=1'); pg.wait_for_timeout(300); need(pg, 'Continue The Long Lease: Week 3', 'title continue after ?lease=w3 (test slot)')
    b.close()
finally:
    srv.kill()
print('NOTES'); [print(' -', n) for n in notes]
print('DIALOGS', dialogs)
print('ERRORS', errs)
