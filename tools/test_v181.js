// v1.8.1 engine tests (Soccie round 9): node tools/test_v181.js
require('../js/data.js'); require('../js/engine.js');
const P = globalThis.PAWN, E = P.E;
let fails = 0; const A = (c, m) => { if (!c) { fails++; console.error('FAIL', m); } else console.log('ok  ', m); };
const run = (seed, o) => E.newRun(Object.assign({ seedStr: seed, meta: {}, asc: 0 }, o || {}));
const next = (s) => { s.phase = 'perk'; E.startNight(s); return s; };
function toBoss(seed, asc, gold, extra) {
  const s = run(seed, { asc, noLegend: true }); s.night = 7; s.gold = gold; s.inv = [];
  for (const c of ['books', 'toys', 'jewelry', 'clocks']) { const it = E.genItem(s, 7, 'honest', c); it.real = true; it.cursed = false; it.paid = 20; it.appraised = true; it.seanced = true; s.inv.push(it); }
  s.bossWant = 'jewelry'; s.bossOwned = ['weapons', 'art']; if (extra) extra(s); E.beginBoss(s); return s;
}
// (f) H0: settle only from round 4, inspection in round 2
{ const s = toBoss('f0', 0, 3000); const B = s.boss; A(E.acceptFrom(s) === 4 && E.acceptFrom(toBoss('f1', 1, 100)) === 2, 'H0 settles from round 4, H1+ from round 2');
  E.bossOffer(s, Math.round(B.min * 0.9), []); A(!B.inspect, 'no inspection after round 1');
  E.bossOffer(s, B.ask + 10, []); A(s.phase === 'boss', 'H0 round 2 at his ask: no deal yet'); A(B.inspect && B.inspect.msg, 'H0: inspection on his round-2 reply'); A(E.bossAccept(s, []).outcome === 'invalid', 'H0: Accept refused before round 4');
  E.bossOffer(s, B.ask + 10, []); A(s.phase === 'boss', 'H0 round 3: no deal yet');
  const ask = B.ask, g0 = s.gold; const r = E.bossOffer(s, ask + 10, []); A(r.outcome === 'deal' && g0 - s.gold === ask, 'H0 round 4 at his ask: deal, change given'); }
{ const s = toBoss('i1', 1, 3000); E.bossOffer(s, Math.round(s.boss.min * 0.9), []); A(!s.boss.inspect, 'H1: no inspection in round 2'); E.bossOffer(s, Math.round(s.boss.min * 0.9), []); E.bossOffer(s, Math.round(s.boss.min * 0.9), []); A(s.boss.inspect, 'H1: inspection in round 3'); }
// (a)(b) forgery = two offers; penalties itemised
{ const s = toBoss('fk', 0, 3000, (s) => { const f = E.genItem(s, 7, 'honest', 'books'); f.real = false; f.appraised = false; s.inv.push(f); }); const B = s.boss; const fk = s.inv.find((x) => !x.real); const m0 = B.min;
  const r = E.bossOffer(s, 50, [fk.id]); const h = B.hist[0];
  A(r.outcome === 'caught' && B.offers === B.maxOffers - 2 && h.cost === 2, 'a forgery costs two offers (like an insult)');
  A(h.pen && h.pen.creep === B.creep && h.pen.fake === B.creep && h.pen.demand === B.creep && B.min - m0 === 3 * B.creep, 'floor jump itemised: every round + demand held back + forgery (' + JSON.stringify(h.pen) + ')'); }
// (d) one total: history offer = gold + items + demand credit
{ const s = toBoss('tot', 0, 3000); const B = s.boss; const d = s.inv.find((x) => x.id === B.demandId); E.bossOffer(s, 100, [d.id]); const h = B.hist[0];
  A(h.offer === h.gold + h.items + h.disc && h.disc === B.disc && h.items === E.bossValue(s, d), 'strip total = gold + items + demand credit'); }
// (e) coin warns when heads needs a fire sale
{ let seen = 0, okWarn = 0; for (let i = 0; i < 200 && seen < 20; i++) { const s = toBoss('cw' + i, 1, 0); s.gold = 3000; const B = s.boss;
    for (let k = 0; k < 5 && s.phase === 'boss' && !B.coin; k++) E.bossOffer(s, Math.round(B.min * 0.97), []);
    if (B.coin) { seen++; if (B.coinHeads === Math.round(B.min * 0.5) && B.coinFire === (s.gold < B.coinHeads)) okWarn++; } }
  A(seen > 5 && okWarn === seen, 'coin records heads cost and whether it needs a fire sale'); }
