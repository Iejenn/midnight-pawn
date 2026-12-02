// v1.4 engine tests: node tools/test_v14.js
require('../js/data.js'); require('../js/engine.js');
const P = globalThis.PAWN, E = P.E;
E.ACCEPT_FROM = 2; // these tests use the v1.8 round-2 rule; v1.8.1's H0 round-4 rule is tested in test_v181.js
let fails = 0; const A = (c, m) => { if (!c) { fails++; console.error('FAIL', m); } else console.log('ok  ', m); };
function toBoss(seed, asc, gold, extra) {
  const s = E.newRun({ seedStr: seed, meta: {}, asc: asc || 0 });
  s.night = 7; s.gold = gold; s.inv = [];
  for (const c of ['books', 'toys', 'jewelry', 'clocks']) { const it = E.genItem(s, 7, 'honest', c); it.real = true; it.cursed = false; it.paid = 20; s.inv.push(it); }
  if (extra) extra(s);
  s.bossOwned = ['weapons', 'art'].filter((c) => P.CATS[c]).length === 2 ? ['weapons', 'art'] : Object.keys(P.CATS).filter((c) => !['books', 'toys', 'jewelry', 'clocks'].includes(c)).slice(0, 2);
  E.beginBoss(s); return s;
}
// 1. Debt is a climax: above normal rent, scales with wealth
{ const poor = toBoss('d1', 0, 50), rich = toBoss('d1', 0, 600); const rent = E.rentFor(poor, 7);
  A(poor.boss.D >= rent * 1.15 - 1 && poor.boss.claimed > rent * 1.4, 'debt above normal rent (' + poor.boss.D + '/' + poor.boss.claimed + ' vs rent ' + rent + ')');
  A(rich.boss.D > poor.boss.D + 100, 'debt scales with wealth (' + poor.boss.D + ' → ' + rich.boss.D + ')');
  A(poor.boss.min > rent, 'his floor is above normal rent'); }
// 2. v1.8: his ask only falls (fair offers), his floor only rises
{ let bad = 0, n = 0;
  for (let i = 0; i < 400; i++) {
    const s = toBoss('r' + i, 0, 900); const B = s.boss; let lastAsk = B.claimed, lastMin = B.min;
    for (let k = 0; k < 5 && s.phase === 'boss'; k++) {
      const f = [0.6, 0.72, 0.8, 0.85, 0.9][k]; E.bossOffer(s, Math.round(B.min * f), []);
      if (s.phase !== 'boss') break; n++;
      if (B.min < lastMin) bad++; if (B.ask > lastAsk && B.ask !== B.min) bad++; lastAsk = B.ask; lastMin = B.min;
    }
  }
  A(bad === 0 && n > 300, 'ask only falls (unless pinned to his rising floor), floor only rises (' + n + ' rounds checked)'); }
// 3. Round 1 never a deal, even above his claim; round 2 at his ask is a deal, with change
{ const s = toBoss('x', 0, 900); const B = s.boss; const r1 = E.bossOffer(s, B.claimed + 20, []); A(r1.outcome !== 'deal' && B.ask === B.claimed, 'round-1 offer above his claim refused, his ask unchanged');
  const g0 = s.gold, ask = B.ask; const r2 = E.bossOffer(s, ask + 30, []); A(r2.outcome === 'deal' && s.result && s.result.win && g0 - s.gold === ask, 'round 2 above his ask is a deal and he gives change (' + (g0 - s.gold) + '/' + ask + ')'); A(s.result.saved >= 0 && s.result.score > 0, 'savings counted (' + s.result.saved + 'g)'); }
// 4. Demand prefers an item from a trusted regular
{ const s = toBoss('dm', 0, 300, (s) => { s.regs.marrow = { rel: 2, met: 2 }; s.inv[1].fromReg = 'marrow'; s.inv[1].base = 5; s.bossWant = 'weapons'; s.bossOwned = null; });
  A(s.boss.demandId === s.inv[1].id && /trusts you/.test(s.boss.demandWhy), 'demands the trusted regular\'s piece');
  A(s.boss.disc >= Math.round(s.boss.D * 0.1) && E.bossOwed(s, [s.boss.demandId]) === s.boss.ask - s.boss.disc, 'v1.8: demanded piece on the table = flat discount (' + s.boss.disc + 'g)'); }
