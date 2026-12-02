"""v1.1 focused UI tests + a couple of full runs, desktop and mobile."""
import json, subprocess, time, sys
from playwright.sync_api import sync_playwright
SHOTS = '/workspace/grok-game-shots/'
MOBILE = 'mobile' in sys.argv
PORT = '8771' if MOBILE else '8770'
srv = subprocess.Popen(['python3','-m','http.server',PORT],cwd='/workspace/grok-game',stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
time.sleep(0.8)
errs = []
prefix = 'v11-m-' if MOBILE else 'v11-'
G_JS = "(()=>{const G=__pawn.G; return G? JSON.parse(JSON.stringify(G)):null})()"

def shot(pg, name):
    pg.wait_for_timeout(350)
    pg.screenshot(path=SHOTS + prefix + name + '.png')

def setprice(pg, v):
    pg.evaluate("""v => { const n=document.getElementById('priceNum'), r=document.getElementById('priceRange'); if(n) n.value=v; if(r) r.value=v; if(window.__pawn) __pawn.ui.price=v; }""", int(v))

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    vw = 390 if MOBILE else 1100
    vh = 844 if MOBILE else 800
    ctx = b.new_context(viewport={'width':vw,'height':vh}, is_mobile=MOBILE, has_touch=MOBILE, device_scale_factor=2 if MOBILE else 1)
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: errs.append('PAGEERR '+str(e)))
    pg.on('console', lambda m: errs.append('CONSOLE '+m.text) if m.type=='error' else None)
    pg.goto(f'http://localhost:{PORT}/index.html')
    shot(pg, 'title')
    # version visible
    ver = pg.inner_text('.ver')
    print('version', ver)
    assert ver.startswith('v1.'), ver

    # BUG 1: Got it must close the modal
    pg.click('[data-act=how]')
    pg.wait_for_timeout(200)
    assert pg.query_selector('.modal'), 'how modal did not open'
    shot(pg, 'how')
    pg.click('button[data-act=closemodal]')  # Got it
    pg.wait_for_timeout(200)
    assert not pg.query_selector('.modal'), 'Got it did not close How to play'
    print('Got it works')

    # What's new
    pg.click('[data-act=news]')
    pg.wait_for_timeout(200)
    assert pg.query_selector('.modal'), 'news modal missing'
    shot(pg, 'news')
    pg.click('button[data-act=closemodal]')
    assert not pg.query_selector('.modal'), 'Nice did not close news'

    # Start a seeded run
    pg.click('[data-act=setup]')
    pg.fill('#seed', 'v11soccie')
    pg.click('[data-act=start]')
    shot(pg, 'brief')
    brief = pg.inner_text('.stage')
    print('brief snippet:', brief[:400].replace('\n',' | '))
    pg.click('[data-act=open]')

    # overflow check
    overflow = pg.evaluate("() => ({sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, aw: document.getElementById('app').scrollWidth})")
    print('overflow', overflow)
    if overflow['sw'] > overflow['cw'] + 2:
        errs.append('H-OVERFLOW body %s > %s' % (overflow['sw'], overflow['cw']))
    if overflow['aw'] > overflow['cw'] + 8:
        errs.append('H-OVERFLOW app %s > %s' % (overflow['aw'], overflow['cw']))

    # Buy: appraise, read them consistency, graded reaction, frosty items, sticky bar
    read_checked = 0
    grade_shot = False
    for n in range(8):
        G = pg.evaluate(G_JS)
        if not G or G['phase'] != 'buy':
            break
        c = G['cur']
        if c['done']:
            pg.click('[data-act=next]'); continue
        it = c['sel']['item']
        if G['focus'] > 0 and not it['appraised']:
            pg.click('[data-act=tool][data-id=appraise]')
            shot(pg, 'buy-appraised'); continue
        if G['focus'] > 0 and not c['sel']['read']:
            pg.click('[data-act=tool][data-id=read]')
            G = pg.evaluate(G_JS)
            sel = G['cur']['sel']
            shown = pg.inner_text('#sellercard')
            assert f"{sel['reserve']}g" in shown, 'Read Them did not show exact reserve %s in: %s' % (sel['reserve'], shown)
            # offer exactly reserve — must deal if we can afford it
            if G['gold'] >= sel['reserve'] and len(G['inv']) < 6:
                setprice(pg, sel['reserve'])
                pg.click('[data-act=offerbuy]', force=True)
                G2 = pg.evaluate(G_JS)
                assert G2['cur']['outcome'] == 'bought', 'exact reserve offer failed: %s (reserve %s ask %s)' % (G2['cur'], sel['reserve'], G['cur']['ask'])
                read_checked += 1
                shot(pg, 'buy-deal')
                pg.click('[data-act=next]')
                continue
        # try a lowball to get a graded reaction
        if not grade_shot:
            setprice(pg, max(1, int(c['ask'] * 0.35)))
            pg.click('[data-act=offerbuy]', force=True)
            G2 = pg.evaluate(G_JS)
            msg = G2['cur']['msg']
            print('lowball msg:', msg)
            if any(s in msg for s in ('Not even close', 'Getting warmer', 'So close')):
                shot(pg, 'buy-grade')
                grade_shot = True
            if not G2['cur']['done']:
                pg.click('[data-act=dismiss]', force=True)
            else:
                pg.click('[data-act=next]')
            continue
        pg.click('[data-act=dismiss]', force=True)
        G2 = pg.evaluate(G_JS)
        if G2['cur']['done']:
            pg.click('[data-act=next]')

    print('read-them deals checked', read_checked)

    # skip through to sell if needed
    steps = 0
    while steps < 80:
        steps += 1
        G = pg.evaluate(G_JS)
        if not G: break
        ph = G['phase']
        shown = pg.evaluate('__pawn.ui.rentShown')
        if shown and G.get('rentInfo'):
            shot(pg, 'rent')
            break
        if ph in ('win','over'):
            shot(pg, 'end'); break
        if ph == 'brief':
            pg.click('[data-act=open]'); continue
        if ph == 'buy':
            if G['cur']['done']:
                pg.click('[data-act=next]'); continue
            pg.click('[data-act=dismiss]', force=True)
            if pg.evaluate(G_JS)['cur']['done']:
                pg.click('[data-act=next]')
            continue
        if ph == 'sell':
            c = G['cur']
            if c['done']:
                pg.click('[data-act=next]'); continue
            okids = pg.evaluate("()=>{const G=__pawn.G; return G.inv.filter(it=>!PAWN.E.sellBlock(G,G.cur.b,it)).map(it=>it.id)}")
            if okids:
                it = [x for x in G['inv'] if x['id'] == okids[0]][0]
                pg.click(f'[data-act=selitem][data-id="{it["id"]}"]')
                shot(pg, 'sell-select')
                # prefill should exist
                pref = pg.evaluate("() => +document.getElementById('priceNum').value")
                print('prefill', pref, 'item est', it['est'], 'paid', it['paid'], 'buyer', c['b']['type'])
                # try offer prefill; if close, accept must be visible
                pg.click('[data-act=offersell]', force=True)
                G2 = pg.evaluate(G_JS)
                if G2['cur'].get('counter'):
                    acc = pg.query_selector('[data-act=acceptcounter]')
                    assert acc and acc.is_enabled(), 'Accept counter button missing or disabled'
                    shot(pg, 'sell-counter')
                    pg.click('[data-act=acceptcounter]', force=True)
                elif not G2['cur']['done']:
                    pg.click('[data-act=skipbuyer]', force=True)
            else:
                pg.click('[data-act=skipbuyer]', force=True)
            continue
        if ph == 'midnight':
            m = G['mid']
            shot(pg, 'midnight')
            text = pg.inner_text('.stage')
            for label in ('spent', 'earned', 'profit on sold', 'rent at dawn'):
                if label not in text.lower():
                    errs.append('ledger missing ' + label)
            if m['event'] and not m['resolved']:
                # dawn should be disabled with an explanation
                dawn = pg.query_selector('[data-act=dawn]')
                assert dawn.get_attribute('disabled') is not None, 'dawn should be disabled'
                why = pg.inner_text('.dawn-why') if pg.query_selector('.dawn-why') else ''
                print('dawn why:', why)
                assert why, 'no dawn explanation'
                shot(pg, 'dawn-locked')
                pg.click('[data-act=event]', force=True)
            pg.click('[data-act=dawn]', force=True)
            continue
        if ph == 'perk':
            shot(pg, 'perk')
            break
        if ph == 'rent' or shown:
            break
        break

    # end-screen check: start a finished? skip if not
    # measure sticky hud
    hud = pg.evaluate("""() => {
      const h = document.querySelector('.hud');
      if (!h) return null;
      const s = getComputedStyle(h);
      return {pos:s.position, top:s.top, z:s.zIndex};
    }""")
    print('hud', hud)
    bar = pg.evaluate("""() => {
      const h = document.querySelector('.haggle-bar');
      if (!h) return null;
      const s = getComputedStyle(h);
      return {pos:s.position, bottom:s.bottom};
    }""")
    print('haggle-bar', bar)
    if MOBILE and bar and bar['pos'] != 'fixed':
        # only required during buy/sell with controls
        print('note: haggle bar not fixed in this phase')

    b.close()
srv.kill()
print('ERRORS', errs)
if errs:
    sys.exit(1)