// legend
{ let txt = null; for (let i = 0; i < 30 && !txt; i++) { const s = run('lr' + i); if (!s.legend || s.legend.night < 2) continue; while (s.night < s.legend.night - 1) next(s); const L = E.legendInfo(s); if (L && L.step) txt = L.step; }
  A(txt && /tomorrow night/.test(txt) && !/\btonight\b/.test(txt), 'rumour says tomorrow night (' + (txt || '').slice(0, 60) + '…)'); }
{ let ok = 0, n = 0; for (let i = 0; i < 20; i++) { const s = run('lb' + i); if (!s.legend) continue; n++; while (s.night < s.legend.night) next(s); const a1 = s.sellers.find((x) => x.legend === 1).ask; next(s); const b = s.sellers.find((x) => x.legend === 1 && x.back);
    if (b && b.ask > a1) { s.inv.push(Object.assign(b.item, { paid: b.ask })); next(s); const f2 = s.sellers.find((x) => x.legend === 2); if (f2) { next(s); const f2b = s.sellers.find((x) => x.legend === 2 && x.back); if (f2b && f2b.ask > f2.ask && E.legendInfo(s).open) ok++; } } }
  A(n >= 15 && ok === n, 'passed fragments come back once, dearer (both pieces) (' + ok + '/' + n + ')'); }
// relics
{ const a = run('lg'), b = run('lg', { relics: ['ledger'] }); a.inv = b.inv = [E.genItem(a, 3, 'honest')]; a.night = b.night = 3;
  A(E.loanLimit(b) > E.loanLimit(a) * 1.35 && E.markerAmt(b) === Math.round(E.markerAmt(a) * 1.5), 'Ledger: bigger credit line (' + E.loanLimit(a) + ' → ' + E.loanLimit(b) + ') and marker'); }
// naming
{ const pg = E.codexPct({}, []).pages.map((p) => p.title).join('|'); A(/The Docks items/.test(pg) && /The Carnival ghosts/.test(pg) && !/Sunken Ship|Dead Carnival/.test(pg), 'Codex uses district names'); }
// UX: size up any buyer, last chance
{ const s = run('sz'); s.inv = [E.genItem(s, 1, 'honest')]; s.inv[0].real = true; E.beginSelling(s); s.focus = 0; s.used = {};
  const later = s.buyers[s.buyers.length - 1]; const r = E.sizeUp(s, later.id); A(r.ok && later.sized && s.used.sizeup, 'free Size up spent on a later buyer');
  while (s.bIdx < s.buyers.length - 1) { E.skipBuyer(s); E.next(s); } A(s.cur.b === later && s.cur.sized, 'sized buyer arrives sized up'); }
{ let ok = 0, n = 0; for (let i = 0; i < 80; i++) { const s = run('lc' + i); const it = E.genItem(s, 2, 'honest'); it.real = true; it.cursed = false; s.inv = [it]; E.beginSelling(s); const c = s.cur; const m = E.maxPay(s, c.b, it); if (m <= 0) continue; c.patience = 1; n++;
    const r1 = E.offerSell(s, it.id, Math.round(m * 1.4)); const r2 = !c.done && E.offerSell(s, it.id, Math.round(m * 1.4)); if (r1.counter && !(r1.counter > m) && r2 && c.done && c.outcome === 'left') ok++; }
  A(n > 30 && ok === n, 'one-shot buyer: first miss → their price once, second miss → they go (' + ok + '/' + n + ')'); }
// self-checks: tax exclusion through a real delivery; hold deposit
{ const s = run('tx'); let q = null; for (let i = 0; i < 40 && !q; i++) { const t = run('tx' + i); if (t.quests && t.quests.length) { q = t.quests[0]; Object.assign(s, t); } }
  if (q) { const Q = P.QUESTS[q.regId]; const it = E.genItem(s, s.night, 'honest', q.cat || Q.cat); it.real = true; it.cursed = false; it.cond = 'mint'; it.paid = 10; s.inv.push(it); s.phase = 'brief'; s.nmods[s.night] = 'tax';
    const r = E.deliverQuest(s, q.id, it.id); s.nightStats.earned += 100; A(r.ok && E.taxFor(s, s.night) === 10, 'Tax Night: a delivered request is not taxed (tax ' + E.taxFor(s, s.night) + 'g on 100g of sales + ' + (r.pay || 0) + 'g request)'); }
  else A(false, 'no request found'); }
{ const s = run('hd'); E.beginBuying(s); const c = s.cur; s.gold = Math.max(E.holdDeposit(s), Math.round(c.sel.ask * 0.4)); A(s.gold < c.sel.ask && s.gold >= E.holdDeposit(s), 'hold deposit fits when short (deposit ' + E.holdDeposit(s) + 'g, gold ' + s.gold + 'g, ask ' + c.sel.ask + 'g)'); }
console.log(fails ? fails + ' FAILED' : 'all v1.8.1 tests passed'); process.exit(fails ? 1 : 0);
