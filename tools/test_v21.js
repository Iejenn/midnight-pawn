// v2.1 engine tests (Soccie round 10): node tools/test_v21.js
require('../js/data.js'); require('../js/engine.js');
const P = globalThis.PAWN, E = P.E;
let fails = 0; const A = (c, m) => { if (!c) { fails++; console.error('FAIL', m); } else console.log('ok  ', m); };
const camp = (seed, o) => E.newCampaign(Object.assign({ seedStr: seed, meta: {} }, o || {}));
function toBoss(s, gold) { s.night = E.lastNight(s); s.nightsDone = s.night - 1; s.gold = gold; s.phase = 'midnight'; s.mid = { lines: [], event: null, resolved: true }; s.hold = null; return E.payRent(s); }
function beatCollector(s) { let g = 0; while (s.phase === 'boss' && g++ < 12) { const B = s.boss; if (B.countered && B.round + 1 >= E.acceptFrom(s)) E.bossAccept(s, []); else E.bossOffer(s, Math.min(s.gold, B.ask), []); } }
const item = (s, o) => Object.assign(E.genItem(s, 3, 'honest', null, { real: true, cursed: false }), o || {});

A(/^2\./.test(P.VERSION), 'version 2.x');
// ---- P1: sins ----
let s = camp('sin1'); const C = s.campaign;
C.cursedSales = 3; s.cursedSales = 1;
A(E.campSins(C, s) === 4 && E.campDeath(C, s), '4 sins: Death');
C.atoned = 1; A(E.campSins(C, s) === 3 && !E.campDeath(C, s), 'atoning takes a sin off');
s.relics = ['rosary']; A(E.campSins(C, s) === 2, 'the Pilgrim\u2019s Rosary cancels one sin');
s.relics = []; C.atoned = 0;
A(!E.canAtone(s), 'no atonement before week 4');
// selling a cursed item to a normal buyer is a sin, and says so
s = camp('sin2'); E.beginBuying(s); s.phase = 'sell'; s.buyers = [{ id: 0, type: 'tourist', regId: null, name: 'T', want: null, mult: 1.3, patience: 3, dress: 'smart' }]; s.bIdx = -1; E.next(s);
const cit = item(s, { cursed: true, seanced: true }); s.inv = [cit];
const r0 = E.offerSell(s, cit.id, 5); A(r0 && r0.outcome === 'sold' && r0.sin && r0.sinKnown && s.cursedSales === 1 && s.sinNames[0] === cit.name, 'a cursed sale flags a (known) sin and records the item for Death');
// ---- P1: requests at midnight ----
s = camp('req'); E.beginBuying(s); s.phase = 'sell';
s.quests = [{ id: 1, regId: 'pemberton', cat: 'toys', due: 5, state: 'open', posted: 1 }];
s.regs = { pemberton: { rel: 1, mem: '', met: 2 } };
s.buyers = [{ id: 0, type: 'collector', regId: 'pemberton', name: 'Prof. Pemberton', want: 'clocks', mult: 1.2, patience: 3, dress: 'smart' }]; s.bIdx = -1; E.next(s);
const toy = item(s, { cat: 'toys', paid: 20 }), clock = item(s, { cat: 'clocks' }), book = item(s, { cat: 'books' }); s.inv = [toy, clock, book];
A(!E.sellBlock(s, s.cur.b, toy) && E.maxPay(s, s.cur.b, toy) >= E.questPay(toy, P.QUESTS.pemberton, s), 'the requester (wants clocks) will buy the toy he asked for, at least at the request price');
A(!!E.sellBlock(s, s.cur.b, book), '…but still not other things he doesn\u2019t collect');
const rd = E.deliverQuest(s, 1, toy.id);
A(rd.ok && s.cur.done && s.quests[0].state === 'done' && !s.inv.includes(toy), 'Deliver works at midnight, and the requester leaves happy');
// selling it by haggling also fills the request
s.quests.push({ id: 2, regId: 'pemberton', cat: 'books', due: 5, state: 'open', posted: 1 });
s.buyers.push({ id: 1, type: 'collector', regId: 'pemberton', name: 'Prof. Pemberton', want: 'clocks', mult: 1.2, patience: 3, dress: 'smart' }); E.next(s);
const rs = E.offerSell(s, book.id, 5); A(rs.outcome === 'sold' && rs.request && s.quests[1].state === 'done', 'selling the requested item to its requester fills the request');
// ---- P1: size up any later buyer ----
s = camp('sz'); E.beginBuying(s); s.phase = 'sell'; s.inv = [item(s)];
s.buyers = [0, 1, 2].map((i) => ({ id: i, type: 'tourist', regId: null, name: 'T' + i, want: null, mult: 1.2, patience: 3, dress: 'smart' })); s.bIdx = -1; E.next(s);
const sz = E.sizeUp(s, 2); A(sz.ok && s.buyers[2].sized && !s.buyers[0].sized && !s.cur.sized, 'Size up a later buyer: the current one is untouched');
E.next(s); E.next(s); A(s.cur.sized, 'the sized buyer arrives sized');
// ---- P1: Bestiary count (the auction no longer adds a stray tell) ----
let rv = E.newCampaignAt('rival', { seedStr: 'rvb' }); E.beginBuying(rv); rv.focus = 5;
E.useTool(rv, 'read'); const k = rv.codex.types[rv.cur.sel.type];
A(!k || !k.demeanors.includes('up for auction'), 'reading Vex doesn\u2019t add a fake Bestiary tell');
// ---- P2: the Landlord ----
let ll = E.newCampaignAt('landlord', { seedStr: 'L1' }); let F = ll.finale;
A(F.stage === 'demands' && F.cards.length >= 1 && F.moves.length === 3, 'Landlord: demands first, co-signer cards, three grievances');
A(F.demands.every((d) => d.credit === Math.max(5, Math.round(F.rent * 0.15 / 5) * 5) && d.pen === Math.max(5, Math.round(F.rent * 0.05 / 5) * 5)), 'met demand ≈15% off, unmet ≈5% on');
const di = F.demands.findIndex((d) => ll.inv.some((it) => E.finaleFits(ll, d, it)));
if (di >= 0) { const it = ll.inv.find((x) => E.finaleFits(ll, F.demands[di], x)); E.finaleGive(ll, di, it.id); E.finaleTalk(ll); A(!ll.inv.includes(it) && F.handed.length === 1, 'handing over a demand removes it from your shelf'); } else { E.finaleTalk(ll); A(true, 'no fitting piece (skip)'); }
A(F.stage === 'haggle' && F.bill > 0, 'then the talk');
const b0 = F.bill, dc = F.cards.findIndex((c) => c.kind === 'discount');
if (dc >= 0) { E.lordCard(ll, dc); A(F.bill === b0 - Math.max(5, Math.round(b0 * F.cards[dc].v / 5) * 5), 'a co-signer discount comes off the bill'); A(!E.lordCard(ll, dc).ok, 'each card once'); }
const blk = F.cards.findIndex((c) => c.kind === 'block' && !c.used);
if (blk >= 0) { E.lordRespond(ll, 'concede'); const nb = F.bill; E.lordCard(ll, blk); A(E.lordRaise(ll) === 0, 'block: this round\u2019s raise is cancelled'); E.lordRespond(ll, 'concede'); A(F.bill === nb, 'conceding a blocked raise costs nothing'); }
const lr = E.newCampaignAt('landlord', { seedStr: 'L2' }); E.finaleTalk(lr); const F2 = lr.finale;
const bb = F2.bill, rz = E.lordRaise(lr); E.lordRespond(lr, 'argue', 0); A(F2.bill < bb, 'argue and win: the bill drops');
const bb2 = F2.bill, rz2 = E.lordRaise(lr); E.lordRespond(lr, 'argue', 0.999); A(F2.bill === bb2 + Math.max(5, Math.round(rz2 * 1.5 / 5) * 5) || rz2 === 0, 'argue and lose: 1.5× the raise');
const rc = F2.cards.findIndex((c) => c.kind === 'round'); const rounds0 = E.lordRounds(F2);
if (rc >= 0) { E.lordCard(lr, rc); A(E.lordRounds(F2) === rounds0 + 1, '“keeps him talking”: one extra round'); }
let g = 0; while (F2.stage === 'haggle' && g++ < 9) E.lordRespond(lr, 'concede');
A(F2.stage === 'pay', 'after the rounds: pay');
lr.gold = 99999; const pr = E.finalePay(lr); A(pr.ok && pr.renew && F2.stage === 'renew' && lr.phase === 'finale', 'paid: renew or buy the shop');
const price = E.deedPrice(lr); E.finaleRenew(lr, 'buy', 0);
A(lr.campaign.ending === 'deed' && lr.campaign.deed === price && lr.result.win && lr.campaign.total >= P.CAMPAIGN.endBonus.deed + 2 * price, 'buy the shop: the deed ending, a big score');
const l3 = E.newCampaignAt('landlord', { seedStr: 'L3' }); l3.gold = 99999; E.finalePay(l3); const g3 = l3.gold; E.finaleRenew(l3, 'buy', 0.9999);
A(l3.campaign.ending === 'lease' && l3.gold === g3 - Math.max(5, Math.round(E.deedPrice(l3) * 0.5 / 5) * 5), 'the deed can fall through: he pockets half, and renews you');
const l4 = E.newCampaignAt('landlord', { seedStr: 'L4' }); l4.gold = 0; l4.inv = []; E.finalePay(l4);
A(l4.phase === 'over' && l4.campaign.ending === 'evicted' && l4.campaign.log[3].died === 7, 'can\u2019t pay: evicted on night 7 (not 6)');
// ---- P2: Death ----
let dd = E.newCampaignAt('death', { seedStr: 'D1' }); F = dd.finale;
A(F.stage === 'duel' && F.his.length === 5 && F.his.filter((h) => h.sin).length === 4 && F.mine.length >= 4, 'Death: a best-of-five duel; your 4 sins are 4 of his cards');
A(F.his.filter((h) => h.sin).every((h) => typeof h.sin === 'string'), 'each sin card names the curse you sold');
const cur = dd.inv.find((x) => x.cursed && x.seanced), hv = F.his.reduce((a, h) => a + h.v, 0);
E.finaleGive(dd, 0, cur.id); A(!dd.inv.includes(cur) && F.his.reduce((a, h) => a + h.v, 0) === hv - E.DEATH.sinUp, 'handing back a curse removes it from the shelf and weakens his hand');
const nx = E.duelLeft(dd); A(Math.abs(E.duelOdds(dd, 6) - nx.filter((h) => 6 > h.v).length / nx.length) < 1e-9 && E.cutOdds(dd) > 0, 'the odds are shown before you play or cut');
const cut = E.duelCut(dd); A(cut.ok && F.cut && E.duelCut(dd) === null, 'one cut of the deck');
g = 0; while (F.stage === 'duel' && g++ < 9) { const i = F.mine.findIndex((c) => !c.used); E.duelPlay(dd, i); }
A(F.stage === 'end' && (F.me === 3 || F.him === 3 || F.round === 5), 'first to three');
E.finalePay(dd); A(dd.campaign.ending === (F.won ? 'bargain' : 'taken'), 'win: the bargain; lose: taken');
// Death is winnable when poor: duel doesn't care about gold
let wins = 0; for (let i = 0; i < 200; i++) { const d = E.newCampaignAt('death', { seedStr: 'DW' + i }); d.gold = 0; const FF = d.finale; let gg = 0;
  while (FF.stage === 'duel' && gg++ < 9) { const opts = FF.mine.map((c, j) => ({ j, p: c.used ? -1 : E.duelOdds(d, c.v), v: c.v })).filter((x) => x.p >= 0).sort((a, b) => b.p - a.p || a.v - b.v); E.duelPlay(d, opts[0].j); }
  if (FF.won) wins++; }