// 5. Variants
{ const v = [0, 1, 2, 3, 4].map((a) => E.collectorFor({ asc: a }).id); A(v.join() === 'classic,rising,demanding,widow,auditor', 'variant per Haunting: ' + v.join());
  const d = toBoss('dq', 2, 900); const B = d.boss; E.bossOffer(d, 10, []); const r = E.bossOffer(d, B.claimed, []); A(r.outcome !== 'deal' && /no deal/i.test(B.msg), 'Demanding: no deal without his item');
  const w = toBoss('w', 3, 900); const r2 = E.bossOffer(w, 10, [w.inv[0].id]); A(r2.outcome === 'owned' && /cursed/i.test(w.boss.msg), 'Widow refuses clean items');
  const au = toBoss('au', 4, 900); A(au.boss.maxOffers === 4, 'Auditor allows 4 offers'); A(E.bossOffer(au, 10, [au.inv[0].id]).outcome === 'owned', 'Auditor refuses items');
  const ri = toBoss('ri', 1, 900), cl = toBoss('ri', 0, 900); A(ri.boss.creep > cl.boss.creep, 'Ascendant creeps faster'); }
// 6. v1.8: twist on his round-2 reply; coin only once his ask reaches his floor (round >= coinFrom)
{ const s = toBoss('tw', 0, 900, (s) => { s.regs.chad = { rel: 3, met: 3 }; }); const B = s.boss;
  E.bossOffer(s, Math.round(B.min * 0.9), []); A(!B.twist && !B.coin, 'no twist or coin after round 1');
  E.bossOffer(s, Math.round(B.min * 0.9), []); A(B.twist && /vouches/.test(B.twist), 'friend vouches on round 2');
  let win = 0, lose = 0, early = 0, notFloor = 0;
  for (let i = 0; i < 300; i++) { const t = toBoss('c' + i, 0, 900); const T = t.boss;
    for (let k = 0; k < 5 && t.phase === 'boss' && !T.coin; k++) E.bossOffer(t, Math.min(t.gold, Math.round(T.min * 0.97)), []);
    if (T.coin) { if (T.round < E.coinFrom(t)) early++; if (T.ask !== T.min) notFloor++; E.bossCoin(t); if (T.coinWon) win++; else lose++; } }
  A(early === 0 && notFloor === 0, 'coin only at his floor and from round ' + 3);
  A(win > 60 && lose > 60, 'coin is ~50/50 (' + win + '/' + lose + ')'); }
// 7. Requests capped
{ const s = E.newRun({ seedStr: 'q', meta: {} }); const it = E.genItem(s, 3, 'honest', 'books'); it.real = true; it.paid = 10; it.base = 200;
  A(E.questPay(it, P.QUESTS.ash) === 40, 'request pay capped at max(2x paid, paid+30)'); it.paid = 100; A(E.questPay(it, P.QUESTS.knuckles) === 200, 'cap 2x paid'); }
// 8. Haunting removals
{ let d0 = 0, d1 = 0; for (let i = 0; i < 100; i++) { const a = E.newRun({ seedStr: 'h' + i, meta: {}, asc: 0 }), b = E.newRun({ seedStr: 'h' + i, meta: {}, asc: 1 }); if (a.sellers.some((x) => !x.regId && x.type === 'desperate' && x.reserve <= x.item.base * 0.56)) d0++; if (b.sellers.some((x) => !x.regId && x.type === 'desperate' && x.reserve <= x.item.base * 0.56)) d1++; }
  A(d0 >= 95 && d1 < 60, 'desperate deal seller only at H0 (' + d0 + ' vs ' + d1 + ')');
  const a = E.newRun({ seedStr: 'f', meta: {}, asc: 1 }), b = E.newRun({ seedStr: 'f', meta: {}, asc: 2 }); a.night = b.night = 4; A(E.focusMax(a) === E.focusMax(b) + 1, 'night-4 focus bonus gone at H2'); }
