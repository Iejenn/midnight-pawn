"""v1.2 UI playtest: full runs incl. Collector boss + fire sale + regulars + bestiary. python tools/playtest_v12.py [runs] [mobile]"""
import sys, json, subprocess, time, random
from playwright.sync_api import sync_playwright
RUNS = int(sys.argv[1]) if len(sys.argv) > 1 and sys.argv[1].isdigit() else 3
MOBILE = 'mobile' in sys.argv
SHOTS = '/workspace/grok-game-shots/'
PRE = 'v12-m-' if MOBILE else 'v12-'
PORT = '8798' if MOBILE else '8797'
srv = subprocess.Popen(['python3','-m','http.server',PORT],cwd='/workspace/grok-game',stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
time.sleep(0.8)
errs, taken, summary = [], set(), []
GJ = "(()=>{const G=__pawn.G; return G? JSON.parse(JSON.stringify(G)):null})()"
def shot(pg, name, force=False):
    if name in taken and not force: return
    taken.add(name); pg.wait_for_timeout(380); pg.screenshot(path=SHOTS + PRE + name + '.png')
    ov = pg.evaluate('document.documentElement.scrollWidth - document.documentElement.clientWidth')
    if ov > 1: errs.append(f'H-OVERFLOW {ov}px at {name}')
def setprice(pg, v):
    pg.evaluate("v => { const n=document.getElementById('priceNum'), r=document.getElementById('priceRange'); if(n){n.value=v; n.dispatchEvent(new Event('input',{bubbles:true}));} }", int(v))
def click(pg, sel):
    pg.click(sel, force=True)
def mid(it): return (it['est'][0]+it['est'][1])/2
def overlap_check(pg, where):
    # bottom bar must not cover the last shelf element once scrolled to bottom
    r = pg.evaluate("""() => {
      const bar=document.querySelector('.haggle-bar'); const sh=document.querySelector('.shelf');
      if(!bar||!sh) return null;
      window.scrollTo(0, document.body.scrollHeight); 
      const b=bar.getBoundingClientRect(), s=sh.getBoundingClientRect();
      const fixed=getComputedStyle(bar).position==='fixed';
      return {fixed, barTop:b.top, shelfBottom:s.bottom};
    }""")
    if r and r['fixed'] and r['shelfBottom'] > r['barTop'] + 2:
        errs.append(f'BAR COVERS SHELF at {where}: {r}')
    pg.evaluate("window.scrollTo(0,0)")
def badge_check(pg, where):
    bad = pg.evaluate("""() => { const out=[]; document.querySelectorAll('.slot').forEach(s=>{const nm=s.querySelector('.nm'), mk=s.querySelector('.mks'); if(nm&&mk){const a=nm.getBoundingClientRect(), b=mk.getBoundingClientRect(); if(b.top < a.bottom-1 && b.left < a.right && b.right > a.left) out.push(nm.textContent);} }); return out; }""")
    if bad: errs.append(f'BADGE OVERLAP at {where}: {bad}')

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width':390,'height':985} if MOBILE else {'width':1100,'height':820}, is_mobile=MOBILE, has_touch=MOBILE, device_scale_factor=2 if MOBILE else 1)
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: errs.append('PAGEERR '+str(e)))
    pg.on('console', lambda m: errs.append('CONSOLE '+m.text) if m.type=='error' else None)
    pg.goto(f'http://localhost:{PORT}/index.html')
    pg.evaluate("localStorage.clear()"); pg.reload()
    for run in range(RUNS):
        click(pg, '[data-act=setup]'); pg.fill('#seed', f'v12run{run}'); click(pg, '[data-act=start]')
        steps = 0
        while steps < 900:
            steps += 1
            G = pg.evaluate(GJ); ph = G['phase']; shown = pg.evaluate("__pawn.ui.rentShown")
            if shown and G.get('rentInfo'):
                if G['rentInfo'].get('boss'): shot(pg, 'boss-result')
                click(pg, '[data-act=afterrent]'); continue
            if ph in ('win','over'): shot(pg, 'end-'+ph); break
            if ph == 'brief':
                if any(x.get('regId') for x in G['buyers']): shot(pg, 'brief-regular')
                click(pg, '[data-act=open]'); continue
            if ph == 'buy':
                c = G['cur']
                if c['done']: click(pg, '[data-act=next]'); continue
                sel = c['sel']; it = sel['item']
                if sel.get('regId'): shot(pg, 'buy-regular')
                if pg.query_selector('.tag.gold') and 'known tell' in pg.inner_text('#sellercard'): shot(pg, 'buy-knowntell')
                wanted = any(x['want']==it['cat'] or x['type']=='fence' or not x['want'] for x in G['buyers'])
                if G['focus']>0 and not sel['read'] and wanted: click(pg, '[data-act=tool][data-id=read]'); continue
                if G['focus']>0 and not it['appraised'] and wanted: click(pg, '[data-act=tool][data-id=appraise]'); continue
                if it['appraised'] and not it['real']: click(pg, '[data-act=dismiss]'); continue
                if not wanted or len(G['inv']) >= 6:
                    click(pg, '[data-act=dismiss]'); continue
                val = it['base'] if it['appraised'] else mid(it)
                target = min(G['gold'], val*0.9)
                R = sel['reserve'] if sel['read'] else None
                first = R if R else max(1, c['ask']*0.5)
                if first > target: click(pg, '[data-act=dismiss]'); continue
                setprice(pg, first); click(pg, '[data-act=offerbuy]')
                G2 = pg.evaluate(GJ); c2 = G2['cur']
                if not c2['done'] and c2.get('grade') == 'warm':
                    shot(pg, 'buy-counter')
                    if c2['ask'] <= target: click(pg, '[data-act=payask]')
                if not pg.evaluate(GJ)['cur']['done']:
                    setprice(pg, min(target, c2['ask'])); click(pg, '[data-act=offerbuy]')
                if not pg.evaluate(GJ)['cur']['done']: click(pg, '[data-act=dismiss]')
                continue
            if ph == 'sell':
                c = G['cur']
                if c['done']: click(pg, '[data-act=next]'); continue
                if c['b'].get('regId'): shot(pg, 'sell-regular')
                best=None; bv=0
                for it in G['inv']:
                    m = pg.evaluate("([i])=>{const G=__pawn.G;const it=G.inv.find(x=>x.id==i);return PAWN.E.maxPay(G,G.cur.b,it)}", [it['id']])
                    if m>0 and (it['real'] or c['b']['type'] in ('tourist','fence','occultist')) and m>bv: bv=m; best=it
                if not best: click(pg, '[data-act=skipbuyer]'); continue
                click(pg, f'[data-act=selitem][data-id="{best["id"]}"]')
                if MOBILE: overlap_check(pg, 'sell'); badge_check(pg, 'sell')
                shot(pg, 'sell-shelf')
                setprice(pg, bv*1.08); click(pg, '[data-act=offersell]')
                G2 = pg.evaluate(GJ)
                if not G2['cur']['done'] and G2['cur'].get('counter'): click(pg, '[data-act=acceptcounter]')
                elif not G2['cur']['done']: setprice(pg, bv*0.95); click(pg, '[data-act=offersell]')
                if not pg.evaluate(GJ)['cur']['done']: click(pg, '[data-act=skipbuyer]')
                continue
            if ph == 'midnight':
                m = G['mid']
                if m['event'] and not m['resolved']:
                    # take the whisper deal once to verify marking
                    if m['event']['id'] == 'whisper' and G['inv']:
                        click(pg, '[data-act=event][data-id=take]'); shot(pg, 'whisper-marked')
                        if not pg.query_selector('.slot.whispered'): errs.append('whispered item not marked on shelf')
                    else: click(pg, '[data-act=event]')
                # on night 3 of run 0 force a fire sale to exercise the picker
                if run == 0 and G['night'] < 7 and 'firesale' not in taken:
                    pg.evaluate("()=>{const G=__pawn.G; if(!G.inv.length) return; const pot=G.inv.reduce((a,it)=>a+PAWN.E.fireValue(it),0); G.gold = Math.max(0, PAWN.E.rentFor(G, G.night) - Math.min(pot, 12));}")
                click(pg, "[data-act=dawn]")
                continue
            if ph == 'firesale':
                shot(pg, 'firesale')
                if MOBILE: badge_check(pg, 'firesale')
                cheapest = sorted(G['inv'], key=lambda it: it['base'] if it['real'] else it['base']*0.15)[0]
                click(pg, f'[data-act=fire][data-id="{cheapest["id"]}"]'); continue
            if ph == 'boss':
                B = G['boss']
                shot(pg, 'boss')
                if MOBILE: overlap_check(pg, 'boss')
                if B.get('grade') == 'warm' and G['gold'] >= B['ask']:
                    click(pg, '[data-act=bossaccept]'); continue
                # put real items on the table if gold is short
                tbl = pg.evaluate("__pawn.ui.table.length")
                if G['gold'] < B['claimed']*0.8 and tbl == 0:
                    for it in G['inv']:
                        if it['real']: click(pg, f'[data-act=table][data-id="{it["id"]}"]')
                    shot(pg, 'boss-table')
                offers = pg.evaluate("__pawn.G.boss.max - __pawn.G.boss.patience")
                frac = [0.62, 0.72, 0.82, 0.95][min(3, offers)]
                setprice(pg, min(G['gold'], B['claimed']*frac)); click(pg, '[data-act=bossoffer]'); continue
            if ph == 'perk': click(pg, '[data-act=perk] >> nth=0'); continue
            errs.append('stuck in '+ph); break
        G = pg.evaluate(GJ); r = G['result'] or {}
        summary.append((run, G['phase'], G['nightsDone'], r.get('score'), r.get('walked'), r.get('bossBonus'), G['bought'], G['sold']))
        print('run', summary[-1], flush=True)
        click(pg, '[data-act=title]')
    # title continue label / codex
    sv = pg.evaluate("__pawn.save()")
    print('regulars', json.dumps(sv.get('regulars'))[:400])
    print('codex types', {k: len(v['demeanors']) for k, v in (sv.get('codex',{}).get('types',{}) or {}).items()}, 'ink', sv['ink'])
    shot(pg, 'title')
    click(pg, '[data-act=codex]'); shot(pg, 'codex')
    click(pg, '[data-act=title]')
    # Continue label check
    click(pg, '[data-act=setup]'); pg.fill('#seed','contlabel'); click(pg,'[data-act=start]'); click(pg,'[data-act=open]')
    click(pg, '[data-act=menu]'); click(pg, '[data-act=title]')
    lbl = pg.inner_text('[data-act=continue]'); print('continue label:', lbl)
    if 'Ms. Quill' not in lbl or 'Night 1' not in lbl: errs.append('continue label: ' + lbl)
    shot(pg, 'title-continue')
    b.close()
srv.kill()
print('ERRORS', errs)
sys.exit(1 if errs else 0)
