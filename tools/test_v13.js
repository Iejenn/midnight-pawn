require('../js/data.js'); require('../js/engine.js');
const P = globalThis.PAWN, E = P.E;
E.ACCEPT_FROM = 2; // these tests use the v1.8 round-2 rule; v1.8.1's H0 round-4 rule is tested in test_v181.js
let fails = 0; const A = (c, m) => { if (!c) { fails++; console.error('FAIL', m); } };
const firstSeller = (seed, opts) => { const s = E.newRun(Object.assign({ seedStr: seed, meta: {} }, opts || {})); E.beginBuying(s); return s; };

// FIX 1: counters within ~10% of the real reserve, all seller types, no Read Them
{ let worst = 0, n = 0; const byType = {};
  for (let i = 0; i < 1500; i++) {
    const s = firstSeller('c' + i); const sel = s.cur.sel, R = sel.reserve;
    for (const f of [0.78, 0.86, 0.93]) {
      if (s.cur.done) break;
      const r = E.offerBuy(s, Math.floor(R * f));
      if (r && (r.outcome === 'close' || r.outcome === 'tepid')) { n++; const gap = (s.cur.ask - R) / R; byType[sel.type] = Math.max(byType[sel.type] || 0, gap); if (R >= 20) worst = Math.max(worst, gap); }
    }
  }
  console.log('counters', n, 'worst gap over reserve (R>=20)', (worst * 100).toFixed(1) + '%', JSON.stringify(Object.fromEntries(Object.entries(byType).map(([k, v]) => [k, Math.round(v * 100) + '%']))));
  A(worst <= 0.105, 'counter gap above 10%');
}
// FIX 3: hearts have effects
{ const regs = { marrow: { rel: 3, mem: '', met: 1 }, baron: { rel: 3, mem: '', met: 1 }, eddie: { rel: 3, mem: '', met: 1 }, mabel: { rel: 3, mem: '', met: 1 } };
  let seen = 0, allClean = true;
  for (let i = 0; i < 200; i++) { const s = E.newRun({ seedStr: 'h' + i, meta: {}, regs }); for (const x of s.sellers) if (x.regId) { seen++; if (!x.item.real || x.item.cursed || !x.favour) allClean = false; A(x.patience >= P.SELLERS[x.type].patience + 2, 'rel3 patience'); } }
  A(seen > 20 && allClean, 'rel 3 regulars should always save a genuine clean item (' + seen + ')');
  const fx = E.relFx(2, 'seller'); A(fx.askMult < 1 && fx.pat === 1 && fx.lines.length >= 3, 'relFx lines');
}
// FIX 4: free peek once per run
{ const s = firstSeller('peek'); const t = s.cur.sel.type; A(E.peekTell(s).ok && s.codex.types[t].demeanors.includes(s.cur.sel.demeanor), 'peek learns tell'); E.next(s); A(!E.peekTell(s).ok, 'only one peek per run'); }
// FIX 5: Collector multi-round, creeping min, owned categories, soul = loss
{ const s = E.newRun({ seedStr: 'boss', meta: {} }); s.night = 7; s.gold = 1000; E.payRent(s); const B = s.boss;
  A(B.owned.length === 2, 'owned cats');
  const r1 = E.bossOffer(s, B.min + 5, []); A(r1.outcome === 'close' && s.phase === 'boss', 'first offer is always countered');
  const m1 = B.min; A(m1 > 0 && B.ask >= B.min, 'ask >= min');
  const it = E.genItem(s, 7, 'honest'); it.real = true; it.cat = B.owned[0]; s.inv.push(it);
  const pat = B.patience; const r2 = E.bossOffer(s, 1, [it.id]); A(r2.outcome === 'owned' && B.patience === pat, 'owned category refused without patience cost');
  const before = B.min; E.bossOffer(s, Math.round(B.min * 0.8), []); A(B.min > before || s.phase !== 'boss', 'min creeps each round');
  if (s.phase === 'boss') { const r3 = E.bossAccept(s, []); A(r3.outcome === 'deal' && s.result.win, 'accept counter'); }
}
{ const s = E.newRun({ seedStr: 'boss-items', meta: {} }); s.night = 7; s.gold = 0; E.payRent(s); const B = s.boss;
  const cs = Object.keys(P.CATS).filter((c) => !B.owned.includes(c));
  for (let i = 0; i < 4; i++) { const it = E.genItem(s, 7, 'honest', cs[i]); it.real = true; it.cursed = false; s.inv.push(it); if (s.inv.reduce((a, x) => a + E.bossValue(s, x), 0) >= B.min) break; }
  while (s.inv.reduce((a, x) => a + E.bossValue(s, x), 0) >= B.claimed && s.inv.length > 1) s.inv.pop();
  const ids = s.inv.map((x) => x.id); const tot = s.inv.reduce((a, x) => a + E.bossValue(s, x), 0);
  const r = E.bossOffer(s, 0, ids); A(tot >= B.claimed || (s.phase === 'boss' && r.outcome !== 'deal'), 'item-only first offer below his claim is countered (' + r.outcome + ')');
  if (s.phase === 'boss') { s.gold = 1000; const r2 = E.bossAccept(s, ids); A(r2 && r2.outcome === 'deal' && s.rentInfo.items.length === ids.length, 'accept counter with items + gold'); }
}
{ const s = E.newRun({ seedStr: 'soul', meta: {} }); s.night = 7; s.gold = 0; E.payRent(s); E.bossSoul(s); A(s.result && !s.result.win && s.result.soul, 'soul = loss');
  const s2 = E.newRun({ seedStr: 'soul2', meta: {}, mods: ['soulless'] }); s2.night = 7; E.payRent(s2); A(E.bossSoul(s2) === null, 'soulless blocks soul'); }
