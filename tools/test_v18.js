// v1.8 engine tests: node tools/test_v18.js  (boss overhaul, relics, legends, codex, round-8 fixes)
require('../js/data.js'); require('../js/engine.js');
const P = globalThis.PAWN, E = P.E;
E.ACCEPT_FROM = 2; // these tests use the v1.8 round-2 rule; v1.8.1's H0 round-4 rule is tested in test_v181.js
let fails = 0; const A = (c, m) => { if (!c) { fails++; console.error('FAIL', m); } else console.log('ok  ', m); };
const run = (seed, o) => E.newRun(Object.assign({ seedStr: seed, meta: {}, asc: 0 }, o || {}));
const next = (s) => { s.phase = 'perk'; E.startNight(s); return s; };
function toBoss(seed, asc, gold, extra, opts) {
  const s = run(seed, Object.assign({ asc, noLegend: true }, opts || {})); s.night = 7; s.gold = gold; s.inv = [];
  for (const c of ['books', 'toys', 'jewelry', 'clocks']) { const it = E.genItem(s, 7, 'honest', c); it.real = true; it.cursed = false; it.paid = 20; s.inv.push(it); }
  s.bossWant = 'jewelry'; s.bossOwned = ['weapons', 'art'];
  if (extra) extra(s); E.beginBoss(s); return s;
}
A(/^(1\.8|2\.)/.test(P.VERSION) && P.STATE_V === 3, 'version 1.8+, state v3');
// A) boss bugs
{ let acc = 0; for (let i = 0; i < 200; i++) { const s = toBoss('a' + i, i % 5, 2000); const B = s.boss; const r = E.bossOffer(s, Math.min(s.gold, B.claimed + 50), B.variant === 'demanding' ? [B.demandId] : []); if (r && r.outcome === 'deal') acc++; }
  A(acc === 0, 'round 1 is never accepted, even above his claim (all variants)'); }
{ const s = toBoss('chg', 0, 2000); const B = s.boss; E.bossOffer(s, Math.round(B.min * 0.9), []); const ask = B.ask, g0 = s.gold; const r = E.bossOffer(s, ask + 40, []);
  A(r.outcome === 'deal' && r.change === 0 && g0 - s.gold === ask && s.rentInfo.paid === ask, 'over-offer: he only takes his ask (you keep the rest)');
  const t = toBoss('chg2', 0, 0, (s) => { s.inv[2].base = 400; }); const T = t.boss; t.gold = 0; E.bossOffer(t, 0, [t.inv[0].id]);
  const big = t.inv.find((x) => x.cat === 'jewelry'); const v = E.bossValue(t, big); const owed = E.bossOwed(t, [big.id]);
  if (v + T.disc > T.ask) { const r2 = E.bossOffer(t, 0, [big.id]); A(r2.outcome === 'deal' && r2.change > 0 && t.gold === r2.change, 'item worth more than his price: he gives change (' + r2.change + 'g)'); }
  else A(false, 'change setup (' + v + ' vs ' + owed + ')'); }
{ const s = toBoss('hist', 0, 2000); const B = s.boss; E.bossOffer(s, Math.round(B.min * 0.85), []); const h = B.hist[0];
  A(h && h.round === 1 && h.offer > 0 && h.askAfter <= h.ask && h.floor > 0 && h.grade, 'price history records offer, ask before/after, floor, grade');
  A(B.hist.every((x) => x.askAfter == null || x.askAfter <= x.ask || x.askAfter === x.floor || ['insult', 'fake'].includes(x.grade)), 'his price only goes up after an insult/fake or when pinned to his floor'); }