// 9. Curse risk + salt hindsight
{ const s = E.newRun({ seedStr: 'cr', meta: {} }); s.perks = []; s.ups = {}; const it = E.genItem(s, 3, 'honest'); it.cursed = true; it.seanced = true; s.inv.push(it); s.night = 3;
  const r = E.curseRisk(s); A(r.n === 1 && r.lo === 13 && r.hi === 33, 'curse risk preview ' + r.lo + '-' + r.hi);
  let saw = false; for (let i = 0; i < 30 && !saw; i++) { const t = E.newRun({ seedStr: 'sh' + i, meta: {} }); t.perks = []; t.ups = {}; t.gold = 200; t.night = 5; const c = E.genItem(t, 5, 'honest'); c.cursed = true; t.inv = [c]; E.beginMidnight(t); saw = t.mid.lines.some((l) => /Salt Jar would have/.test(l.txt)); }
  A(saw, 'midnight report names what a Salt Jar would have saved'); }
// 10. Odile cleanse
{ const s = E.newRun({ seedStr: 'o', meta: {}, char: 'odile' }); const it = E.genItem(s, 2, 'honest'); it.cursed = true; it.seanced = true; const b0 = it.base; s.inv.push(it); const g0 = s.gold;
  const r = E.cleanse(s, it.id); A(r.ok && !it.cursed && it.base > b0 && s.gold === g0 + 10, 'Odile cleanses: clean, +15%, +10g');
  const it2 = E.genItem(s, 2, 'honest'); it2.cursed = true; it2.seanced = true; s.inv.push(it2); A(!E.cleanse(s, it2.id).ok, 'once a night');
  const q = E.newRun({ seedStr: 'o', meta: {} }); A(!E.canCleanse(q), 'only Odile'); }
// 11. Estate sets
{ const s = E.newRun({ seedStr: 'es', meta: {} }); const r0 = s.rep; s.inv = [];
  A(s.estates.length === 4, '4 estates per run');
  for (let k = 0; k < 3; k++) { const it = E.genItem(s, 2, 'honest'); it.from = s.estates[0]; s.inv.push(it); E.checkSets(s); }
  A(s.setsDone[s.estates[0]] && s.rep === Math.min(10, r0 + 2) && s.setInk === 4, 'set of 3 → +2 rep, +4 Ink');
  E.checkSets(s); A(s.setInk === 4, 'set pays once'); }
// 12. Weekly
{ A(E.isoWeek(new Date(2026, 11, 2)) === '2026-W49' && E.isoWeek(new Date(2027, 0, 1)) === '2026-W53' && E.isoWeek(new Date(2021, 0, 4)) === '2021-W01', 'ISO week keys');
  const a = E.weeklySpec('2026-W49'), b = E.weeklySpec('2026-W49'); A(JSON.stringify(a) === JSON.stringify(b) && a.mods.length === 2 && a.mods[0] !== a.mods[1], 'weekly spec deterministic: ' + JSON.stringify(a));
  const s1 = E.newRun({ seedStr: a.seed, char: a.char, mods: a.mods, meta: {}, weekly: a.week }), s2 = E.newRun({ seedStr: a.seed, char: a.char, mods: a.mods, meta: {}, weekly: a.week });
  A(JSON.stringify(s1.sellers) === JSON.stringify(s2.sellers) && s1.weekly === '2026-W49', 'weekly run is the same for everyone');
  const ids = new Set(); for (let w = 1; w <= 52; w++) ids.add(E.weeklySpec('2027-W' + String(w).padStart(2, '0')).char + E.weeklySpec('2027-W' + String(w).padStart(2, '0')).mods.join()); A(ids.size >= 8, 'weeks vary (' + ids.size + ' combos)'); }
console.log(fails ? 'FAILED ' + fails : 'All v1.4 engine tests passed');
process.exit(fails ? 1 : 0);
