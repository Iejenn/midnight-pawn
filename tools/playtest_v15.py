"""v1.5 UI playtest. python tools/playtest_v15.py [mobile]
Run 0 = Soccie's setup (Quill, H1, Cramped Shop): pawn advance, estate set trigger, Fence/Junk pay line, mod reset, dawn toasts.
(v1.4 coverage kept below.)
Run 0 (Quill, H0, regulars pre-seeded at ❤️❤️ / ❤️❤️❤️): heart tiers ("saved this for you", -14/-21% asks), Requests panel,
  forced whisper mark, fire-sale pick, hold deposit, free peek, curse-risk line, achievement queue (no 🏆 toast mid-haggle), WON'T BUY.
Run 1: the Weekly Challenge from the title button (this week's character + 2 modifiers); Odile cleanse when she's the pick.
Run 2: Haunting 2 = the Demanding Collector: demanded item, refused categories, rising ask trail, twist + coin.
Runs 1-2 use a test-only gold top-up at brief so the bot reliably reaches night 7 (noted in the output)."""
import sys, json, subprocess, time
from playwright.sync_api import sync_playwright
RUNS = 3
MOBILE = 'mobile' in sys.argv
SHOTS = '/workspace/grok-game-shots/'
PRE = 'v15-m-' if MOBILE else 'v15-'
PORT = '8773' if MOBILE else '8772'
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
        if run == 0:
            pg.evaluate("""()=>{const k='midnightpawn.save.v1'; const s=JSON.parse(localStorage.getItem(k)||'{}'); s.regulars={marrow:{rel:3,met:3,mem:'Remembers you paid fair.'},eddie:{rel:2,met:2},mabel:{rel:3,met:3},baron:{rel:2,met:2},pemberton:{rel:2,met:2},chad:{rel:1,met:1}}; s.seenHow=true; s.maxAsc=1; s.codex={types:{honest:{met:3,demeanors:[],appraised:3,fakes:1,seanced:0,cursed:0,chills:3,chillsReal:2}}}; localStorage.setItem(k, JSON.stringify(s));}""")
            pg.reload()
        if run == 2:
            pg.evaluate("""()=>{const k='midnightpawn.save.v1'; const s=JSON.parse(localStorage.getItem(k)||'{}'); s.maxAsc=Math.max(2,s.maxAsc||0); localStorage.setItem(k, JSON.stringify(s));}""")
            pg.reload()
        if run == 1:
            shot(pg, 'title-weekly'); click(pg, '[data-act=weekly]')
            shot(pg, 'weekly-brief'); bt = pg.inner_text('.modal')
            for need in ('starting gold', 'night-1 rent', 'your best', 'Weekly Challenge'):
                if need not in bt: errs.append('weekly briefing missing ' + need)
            click(pg, '[data-act=weeklygo]')
            aff = pg.evaluate("(()=>{const G=__pawn.G; return G.sellers.filter(x=>x.reserve<=G.gold*0.6).length})()")
            notes.append('weekly night-1 affordable sellers: %d' % aff)
            if aff < 2: errs.append('weekly night 1 has <2 affordable sellers')
            W = pg.evaluate("(()=>{const G=__pawn.G; return {w:G.weekly, c:G.charId, m:G.mods}})()")
            notes.append('weekly %s: %s + %s' % (W['w'], W['c'], ','.join(W['m'])))
            if not W['w'] or len(W['m']) != 2: errs.append('weekly run not configured: %s' % W)
        else:
            click(pg, '[data-act=setup]')
            if pg.query_selector('.modchip.on'): errs.append('run modifier still pre-selected from last run')
            if run == 0:
                click(pg, '[data-act=asc][data-d="1"]'); click(pg, '[data-act=mod][data-id=cramped]')
                st = pg.inner_text('[data-act=start]')
                if 'Cramped' not in st or 'Haunting 1' not in st: errs.append('start button does not list active setup: ' + st)
                if 'guaranteed' not in pg.inner_text('.haunt-txt'): errs.append('H1 text does not clarify the guaranteed Desperate seller')
                shot(pg, 'setup-h1-cramped')
            if run == 2:
                click(pg, '[data-act=asc][data-d="1"]'); click(pg, '[data-act=asc][data-d="1"]'); shot(pg, 'setup-haunt2')
                if 'Demanding' not in pg.inner_text('.haunt-txt'): errs.append('Haunting 2 text does not name the Demanding Collector')
            pg.fill('#seed', f'v14run{run}'); click(pg, '[data-act=start]')
        did = {'loan': False, 'loanpaid': False, 'estate': False, 'dawntoast': False, 'pay': False, 'hold': False, 'whisper': False, 'fire': False, 'unwanted': False, 'upg': False, 'fav': False, 'risk': False, 'cleanse': False, 'refused': False, 'coin': False, 'quest': False}
        steps = 0
        while steps < 1200:
            steps += 1
            G = pg.evaluate(GJ); ph = G['phase']; shown = pg.evaluate("__pawn.ui.rentShown")
            if ph in ('buy', 'sell') and pg.evaluate("[...document.querySelectorAll('.toast')].some(t=>t.textContent.includes('🏆'))"): errs.append('achievement toast shown mid-haggle (%s)' % ph)
            if shown and G.get('rentInfo'):
                if G['rentInfo'].get('boss'): shot(pg, 'boss-result-%d' % run)
                if G['rentInfo'].get('loan'):
                    did['loanpaid'] = True; shot(pg, 'dawn-loan-repaid')
                    if 'pawn advance' not in pg.inner_text('.stage'): errs.append('rent panel does not mention the advance')
                if G.get('achNight') and not did['dawntoast']:
                    pg.wait_for_timeout(900)
                    did['dawntoast'] = pg.evaluate("[...document.querySelectorAll('.toast.ach')].length") > 0
                    if not did['dawntoast']: errs.append('queued achievement toast did not show at dawn')
                    else: notes.append('dawn toast shown: ' + pg.inner_text('.toast.ach'))
                if G.get('achNight'):
                    shot(pg, 'dawn-achievements')
                    if not pg.query_selector('.ach-night'): errs.append('rent panel does not list the night\'s achievements')
                click(pg, '[data-act=afterrent]'); continue
            if ph in ('win','over'):
                shot(pg, 'end-%d-%s' % (run, ph))
                click(pg, '[data-act=card]'); pg.wait_for_timeout(300)
                n = pg.evaluate("(__pawn.ui.cardUrl||'').length")
                if n < 20000: errs.append('result card looks empty (%d bytes)' % n)
                shot(pg, 'share-card-%d' % run)
                if run == 0:
                    with pg.expect_download() as dl: click(pg, '[data-act=carddl]')
                    path = '/workspace/grok-game-shots/' + PRE + 'card-download.png'; dl.value.save_as(path); notes.append('downloaded card ' + dl.value.suggested_filename)
                click(pg, '[data-act=closemodal]')
                break
            if ph == 'brief':
                if run in (1, 2) and G['gold'] < 260 and G['night'] >= 2:
                    pg.evaluate("__pawn.G.gold += 120"); notes.append('test top-up +120g night %d (run %d)' % (G['night'], run)); rerender(pg); continue
                if run == 0 and G['night'] == 1 and not [q for q in G['quests'] if q['state']=='open']:
                    pg.evaluate("()=>{const G=__pawn.G; G.quests.push({id:99,regId:'pemberton',cat:'books',due:3,state:'open',posted:1}); G.quests.push({id:98,regId:'ash',cat:null,due:4,state:'open',posted:1});}"); rerender(pg); continue
                if [q for q in G['quests'] if q['state']=='open'] and not did['quest']:
                    did['quest'] = True; pg.evaluate("document.querySelector('.quest') && document.querySelector('.quest').scrollIntoView()"); shot(pg, 'brief-requests')
                    txt = pg.inner_text('body')
                    if 'at most double' not in txt: errs.append('requests panel missing payout cap text')
                if G['charId'] == 'odile' and not did['cleanse']:
                    if not [x for x in G['inv'] if x['cursed'] and (x.get('seanced') or x.get('whispered'))] and G['inv']:
                        pg.evaluate("()=>{const it=__pawn.G.inv[0]; it.cursed=true; it.seanced=true;}"); rerender(pg)
                    if pg.query_selector('[data-act=cleanse]'):
                        shot(pg, 'cleanse-before'); g0 = G['gold']; click(pg, '[data-act=cleanse] >> nth=0'); did['cleanse'] = True
                        G2 = pg.evaluate(GJ)
                        if G2['gold'] != g0 + 10: errs.append('cleanse tip missing')
                        shot(pg, 'cleanse-after'); notes.append('Odile cleansed a curse (+10g)'); continue
                if run == 0 and not did['risk'] and G['inv'] and not [p for p in G['perks'] if p == 'salt']:
                    pg.evaluate("()=>{const it=__pawn.G.inv[0]; it.cursed=true; it.seanced=true;}"); rerender(pg)
                    if not pg.query_selector('.curse-risk'): errs.append('curse-risk line missing with known cursed stock')
                    else: notes.append('curse risk: ' + pg.inner_text('.curse-risk')[:110])
                    shot(pg, 'curse-risk'); did['risk'] = True
                if not did['pay']:
                    did['pay'] = True
                    if not pg.query_selector('.tag.pay'): errs.append('no Fence/Junk pay line in the brief')
                    else: notes.append('pay line: ' + pg.inner_text('.tag.pay'))
                    shot(pg, 'brief-buyers')
                if G['night'] == 6: shot(pg, 'brief-n6-foreshadow')
                if [q for q in G['quests'] if q['state']=='open']: shot(pg, 'brief-quest')
                if pg.query_selector('[data-act=deliver]'):
                    click(pg, '[data-act=deliver] >> nth=0'); notes.append('delivered request night %d' % G['night']); shot(pg, 'quest-delivered'); continue
                if not did['upg'] and G['night'] >= 3 and G['gold'] > 160:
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
                if sel.get('regId'):
                    shot(pg, 'buy-regular')
                    rel = pg.evaluate("r=>__pawn.G.regs[r].rel", sel['regId'])
                    t = pg.inner_text('.stage')
                    if rel >= 1 and ('asks %d%% less' % (7*rel)) not in t: errs.append('heart tier %d ask text missing' % rel)
                    if sel.get('favour') and not did['fav']:
                        did['fav'] = True; shot(pg, 'buy-saved-for-you')
                        if 'saved this one for you' not in t: errs.append('"saved this for you" not shown')
                        notes.append('regular %s ❤️%d saved an item; ask %d vs base %d' % (sel['name'], rel, c['ask'], it['base']))
                if sel['type'] == 'desperate' and not sel.get('regId'): shot(pg, 'buy-desperate')
                if run == 0 and not did['estate'] and G['night'] >= 2 and len(G['inv']) <= 2:
                    pg.evaluate("""()=>{const G=__pawn.G, E=PAWN.E, from=G.cur.sel.item.from; for(let k=0;k<2;k++){const it=E.genItem(G,G.night,'honest'); it.from=from; it.paid=5; G.inv.push(it);} G.gold=Math.max(G.gold, G.cur.ask+5);}""")
                    rerender(pg); did['estate'] = True
                    if not pg.query_selector('.estate-hot'): errs.append('buy panel does not flag the set-completing item')
                    shot(pg, 'estate-hot'); click(pg, '[data-act=payask]'); pg.wait_for_timeout(150)
                    if not pg.query_selector('.toast.estate'): errs.append('estate set toast missing')
                    else: notes.append('estate: ' + pg.inner_text('.toast.estate')[:100])
                    shot(pg, 'estate-done'); continue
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
                    if not pg.query_selector('.slot.unwanted .nobuy'): errs.append("no WON'T BUY stamp")
                    op = pg.evaluate("getComputedStyle(document.querySelector('.slot.unwanted .slot-body')).opacity")
                    if float(op) > 0.6: errs.append('unwanted item not faded (%s)' % op)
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
                if run == 0 and not did['loan'] and G['night'] <= 4 and G['inv']:
                    pg.evaluate("()=>{const G=__pawn.G; G.gold=Math.max(0, PAWN.E.dueFor(G,G.night)-12);}"); rerender(pg)
                    if pg.query_selector('[data-act=loan]'):
                        shot(pg, 'loan-offer'); g0 = pg.evaluate("__pawn.G.gold"); click(pg, '[data-act=loan] >> nth=0'); did['loan'] = True
                        L = pg.evaluate("__pawn.G.loan"); notes.append('pawn advance: +%dg, repay %dg on night %d' % (pg.evaluate("__pawn.G.gold") - g0, L['repay'], L['dueNight']))
                        shot(pg, 'loan-taken'); continue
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
                shot(pg, 'boss-%d' % run if B['round'] == 0 else 'boss-%d-round%d' % (run, B['round'] + 1))
                mobile_checks(pg, 'boss')
                hist = B.get('history', [])[1:]
                if any(b < a for a, b in zip(hist, hist[1:])) and not B.get('twist'): errs.append('Collector ask fell: %s' % hist)
                if B['round'] == 0:
                    notes.append('run %d boss: %s, debt %d claimed %d (rent would be %d), floor %d, demands %s, owned %s' % (run, B['variant'], B['D'], B['claimed'], B['rent'], B['min'], B.get('demandName'), B['owned']))
                    if B['claimed'] <= B['rent'] * 1.3: errs.append('Debt not clearly above rent')
                if not did['refused']:
                    ref = pg.query_selector('.slot.unwanted')
                    if ref:
                        did['refused'] = True; shot(pg, 'boss-refused-%d' % run)
                        if 'WON' not in ref.inner_text(): errs.append('refused category not stamped')
                usable = [it for it in G['inv'] if it['real'] and pg.evaluate("i=>PAWN.E.bossTakes(__pawn.G, __pawn.G.inv.find(x=>x.id==i))", it['id'])]
                tbl = pg.evaluate("__pawn.ui.table.length")
                if tbl == 0 and usable and (G['gold'] < B['claimed']*0.9 or B.get('demandId')):
                    picks = [it for it in usable if it['id'] == B.get('demandId')] + ([it for it in usable if it['id'] != B.get('demandId')] if G['gold'] < B['claimed']*0.9 else [])
                    for it in picks: click(pg, f'[data-act=table][data-id="{it["id"]}"]')
                    shot(pg, 'boss-table-%d' % run)
                table_val = pg.evaluate("__pawn.ui.table.reduce((a,id)=>{const it=__pawn.G.inv.find(x=>x.id===id); return a+(it?PAWN.E.bossValue(__pawn.G,it):0)},0)")
                if B.get('coin') and not did['coin']:
                    did['coin'] = True; shot(pg, 'boss-twist-%d' % run); notes.append('twist: ' + B['twist'][:120])
                    if run == 2: click(pg, '[data-act=bosscoin]'); notes.append('flipped the coin → ' + ('won' if pg.evaluate("__pawn.G.boss.coinWon") else 'lost')); continue
                if B.get('countered') and G['gold'] + table_val >= B['ask'] and B['round'] + 1 >= pg.evaluate("PAWN.E.acceptFrom(__pawn.G)") and pg.query_selector('[data-act=bossaccept]:not([disabled])'):
                    click(pg, '[data-act=bossaccept]'); notes.append('accepted Collector at %dg in round %d (claimed %d)' % (B['ask'], B['round'] + 1, B['claimed'])); continue
                if pg.query_selector('[data-act=bosswalk]'): click(pg, '[data-act=bosswalk]'); continue
                frac = ([0.35, 0.45, 0.8, 0.9, 1.05] if run == 2 else [0.55, 0.7, 0.8, 0.9, 1.05])[min(4, B['round'])]
                setprice(pg, max(0, min(G['gold'], B['claimed']*frac - table_val))); click(pg, '[data-act=bossoffer]')
                if pg.evaluate("__pawn.G.phase") == 'boss': notes.append('round %d → ' % (B['round'] + 1) + pg.evaluate("__pawn.G.boss.msg")[:90])
                continue
            if ph == 'perk': click(pg, '[data-act=perk] >> nth=0'); continue
            errs.append('stuck in '+ph); break
        G = pg.evaluate(GJ); r = G['result'] or {}
        print('run', run, G['phase'], 'char', G['charId'], 'asc', G['asc'], 'nights', G['nightsDone'], 'score', r.get('score'), 'soul', r.get('soul'), 'mods', r.get('mods'), 'quests', r.get('quests'), 'ups', G.get('ups'), flush=True)
        if r.get('weekly'): notes.append('weekly best stored: %s' % pg.evaluate("__pawn.save().weekly"))
        click(pg, '[data-act=title]')
    sv = pg.evaluate("__pawn.save()")
    print('achievements', list(sv.get('ach', {}).keys()), 'soulSold', sv.get('soulSold'), 'ink', sv['ink'])
    shot(pg, 'title')
    click(pg, '[data-act=achs]'); shot(pg, 'achievements'); click(pg, '[data-act=closemodal]')
    click(pg, '[data-act=codex]'); shot(pg, 'codex')
    if 'rough' not in pg.inner_text('body'): errs.append('Bestiary does not show rough rates for n=2-4')
    click(pg, '[data-act=title]')
    click(pg, '[data-act=news]'); shot(pg, 'news'); click(pg, '[data-act=closemodal]')
    b.close()
srv.kill()
print('coverage', {k: v for k, v in did.items()})
for n in notes[:50]: print('note:', n)
print('ERRORS', errs)
sys.exit(1 if errs else 0)