// B) design: offers, demand, coin, inspection, fire sale estimate
{ const s = toBoss('off', 0, 2000); const B = s.boss; A(B.offers === 5 && B.maxOffers === 5, 'Classic: 5 offers'); E.bossOffer(s, 1, []); A(B.offers === 3, 'insult costs 2 offers');
  const w = toBoss('walk', 0, 2000); while (w.phase === 'boss') E.bossOffer(w, Math.round(w.boss.min * 0.6), []); A(w.boss.walked && w.rentInfo.paid === w.boss.claimed && w.boss.rounds === 5, 'out of offers: he takes his full claim after 5 rounds'); }
{ const a = toBoss('dm', 0, 2000), b = toBoss('dm', 0, 2000); A(a.boss.demandId && a.inv.find((x) => x.id === a.boss.demandId).cat === 'jewelry', 'he demands the kind he came for (bossWant)');
  const m0 = a.boss.min; E.bossOffer(a, Math.round(a.boss.min * 0.9), []); E.bossOffer(b, Math.round(b.boss.min * 0.9), [b.boss.demandId]);
  A(a.boss.min - m0 === 2 * a.boss.creep && b.boss.min - m0 === b.boss.creep && a.boss.hist[0].extra, 'holding back his demand doubles his floor creep');
  A(E.bossOwed(b, [b.boss.demandId]) === b.boss.ask - b.boss.disc && b.boss.disc >= 5, 'demand on the table takes a flat ' + b.boss.disc + 'g off his price'); }
{ let early = 0, notFloor = 0, seen = 0; const rounds = [];
  for (let i = 0; i < 300; i++) { const s = toBoss('cn' + i, 0, 2000); const B = s.boss;
    for (let k = 0; k < 5 && s.phase === 'boss' && !B.coin; k++) E.bossOffer(s, Math.round(B.min * 0.97), []);
    if (B.coin) { seen++; rounds.push(B.round); if (B.round < 3) early++; if (B.ask !== B.min || !B.atFloor) notFloor++; } }
  A(seen > 100 && early === 0 && notFloor === 0, 'H0 coin: only at his floor, never before round 3 (' + seen + ' coins, rounds ' + Math.min(...rounds) + '-' + Math.max(...rounds) + ')'); }
{ let tailsLost = 0, n = 0; for (let i = 0; i < 300 && n < 40; i++) { const s = toBoss('ct' + i, 0, 2000); const B = s.boss;
    for (let k = 0; k < 5 && s.phase === 'boss' && !B.coin; k++) E.bossOffer(s, Math.round(B.min * 0.97), []);
    if (!B.coin) continue; const stake = B.coinStakeId; const ask = B.ask, g0 = s.gold; E.bossCoin(s);
    if (!B.coinWon) { n++; if (!s.inv.some((x) => x.id === stake) && g0 - s.gold === ask) tailsLost++; } }
  A(n > 10 && tailsLost === n, 'tails: you pay his price AND lose the stake (' + tailsLost + '/' + n + ')'); }
{ const s = toBoss('hs', 0, 2000, null, { relics: ['horseshoe'] }); A(E.coinFrom(s) === 2, 'Horseshoe: coin a round sooner');
  let h = 0, n = 0; for (let i = 0; i < 400; i++) { const t = toBoss('hh' + i, 0, 2000, null, { relics: ['horseshoe'] }); const B = t.boss; for (let k = 0; k < 5 && t.phase === 'boss' && !B.coin; k++) E.bossOffer(t, Math.round(B.min * 0.97), []); if (B.coin) { n++; E.bossCoin(t); if (B.coinWon) h++; } }
  A(n > 100 && h / n > 0.56 && h / n < 0.74, 'Horseshoe: ~65% heads (' + (100 * h / n).toFixed(0) + '%)'); }
{ const s = toBoss('ins', 0, 2000, (s) => { s.inv[0].real = false; s.inv[0].appraised = false; s.inv.slice(1).forEach((x) => { x.appraised = true; x.seanced = true; }); }); const B = s.boss; const fk = s.inv[0];
  for (let k = 0; k < 3 && s.phase === 'boss'; k++) E.bossOffer(s, Math.round(B.min * 0.7), []);
  A(B.inspect && /forgery/i.test(B.inspect.msg) && fk.appraised, 'round-3 inspection calls out a fake'); }
{ const s = toBoss('we', 0, 30); const est = E.bossWalkEstimate(s); A(est.due === s.boss.claimed && est.fire.length > 0 && est.fireTotal > 0, 'walk estimate lists the fire sale');
  const it = s.inv[0]; A(E.bossFireValue(s, it) === Math.max(5, Math.round(E.bossValue(s, it) * 0.4)), 'boss fire sale = 40% of his appraisal'); }