// FIX 5c: foreshadow data from night 6
{ const s = E.newRun({ seedStr: 'fs', meta: {} }); while (s.night < 6) { s.night++; } s.night = 5; E.startNight(s); A(s.night === 6 && s.bossOwned && s.bossOwned.length === 2, 'bossOwned set on night 6'); }
// FIX 6: estate crate price climbs
{ const by = {}; for (let i = 0; i < 400; i++) { const s = E.newRun({ seedStr: 'e' + i, meta: {} }); for (let n = 1; n <= 6; n++) { s.night = n; E.beginMidnight(s); const ev = s.mid.event; if (ev && ev.id === 'estate') (by[n] = by[n] || []).push(ev.cost); } }
  const avg = Object.keys(by).sort().map((n) => Math.round(by[n].reduce((a, b) => a + b, 0) / by[n].length)); console.log('estate avg cost by night', avg.join(','));
  A(avg.every((v, i) => i === 0 || v > avg[i - 1]), 'estate cost should climb'); }
// FIX 7: sellBlock
{ const s = E.newRun({ seedStr: 'sb', meta: {} }); const it = E.genItem(s, 1, 'honest'); it.cursed = false; it.seanced = true;
  A(E.sellBlock(s, { type: 'occultist' }, it), 'occultist blocks known-clean'); it.seanced = false; A(!E.sellBlock(s, { type: 'occultist' }, it), 'unknown curse not blocked'); }
// FIX 9: consequences on choices
{ const s = E.newRun({ seedStr: 'cr', meta: {} }); let found = false; for (let i = 0; i < 300 && !found; i++) { s.night = 2; E.beginMidnight(s); const ev = s.mid.event; if (ev && ev.id === 'critic') { found = true; A(ev.choices.every((c) => /Reputation/.test(c.label)), 'critic labels show consequences'); } } A(found, 'critic event seen'); }
// BALANCE: hold
{ const s = firstSeller('hold'); s.gold = Math.ceil(s.cur.ask * 0.3); const r = E.holdItem(s); A(r.ok && s.hold && s.cur.done, 'hold');
  s.phase = 'midnight'; s.gold = 999; A(E.collectHold(s).ok && s.inv.length === 1 && s.collectedHold, 'collect');
  const s2 = firstSeller('hold2'); s2.gold = Math.ceil(s2.cur.ask * 0.3); E.holdItem(s2); s2.phase = 'midnight'; s2.mid = { lines: [], resolved: true }; E.payRent(s2); if (s2.phase === 'firesale') E.autoFire(s2); A(!s2.hold && s2.rentInfo && /deposit lost/.test(s2.rentInfo.lostHold || ''), 'forfeit at dawn'); }
