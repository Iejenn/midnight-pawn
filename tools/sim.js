// Balance simulator: node tools/sim.js [runs]
require('../js/data.js'); require('../js/engine.js');
const P = globalThis.PAWN, E = P.E;
if (process.env.RENT) P.RENT = JSON.parse(process.env.RENT);
if (process.env.NOSETS) E.checkSets = () => {};
if (process.env.SETK) E.SET_N = +process.env.SETK;
if (process.env.ASKK) E.ASK_K = +process.env.ASKK;
for (const k of ['NO5TH','NOJUNK','NOAFF']) if (process.env[k]) E[k] = true;
if (process.env.RS) P.RENT = P.RENT.map((r) => Math.round(r * +process.env.RS));
if (process.env.HR) P.HAUNT_RENT = JSON.parse(process.env.HR);
if (process.env.NOFREE2) E.NOFREE2 = true;
if (process.env.WK) E.WEALTH_K = +process.env.WK;
const mid = (it) => (it.est[0] + it.est[1]) / 2;

function playNight(s, strat) {
  questsAndUpgrades(s, strat);
  E.beginBuying(s);
  if (s.phase === 'rival') rivalBot(s, strat); // v2.0 campaign week 3
  const wants = s.buyers.map((b) => b);
  const occ = s.buyers.some((b) => b.type === 'occultist');
  while (s.phase === 'buy') {
    const c = s.cur; const sel = c.sel, it = sel.item;
    if (strat === 'ladder') {
      const lim = mid(it) * 0.8;
      for (const f of [0.45, 0.55, 0.65, 0.75]) { if (c.done || s.inv.length >= E.shelfMax(s)) break; const pr = Math.min(sel.ask * f, c.ask * f / 0.45 * 0.45 + 0); if (pr > lim || pr > s.gold) break; E.offerBuy(s, Math.max(1, pr)); }
      if (!c.done) E.dismissSeller(s);
    } else if (it.frag && strat !== 'careless' && !process.env.NOLEGENDPLAY) {
      if (s.inv.length < E.shelfMax(s) && sel.reserve <= s.gold - 20) { E.offerBuy(s, sel.reserve); if (!c.done) E.acceptAsk(s); }
      if (!c.done) E.dismissSeller(s);
    } else if (strat === 'careless') {
      E.offerBuy(s, sel.ask * 0.8); if (!c.done) E.offerBuy(s, c.ask);
    } else {
      const qWant = (s.quests || []).some((q) => q.state === 'open' && q.cat === it.cat && q.due >= s.night);
      const wanted = qWant || wants.some((b) => b.want === it.cat || b.type === 'fence' || b.type === 'junk' || !b.want);
      // use tools with focus: appraise when wanted
      if (strat === 'smart' || strat === 'oracle') {
        if (wanted && s.focus > 0 && !it.appraised) E.useTool(s, 'appraise');
        if (wanted && s.focus > 0 && !it.seanced && !occ && it.tells.length) E.useTool(s, 'seance');
      }
      const real = strat === 'oracle' ? it.real : (it.appraised ? it.real : !it.tells.some((t) => P.FAKE_TELLS.includes(t)));
      const cursed = strat === 'oracle' ? it.cursed : (it.seanced ? it.cursed : it.tells.some((t) => P.CURSE_TELLS.includes(t)));
      const val = it.appraised || strat === 'oracle' ? E.worth(it) : mid(it);
      const ok = (strat==='oracle' ? true : real) && (!cursed || occ || strat==='oracle');
      let exp;
      if (strat === 'oracle') exp = Math.max(...wants.map((b) => (!it.real && (b.type==='collector'||b.type==='noble')) ? 0 : E.maxPay(s, b, it)));
      else exp = Math.max(...wants.map((b) => { if (b.type==='collector'||b.type==='noble') return b.want===it.cat ? val*1.3 : 0; if (b.type==='tourist') return val*1.0*(b.want===it.cat?1:0.75); if (b.type==='occultist') return cursed? val*1.8:0; if (b.type==='junk') return val*0.5; return val*0.6; }));
      if (qWant && (strat === 'smart' || strat === 'oracle')) exp = Math.max(exp, Math.min(val * 1.3, s.gold * 2));
      const target = exp * 0.8;
      if (ok && s.inv.length < E.shelfMax(s) && target < s.gold && process.env.READ && (strat === 'smart' || strat === 'oracle') && s.focus > 0 && !sel.read && E.useTool(s, 'read').ok) {
        if (sel.reserve <= target) E.offerBuy(s, sel.reserve); // Read Them: you know their lowest price
      }
      if (ok && s.inv.length < E.shelfMax(s) && target < s.gold && !c.done) {
        let p = Math.max(5, target * 0.7);
        for (let i = 0; i < 4 && !c.done; i++) { E.offerBuy(s, Math.min(p, target)); p = Math.min(target, p * 1.12); }
        if (!c.done && c.ask <= target * 1.1) E.acceptAsk(s);
      }
      if (!c.done) E.dismissSeller(s);
    }
    E.next(s);
  }
  // selling
  while (s.phase === 'sell') {
    const c = s.cur, b = c.b;
    // choose best item
    let best = null, bv = 0;
    const later = s.buyers.slice(s.bIdx + 1);
    for (const it of s.inv) {
      if (it.frag) continue;
      if (!it.real && (b.type === 'collector' || b.type === 'noble')) continue;
      // low payers (fence / junk ghost): smart bots only dump stock no later buyer wants
      if (strat !== 'careless' && (b.type === 'junk' || b.type === 'fence') && later.some((L) => E.maxPay(s, L, it) > E.maxPay(s, b, it) * 1.2)) continue;
      const m = E.maxPay(s, b, it);
      // bot doesn't know m exactly unless oracle; estimate
      const est = strat === 'oracle' ? m : (m ? mid(it) * (b.type === 'occultist' ? 1.8 : 1.1) : 0);
      if (m > 0 && est > bv) { bv = est; best = it; }
    }
    if (best) {
      const first = strat === 'oracle' ? E.maxPay(s, b, best) : bv * 1.15;
      const r = E.offerSell(s, best.id, first);
      if (r && r.outcome === 'close' && (!c.lastChance || strat === 'careless' || r.counter >= bv * 0.8)) E.acceptCounterFor(s, best.id); // v1.8.1: a last-chance counter is only taken if it's near what the bot hoped for
      else if (c.lastChance) { /* let them go */ }
      else if (r && r.outcome === 'insult' && !c.done) { const r2 = E.offerSell(s, best.id, bv * 0.85); if (r2 && r2.outcome === 'close' && (!c.lastChance || strat === 'careless' || r2.counter >= bv * 0.8)) E.acceptCounterFor(s, best.id); }
    }
    if (!c.done) E.skipBuyer(s);
    E.next(s);
  }
  // midnight
  questsAndUpgrades(s, strat);
  if (s.mid.event && !s.mid.resolved) E.resolveEvent(s, s.mid.event.choices[Math.floor(E.rnd(s) * s.mid.event.choices.length)].id);
  if ((strat === 'smart' || strat === 'oracle') && !process.env.NOLOAN && s.gold < E.dueFor(s, s.night) && E.canLoan(s)) E.takeLoan(s, Math.min(E.loanLimit(s), E.dueFor(s, s.night) - s.gold + 5));
  if ((strat === 'smart' || strat === 'oracle') && !process.env.NOMARKER && s.gold < E.dueFor(s, s.night) && !s.loan && E.canMarker(s)) E.takeMarker(s);
  E.payRent(s);
  if (s.phase === 'firesale') E.autoFire(s);
  if (s.phase === 'boss') bossBot(s, strat);
  if (s.phase === 'inspector') { auditBot(s, strat); E.payRent(s); if (s.phase === 'firesale') E.autoFire(s); }
  if (s.phase === 'finale') finaleBot(s, strat);
  E.afterRent(s);
  if (s.phase === 'perk') E.pickPerk(s, s.perkChoices[0]);
}
function bossBot(s, strat) {
  const B = s.boss;
  const usable = () => s.inv.filter((it) => (it.real || strat === 'careless') && !it.frag && E.bossTakes(s, it)).sort((a, b) => (b.id === B.demandId) - (a.id === B.demandId) || E.bossValue(s, b) - E.bossValue(s, a));
  function pack(total) { // demanded item first (it earns his flat discount), then gold, then items
    const ids = []; let rest = total; const items = usable();
    if (B.demandId && items.length && items[0].id === B.demandId) { ids.push(B.demandId); rest -= E.bossValue(s, items[0]) + B.disc; }
    const gold = Math.min(s.gold, Math.max(0, rest)); rest -= gold;
    for (const it of items) { if (rest <= 0) break; if (ids.includes(it.id)) continue; ids.push(it.id); rest -= E.bossValue(s, it); }
    return { gold, ids, short: rest > 0 };
  }
  let guard = 0;
  if (strat === 'careless') { // opens near his claim, then pays his ask; flips the coin whenever offered
    let o = pack(Math.round(B.claimed * 0.85)); E.bossOffer(s, o.gold, o.ids);
    while (s.phase === 'boss' && guard++ < 8) {
      if (B.coin) { E.bossCoin(s); break; }
      const oa = pack(B.ask); if (!oa.short && B.round + 1 >= E.acceptFrom(s)) { E.bossAccept(s, oa.ids); break; }
      o = pack(1e9); E.bossOffer(s, o.gold, o.ids);
    }
  } else { // smart: open at ~65% of his claim, then offer ~92% of his ask; accept once his ask stops falling much or offers run low
    const open = +(process.env.BOSS_OPEN || 0.65), step = +(process.env.BOSS_STEP || 0.92);
    let o = pack(Math.round(B.claimed * open)); E.bossOffer(s, o.gold, o.ids);
    let prev = B.claimed;
    while (s.phase === 'boss' && guard++ < 10) {
      const drop = prev - B.ask, oa = pack(B.ask);
      if (!oa.short && B.round + 1 >= E.acceptFrom(s) && (B.offers <= 2 || B.atFloor || drop < 0.03 * B.D)) { E.bossAccept(s, oa.ids); break; }
      if (process.env.BOSS_COIN && B.coin) { E.bossCoin(s); break; }
      prev = B.ask;
      o = pack(Math.round(B.ask * step)); E.bossOffer(s, o.gold, o.ids);
    }
  }
  if (s.phase === 'boss') E.bossWalk(s);
}
/* ---------- v2.0 campaign bosses ---------- */
const BILL = 'No bill of sale';
function rivalBot(s, strat) {
  let g = 0;
  while (s.phase === 'rival' && g++ < 60) {
    const R = s.rival;
    if (R.done) { E.rivalClose(s); break; }
    const L = E.rivalLot(s), it = L.item;
    if (L.state !== 'open') { E.rivalNext(s); continue; }
    if (strat !== 'careless' && s.focus > 0 && !it.appraised) E.useTool(s, 'appraise');
    if (strat !== 'careless' && s.focus > 0 && !it.seanced && it.tells.length) E.useTool(s, 'seance');
    const fake = it.appraised ? !it.real : false, cursed = it.seanced && it.cursed;
    const v = it.appraised ? E.worth(it) : mid(it);
    const reserve = strat === 'careless' ? 0 : Math.round(E.rentFor(s, s.night) * 0.6);
    const cap = strat === 'careless' ? v * 1.1 : fake ? 0 : v * (cursed ? 0.6 : +(process.env.RIVAL_K || 0.95));
    const min = E.rivalMin(s);
    if (min > cap || min > s.gold - reserve || s.inv.length >= E.shelfMax(s)) { E.rivalNext(s); continue; }
    E.rivalBid(s, min);
    if (L.state !== 'open') E.rivalNext(s);
  }
}
const HOT = ['No bill of sale', 'Suspiciously cheap', 'No provenance'];
function auditBot(s, strat) {
  let g = 0;
  while (s.audit && !s.audit.done && g++ < 30) {
    const it = E.auditItem(s); if (!it) break;
    const hot = it.stolenKnown || it.tells.some((t) => HOT.some((h) => t.indexOf(h) === 0));
    const clean = it.appraised && it.real && it.seanced && !it.cursed && !hot;
    const likely = !hot && (it.appraised ? it.real : true) && (it.seanced ? !it.cursed : !it.tells.some((t) => P.CURSE_TELLS.includes(t)));
    E.auditChoose(s, strat === 'careless' ? 'vouch' : clean || (process.env.AUDIT_GAMBLE && likely) ? 'vouch' : 'declare');
  }
}
function finaleBot(s, strat) {
  const F = s.finale;
  if (F.kind === 'death') {
    if (strat !== 'careless') for (const it of s.inv.filter((x) => x.cursed && (x.seanced || x.whispered))) E.finaleGive(s, 0, it.id);
    let g = 0;
    while (F.stage === 'duel' && g++ < 12) {
      const mine = F.mine.map((c, i) => ({ c, i })).filter((x) => !x.c.used);
      if (strat === 'careless') { E.duelPlay(s, mine[Math.floor(E.rnd(s) * mine.length)].i); continue; }
      const need = E.DEATH.need - F.me, left = F.order.length - F.round;
      const odds = mine.map((x) => ({ ...x, p: E.duelOdds(s, x.c.v) })).sort((a, b) => a.c.v - b.c.v);
      const best = Math.max(...odds.map((x) => x.p));
      if (!F.cut && E.cutOdds(s) > best) { E.duelCut(s); continue; }
      if (best < 0.35 && left > need) { E.duelPlay(s, odds[0].i); continue; } // sacrifice the weakest card
      const pickc = odds.find((x) => x.p >= best - 0.1);
      E.duelPlay(s, pickc.i);
    }
  } else {
    F.demands.forEach((d, i) => { const fit = s.inv.filter((it) => E.finaleFits(s, d, it) && !F.demands.some((o) => o.item === it.id)).sort((a, b) => E.worth(a) - E.worth(b))[0]; if (fit && (strat === 'careless' || E.fireValue(fit) < d.credit + d.pen || E.worth(fit) * 0.9 < d.credit + d.pen)) E.finaleGive(s, i, fit.id); });
    E.finaleTalk(s);
    let g = 0;
    while (F.stage === 'haggle' && g++ < 12) {
      if (strat !== 'careless') {
        const m = E.lordMove(s), free = F.cards.map((c, i) => ({ c, i })).filter((x) => !x.c.used);
        const blk = free.find((x) => x.c.kind === 'block'), dsc = free.find((x) => x.c.kind === 'discount'), rnd2 = free.find((x) => x.c.kind === 'round');
        if (blk && m.pct >= 0.08) E.lordCard(s, blk.i); else if (dsc) E.lordCard(s, dsc.i); else if (rnd2) E.lordCard(s, rnd2.i); else if (blk && !m.extra) E.lordCard(s, blk.i);
      }
      { const ev = E.lordEV(s); const how0 = (ev.argue < ev.concede || E.lordMove(s).extra) ? 'argue' : 'concede'; if (strat !== 'careless') { const G = global.__lordStats = global.__lordStats || {}; G[how0] = (G[how0] || 0) + 1; } E.lordRespond(s, strat !== 'careless' && (ev.argue < ev.concede || E.lordMove(s).extra) ? 'argue' : 'concede'); }
    }
  }
  const r = E.finalePay(s);
  if (r && r.renew) E.finaleRenew(s, strat !== 'careless' && E.deedOdds(s) >= +(process.env.DEEDP || 0.6) && E.deedCan(s) ? 'buy' : 'renew');
}
function campaign(strat, seed, char, asc, meta) {
  let s = E.newCampaign({ seedStr: 'c' + seed, char: char || 'quill', asc: asc || 0, meta: meta || {}, relics: process.env.RELICS ? process.env.RELICS.split(',') : [] });
  const order = (process.env.CLAUSES || 'owl,lantern,window,appraiser,consign,lounge,insurance,holiday,bonus').split(',');
  let guard = 0;
  while (guard++ < 40) {
    while (s.phase !== 'win' && s.phase !== 'over' && guard++ < 40) playNight(s, strat);
    const C = s.campaign;
    if (C.over || s.phase === 'over') return s;
    const W = s.weekEnd;
    E.weekPick(s, 'district', W.districts[0]);
    E.weekPick(s, 'clause', strat === 'careless' ? W.clauses[0] : W.clauses.slice().sort((a, b) => order.indexOf(a) - order.indexOf(b))[0]);
    if (W.relics.length) E.weekPick(s, 'relic', W.relics[0]);
    s = E.nextWeek(s);
  }
  return s;
}
function questsAndUpgrades(s, strat) {
  if (E.canAssemble(s) && !process.env.NOLEGENDPLAY) E.assemble(s, process.env.LEGEND_RELIC ? 'relic' : 'keep');
  if (strat !== 'smart' && strat !== 'oracle') return;
  if (E.canCleanse(s)) { const c = E.cleansable(s)[0]; if (c) E.cleanse(s, c.id); }
  if (s.campaign && E.canAtone && E.canAtone(s) && !process.env.NOATONE) { // v2.1: atone in week 4 to keep Death away
    const C = s.campaign;
    for (const it of s.inv.filter((x) => x.cursed && (x.seanced || x.whispered))) if (E.campDeath(C, s) && !C.soul && !s.soulSold) E.atone(s, 'return', it.id);
    if (E.campDeath(C, s) && !C.soul && !s.soulSold && E.campSins(C, s) - 1 <= 3 && s.gold - E.cleanseCost(s) > E.rentFor(s, s.night) * 1.5) E.atone(s, 'cleanse');
  }
  for (const q of (s.quests || []).filter((q) => q.state === 'open')) {
    const it = s.inv.find((x) => E.questFits(s, q, x) && (strat === 'oracle' ? x.real : (x.appraised ? x.real : !P.QUESTS[q.regId].real || true)));
    if (it) E.deliverQuest(s, q.id, it.id);
  }
  if (UPG && s.phase === 'brief' && s.night >= 2 && s.night <= 5) {
    for (const id of (process.env.UPGS ? process.env.UPGS.split(',') : ['lamp', 'bell'])) if (E.canUpgrade(s, id) && s.gold - E.upgradeCost(s, id) > E.rentFor(s, s.night) * 2.5 + 80) E.buyUpgrade(s, id);
  }
}
if (process.env.NO_NMODS) E.NO_NMODS = true;
function run(strat, seed, char, asc, meta, district) {
  const s = E.newRun({ seedStr: 's' + seed, char, asc, meta, mods: process.env.MODS ? process.env.MODS.split(',') : [], district: district || process.env.DISTRICT || 'oldtown', relics: process.env.RELICS ? process.env.RELICS.split(',') : [], noLegend: !!process.env.NOLEGEND });
  let guard = 0;
  while (s.phase !== 'win' && s.phase !== 'over' && guard++ < 20) playNight(s, strat);
  return s;
}
const N = +process.argv[2] || 300;
var UPG = !process.env.NOUPG;
if (process.argv[5]) { const all={gold1:1,gold2:1,focus:1,rep:1,fair:1,gift:1,rent:1}; for (const strat of ['smart','oracle']) for (const asc of [0,1,2,3,4,5]) { let w=0; for (let i=0;i<N;i++){ if(run(strat,i,'quill',asc,all).phase==='win') w++; } console.log('FULL META',strat,'asc',asc,'win%',(100*w/N).toFixed(0)); } process.exit(0); }
for (const strat of ['careless', 'smart', 'oracle']) { let w = 0; for (let i = 0; i < N; i++) if (run(strat, 'fr' + i, 'quill', 0, {}).phase === 'win') w++; console.log('FIRST RUN (no meta)', strat.padEnd(9), 'quill asc0 win%', (100 * w / N).toFixed(0)); }
for (const strat of (process.argv[4] ? [process.argv[4]] : ['careless', 'smart', 'oracle', 'ladder'])) {
  for (const [char, asc] of [['quill', 0], ['gus', 0], ['odile', 0], ['dottie', 0], ['quill', 3]]) {
    let wins = 0, nights = 0, score = 0;
    for (let i = 0; i < N; i++) { const s = run(strat, i, char, asc, { fair: true }); if (s.phase === 'win') wins++; nights += s.nightsDone; score += s.result.score; }
    console.log(strat.padEnd(9), char.padEnd(7), 'asc' + asc, 'win%', (100 * wins / N).toFixed(0).padStart(3), 'avgNights', (nights / N).toFixed(2), 'avgScore', Math.round(score / N));
  }
}
if (process.argv[3]) { for (let i=0;i<5;i++){ const s=run('oracle',i,'quill',0,{fair:true}); console.log(s.history.map(h=>h.gold).join(','), s.phase, 'bought',s.bought,'sold',s.sold,'profit',s.totalProfit);} }