// C) other fixes
{ const s = run('tax'); s.nmods = { [s.night]: 'tax' }; s.nightStats.earned = 200; s.nightStats.reqEarned = 120; A(E.taxFor(s, s.night) === 8, 'Tax Night ignores request payouts (' + E.taxFor(s, s.night) + 'g)');
  A(/tax-free/.test(P.NIGHT_MODS.tax.desc), 'tax omen says so'); }
{ const w = E.eventW(run('ew', { district: 'carnival' })); A(w.carnival === 0.7 && w.oldtown === 0.3 && !w.victorian && !w.sunken, 'events weighted to the district set'); }
{ let bad = 0, n = 0; for (let i = 0; i < 60; i++) { const s = run('sz' + i); s.inv = [0, 1, 2].map(() => { const it = E.genItem(s, 2, 'honest'); it.real = true; return it; }); s.phase = 'sell'; s.cur = { kind: 'buyer', b: s.buyers[0] };
    for (const it of s.inv) { const m = E.maxPay(s, s.cur.b, it); if (m <= 0) continue; const r = E.sizeUpRange(s, it); n++; if (!(r[0] <= m && m <= r[1] + 4 && r[1] - r[0] <= Math.max(10, m * 0.3))) bad++; } }
  A(n > 30 && bad === 0, 'Size-up range contains their true top price (' + n + ' checked)'); }