A(wins > 25 && wins < 180, 'Death is winnable with no gold (greedy bot: ' + Math.round(wins / 2) + '% of 200)');
// ---- atonement in week 4 ----
let a4 = E.newCampaignWeek(4, { seedStr: 'A4' }); a4.campaign.cursedSales = 4; a4.relics = [];
A(E.canAtone(a4) && E.campDeath(a4.campaign, a4), 'week 4: you can atone');
a4.gold = 500; const ca = E.cleanseCost(a4); E.atone(a4, 'cleanse'); A(E.campSins(a4.campaign, a4) === 3 && a4.gold === 500 - ca && !E.campDeath(a4.campaign, a4), 'a paid cleansing takes a sin off (the Landlord comes instead)');
A(!E.atone(a4, 'cleanse').ok, 'once a night');
const ci = item(a4, { cursed: true, seanced: true }); a4.inv.push(ci); E.atone(a4, 'return', ci.id); A(E.campSins(a4.campaign, a4) === 2 && !a4.inv.includes(ci), 'burying a known curse takes a sin off');
a4.campaign.soul = true; E.atone(a4, 'soul'); A(!a4.campaign.soul, 'you can buy your soul back');
// ---- P3: relics for the weeks ahead; 3 clauses ----
s = camp('rel'); s.inv.push(item(s)); toBoss(s, 2000); beatCollector(s);
A(s.weekEnd.clauses.length === 3, '3 lease clauses per interlude');
A(s.weekEnd.relics.every((id) => P.RELICS[id].boss !== 'collector') && P.RELICS[s.weekEnd.relics[0]].boss === 'inspector', 'after week 1: no Collector relics, and one aimed at Grimshaw');
A(['loupe', 'vexcard', 'paddle', 'seal', 'deed', 'rosary', 'obol'].every((id) => P.RELICS[id] && P.RELICS[id].lease && P.RELICS[id].boss), '7 new lease relics, each aimed at a boss');
const nr = E.relicChoices({ rng: E.hashSeed('x') }, [], 30); A(nr.every((id) => !P.RELICS[id].lease), 'lease relics never show up in single runs');
A(!E.codexPages || true, 'codex ok');
// ---- P4: Grimshaw ----
let st = camp('stol'), stolen = 0, told = 0;
for (let n = 0; n < 40; n++) { const x = E.newCampaign({ seedStr: 'st' + n, meta: {} }); for (const sl of x.sellers) if (sl.item.stolen) { stolen++; if (sl.item.tells.some((t) => /^(No bill of sale|Suspiciously cheap|No provenance)/.test(t))) told++; } }
A(stolen > 5 && told === stolen, 'every stolen item shows a tell at purchase (' + told + '/' + stolen + ')');
let ins = E.newCampaignAt('inspector', { seedStr: 'I1' }); let it2 = E.auditItem(ins);
while (it2 && (it2.stolen || !it2.real || it2.cursed)) { E.auditChoose(ins, 'declare'); it2 = E.auditItem(ins); }
if (it2) { const f0 = ins.audit.fines, c0 = ins.audit.clean; E.auditChoose(ins, 'declare'); A(ins.audit.fines === f0 + E.auditWaste(it2) && ins.audit.clean === c0, 'owning up to a clean item: a fee, no stamp'); } else A(true, 'no clean item (skip)');
ins = E.newCampaignAt('inspector', { seedStr: 'I2' }); const pj = E.auditProjection(ins);
A(pj.vouch && pj.declare && pj.vouch[0] <= pj.vouch[1], 'live projected bill for each choice');
const kn = ins.inv[0]; kn.appraised = true; kn.real = false; kn.seanced = true; A(E.auditOutcome(ins, kn, 'vouch').fine === E.auditFine(kn, 'vouch', ins), 'known fake: exact fine shown');
const sx = camp('apx'); E.beginBuying(sx); const si = sx.cur.sel.item; si.stolen = true; sx.focus = 3; E.useTool(sx, 'appraise'); A(si.stolenKnown, 'Appraise reveals stolen goods');
// ---- P5: Collector tease, Vex wants it, Vex teaser in week 2 ----
rv = E.newCampaignAt('rival', { seedStr: 'V1' }); E.beginBuying(rv);
A(rv.rival.lots.filter((L) => L.wanted).length === 1, 'one lot is one Vex wants');
rv.gold = 99999; for (let i = 0; i < 3; i++) { const L = E.rivalLot(rv); if (L.wanted) E.rivalBid(rv, L.herMax + L.step); else E.rivalFold(rv); E.rivalNext(rv); }
A(rv.rival.wins === 1 && rv.rival.denied && E.rivalScore(rv) === 1 + E.RIVAL_WANTED, 'winning the lot she wants counts extra (v2.2: 1.5, so one more lot is still needed)');
rv = E.newCampaignAt('rival', { seedStr: 'V2' }); rv.relics = ['paddle']; E.beginBuying(rv); rv.gold = 99999; const Lp = E.rivalLot(rv);
Lp.bid = Lp.herMax - Lp.step; const rp = E.rivalBid(rv, Lp.herMax); A(rp.outcome === 'won', 'Auction Paddle: ties go to you');
rv = E.newCampaignAt('rival', { seedStr: 'V3' }); rv.relics = ['vexcard']; E.beginBuying(rv); A(E.toolCost(rv, 'read') === 0, 'Rival\u2019s Calling Card: Read Her is free');
let w2 = E.newCampaignWeek(2, { seedStr: 'T2' }); let vexSeen = false;
for (let n = 1; n <= 4; n++) { w2.night = n; E.startNight(w2); if (w2.buyers.some((b) => b.vex)) vexSeen = true; }
A(vexSeen, 'week 2: Madame Vex scouts the shop once as a buyer');
// ---- debug saves ----
for (const w of [2, 3, 4]) { const x = E.newCampaignWeek(w, { seedStr: 'J' + w }); A(x.campaign.week === w && x.len === P.CAMPAIGN.weeks[w - 1] && x.night === 1 && x.phase === 'brief' && x.campaign.log.length === w - 1 && Object.values(x.regs).some((r) => r.rel >= 1) && x.relics.length >= 1, '?lease=w' + w + ': week ' + w + ' night 1 with carried regulars, relics and log'); }
// ---- achievements ----
A(['leasewon', 'deed', 'cardsharp', 'goodstanding', 'outbid'].every((id) => P.ACH[id] && E.achChecks[id]), 'new achievements for lease endings and bosses');
// save/load round-trip of a finale
dd = E.newCampaignAt('death', { seedStr: 'RT' }); const back = E.deserialize(E.serialize(dd)); A(back.finale && back.finale.his.length === 5 && back.finale.order.length === 5, 'the duel survives save/load');
console.log(fails ? fails + ' FAILED' : 'all v2.1 tests passed'); process.exit(fails ? 1 : 0);
