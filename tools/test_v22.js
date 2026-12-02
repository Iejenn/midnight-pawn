// v2.2 engine tests (Soccie round 11, pre-share polish): node tools/test_v22.js
require('../js/data.js'); require('../js/engine.js');
const P = globalThis.PAWN, E = P.E;
let fails = 0; const A = (c, m) => { if (!c) { fails++; console.error('FAIL', m); } else console.log('ok  ', m); };
const camp = (seed, o) => E.newCampaign(Object.assign({ seedStr: seed, meta: {} }, o || {}));
const item = (s, o) => Object.assign(E.genItem(s, 3, 'honest', null, { real: true, cursed: false }), o || {});
const curse = (s, o) => item(s, Object.assign({ cursed: true, seanced: true, paid: 10 }, o || {}));
const sins = (s) => E.campSins(s.campaign, s);
function selling(s, type, o) { E.beginBuying(s); s.phase = 'sell'; s.reviews = []; s.troubles = []; s.buyers = [Object.assign({ id: 0, type, regId: null, name: 'B', want: null, mult: 1.6, patience: 3, dress: 'smart' }, o || {})]; s.bIdx = -1; E.next(s); }
function toBoss(s, gold) { s.night = E.lastNight(s); s.nightsDone = s.night - 1; s.gold = gold; s.phase = 'midnight'; s.mid = { lines: [], event: null, resolved: true }; s.hold = null; return E.payRent(s); }

