require('../js/data.js'); require('../js/engine.js');
const P = globalThis.PAWN, E = P.E;
E.ACCEPT_FROM = 2; // these tests use the v1.8 round-2 rule; v1.8.1's H0 round-4 rule is tested in test_v181.js
let fails = 0; const A = (c, m) => { if (!c) { fails++; console.error('FAIL', m); } };

// 1+2: counters converge near reserve; grades depend only on distance to reserve
let counters = 0, maxGapPct = 0;
for (let seed = 0; seed < 300; seed++) {
  const s = E.newRun({ seedStr: 'c' + seed, meta: {} }); E.beginBuying(s);
  const sel = s.cur.sel, R = sel.reserve;
  const r = E.offerBuy(s, Math.floor(R * 0.92));
  if (r && r.outcome === 'close') {
    counters++;
    const gap = (s.cur.ask - R - 1) / R; maxGapPct = Math.max(maxGapPct, gap);
    A(s.cur.ask >= R, 'counter below reserve');
    const ask1 = s.cur.ask;
    const r2 = E.offerBuy(s, Math.floor(R * 0.93));
    if (r2 && r2.outcome === 'close') A(s.cur.ask <= ask1, 'counter did not converge downward');
    // accepting counter now costs at most reserve + small margin
  }
}
console.log('counters', counters, 'max counter gap over reserve', (maxGapPct * 100).toFixed(0) + '%');
A(maxGapPct <= 0.12, 'counter gap too big');
// grade consistency: same ratio -> same grade across sellers
const grades = {};
for (let seed = 0; seed < 200; seed++) {
  const s = E.newRun({ seedStr: 'g' + seed, meta: {} }); E.beginBuying(s);
  const R = s.cur.sel.reserve; if (R < 20) continue;
  const r = E.offerBuy(s, Math.round(R * 0.8));
  grades[r.grade || r.outcome] = (grades[r.grade || r.outcome] || 0) + 1;
}
console.log('80%-of-reserve grades', grades);
A(Object.keys(grades).every((k) => k === 'tepid' || k === 'leave'), '80% of reserve should always be Getting warmer');

// 3: fence patience 2
A(P.BUYERS.fence.patience === 2, 'fence patience');

// 5: whisper marks item
{ const s = E.newRun({ seedStr: 'w', meta: {} }); s.inv.push(E.genItem(s, 1, 'honest')); s.inv[0].cursed = false;
  s.mid = { lines: [], resolved: false }; s.mid.event = { id: 'whisper', gold: 70, choices: [] }; s.inv[0].cursed = false;
  E.resolveEvent(s, 'take'); const it = s.inv[0]; A(it.cursed && it.seanced && it.whispered, 'whisper did not mark item'); }

// 6: fire sale is a choice
{ const s = E.newRun({ seedStr: 'f', meta: {} }); s.gold = 0; for (let i = 0; i < 3; i++) { const it = E.genItem(s, 1, 'honest'); it.real = true; s.inv.push(it); }
  E.payRent(s); A(s.phase === 'firesale', 'no firesale phase: ' + s.phase);
  const cheapest = s.inv.slice().sort((a, b) => E.worth(a) - E.worth(b))[0];
  E.fireSell(s, cheapest.id); A(!s.inv.includes(cheapest), 'chosen item not sold'); E.autoFire(s); A(s.phase === 'rent' || s.phase === 'over', 'firesale did not settle'); }

// A: regulars remember across runs
{ let regs = {};
  for (let seed = 0; seed < 40; seed++) {
    const s = E.newRun({ seedStr: 'r' + seed, meta: {}, regs }); E.beginBuying(s);
    while (s.phase === 'buy') { const c = s.cur; if (c.sel.regId) E.offerBuy(s, Math.max(1, Math.round(c.sel.reserve * 0.3))); if (!c.done) E.dismissSeller(s); E.next(s); }
    regs = s.regs;
  }
  const bad = Object.values(regs).filter((r) => r.rel < 0);
  console.log('regulars after 40 lowball runs', JSON.stringify(regs).slice(0, 300));
  A(bad.length > 0, 'lowballing regulars should sour them');
  A(bad.some((r) => /lowballed/.test(r.mem)), 'memory line missing');
}

// B: codex tracks tells
{ const s = E.newRun({ seedStr: 'cx', meta: {} }); E.beginBuying(s); const t = s.cur.sel.type; E.useTool(s, 'read');
  A(s.codex.types[t].demeanors.includes(s.cur.sel.demeanor), 'codex demeanor not learned'); }

// C: boss — exact min deal, lying claim, items, fake rage, walk
{ const s = E.newRun({ seedStr: 'boss', meta: {} }); s.night = 7; s.gold = 500; E.payRent(s);
  A(s.phase === 'boss' && s.boss.claimed > s.boss.min, 'boss start/lie');
  const fk = E.genItem(s, 7, 'honest'); fk.real = false; fk.cursed = false; s.inv.push(fk);
  const r0 = E.bossOffer(s, 10, [fk.id]); A(r0.outcome === 'caught', 'fake not caught');
  const r = E.bossOffer(s, Math.min(s.gold, s.boss.ask), []); A(r.outcome === 'deal' && s.result && s.result.win && s.rentInfo.boss, 'v1.8: round-2 offer at his ask is a deal');
}
{ const s = E.newRun({ seedStr: 'boss2', meta: {} }); s.night = 7; s.gold = 1000; E.payRent(s);
  for (let i = 0; i < 6 && s.phase === 'boss'; i++) E.bossOffer(s, 1, []);
  A(s.boss.walked && s.result.win && s.rentInfo.paid === s.boss.claimed, 'boss walk should take full claim'); }
{ const s = E.newRun({ seedStr: 'boss3', meta: {} }); s.night = 7; s.gold = 0; E.payRent(s); E.bossSoul(s);
  A(!s.result.win && s.result.soul, 'soul ending is a loss in v1.3'); }

console.log(fails ? 'FAILED ' + fails : 'All v1.2 engine tests passed'); process.exit(fails ? 1 : 0);
