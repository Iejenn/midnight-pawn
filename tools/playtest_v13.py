"""v1.3 UI playtest. python tools/playtest_v13.py [runs] [mobile]
Run 0: forced whisper + forced fire sale (player picks the CHEAPEST item) + hold/collect + free peek.
Run 1: Forger's Fog modifier, normal Collector haggle (multi-round).
Run 2: sells soul to the Collector (must count as a loss and unlock Soulless)."""
import sys, json, subprocess, time
from playwright.sync_api import sync_playwright
RUNS = int(sys.argv[1]) if len(sys.argv) > 1 and sys.argv[1].isdigit() else 3
MOBILE = 'mobile' in sys.argv
SHOTS = '/workspace/grok-game-shots/'
PRE = 'v13-m-' if MOBILE else 'v13-'
PORT = '8796' if MOBILE else '8795'
srv = subprocess.Popen(['python3','-m','http.server',PORT],cwd='/workspace/grok-game',stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
time.sleep(0.8)
errs, taken, notes = [], set(), []
GJ = "(()=>{const G=__pawn.G; return G? JSON.parse(JSON.stringify(G)):null})()"
def shot(pg, name, force=False):
    if name in taken and not force: return
    taken.add(name); pg.wait_for_timeout(350); pg.screenshot(path=SHOTS + PRE + name + '.png')
    ov = pg.evaluate('document.documentElement.scrollWidth - document.documentElement.clientWidth')
    if ov > 1: errs.append(f'H-OVERFLOW {ov}px at {name}')
def setprice(pg, v):
    pg.evaluate("v => { const n=document.getElementById('priceNum'); if(n){n.value=v; n.dispatchEvent(new Event('input',{bubbles:true}));} }", int(v))
def click(pg, sel): pg.click(sel, force=True)
def rerender(pg): click(pg, '[data-act=menu]'); click(pg, '[data-act=closemodal]')
def mid(it): return (it['est'][0]+it['est'][1])/2
def mobile_checks(pg, where):
    if not MOBILE: return
    r = pg.evaluate("""() => { const bar=document.querySelector('.haggle-bar'); const sh=document.querySelector('.shelf'); if(!bar||!sh) return null;
      window.scrollTo(0, document.body.scrollHeight); const b=bar.getBoundingClientRect(), s=sh.getBoundingClientRect();
      return {fixed: getComputedStyle(bar).position==='fixed', barTop:b.top, shelfBottom:s.bottom}; }""")
    if r and r['fixed'] and r['shelfBottom'] > r['barTop'] + 2: errs.append(f'BAR COVERS SHELF at {where}: {r}')
    pg.evaluate("window.scrollTo(0,0)")
    bad = pg.evaluate("""() => { const out=[]; document.querySelectorAll('.slot').forEach(s=>{const nm=s.querySelector('.nm'), mk=s.querySelector('.mks'); if(nm&&mk){const a=nm.getBoundingClientRect(), b=mk.getBoundingClientRect(); if(b.top < a.bottom-1 && b.left < a.right && b.right > a.left) out.push(nm.textContent);} }); return out; }""")
    if bad: errs.append(f'BADGE OVERLAP at {where}: {bad}')

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width':390,'height':985} if MOBILE else {'width':1100,'height':820}, is_mobile=MOBILE, has_touch=MOBILE, device_scale_factor=2 if MOBILE else 1)
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: errs.append('PAGEERR '+str(e)))
    pg.on('console', lambda m: errs.append('CONSOLE '+m.text) if m.type=='error' else None)
    pg.on('dialog', lambda d: d.accept())
    pg.goto(f'http://localhost:{PORT}/index.html')
    pg.evaluate("localStorage.clear()"); pg.reload()
    for run in range(RUNS):
        click(pg, '[data-act=setup]')
        if run == 1:
            click(pg, '[data-act=mod][data-id=fog]'); shot(pg, 'setup-mods')
        if run == 2 and pg.query_selector('[data-act=mod][data-id=fog].on'): click(pg, '[data-act=mod][data-id=fog]')
        pg.fill('#seed', f'v13run{run}'); click(pg, '[data-act=start]')
        if run == 1 and pg.evaluate("__pawn.G.mods.join()") != 'fog': errs.append('fog modifier not applied')
        did = {'hold': False, 'whisper': False, 'fire': False, 'unwanted': False, 'upg': False}
        steps = 0
        while steps < 1200:
            steps += 1
            G = pg.evaluate(GJ); ph = G['phase']; shown = pg.evaluate("__pawn.ui.rentShown")
            if shown and G.get('rentInfo'):
                if G['rentInfo'].get('boss'): shot(pg, 'boss-result' if run != 2 else 'soul-result')
                click(pg, '[data-act=afterrent]'); continue
            if ph in ('win','over'): shot(pg, 'end-' + ('soul' if run == 2 else ph)); break
            if ph == 'brief':
                if G['night'] == 6: shot(pg, 'brief-n6-foreshadow')
                if [q for q in G['quests'] if q['state']=='open']: shot(pg, 'brief-quest')
                if pg.query_selector('[data-act=deliver]'):
                    click(pg, '[data-act=deliver] >> nth=0'); notes.append('delivered request night %d' % G['night']); shot(pg, 'quest-delivered'); continue
                if not did['upg'] and G['night'] >= 2 and G['gold'] > 160:
                    pg.evaluate("document.querySelector('details.upgrades').open = true")
                    shot(pg, 'upgrades')
                    click(pg, '[data-act=upgrade][data-id=lamp]'); did['upg'] = True
                    if not pg.evaluate("__pawn.G.ups.lamp"): errs.append('lamp not bought')
                click(pg, '[data-act=open]'); continue
            if ph == 'buy':
                c = G['cur']
                if c['done']: click(pg, '[data-act=next]'); continue
                sel = c['sel']; it = sel['item']
                if G['night'] == 7 and G['sIdx'] == 0: shot(pg, 'dusk-n7-shadow')
                if sel.get('regId'): shot(pg, 'buy-regular')
                if run == 0 and pg.query_selector('[data-act=peek]'):
                    shot(pg, 'peek-before'); click(pg, '[data-act=peek]'); shot(pg, 'peek-after'); continue
                if run == 0 and not did['hold'] and len(G['inv']) < 5:
                    real = G['gold']
                    pg.evaluate("()=>{const G=__pawn.G; G.gold=Math.max(PAWN.E.holdDeposit(G), Math.floor(G.cur.ask*0.5));}"); rerender(pg)
                    if pg.query_selector('[data-act=hold]'):
                        shot(pg, 'hold-offer'); before = pg.evaluate("__pawn.G.gold"); click(pg, '[data-act=hold]'); did['hold'] = True
                        dep = before - pg.evaluate("__pawn.G.gold")
                        pg.evaluate("v=>{__pawn.G.gold = v;}", max(real - dep, 0) + 80)
                        continue
                    pg.evaluate("v=>{__pawn.G.gold=v;}", real); rerender(pg)
                wanted = any(x['want']==it['cat'] or x['type']=='fence' or not x['want'] for x in G['buyers']) or any(q['state']=='open' and q.get('cat')==it['cat'] for q in G['quests'])
                if G['focus']>0 and not it['appraised'] and wanted: click(pg, '[data-act=tool][data-id=appraise]'); continue
                if it['appraised'] and not it['real']: click(pg, '[data-act=dismiss]'); continue
                if not wanted or len(G['inv']) >= 6: click(pg, '[data-act=dismiss]'); continue
                val = it['base'] if it['appraised'] else mid(it)
                target = min(G['gold'], val*0.9)
                first = max(1, c['ask']*0.5)
                if first > target: click(pg, '[data-act=dismiss]'); continue
                setprice(pg, first); click(pg, '[data-act=offerbuy]')
                G2 = pg.evaluate(GJ); c2 = G2['cur']
                if not c2['done'] and c2.get('grade') in ('warm','tepid'):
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
                blocked = pg.evaluate("()=>{const G=__pawn.G; return G.inv.filter(it=>PAWN.E.sellBlock(G,G.cur.b,it)).map(it=>it.id)}")
                if blocked and not did['unwanted']:
                    click(pg, f'[data-act=selitem][data-id="{blocked[0]}"]'); shot(pg, 'sell-unwanted'); mobile_checks(pg, 'unwanted')
                    if not pg.query_selector('[data-act=offersell][disabled]'): errs.append('offer not disabled for unwanted item')
                    if not pg.query_selector('.unwanted-why'): errs.append('no unwanted reason shown')
                    did['unwanted'] = True
                best=None; bv=0
                for it in G['inv']:
                    m = pg.evaluate("([i])=>{const G=__pawn.G;const it=G.inv.find(x=>x.id==i);return PAWN.E.maxPay(G,G.cur.b,it)}", [it['id']])
                    if m>0 and (it['real'] or c['b']['type'] in ('tourist','fence','occultist')) and m>bv and it['id'] not in blocked: bv=m; best=it
                if not best: click(pg, '[data-act=skipbuyer]'); continue
                click(pg, f'[data-act=selitem][data-id="{best["id"]}"]')
                mobile_checks(pg, 'sell'); shot(pg, 'sell-shelf')
                setprice(pg, bv*1.08); click(pg, '[data-act=offersell]')
                G2 = pg.evaluate(GJ)
                if not G2['cur']['done'] and G2['cur'].get('counter'): click(pg, '[data-act=acceptcounter]')
                elif not G2['cur']['done']: setprice(pg, bv*0.95); click(pg, '[data-act=offersell]')
                if not pg.evaluate(GJ)['cur']['done']: click(pg, '[data-act=skipbuyer]')
                continue
            if ph == 'midnight':
                m = G['mid']
                if G.get('hold'):
                    shot(pg, 'hold-card'); n0 = len(G['inv'])
                    if pg.query_selector('[data-act=collect]:not([disabled])'):
                        click(pg, '[data-act=collect]'); notes.append('collected held item')
                        if len(pg.evaluate(GJ)['inv']) != n0 + 1: errs.append('collect did not add item')
                    else: click(pg, '[data-act=forfeit]'); notes.append('forfeited hold')
                    continue
                if run == 0 and not did['whisper'] and G['inv']:
                    pg.evaluate("""()=>{const G=__pawn.G; G.mid.event={id:'whisper',title:'The Shop Whispers',icon:'🗣️',text:'A voice from the shelves offers gold.',gold:70,choices:[{id:'take',label:'Take the gold (+70g, a random item becomes cursed)'},{id:'refuse',label:'Refuse (nothing happens)'}]}; G.mid.resolved=false;}""")
                    rerender(pg); did['whisper'] = True
                    click(pg, '[data-act=event][data-id=take]'); shot(pg, 'whisper-marked'); mobile_checks(pg, 'whisper')
                    if not pg.query_selector('.slot.whispered'): errs.append('whispered item not marked on shelf')
                    if 'whispers' not in pg.inner_text('.shelf'): errs.append('whisper tag text missing')
                    continue
                if m['event'] and not m['resolved']:
                    shot(pg, 'event-' + m['event']['id'])
                    click(pg, '[data-act=event] >> nth=0'); continue
                if pg.query_selector('[data-act=deliver]'): click(pg, '[data-act=deliver] >> nth=0'); notes.append('delivered at midnight'); continue
                if run == 0 and not did['fire'] and G['night'] < 7 and len(G['inv']) >= 2:
                    pg.evaluate("()=>{const G=__pawn.G; G.gold = Math.max(0, PAWN.E.rentFor(G, G.night) - 4);}")
                    did['fire'] = True
                click(pg, '[data-act=dawn]'); continue
            if ph == 'firesale':
                shot(pg, 'firesale'); mobile_checks(pg, 'firesale')
                fv = {it['id']: pg.evaluate("([i])=>PAWN.E.fireValue(__pawn.G.inv.find(x=>x.id==i))", [it['id']]) for it in G['inv']}
                vals = sorted(G['inv'], key=lambda it: fv[it['id']])
                cheapest, priciest = vals[0], vals[-1]
                click(pg, f'[data-act=fire][data-id="{cheapest["id"]}"]')
                G2 = pg.evaluate(GJ); ids = [x['id'] for x in G2['inv']]
                if cheapest['id'] in ids: errs.append('fire-sale pick did not remove chosen item')
                if len(vals) > 1 and priciest['id'] not in ids and fv[priciest['id']] != fv[cheapest['id']]: errs.append('fire sale dumped the priciest item instead of the pick')
                notes.append('fire sale: dumped my pick %s (%dg), kept %s (%dg)' % (cheapest['name'], fv[cheapest['id']], priciest['name'], fv[priciest['id']]))
                continue
            if ph == 'boss':
                B = G['boss']
                shot(pg, 'boss' if B['round'] == 0 else 'boss-round2')
                mobile_checks(pg, 'boss')
                if run == 2 and B['round'] >= 1: click(pg, '[data-act=bosssoul]'); continue
                usable = [it for it in G['inv'] if it['real'] and it['cat'] not in B['owned']]
                tbl = pg.evaluate("__pawn.ui.table.length")
                if G['gold'] < B['claimed']*0.9 and tbl == 0 and usable:
                    for it in usable: click(pg, f'[data-act=table][data-id="{it["id"]}"]')
                    shot(pg, 'boss-table')
                table_val = pg.evaluate("__pawn.ui.table.reduce((a,id)=>{const it=__pawn.G.inv.find(x=>x.id===id); return a+(it?PAWN.E.bossValue(__pawn.G,it):0)},0)")
                if B.get('grade') == 'warm' and G['gold'] + table_val >= B['ask'] and pg.query_selector('[data-act=bossaccept]'):
                    click(pg, '[data-act=bossaccept]'); notes.append('accepted Collector counter in round %d' % (B['round'] + 1)); continue
                if pg.query_selector('[data-act=bosswalk]'): click(pg, '[data-act=bosswalk]'); continue
                frac = [0.6, 0.72, 0.84, 0.95, 1.05][min(4, B['round'])]
                setprice(pg, max(0, min(G['gold'], B['claimed']*frac - table_val))); click(pg, '[data-act=bossoffer]')
                if B['round'] == 0 and pg.evaluate("__pawn.G.phase") == 'boss': notes.append('round 1 → ' + pg.evaluate("__pawn.G.boss.msg")[:80])
                continue
            if ph == 'perk': click(pg, '[data-act=perk] >> nth=0'); continue
            errs.append('stuck in '+ph); break
        G = pg.evaluate(GJ); r = G['result'] or {}
        print('run', run, G['phase'], 'nights', G['nightsDone'], 'score', r.get('score'), 'soul', r.get('soul'), 'mods', r.get('mods'), 'quests', r.get('quests'), 'ups', G.get('ups'), flush=True)
        if run == 2 and r.get('win'): errs.append('soul run counted as a win')
        click(pg, '[data-act=title]')
    sv = pg.evaluate("__pawn.save()")
    print('achievements', list(sv.get('ach', {}).keys()), 'soulSold', sv.get('soulSold'), 'ink', sv['ink'])
    shot(pg, 'title')
    click(pg, '[data-act=achs]'); shot(pg, 'achievements'); click(pg, '[data-act=closemodal]')
    click(pg, '[data-act=codex]'); shot(pg, 'codex'); click(pg, '[data-act=title]')
    if RUNS >= 3 and sv.get('soulSold'):
        click(pg, '[data-act=setup]')
        if pg.query_selector('[data-act=mod][data-id=soulless][disabled]'): errs.append('Soulless not unlocked after selling soul')
        shot(pg, 'setup-soulless', True); click(pg, '[data-act=title]')
    click(pg, '[data-act=news]'); shot(pg, 'news'); click(pg, '[data-act=closemodal]')
    b.close()
srv.kill()
for n in notes[:14]: print('note:', n)
print('ERRORS', errs)
sys.exit(1 if errs else 0)