A(/^2\.2/.test(P.VERSION), 'version 2.2');
/* ---- 2) one sin rule, every path ---- */
let s;
for (const [type, want, exp] of [['tourist', null, 1], ['fence', null, 1], ['junk', null, 1], ['occultist', null, 0]]) {
  s = camp('sb-' + type); selling(s, type, { want }); const it = curse(s); s.inv = [it];
  const r = E.offerSell(s, it.id, 5); A(r && r.outcome === 'sold' && sins(s) === exp && !!r.sin === !!exp, `a known curse sold to a ${type}: ${exp ? '+1 sin' : 'no sin'}`);
}
s = camp('sb-unk'); selling(s, 'tourist'); let it = curse(s, { seanced: false }); s.inv = [it];
let r = E.offerSell(s, it.id, 5); A(r.outcome === 'sold' && sins(s) === 1 && s.sinLog[0].known === false && s.sinLog[0].to === 'a buyer', 'an unknown curse sold to a buyer still counts (and the log says you didn\u2019t know)');
A(s.sinFresh === 1, 'the UI is told about it (sinFresh)');
// fire sale
s = camp('sf'); it = curse(s); const ok = item(s); s.inv = [it, ok]; s.phase = 'firesale'; s.fire = { due: 9999 }; s.fireLog = [];
E.fireSell(s, it.id); A(sins(s) === 1 && s.fireLog[0].sin === true, 'dumping a curse in a fire sale: +1 sin');
E.fireSell(s, ok.id); A(sins(s) === 1, 'dumping a clean item: no sin');
// requests
s = camp('sq'); E.beginBuying(s); s.phase = 'brief'; it = curse(s, { cat: 'toys' }); s.inv = [it];
s.quests = [{ id: 1, regId: 'pemberton', cat: 'toys', due: 5, state: 'open', posted: 1 }]; s.regs = { pemberton: { rel: 1, mem: '', met: 2 } };
r = E.deliverQuest(s, 1, it.id); A(r.ok && sins(s) === 1, 'a cursed item delivered for an ordinary request: +1 sin');
s = camp('sq2'); E.beginBuying(s); s.phase = 'brief'; it = curse(s); s.inv = [it];
s.quests = [{ id: 2, regId: 'ash', cat: null, due: 5, state: 'open', posted: 1 }]; s.regs = { ash: { rel: 1, mem: '', met: 2 } };
r = E.deliverQuest(s, 2, it.id); A(r.ok && sins(s) === 0, 'Brother Ash (an Occultist) asking for a curse: no sin');
// the Collector
s = camp('sc'); it = curse(s, { real: true }); s.inv = [it]; toBoss(s, 3000);
let g = 0; while (s.phase === 'boss' && g++ < 12) { const B = s.boss, ids = s.inv.includes(it) ? [it.id] : []; if (B.countered && B.round + 1 >= E.acceptFrom(s)) E.bossAccept(s, ids); else E.bossOffer(s, Math.min(s.gold, B.ask), ids); }
A(s.boss.items.length === 1 && s.boss.sins.length === 1 && s.campaign.cursedSales === 1, 'handing a curse to the Collector: +1 sin (counted into the lease)');
const sw = camp('sw'); sw.boss = { variant: 'widow' }; A(!E.sinTo(sw, curse(sw), 'collector') && E.sinTo(camp('sw2'), curse(sw), 'collector'), 'the Widow Collector wants curses: no sin; the others: a sin');
// the Landlord: demands and the fire sale
let ll = E.newCampaignAt('landlord', { seedStr: 'sl' }); let F = ll.finale;
const fitD = F.demands.findIndex((d) => d.id === 'big' || d.id === 'fine' || d.id === 'cat');
if (fitD >= 0) { const d = F.demands[fitD]; const ci = curse(ll, { cat: d.cat || 'toys', cond: 'mint', base: 300 }); ll.inv.push(ci); const s0 = sins(ll); E.finaleGive(ll, fitD, ci.id); E.finaleTalk(ll); A(sins(ll) === s0 + 1 && F.sins.length === 1, 'handing a curse to the Landlord for a demand: +1 sin'); } else A(true, 'no demand fits (skip)');
ll = E.newCampaignAt('landlord', { seedStr: 'sl2' }); ll.inv = [curse(ll, { base: 200 })]; ll.gold = 0; const s1 = sins(ll); E.finalePay(ll);
A(sins(ll) === s1 + 1 || ll.campaign.cursedSales > 0, 'the Landlord\u2019s fire sale counts a curse too');
// not sins: Grimshaw, Death, burying, the week-end burn
let ins = E.newCampaignAt('inspector', { seedStr: 'si' }); const before = sins(ins); ins.inv.forEach((x) => { x.cursed = true; });
let gg = 0; while (E.auditItem(ins) && gg++ < 9) E.auditChoose(ins, 'vouch'); A(sins(ins) === before, 'Grimshaw confiscating a curse: no sin');
s = camp('swe'); s.inv = [curse(s), item(s)]; toBoss(s, 3000); g = 0; while (s.phase === 'boss' && g++ < 12) { const B = s.boss; if (B.countered && B.round + 1 >= E.acceptFrom(s)) E.bossAccept(s, []); else E.bossOffer(s, Math.min(s.gold, B.ask), []); }
const W = s.weekEnd; A(W && W.sold.some((x) => x.burned && x.v === 0) && W.sold.some((x) => !x.burned && x.v > 0) && s.campaign.cursedSales === 0, 'week-end leftovers: a curse is burned (no gold, no sin); clean stock sells');
/* ---- 1) the Landlord: a bill you can win ---- */
let L4 = E.newCampaignAt('landlord', { seedStr: 'lw1' }); F = L4.finale;
const means = E.lordMeans(L4);
A(F.rent === Math.max(Math.round(F.base * E.LORD.floor / 5) * 5, Math.round((E.LORD.k * means + E.LORD.c * F.base) / 5) * 5), 'the bill is ' + E.LORD.k + ' × what you can pay + ' + E.LORD.c + ' × the base lease');
// Soccie's state: 245g + 66g of stock (fire value ~26g) — now a winnable bill
L4 = E.newCampaignAt('landlord', { seedStr: 'lw2' }); L4.gold = 245; L4.inv = [item(L4, { base: 66, real: true, cond: 'fair' })]; E.beginFinale(L4, 'landlord');
A(L4.finale.rent < E.lordMeans(L4), 'Soccie\u2019s 245g + 66g stock: the opening bill (' + L4.finale.rent + 'g) is below what she can pay (' + E.lordMeans(L4) + 'g)');
// letting it go calms him; losing an argument annoys him
L4 = E.newCampaignAt('landlord', { seedStr: 'lw3' }); L4.finale.cards = []; E.finaleTalk(L4); F = L4.finale;
E.lordRespond(L4, 'concede'); A(F.mood === E.LORD.calm && F.goodwill === 1, 'letting a grievance go: his next raise is halved, +1 goodwill');
const nr = E.lordRaise(L4); A(nr === Math.max(5, Math.round(F.bill * F.moves[1].pct * E.LORD.calm / 5) * 5) || nr === 0, 'the calmer raise is half size');
E.lordRespond(L4, 'argue', 0.999); A(F.mood === E.LORD.angry, 'losing an argument: his next raise grows 25%');
// neither answer always wins: at low Reputation letting go is cheaper, at high Reputation arguing is
let lo = E.newCampaignAt('landlord', { seedStr: 'lw4' }); lo.rep = 2; lo.finale.cards = []; E.finaleTalk(lo); let ev = E.lordEV(lo);
let hi = E.newCampaignAt('landlord', { seedStr: 'lw4' }); hi.rep = 10; hi.finale.cards = []; E.finaleTalk(hi); let ev2 = E.lordEV(hi);
A(ev.concede < ev.argue && ev2.argue < ev2.concede, `no dominant answer: Rep 2 → let it go (${ev.concede} vs ${ev.argue}), Rep 10 → argue (${ev2.argue} vs ${ev2.concede})`);
A(E.cardText({ kind: 'round', v: 0 }).indexOf('backfire') < 0 && /lost argument costs you nothing/.test(E.cardText({ kind: 'round', v: 0 })), 'Ash\u2019s card says what it does');
// goodwill helps the deed
L4 = E.newCampaignAt('landlord', { seedStr: 'lw5' }); L4.finale.cards = []; E.finaleTalk(L4); const d0 = E.deedOdds(L4); E.lordRespond(L4, 'concede'); A(E.deedOdds(L4) === Math.min(0.95, d0 + E.LORD.goodwill), 'each grievance let go: +5% that he sells you the deed');
// renew / buy / deed end to end
L4 = E.newCampaignAt('landlord', { seedStr: 'lw6' }); L4.gold = 5000; E.finaleTalk(L4); while (L4.finale.stage === 'haggle') E.lordRespond(L4, 'concede'); E.finalePay(L4);
A(L4.finale.stage === 'renew', 'after paying: renew or buy'); E.finaleRenew(L4, 'buy', 0); A(L4.campaign.ending === 'deed' && L4.result.campaign.over, 'buy the shop: the deed ending');
// ?lease=w4 is the median state
const w4 = E.newCampaignWeek(4, { seedStr: 'med' }), D4 = E.DEBUG_WEEK[4];
A(w4.gold === D4.gold && w4.rep === D4.rep && w4.campaign.deposit === D4.deposit && E.campSins(w4.campaign, w4) === D4.sins && D4.gold === 215 && D4.rep === 9, '?lease=w4 starts from the median smart-bot week 4 (215g, Rep 9, 400g deposit, 1 sin)');
/* ---- 3) Grimshaw ---- */
let au = E.newCampaignAt('inspector', { seedStr: 'g1' }); let ai = E.auditItem(au);
while (ai && (ai.stolen || !ai.real || ai.cursed)) { E.auditChoose(au, 'vouch'); ai = E.auditItem(au); }
if (ai) { const f0 = au.audit.fines; E.auditChoose(au, 'declare'); const fee = au.audit.fines - f0; A(fee >= 40 && fee <= 50, 'owning up to a clean item: a 40–50g fee (' + fee + 'g)'); } else A(true, 'no clean item (skip)');
au = E.newCampaignAt('inspector', { seedStr: 'g2' }); au.inv.forEach((x) => { x.real = false; x.stolen = false; x.cursed = false; });
g = 0; while (E.auditItem(au) && g++ < 9) E.auditChoose(au, 'declare');
A(au.audit.candour >= 3 && au.audit.seal, 'owning up to 3 dirty items earns his Seal too (candour)');
const lp = camp('lp'); lp.relics = ['loupe']; A(E.auditWaste(item(lp), lp) === 0 && E.auditWaste(item(lp), camp('lp2')) >= 40, 'the Loupe waives the own-up fee');
let hot = 0, stol = 0, fakeHot = 0;
for (let n = 0; n < 60; n++) { const x = camp('h' + n); for (const sl of x.sellers) { if (sl.item.stolen) { stol++; if (sl.item.hot) hot++; } else if (sl.item.hot) fakeHot++; } }
A(stol > 5 && hot === stol && fakeHot === 0, `stolen goods always carry the 🧤 tag, nothing else does (${hot}/${stol}, ${fakeHot} false)`);
/* ---- 3) Vex ---- */
let pos = [0, 0, 0];
for (let n = 0; n < 60; n++) { const v = E.newCampaignAt('rival', { seedStr: 'v' + n }); E.beginBuying(v); pos[v.rival.lots.findIndex((l) => l.wanted)]++; }
A(pos[0] === 0 && pos[1] > 10 && pos[2] > 10, 'the 💘 lot is lot 2 or 3 (' + pos.join('/') + ')');
let vx = E.newCampaignAt('rival', { seedStr: 'v-read' }); E.beginBuying(vx); vx.focus = 6;
const wl = vx.rival.lots.find((l) => l.wanted); A(wl.read[0] <= wl.herMax && wl.read[1] >= wl.herMax && wl.read[1] > wl.read[0], 'Read Her gives a range around her limit, not the limit');
while (!E.rivalLot(vx).wanted) { E.rivalFold(vx); E.rivalNext(vx); }
A(E.toolCost(vx, 'read') === 2, 'reading her on the 💘 lot costs 2 Focus');
vx.gold = 99999; E.rivalBid(vx, E.rivalLot(vx).herMax + E.rivalLot(vx).step); A(E.rivalScore(vx) === 1.5, 'the 💘 lot counts 1.5');
/* ---- 3) Death ---- */
let dh = E.newCampaignAt('death', { seedStr: 'dr' }); const reaper = dh.finale.his.find((h) => h.reaper);
A(reaper && reaper.v === 7 && E.duelOdds(dh, 7) < 1, 'the Reaper is a 7 and ties go to Death: a 7 is no sure win');
/* ---- 4) debug saves, 6) endings ---- */
A(E.newCampaignAt('landlord', { seedStr: 'x' }).campaign.debug === true, '?boss jumps are flagged debug (never saved)');
// the lease deposit pays toward the deed first
let dd = E.newCampaignAt('landlord', { seedStr: 'dd' }); dd.campaign.deposit = 400; dd.gold = 0; E.finaleTalk(dd); dd.gold = 5000; while (dd.finale.stage === 'haggle') E.lordRespond(dd, 'concede'); E.finalePay(dd); dd.gold = 10;
const pr = E.deedPrice(dd); A(E.deedCan(dd) && pr <= 410, 'deposit + gold can buy the deed'); E.finaleRenew(dd, 'buy', 0);
A(dd.campaign.ending === 'deed' && dd.campaign.deposit === 400 - pr && dd.gold === 10, 'the deposit paid the ' + pr + 'g deed, gold untouched');
dd = E.newCampaignAt('landlord', { seedStr: 'dd2' }); dd.campaign.deposit = 0; dd.gold = 5000; E.finaleTalk(dd); while (dd.finale.stage === 'haggle') E.lordRespond(dd, 'concede'); E.finalePay(dd); dd.gold = 10;
A(!E.deedCan(dd) && E.finaleRenew(dd, 'buy', 0).ok === false, 'no deposit, no gold: no deed');
console.log(fails ? fails + ' FAILED' : 'all v2.2 tests passed'); process.exit(fails ? 1 : 0);
