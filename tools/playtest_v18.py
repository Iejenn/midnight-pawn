"""v1.8 UI playtest. python tools/playtest_v18.py [mobile]
Collector overhaul (offers meter, price strip, round-1 refusal, change, walk warning, single rule line, H0-H5 links),
relic pick + equip + HUD chips, legend box + assemble, Codex screen + rewards + titles, live hold hint, Size-up ranges, Haggler's Bell."""
import sys, subprocess, time, json
from playwright.sync_api import sync_playwright
MOBILE = 'mobile' in sys.argv
SHOTS = '/workspace/grok-game-shots/'
PRE = 'v18-m-' if MOBILE else 'v18-'
PORT = '8779' if MOBILE else '8778'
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
    pg.evaluate("x => localStorage.setItem('midnightpawn.save.v1', JSON.stringify(Object.assign({seenHow:true, news:'1.8'}, x)))", json.loads(extra)); pg.evaluate("localStorage.removeItem('midnightpawn.run.v1')"); pg.reload(); pg.wait_for_timeout(300)
def price(pg, v):
    pg.fill('#priceNum', str(v)); pg.dispatch_event('#priceNum', 'input')

try:
  with sync_playwright() as p:
      b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
      ctx = b.new_context(viewport={'width':390,'height':900} if MOBILE else {'width':1100,'height':820}, is_mobile=MOBILE, has_touch=MOBILE, device_scale_factor=2 if MOBILE else 1)
      pg = ctx.new_page()
      pg.on('pageerror', lambda e: errs.append('PAGEERR '+str(e)))
      pg.on('console', lambda m: errs.append('CONSOLE '+m.text) if m.type=='error' else None)
      pg.on('dialog', lambda d: d.accept())
      pg.goto(f'http://localhost:{PORT}/index.html'); pg.evaluate("localStorage.clear()")
      fresh(pg, '{"ink": 60}')
      if not pg.evaluate("PAWN.VERSION").startswith(('1.8', '2.')): errs.append('version')
      need(pg, '📚 Codex', 'title codex button')
      # ---- Collector rehearsal H0: offers, strip, round-1 refusal ----
      pg.goto(f'http://localhost:{PORT}/index.html?boss=1'); pg.wait_for_timeout(700)
      if pg.evaluate("__pawn.G.phase") != 'boss' or pg.evaluate("__pawn.G.asc") != 0: errs.append('?boss=1 is not an H0 rehearsal')
      need(pg, '5 of 5 offers left', 'offers meter')
      rules = pg.evaluate("document.querySelectorAll('.hint.rule').length")
      if rules != 1: errs.append(f'rule line count {rules}')
      txt = pg.inner_text('.hint.rule')
      if txt.count('settle before round') != 1: errs.append('rule text duplicated')
      claim = pg.evaluate("__pawn.G.boss.claimed"); gold = pg.evaluate("__pawn.G.gold")
      pg.evaluate("__pawn.G.gold = Math.max(__pawn.G.gold, __pawn.G.boss.claimed + 40)"); rerender(pg)
      price(pg, claim + 20); click(pg, '[data-act=bossoffer]'); pg.wait_for_timeout(300)
      if pg.evaluate("__pawn.G.phase") != 'boss': errs.append('round-1 offer above his claim was accepted')
      if pg.evaluate("__pawn.G.boss.ask") != claim: errs.append('round-1 over-offer changed his ask')
      need(pg, '4 of 5 offers left', 'offers after round 1'); need(pg, 'Sit. Haggle', 'round-1 refusal line')
      pg.evaluate("__pawn.G.gold = Math.round(__pawn.G.boss.min * 0.95)"); rerender(pg)
      for f in (0.8, 0.9):
          mn = pg.evaluate("__pawn.G.boss.min"); price(pg, min(pg.evaluate('__pawn.G.gold'), int(mn * f))); click(pg, '[data-act=bossoffer]'); pg.wait_for_timeout(300)
      steps = pg.evaluate("document.querySelectorAll('.price-strip .step').length")
      if steps != 4: errs.append(f'price strip steps {steps} (want claim + 3)')
      ups = pg.evaluate("[...document.querySelectorAll('.price-strip .step')].slice(1).map(s => s.querySelector('b').innerText)")
      hist = pg.evaluate("__pawn.G.boss.hist.map(h => [h.ask, h.askAfter])")
      for (a, z), lab in zip(hist, ups):
          if z < a and '▼' not in lab: errs.append(f'falling ask without ▼: {lab}')
          if z < a and '▲' in lab: errs.append(f'▲ shown on a falling ask: {lab}')
      notes.append('H0 strip: ' + ' | '.join(ups) + ' hist ' + str(hist))
      need(pg, 'Round 2 twist', 'twist'); need(pg, 'Round 2 inspection', 'inspection')
      if 'Two offers left' not in pg.inner_text('body'): notes.append('boss after 3: ' + pg.evaluate("JSON.stringify({o:__pawn.G.boss.offers, h:__pawn.G.boss.hist.map(x=>x.grade), ph:__pawn.G.phase})"))
      need(pg, 'Two offers left', 'walk warning'); need(pg, 'fire sale' if pg.evaluate("__pawn.G.gold < __pawn.G.boss.claimed") else 'survive', 'walk estimate')
      pg.evaluate("window.scrollTo(0,0)"); shot(pg, 'boss-history', full=True)
      # accept with change: put gold ≥ ask
      g0 = pg.evaluate("__pawn.G.gold = __pawn.G.boss.ask + 50"); ask = pg.evaluate("__pawn.G.boss.ask"); rerender(pg)
      price(pg, ask + 30); click(pg, '[data-act=bossoffer]'); pg.wait_for_timeout(300)
      if pg.evaluate("__pawn.G.boss.done") and pg.evaluate("__pawn.G.gold") != g0 - ask: errs.append('overpay: he took more than his ask')
      if pg.query_selector('[data-act=afterrent]'): click(pg, '[data-act=afterrent]')
      # Back Room links / buttons for every level
      pg.goto(f'http://localhost:{PORT}/index.html'); pg.wait_for_timeout(300)
      click(pg, '[data-act=back]'); need(pg, '?boss=1&h=1', 'back room link text')
      nb = pg.evaluate("document.querySelectorAll('[data-act=practice]').length")
      if nb != 6: errs.append(f'practice buttons {nb}')
      shot(pg, 'backroom-relics', full=True)
      for h in range(6):
          pg.goto(f'http://localhost:{PORT}/index.html?boss=1&h={h}'); pg.wait_for_timeout(500)
          if pg.evaluate("__pawn.G.asc") != h: errs.append(f'?boss=1&h={h} wrong level')
          notes.append(f'h={h}: ' + pg.evaluate("PAWN.E.bossVariant(__pawn.G).name + ', ' + __pawn.G.boss.maxOffers + ' offers, claim ' + __pawn.G.boss.claimed"))
      pg.goto(f'http://localhost:{PORT}/index.html'); pg.wait_for_timeout(300)
      if pg.evaluate("__pawn.save().relicPick"): errs.append('rehearsal offered a relic')
      # ---- real run → Collector → relic pick ----
      fresh(pg, '{"ink": 60}')
      click(pg, '[data-act=setup]'); need(pg, 'Pick a starting relic', 'starter relic panel')
      pg.fill('#seed', 'v18run'); click(pg, '[data-act=start]'); pg.wait_for_timeout(600)
      pg.evaluate("()=>{const G=__pawn.G, E=PAWN.E; G.night=7; G.gold=600; G.phase='midnight'; G.mid={lines:[],event:null,resolved:true}; E.payRent(G);}"); rerender(pg)
      if pg.evaluate("__pawn.G.phase") != 'boss': errs.append('no boss in run')
      pg.evaluate("()=>{const G=__pawn.G, E=PAWN.E; for (let k=0;k<3;k++) E.bossOffer(G, Math.round(G.boss.min*0.85), []);}"); rerender(pg)
      price(pg, pg.evaluate("__pawn.G.boss.ask")); click(pg, '[data-act=bossoffer]'); pg.wait_for_timeout(400)
      if pg.query_selector('[data-act=afterrent]'): click(pg, '[data-act=afterrent]'); pg.wait_for_timeout(400)
      nc = pg.evaluate("document.querySelectorAll('[data-act=pickrelic]').length")
      if nc != 3: errs.append(f'relic pick cards {nc}')
      need(pg, 'Codex:', 'end codex line')
      pg.evaluate("document.querySelector('.relic-pick') && document.querySelector('.relic-pick').scrollIntoView({block:'start'})"); shot(pg, 'relic-pick')
      if nc == 0: notes.append('end screen: ' + pg.inner_text('body')[:600]); raise SystemExit(3)
      pid = pg.evaluate("document.querySelector('[data-act=pickrelic]').dataset.id"); click(pg, '[data-act=pickrelic]'); pg.wait_for_timeout(300)
      if not pg.evaluate(f"__pawn.save().relics['{pid}']"): errs.append('picked relic not saved')
      if pid not in pg.evaluate("__pawn.save().equipped || []"): errs.append('picked relic not auto-equipped')
      if pg.query_selector('[data-act=pickrelic]'): errs.append('relic pick still shown after picking')
      notes.append('picked relic ' + pid)
      click(pg, '[data-act=card]'); pg.wait_for_timeout(600)
      u = pg.evaluate("__pawn.ui.cardUrl || ''")
      if len(u) < 1000: errs.append('result card not drawn')
      else: open(SHOTS + PRE + 'card.png', 'wb').write(__import__('base64').b64decode(u.split(',', 1)[1]))
      click(pg, '[data-act=closemodal]')
      # codex from end screen
      click(pg, '.codex-line'); pg.wait_for_timeout(300)
      if pg.evaluate("__pawn.ui.screen") != 'book': errs.append('codex line did not open the codex')
      sil = pg.evaluate("document.querySelectorAll('.entry.sil').length"); seen = pg.evaluate("document.querySelectorAll('.entry:not(.sil)').length")
      notes.append(f'codex: {seen} seen, {sil} silhouettes')
      if sil < 100 or seen < 1: errs.append('codex silhouettes/seen')
      click(pg, '.book-page summary'); pg.wait_for_timeout(200)
      shot(pg, 'codex', full=False)
      # ---- codex reward → title ----
      pg.evaluate("()=>{const s=__pawn.save(); for (const id of Object.keys(PAWN.NIGHT_MODS)) s.seen.omens[id]=1;}")
      ink0 = pg.evaluate("__pawn.save().ink")
      pg.goto(f'http://localhost:{PORT}/index.html'); pg.wait_for_timeout(300)
      pg.evaluate("()=>{const s=__pawn.save(); for (const id of Object.keys(PAWN.NIGHT_MODS)) s.seen.omens[id]=1; localStorage.setItem('midnightpawn.save.v1', JSON.stringify(s));}"); pg.reload(); pg.wait_for_timeout(300)
      click(pg, '[data-act=book]'); pg.wait_for_timeout(200)
      # claim happens on sync; trigger via buying a relic (calls syncCodexOnly)
      click(pg, '[data-act=title]') if pg.query_selector('[data-act=title]') else None
      click(pg, '[data-act=back]'); pg.wait_for_timeout(200)
      rid = pg.evaluate("Object.keys(PAWN.RELICS).find(id => !__pawn.save().relics[id] && PAWN.RELICS[id].ink <= __pawn.save().ink)")
      if rid: click(pg, f'[data-act=buyrelic][data-id={rid}]'); pg.wait_for_timeout(200)
      if not pg.evaluate("__pawn.save().titles['Weatherwitch']"): errs.append('omens page reward (title) not granted')
      notes.append('titles: %s, title %s' % (pg.evaluate("Object.keys(__pawn.save().titles)"), pg.evaluate("__pawn.save().title")))
      # ---- equip + HUD chips ----
      pg.goto(f'http://localhost:{PORT}/index.html'); pg.wait_for_timeout(300)
      need(pg, 'Weatherwitch', 'title badge')
      click(pg, '[data-act=setup]'); eq = pg.evaluate("__pawn.save().equipped"); notes.append('equipped %s' % eq)
      pg.evaluate("()=>{const s=__pawn.save(); s.relics.hbell=1; s.relics.monocle=1; s.wins=3; s.equipped=['hbell','monocle']; localStorage.setItem('midnightpawn.save.v1', JSON.stringify(s));}"); pg.reload(); pg.wait_for_timeout(300)
      click(pg, '[data-act=setup]'); shot(pg, 'setup-relics')
      pg.fill('#seed', 'v18hud'); click(pg, '[data-act=start]'); pg.wait_for_timeout(600)
      rel = pg.evaluate("__pawn.G.relics")
      if 'hbell' not in rel or 'monocle' not in rel: errs.append('equipped relics not in run %s' % rel)
      if pg.evaluate("document.querySelectorAll('.hud .relic-chip').length") < 2: errs.append('HUD relic chips missing')
      if not pg.query_selector('.hud .codex-chip'): errs.append('HUD codex chip missing')
      # ---- legend box ----
      pg.evaluate("""()=>{const G=__pawn.G, E=PAWN.E; if(!G.legend){G.legend={id:'crown',night:2,stage:0};} const L=G.legend, D=PAWN.LEGENDS[L.id]; L.stage=2;
        for (const k of [1,2]) G.inv.push({id:++G.itemSeq, cat:D.cat, icon:D.frags[k-1][1], name:D.frags[k-1][0], noun:D.frags[k-1][0], base:15, real:true, cursed:false, appraised:true, seanced:true, frag:k, legend:L.id, est:[15,15], tells:[], cond:'good', condLabel:'Good', paid:30});}"""); rerender(pg)
      if not pg.query_selector('.legend-box [data-act=assemble]'): errs.append('legend assemble buttons missing')
      pg.evaluate("document.querySelector('.legend-box').scrollIntoView({block:'center'})"); shot(pg, 'legend')
      click(pg, '.legend-box [data-act=assemble][data-c=keep]'); pg.wait_for_timeout(200)
      if not pg.evaluate("__pawn.G.inv.some(x => x.legendary)"): errs.append('assemble keep failed')
      # ---- dusk: live hold hint + afford warning ----
      click(pg, '[data-act=open]'); pg.wait_for_timeout(300)
      pg.evaluate("()=>{const G=__pawn.G, c=G.cur; G.gold=Math.max(PAWN.E.holdDeposit(G)+1, Math.round(c.sel.ask*0.5)); G.hold=null;}"); rerender(pg)
      if not pg.query_selector('.hint.iou.live'): errs.append('live hold hint missing when short')
      price(pg, pg.evaluate("__pawn.G.gold") + 15); pg.wait_for_timeout(100)
      if 'only have' not in pg.inner_text('#afford'): errs.append('afford warning missing on input')
      shot(pg, 'hold-live')
      # ---- sell: Size-up range (Monocle exact first), Haggler's Bell blank price ----
      pg.evaluate("""()=>{const G=__pawn.G, E=PAWN.E; for(let i=0;i<3;i++){const it=E.genItem(G,1,'honest'); it.real=true; it.cursed=false; it.paid=10; G.inv.push(it);} G.phase='sell'; E.beginSelling(G);}"""); rerender(pg)
      if pg.evaluate("__pawn.G.phase") == 'sell':
          v = pg.evaluate("document.getElementById('priceNum') && document.getElementById('priceNum').value")
          if v not in ('', None): errs.append(f"Haggler's Bell: price box prefilled ({v})")
          if pg.query_selector('[data-act=sizeup]'):
              click(pg, '[data-act=sizeup]'); pg.wait_for_timeout(200)
              need(pg, 'exact', 'monocle exact size-up')
              pg.evaluate("()=>{const G=__pawn.G; G.cur.exact=false; G.cur.b.exact=false;}"); rerender(pg)
              t = pg.inner_text('.sized-note') if pg.query_selector('.sized-note') else ''
              if '–' not in t and 'nothing' not in t: errs.append('size-up range missing: ' + t[:80])
              notes.append('sized: ' + t[:140])
              shot(pg, 'sizeup-range')
          else: notes.append('no sizeup button for this buyer')
      else: errs.append('not in sell')
      click(pg, '[data-act=menu]'); click(pg, '[data-act=news]'); need(pg, 'v1.8', 'news'); shot(pg, 'news'); click(pg, '[data-act=closemodal]')
      b.close()
finally:
  srv.kill()
  for n in notes: print('note:', n)
  print('ERRORS', errs)
sys.exit(1 if errs else 0)