// BALANCE: one honest bargain per night
{ let ok = 0; for (let i = 0; i < 200; i++) { const s = E.newRun({ seedStr: 'd' + i, meta: {} }); if (s.sellers.some((x) => !x.regId && x.type === 'desperate' && x.reserve <= x.item.base * 0.6)) ok++; } A(ok === 200, 'desperate seller every night at H0 (' + ok + ') [v1.4: cheap, not guaranteed safe]'); }
// A: quests
{ let posted = 0, s; for (let i = 0; i < 100; i++) { s = E.newRun({ seedStr: 'q' + i, meta: {} }); if (s.quests.length) posted++; } console.log('night-1 requests posted', posted + '%'); A(posted > 40, 'quests posted');
  s = E.newRun({ seedStr: 'qq', meta: {} }); s.quests = [{ id: 1, regId: 'pemberton', cat: 'books', due: 3, state: 'open' }];
  const it = E.genItem(s, 1, 'honest', 'books'); it.real = true; s.inv.push(it); const g0 = s.gold;
  const r = E.deliverQuest(s, 1, it.id); A(r.ok && s.gold === g0 + E.questPay(it, P.QUESTS.pemberton) && s.regs.pemberton.rel === 1 && s.questInk === 2, 'deliver pays (v1.4 capped), heart, ink');
  s.quests.push({ id: 2, regId: 'pemberton', cat: 'books', due: 3, state: 'open' }); const fk = E.genItem(s, 1, 'honest', 'books'); fk.real = false; s.inv.push(fk);
  const r2 = E.deliverQuest(s, 2, fk.id); A(!r2.ok && r2.caught && s.regs.pemberton.rel === -1, 'fake caught');
  s.quests.push({ id: 3, regId: 'chad', cat: 'toys', due: 1, state: 'open' }); s.night = 1; s.phase = 'perk'; E.startNight(s); A(s.quests.find((q) => q.id === 3).state === 'failed' && s.regs.chad.rel === -1, 'missed deadline fails'); }
// B: upgrades
{ const s = E.newRun({ seedStr: 'u', meta: {} }); s.gold = 500; s.night = 3; const f = s.focus; // v1.7: upgrades open on night 3
  A(E.buyUpgrade(s, 'lamp').ok && s.focus === f + 1, 'lamp'); A(!E.buyUpgrade(s, 'lamp').ok, 'lamp once');
  A(E.buyUpgrade(s, 'shelf').ok && E.shelfMax(s) === 8, 'shelf'); const nb = s.buyers.length; A(E.buyUpgrade(s, 'bell').ok && s.buyers.length === nb + 1, 'bell adds buyer');
  A(E.buyUpgrade(s, 'saltjar').ok, 'salt'); const it = E.genItem(s, 1, 'honest'); it.cursed = true; s.inv.push(it); s.perks = []; E.beginMidnight(s);
  A(s.mid.lines.some((l) => /salt jar/i.test(l.txt)) && !s.ups.saltjar, 'salt jar contains a curse'); A(s.upsBought === 4, 'count'); }
// C: modifiers & achievements
{ const s = E.newRun({ seedStr: 'm', meta: {}, mods: ['cramped'] }); A(E.shelfMax(s) === 4, 'cramped');
  let fk0 = 0, fk1 = 0; for (let i = 0; i < 3000; i++) { const a = E.newRun({ seedStr: 'f' + i, meta: {} }), b = E.newRun({ seedStr: 'f' + i, meta: {}, mods: ['fog'] }); if (!E.genItem(a, 3, 'honest').real) fk0++; if (!E.genItem(b, 3, 'honest').real) fk1++; }
  A(fk1 > fk0 * 1.3, 'fog makes more fakes ' + fk0 + '→' + fk1);
  const w = E.newRun({ seedStr: 'w', meta: {}, mods: ['fog'] }); w.nightsDone = 7; w.result = { win: true }; w.bestSale = 130; w.asc = 2;
  const got = E.newAchievements(w, { questsDone: 3, fakesFound: 10 }, {}); console.log('achievements', got.join(','));
  A(['night3', 'debt', 'bigsale', 'modded', 'haunted', 'errands', 'spotter'].every((x) => got.includes(x)), 'achievements');
  A(E.modInk(w) === 0.2, 'mod ink'); }

console.log(fails ? 'FAILED ' + fails : 'All v1.3 engine tests passed'); process.exit(fails ? 1 : 0);