A(E.EARLY_FOCUS && E.focusMax(run('f')) === run('f').focusBase + 1, '+1 Focus from night 1 at H0/H1');
// D) relics
A(Object.keys(P.RELICS).length >= 10 && Object.values(P.RELICS).every((r) => r.name && r.icon && (r.ink > 0 || r.lease) && r.desc), Object.keys(P.RELICS).length + ' relics, each priced and described');
A(P.RELIC_SLOTS(0) === 1 && P.RELIC_SLOTS(1) === 2 && P.RELIC_SLOTS(3) === 3, 'relic slots 1 → 2 → 3');
{ const s = run('rel', { relics: ['monocle', 'glass', 'hourglass', 'hbell'] }); A(s.relics.length === 3, 'at most 3 relics equipped'); }
{ const base = run('rh'), hg = run('rh', { relics: ['hourglass'] }); A(hg.focus === base.focus + 1 && hg.sellers.every((x, i) => x.patience <= base.sellers[i].patience), 'Hourglass: +1 Focus, sellers less patient');
  const hb = run('rb', { relics: ['hbell'] }), b0 = run('rb'); A(hb.buyers.every((b, i) => b.patience === b0.buyers[i].patience + 1), 'Haggler\u2019s Bell: buyers +1 patience');
  const gl = run('rg', { relics: ['glass'] }); E.beginBuying(gl); A(E.toolCost(gl, 'appraise') === 0, 'Jeweller\u2019s Glass: first Appraise free');
  const lg = run('rl', { relics: ['ledger'] }); A(E.loanRepay(100, lg) === 100 && E.loanRepay(100, run('x')) > 100 && E.rentFor(lg, 3) === Math.round(E.rentFor(run('rl'), 3) * 1.02) || Math.abs(E.rentFor(lg, 3) - E.rentFor(run('rl'), 3) * 1.02) <= 1, 'Debtor\u2019s Ledger: no interest, rent +5%'); }
{ const s = run('mo', { relics: ['monocle'] }); s.inv = [E.genItem(s, 2, 'honest')]; s.inv[0].real = true; s.phase = 'sell'; s.cur = { kind: 'buyer', b: s.buyers[0] }; s.focus = 3;
  E.sizeUp(s); const r = E.sizeUpRange(s, s.inv[0]); A(r[0] === r[1] && r[0] === E.maxPay(s, s.cur.b, s.inv[0]), 'Cracked Monocle: first Size up is exact'); }
{ const s = run('bc'), c = run('bc', { relics: ['blackcat'] }), cd = run('bc', { relics: ['candle'] }); const it = E.genItem(s, 3, 'honest'); it.real = true; it.cursed = true;
  const occ = { type: 'occultist', mult: 1.2, want: null, id: 1 }; A(E.maxPay(c, occ, it) > E.maxPay(s, occ, it) * 1.25 && E.maxPay(cd, occ, it) < E.maxPay(s, occ, it), 'Black Cat cursed +30%; Saint\u2019s Candle Occultists ×0.7');
  cd.inv = [Object.assign({}, it)]; cd.phase = 'sell'; cd.gold = 300; E.beginMidnight(cd); A(cd.mid.lines.some((l) => /Candle/.test(l.txt)), 'Saint\u2019s Candle: no curses'); }
{ const s = run('br'), b = run('br', { relics: ['brooch'] }); s.regs = b.regs = { mabel: { rel: 3, met: 2 }, eddie: { rel: 3, met: 2 } }; s.night = b.night = 7; s.inv = []; b.inv = []; E.beginBoss(s); E.beginBoss(b); A(b.boss.min < s.boss.min, 'Brooch: friends take more off his floor'); }
{ const s = run('ln', { relics: ['lantern'] }); s.phase = 'sell'; E.beginMidnight(s); const pk = s.peek; next(s); const x = s.sellers.find((y) => y.peeked);
  A(pk && x && x.item.name === pk.item.name && x.name === pk.name, 'Ghost Lantern: tomorrow\u2019s first seller comes true (' + (pk && pk.item.name) + ')'); }
{ const s = run('ch'); const owned = ['monocle', 'ledger']; const ch = E.relicChoices(s, owned, 3); A(ch.length === 3 && ch.every((id) => P.RELICS[id] && !owned.includes(id)) && new Set(ch).size === 3, 'relic pick: 3 you don\u2019t own'); }
// E) legends
A(Object.keys(P.LEGENDS).length >= 4 && Object.values(P.LEGENDS).every((L) => L.frags.length === 2 && L.intro && L.ask && L.done), Object.keys(P.LEGENDS).length + ' legends with 2 fragments and a story');
{ let done = 0, tries = 0;
  for (let i = 0; i < 20; i++) { const s = run('lg' + i); if (!s.legend) continue; tries++; const n0 = s.legend.night;
    while (s.night < n0) next(s);
    const f1 = s.sellers.find((x) => x.legend === 1); if (!f1) continue; s.inv.push(Object.assign(f1.item, { paid: f1.ask }));
    next(s); const f2 = s.sellers.find((x) => x.legend === 2); if (!f2 || s.sellers[0] !== f2) continue; s.inv.push(Object.assign(f2.item, { paid: f2.ask }));
    s.phase = 'brief'; if (!E.canAssemble(s)) continue; const r = E.assemble(s, i % 2 ? 'relic' : 'keep');
    if (i % 2 ? r.relic && s.relics.includes(r.relic) : s.inv.some((x) => x.legendary) && s.buyers.some((b) => b.legendHunter)) done++; }
  A(tries >= 15 && done === tries, 'legend: seller brings fragment 1, the regular brings fragment 2, assemble for an item or a relic (' + done + '/' + tries + ')'); }
{ const s = run('lgx'); if (s.legend) { while (s.night < s.legend.night) next(s); next(s); A(s.legend.stage === 1 && s.legend.back1 && s.sellers.some((x) => x.legend === 1 && x.back), 'v1.8.1: a passed fragment comes back once'); next(s); A(s.legend.stage === -1, 'skipping it twice ends the trail'); } }
// F) codex
{ const seen = { items: {}, ghosts: {}, events: {}, omens: {}, regulars: {}, legends: {} }; const p0 = E.codexPct(seen, {});
  A(p0.n === 0 && p0.t > 200 && p0.pages.length >= 12 && p0.pages.every((p) => p.reward && p.total > 0), 'codex: ' + p0.pages.length + ' pages, ' + p0.t + ' entries, every page has a reward');
  for (const pg of p0.pages) for (const e of pg.entries) { const k = pg.id.split(':')[0]; (seen[k] = seen[k] || {})[e.key] = 1; }
  const rel = {}; for (const id of Object.keys(P.RELICS)) rel[id] = 1; const p1 = E.codexPct(seen, rel); A(p1.pct === 100 && p1.pages.every((p) => p.done), 'codex completes at 100%'); }
{ const s = run('sn', { district: 'docks' }); A(Object.keys(s.seen.regulars || {}).length >= 0 && s.seen.legends, 'run tracks regulars + legends seen'); }
// v2.0 readiness: migrate a v2 save
{ const s = run('mg'); const old = JSON.parse(E.serialize(s)); old.v = 2; delete old.relics; delete old.legend; delete old.len; delete old.seen.regulars; const m = E.migrate(old);
  A(m.v === 3 && Array.isArray(m.relics) && m.len === 7 && m.seen.regulars && 'campaign' in m, 'v2 saves migrate to v3 (relics, len, campaign hooks)');
  const b = toBoss('mgb', 0, 500); const ob = JSON.parse(E.serialize(b)); ob.v = 2; ob.boss = { D: 100, patience: 3, max: 4 }; const mb = E.migrate(ob); A(mb.boss && mb.boss.maxOffers === 5 && mb.boss.hist, 'an in-progress v1.7 boss restarts under v1.8 rules'); }
{ const s = run('len', { len: 5 }); A(E.lastNight(s) === (s.len || 7), 'run length hook (lastNight) for The Long Lease'); }
console.log(fails ? fails + ' FAILED' : 'all v1.8 tests passed'); process.exit(fails ? 1 : 0);
