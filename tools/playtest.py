"""Headless UI playtest: plays full runs by clicking real buttons. python tools/playtest.py [runs] [mobile]"""
import sys, json, subprocess, time, random
from playwright.sync_api import sync_playwright
RUNS = int(sys.argv[1]) if len(sys.argv) > 1 else 4
MOBILE = 'mobile' in sys.argv
SHOTS = '/workspace/grok-game-shots/'
srv = subprocess.Popen(['python3','-m','http.server','8766'],cwd='/workspace/grok-game',stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
time.sleep(1)
errs = []; taken = set(); summary = []
G_JS = "(()=>{const G=__pawn.G; return G? JSON.parse(JSON.stringify(G)):null})()"
def shot(pg, name):
    if name in taken: return
    taken.add(name); pg.wait_for_timeout(450); pg.screenshot(path=SHOTS + ('m-' if MOBILE else '') + name + '.png')
def setprice(pg, v):
    pg.fill('#priceNum', str(int(v)))
def mid(it): return (it['est'][0]+it['est'][1])/2
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width':390,'height':844} if MOBILE else {'width':1100,'height':800}, is_mobile=MOBILE, has_touch=MOBILE, device_scale_factor=2 if MOBILE else 1)
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: errs.append('PAGEERR '+str(e)))
    pg.on('console', lambda m: errs.append('CONSOLE '+m.text) if m.type=='error' else None)
    pg.goto('http://localhost:8766/index.html')
    if 'rich' in sys.argv:
        pg.evaluate("(()=>{const s=JSON.parse(localStorage.getItem('midnightpawn.save.v1')||'{}');s.ink=900;s.maxAsc=3;localStorage.setItem('midnightpawn.save.v1',JSON.stringify(s))})()")
        pg.reload(); pg.click('[data-act=back]')
        for _ in range(30):
            el = pg.query_selector('[data-act=buymeta]:not([disabled]), [data-act=buychar]:not([disabled])')
            if not el: break
            el.click()
        pg.wait_for_timeout(300); pg.screenshot(path=SHOTS+'backroom-rich.png'); pg.click('[data-act=title]')
    chars = ['quill','gus','odile','dottie']
    for run in range(RUNS):
        pg.click('[data-act=setup]')
        if 'rich' in sys.argv:
            pg.click('[data-id=%s]' % chars[run%4])
            if run>=4: pg.click('[data-act=asc][data-d="1"]')
        pg.fill('#seed', f'pt{run}'); pg.click('[data-act=start]')
        steps = 0
        while steps < 600:
            steps += 1
            G = pg.evaluate(G_JS)
            ph = G['phase']; shown = pg.evaluate("__pawn.ui.rentShown")
            if shown and G.get('rentInfo'):
                shot(pg, 'rent' if G['rentInfo']['ok'] else 'rent-fail')
                pg.click('[data-act=afterrent]'); continue
            if ph in ('win','over'):
                shot(pg, 'end-' + ph); break
            if ph == 'brief': shot(pg, 'brief'); pg.click('[data-act=open]'); continue
            if ph == 'buy':
                c = G['cur']
                if c['done']:
                    pg.click('[data-act=next]'); continue
                it = c['sel']['item']; occ = any(x['type']=='occultist' for x in G['buyers'])
                wanted = any((x['want']==it['cat']) or x['type']=='fence' or not x['want'] for x in G['buyers'])
                if wanted and G['focus']>0 and not it['appraised']:
                    pg.click('[data-act=tool][data-id=appraise]'); shot(pg,'buy-appraised'); continue
                if wanted and G['focus']>0 and not it['seanced'] and it['tells'] and not occ:
                    pg.click('[data-act=tool][data-id=seance]'); continue
                real = it['appraised'] and it['real'] or (not it['appraised'] and True)
                if it['appraised'] and not it['real']: real = any(x['type']=='tourist' for x in G['buyers']) and c['ask']<0
                val = (it['base'] if it['real'] else it['base']*0.15) if it['appraised'] else mid(it)
                cursed_ok = (not it['cursed']) or occ
                target = val*1.15*0.75 if wanted else 0
                if real and cursed_ok and target > 5 and len(G['inv'])<6+2*('shelf' in G['perks']) and target < G['gold']:
                    price = min(target, max(5, c['ask']*0.55)) if c['patience']==c['sel']['patience'] else min(target, c['ask']*0.85)
                    setprice(pg, price); pg.click('[data-act=offerbuy]')
                    G2 = pg.evaluate(G_JS)
                    if 'Hmm' in G2['cur']['msg']: shot(pg,'buy-close')
                    if not G2['cur']['done']:
                        if G2['cur']['ask'] <= target*1.05: pg.click('[data-act=payask]')
                        else: setprice(pg, min(target, G2['cur']['ask']*0.9)); pg.click('[data-act=offerbuy]')
                    G3 = pg.evaluate(G_JS)
                    if not G3['cur']['done']: pg.click('[data-act=dismiss]')
                else:
                    pg.click('[data-act=dismiss]')
                continue
            if ph == 'sell':
                c = G['cur']
                if c['done']:
                    shot(pg, 'sell-sold' if c['outcome']=='sold' else 'sell-other'); pg.click('[data-act=next]'); continue
                b_ = c['b']
                best=None;bv=0
                for it in G['inv']:
                    m = pg.evaluate("([i])=>{const G=__pawn.G;const it=G.inv.find(x=>x.id==i);return PAWN.E.maxPay(G,G.cur.b,it)}", [it['id']])
                    if m>0 and (it['real'] or b_['type'] in ('tourist','fence','occultist')) and m>bv: bv=m;best=it
                if not best:
                    pg.click('[data-act=skipbuyer]'); continue
                pg.click(f'[data-act=selitem][data-id="{best["id"]}"]'); shot(pg,'sell-select')
                est = mid(best)*(1.7 if b_['type']=='occultist' else 1.15)
                if random.random()<0.5: est = bv*1.08   # sometimes a perfect read
                setprice(pg, est); pg.click('[data-act=offersell]')
                G2 = pg.evaluate(G_JS)
                if not G2['cur']['done'] and G2['cur']['counter']:
                    shot(pg,'sell-counter'); pg.click('[data-act=acceptcounter]')
                elif not G2['cur']['done']:
                    setprice(pg, est*0.8); pg.click('[data-act=offersell]')
                    G3 = pg.evaluate(G_JS)
                    if not G3['cur']['done'] and G3['cur']['counter']: pg.click('[data-act=acceptcounter]')
                G4 = pg.evaluate(G_JS)
                if not G4['cur']['done']: pg.click('[data-act=skipbuyer]')
                continue
            if ph == 'midnight':
                m = G['mid']
                if m['event'] and not m['resolved']:
                    shot(pg, 'midnight-event')
                    pg.click('[data-act=event]')
                else: shot(pg,'midnight')
                pg.click('[data-act=dawn]'); continue
            if ph == 'perk':
                shot(pg, 'perk'); pg.click('[data-act=perk] >> nth=%d' % random.randint(0,2)); continue
            errs.append('stuck in phase '+ph); break
        G = pg.evaluate(G_JS)
        r = G['result'] or {}
        summary.append((run, G['charId'], G['phase'], G['nightsDone'], r.get('score'), r.get('ink'), G['bought'], G['sold'], G['totalProfit']))
        print('run', summary[-1], flush=True)
        # also exercise reload mid-state
        pg.click('[data-act=title]') if pg.query_selector('[data-act=title]') else None
    pg.reload(); shot(pg,'title-after'); 
    sv = pg.evaluate("__pawn.save()"); print('save', json.dumps(sv))
    pg.click('[data-act=back]'); shot(pg,'backroom')
    b.close()
srv.kill()
print('ERRORS', errs)
