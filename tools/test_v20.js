// v2.0 "The Long Lease" engine tests: node tools/test_v20.js
require('../js/data.js'); require('../js/engine.js');
const P = globalThis.PAWN, E = P.E;
let fails = 0; const A = (c, m) => { if (!c) { fails++; console.error('FAIL', m); } else console.log('ok  ', m); };
const camp = (seed, o) => E.newCampaign(Object.assign({ seedStr: seed, meta: {} }, o || {}));
function toBoss(s, gold) { s.night = E.lastNight(s); s.nightsDone = s.night - 1; s.gold = gold; s.phase = 'midnight'; s.mid = { lines: [], event: null, resolved: true }; s.hold = null; return E.payRent(s); }
function beatCollector(s) { let g = 0; while (s.phase === 'boss' && g++ < 12) { const B = s.boss; if (B.countered && B.round + 1 >= E.acceptFrom(s)) E.bossAccept(s, []); else E.bossOffer(s, Math.min(s.gold, B.ask), []); } }

A(/^2\./.test(P.VERSION), 'version 2.x');
// structure
let s = camp('t1');
A(s.campaign && s.campaign.week === 1 && s.len === 5 && E.lastNight(s) === 5, 'week 1 is 5 nights');
A(E.weekBoss(s) === 'collector', 'week 1 boss: the Collector');
A(JSON.stringify(P.CAMPAIGN.weeks) === '[5,6,6,7]' && P.CAMPAIGN.bosses.join() === 'collector,inspector,rival,landlord', 'weeks 5/6/6/7; Collector, Inspector, Rival, Landlord');
A(Object.keys(P.CLAUSES).length >= 8 && Object.values(P.CLAUSES).every((c) => c.perk && c.bad), '≥8 lease clauses, each a perk and a drawback');
A(Object.keys(s.nmods).every((n) => +n >= 2 && +n <= 4), 'omens only on nights 2..len-1');
const n7 = E.newRun({ seedStr: 'n', meta: {} }); A(n7.len === 7 && !n7.campaign && E.weekBoss(n7) === 'collector', 'normal runs unchanged (7 nights, the Collector)');
A(E.rentFor(s, 1) === E.rentFor(n7, 1), 'week 1 rent = normal rent');
// week 1 → interlude
s.inv.push(E.genItem(s, 3, 'honest', null, { real: true, cursed: false }));
toBoss(s, 2000); A(s.phase === 'boss', 'night 5 dawn: the Collector');
const stockWorth = s.inv.reduce((a, it) => a + Math.round(E.worth(it) * 0.6), 0);
beatCollector(s);
A(s.phase === 'win' && s.result.campaign && !s.result.campaign.over, 'beating the Collector wins week 1, not the lease');
const W = s.weekEnd;
A(W && W.sale >= 0 && s.inv.length === 0, 'leftover stock sold at the week\u2019s end');
A(W.kept === Math.round(150 + 0.25 * (W.before - 150)) && W.deposit === W.before - W.kept && s.campaign.deposit === W.deposit, 'gold capped at 150 + 25% of the surplus; the rest is the lease deposit');
A(W.districts.length === 2 && W.clauses.length === 2 && W.relics.length === 3 && W.letter.indexOf('Grimshaw') > 0, 'interlude: 2 districts, 2 clauses, 3 relics, a letter');
A(W.districts.every((d) => W.nmods[d] && Object.keys(W.nmods[d]).every((n) => +n >= 2 && +n <= 5)), 'each district shows its omen mix');
A(!E.weekReady(s), 'not ready before picking');
E.weekPick(s, 'district', W.districts[1]); E.weekPick(s, 'clause', W.clauses[0]); E.weekPick(s, 'relic', W.relics[0]);
A(E.weekReady(s), 'ready after picking');
s.regs.marrow = { rel: 2, mem: '', met: 2 }; s.ups.lamp = 1; s.loan = { amt: 30, repay: 40, marker: true, parts: [[6, 20]], dueNight: 6 };
const goldBefore = s.gold, dist = W.districts[1], clause = W.clauses[0], relic = W.relics[0], nm = W.nmods[dist];
const s2 = E.nextWeek(s);
A(s2.campaign.week === 2 && s2.len === 6 && E.weekBoss(s2) === 'inspector', 'week 2: 6 nights, Inspector Grimshaw');
A(s2.district === dist && s2.campaign.clause === clause && JSON.stringify(s2.nmods) === JSON.stringify(nm), 'picked district, clause and its previewed omens');
A(s2.campaign.relics.includes(relic) && s2.relics.includes(relic) && E.campSlots(s2.campaign) === 2, 'relic pick joins the lease; +1 slot');
A(s2.regs.marrow && s2.regs.marrow.rel === 2 && s2.ups.lamp === 1, 'regulars, hearts and upgrades carry over');
A(s2.loan && s2.loan.parts[0][0] === 1 && s2.loan.parts[0][1] === 20 && E.loanDue(s2, 1) === 20, 'marker debt carries into next week\u2019s first dawn');
A(s2.gold >= E.campFloor(s2.campaign) - 30, 'a week starts with at least the float (minus clause)');
A(s2.campaign.log.length === 1 && s2.campaign.log[0].ok, 'week log');
const base2 = E.newCampaign({ seedStr: 'r' }); base2.campaign.week = 2; base2.len = 6; base2.campaign.clause = null;
A(E.rentFor(base2, 1) > E.rentFor(n7, 1), 'rent restarts each week from a higher base');
// marker parts carry
const mk = camp('mk'); mk.night = 3; mk.phase = 'brief'; A(JSON.stringify(E.markerParts(mk, 50)) === '[[4,25],[6,25]]', 'a late marker\u2019s second half is due next week (night len+1)');
// clauses
const c1 = camp('c1'); c1.campaign.clause = 'window'; const sm = E.shelfMax(c1); c1.campaign.clause = null; A(E.shelfMax(c1) === sm + 1, 'Bay Window: −1 shelf');
c1.campaign.clause = 'holiday'; A(E.rentFor(c1, 1) === 0 && E.rentFor(c1, 2) === 0 && E.rentFor(c1, 3) > 0, 'Rent Holiday: nights 1-2 free');
c1.campaign.clause = 'lantern'; const lr = E.rentFor(c1, 3); c1.campaign.clause = null; A(lr > E.rentFor(c1, 3), 'Late Hours: rent +10%');
c1.campaign.clause = 'appraiser'; c1.used = {}; A(E.toolCost(c1, 'appraise') === 0, 'House Appraiser: first Appraise free');
// cursed sales
const cs = camp('cs'); cs.night = 1; E.beginBuying(cs); while (cs.phase === 'buy') { E.dismissSeller(cs); E.next(cs); }
const cit = E.genItem(cs, 3, 'honest', null, { real: true, cursed: true }); cit.paid = 5; cs.inv.push(cit);
const tb = cs.buyers.findIndex((b) => b.type === 'tourist' || b.type === 'collector');
if (tb >= 0) { cs.bIdx = tb; cs.cur = { kind: 'buyer', b: cs.buyers[tb], done: false, patience: 9 }; cs.cur.b.want = cit.cat; const mp = E.maxPay(cs, cs.cur.b, cit); E.offerSell(cs, cit.id, Math.max(5, Math.floor(mp * 0.5))); A(cs.cursedSales === 1, 'selling a curse to a tourist/collector counts as a sin'); }
else A(true, 'no tourist tonight (skip)');
A(E.campDeath({ cursedSales: 4 }) && !E.campDeath({ cursedSales: 3 }) && E.campDeath({ soul: true }), 'Death: more than 3 sins, or a sold soul');
// soul in week 1 keeps the lease alive, Death waits
const so = camp('so'); toBoss(so, 50); E.bossSoul(so); A(so.phase === 'win' && so.campaign.soul && so.weekEnd && so.weekEnd.nextBoss === 'inspector', 'selling your soul to the Collector survives week 1');
// Inspector
const ins = E.newCampaignAt('inspector', { seedStr: 'ins' });
A(ins.phase === 'inspector' && ins.audit && ins.audit.ids.length === 5, '?boss=inspector: audit of 5 items');
const fake = ins.inv.find((x) => !x.real), stolen = ins.inv.find((x) => x.stolen);
let guard = 0, r0 = ins.rep, sawVouchFake = false, sawDeclStolen = false;
while (!ins.audit.done && guard++ < 10) {
  const it = E.auditItem(ins);
  if (it === fake) { const f0 = ins.audit.fines; E.auditChoose(ins, 'vouch'); sawVouchFake = ins.audit.fines > f0 && !ins.inv.includes(it) && ins.rep === r0 - 1; }
  else if (it === stolen) { const f0 = ins.audit.fines; E.auditChoose(ins, 'declare'); sawDeclStolen = ins.audit.fines === f0 && !ins.inv.includes(it); }
  else E.auditChoose(ins, 'declare');
}
A(sawVouchFake, 'swearing a fake is clean: 60% fine, −1 Rep, confiscated');
A(sawDeclStolen, 'owning up to stolen goods: confiscated, no fine');
A(ins.audit.done && E.dueFor(ins, ins.night) === ins.audit.rent + ins.audit.fines - ins.audit.rebate, 'due = rent + fines − rebates');
const ins2 = E.newCampaignAt('inspector', { seedStr: 'ins2' }); for (const it of ins2.inv) { it.real = true; it.cursed = false; it.stolen = false; }
while (!ins2.audit.done) E.auditChoose(ins2, 'vouch');
A(ins2.audit.clean === 5 && ins2.audit.seal && ins2.audit.rebate > 0, 'clean stock: rebates and Grimshaw\u2019s Seal');
ins2.gold = 9999; E.payRent(ins2); A(ins2.phase === 'win' && ins2.weekEnd, 'paying Grimshaw wins week 2');
E.weekPick(ins2, 'district', ins2.weekEnd.districts[0]); E.weekPick(ins2, 'clause', ins2.weekEnd.clauses[0]); E.weekPick(ins2, 'relic', ins2.weekEnd.relics[0]);
const w3 = E.nextWeek(ins2); A(w3.campaign.seal && E.questPay({ base: 100, paid: 100, real: true, est: [90, 110] }, { pay: 0.5, basis: 'base' }, w3) === Math.round(Math.max(10, Math.min(50, 200)) * 1.5), 'the Seal: requests pay +50% next week');
A(E.weekBoss(w3) === 'rival' && w3.len === 6, 'week 3: the Rival');
// Rival
const rv = E.newCampaignAt('rival', { seedStr: 'rv' });
A(rv.phase === 'brief' && rv.rival && rv.rival.lots.length === 3 && rv.sellers.length === 0, '?boss=rival: auction night, 3 lots, no sellers');
A(rv.buyers.filter((b) => b.lotHunter).length === 2, 'two auction-goers come for the lots');
rv.regs = { marrow: { rel: 1, mem: '', met: 1 }, eddie: { rel: 3, mem: '', met: 2 } };
rv.gold = 5000; E.beginBuying(rv); A(rv.phase === 'rival' && rv.cur && rv.cur.lot, 'the auction opens');
let L = E.rivalLot(rv); A(E.rivalBid(rv, L.bid).outcome === 'invalid', 'a bid must beat hers by a step');
const tie = E.rivalBid(rv, L.herMax); A(tie.outcome === 'raised' && L.bid === L.herMax && rv.inv.length === 0, 'at her limit she matches; ties go to her');
const g0 = rv.gold, win = E.rivalBid(rv, L.herMax + L.step); A(win.outcome === 'won' && rv.gold === g0 - (L.herMax + L.step) && rv.inv.includes(L.item), 'outbid her limit: the lot is yours, paid in gold');
E.rivalNext(rv); E.rivalFold(rv); E.rivalNext(rv); E.rivalFold(rv); E.rivalNext(rv);
A(rv.rival.done && rv.rival.wins === 1 && rv.rival.poached === 'marrow' && rv.campaign.poached.includes('marrow') && !rv.campaign.poached.includes('eddie'), 'won 1 of 3: she poaches a regular below 3 ❤️ (3 ❤️ is safe)');
E.rivalClose(rv); A(rv.phase === 'sell', 'then the midnight trade');
const rv2 = E.newCampaignAt('rival', { seedStr: 'rv2' }); rv2.gold = 9999; rv2.regs = { marrow: { rel: 0, mem: '', met: 1 } }; E.beginBuying(rv2);
for (let i = 0; i < 3; i++) { const l = E.rivalLot(rv2); E.rivalBid(rv2, l.herMax + l.step); E.rivalNext(rv2); }
A(rv2.rival.wins === 3 && !rv2.rival.poached, 'win 2+ lots: nobody is poached');
// Landlord
const ll = E.newCampaignAt('landlord', { seedStr: 'll' });
A(ll.phase === 'finale' && ll.finale.kind === 'landlord' && ll.finale.demands.length === 3, '?boss=landlord: the lease + 3 demands');
const t0 = E.finaleTotal(ll), F = ll.finale;
A(t0 === F.sum + F.demands.reduce((a, d) => a + d.pen, 0), 'unmet demands add a fee');
const di = F.demands.findIndex((d) => ll.inv.some((it) => E.finaleFits(ll, d, it)));
if (di >= 0) { const it = ll.inv.find((x) => E.finaleFits(ll, F.demands[di], x)); E.finaleGive(ll, di, it.id); A(E.finaleTotal(ll) === t0 - F.demands[di].credit - F.demands[di].pen, 'handing over a fitting piece takes its credit off'); }
else A(true, 'no fitting piece (skip)');
ll.gold = 99999; E.finalePay(ll);
A(ll.phase === 'win' && ll.campaign.ending === 'lease' && ll.result.campaign.over && ll.result.campaign.weeks === 4, 'paying the Landlord: the lease is yours (4/4 weeks)');
A(ll.result.score === ll.campaign.total && ll.campaign.total >= P.CAMPAIGN.endBonus.lease, 'lease score = weeks + deposit + ending bonus');
// Death
const dd = E.newCampaignAt('death', { seedStr: 'dd' });
A(dd.phase === 'finale' && dd.finale.kind === 'death', '?boss=death: Death comes instead');
const p0 = E.finaleTotal(dd), cur = dd.inv.filter((x) => x.cursed && x.seanced);
E.finaleGive(dd, 0, cur[0].id); A(E.finaleTotal(dd) === Math.max(0, p0 - E.deathCredit(cur[0])), 'a known curse goes back at 1.5× its worth');
const pr = dd.finale.price; E.finaleDeck(dd); A(dd.finale.deck && dd.finale.price !== pr && E.finaleDeck(dd) === null, 'one cut of the deck (±30%)');
dd.gold = 0; dd.inv = dd.inv.filter((x) => dd.finale.given.includes(x.id)); E.finalePay(dd);
A(dd.phase === 'over' && dd.campaign.ending === 'taken', 'can\u2019t pay Death: taken (alternate ending)');
const db = E.newCampaignAt('death', { seedStr: 'db' }); db.gold = 99999; E.finalePay(db); A(db.campaign.ending === 'bargain' && db.result.win, 'pay Death: the bargain ending');
// losing a week ends the lease
const lw = camp('lw'); toBoss(lw, 0); lw.inv = []; let gg = 0; while (lw.phase === 'boss' && gg++ < 9) E.bossWalk(lw);
A(lw.phase === 'over' && lw.campaign.over && lw.campaign.ending === 'fell' && lw.result.campaign.weeks === 0, 'losing week 1 ends the lease');
// save / load
const rt = E.deserialize(E.serialize(s2)); A(rt && rt.campaign && rt.campaign.week === 2 && rt.len === 6, 'campaign week state survives save/load');
const rt2 = E.deserialize(E.serialize(rv)); A(rt2 && rt2.rival && rt2.rival.done, 'auction state survives save/load');
console.log(fails ? fails + ' FAILED' : 'all v2.0 tests passed'); process.exit(fails ? 1 : 0);
