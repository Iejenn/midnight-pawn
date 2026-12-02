// v1.6 engine tests: node tools/test_v16.js
require('../js/data.js'); require('../js/engine.js');
const P = globalThis.PAWN, E = P.E;
let fails = 0; const A = (c, m) => { if (!c) { fails++; console.error('FAIL', m); } else console.log('ok  ', m); };
const run = (seed, o) => E.newRun(Object.assign({ seedStr: seed, meta: {}, asc: 0 }, o || {}));
// rent nights 5-6 softened
{ const s = run('r'); const r = [1, 2, 3, 4, 5, 6].map((n) => E.rentFor(s, n));
  A(r.join() === '18,28,41,58,75,98', 'H0 rent 18/28/41/58/75/98: ' + r.join('/')); }
// free second look
{ const s = run('t'); E.beginBuying(s); s.cur.sel = s.cur.sel || { item: s.cur.s.item }; const it = s.cur.sel.item; s.used = {}; s.perks = [];
  A(E.toolCost(s, 'appraise') === 1 && E.toolCost(s, 'seance') === 1, 'first look costs 1⚡');
  it.appraised = true; A(E.toolCost(s, 'seance') === 0, 'Séance free after Appraise');
  it.appraised = false; it.seanced = true; A(E.toolCost(s, 'appraise') === 0, 'Appraise free after Séance');
  A(E.toolCost(s, 'read') === 1, 'Read Them never free from a second look'); }
// questFor + missed tracking
{ const s = run('q'); s.phase = 'midnight';
  const it = E.genItem(s, 3, 'honest'); it.real = true; it.cursed = false; it.paid = 40; it.appraised = true; s.inv.push(it);
  const regId = Object.keys(P.QUESTS)[0]; const Q = P.QUESTS[regId];
  s.quests = [{ id: 'qq', regId, cat: it.cat, due: 6, state: 'open', genuine: true }];
  const qf = E.questFor(s, it);
  A(qf && qf.pay === E.questPay(it, Q) && qf.name === P.REGULARS[regId].name, 'questFor finds the request: ' + (qf && qf.name + ' ' + qf.pay + 'g'));
  s.phase = 'sell'; s.cur = { kind: 'buyer', b: { type: 'fence', name: 'Nod', mult: 0.5, patience: 3 }, patience: 3 };
  s.nightStats = s.nightStats || {}; s.nightStats.sold = 0; s.nightStats.earned = 0; s.nightStats.profit = 0;
  const price = Math.max(5, qf.pay - 30); s.cur.counter = price; s.cur.offeredId = it.id;
  E.acceptCounterFor(s, it.id);
  A(s.nightStats.missed && s.nightStats.missed.kind === 'quest' && s.nightStats.missed.diff === 30, 'missed request recorded (' + JSON.stringify(s.nightStats.missed) + ')');
  A(s.nightStats.bestFlip && s.nightStats.bestFlip.price === price && s.bestFlip.profit === price - 40, 'best flip tracked'); }
// marker: once, -1 rep, settles a fire sale
{ const s = run('m'); s.night = 3; s.phase = 'midnight'; s.rep = 5; const g0 = s.gold;
  A(E.canMarker(s) && E.markerAmt(s) === 35, 'marker 35g on night 3');
  const r = E.takeMarker(s); A(r.ok && s.gold === g0 + 35 && s.rep === 4 && s.loan.marker && s.loan.repay === 46, 'marker: +35g, −1 Rep, repay 46g');
  s.loan = null; A(!E.canMarker(s) && !E.takeMarker(s).ok, 'marker only once per run'); }
{ const s = run('f'); s.night = 4; s.phase = 'midnight'; s.inv = []; s.gold = E.rentFor(s, 4) - 20; s.hold = null;
  const p = E.payRent(s); A(p && p.firesale && s.phase === 'firesale', 'empty shelf + unused marker opens the fire sale');
  E.takeMarker(s); A(s.phase !== 'firesale' && s.rentInfo && s.rentInfo.ok !== false && s.phase !== 'over', 'marker settles the fire sale (phase ' + s.phase + ')');
  A(s.loan && s.loan.dueNight === 5 && E.dueFor(s, 5) === E.rentFor(s, 5) + s.loan.parts[0][1], 'marker repaid from the next rent (v1.7: in halves)'); }
{ const s = run('g'); s.night = 4; s.phase = 'midnight'; s.inv = []; s.markerUsed = true; s.gold = 5; s.hold = null;
  E.payRent(s); A(s.phase === 'over' && s.result.diedNight === 4, 'no stock, no credit: evicted on night 4 (diedNight ' + (s.result && s.result.diedNight) + ')'); }
{ const s = run('gg'); s.night = 4; s.phase = 'midnight'; s.inv = []; s.gold = E.rentFor(s, 4) - 60; s.hold = null;
  E.payRent(s); const ph = s.phase; E.giveUp(s); A((ph === 'firesale' || ph === 'over') && s.phase === 'over', 'giveUp ends a fire sale'); }
// epitaph + diedNight consistent
{ const s = run('e'); s.night = 6; s.nightsDone = 5; s.phase = 'midnight'; s.inv = []; s.markerUsed = true; s.gold = E.rentFor(s, 6) - 5; s.hold = null;
  E.payRent(s); const r = s.result;
  A(r.diedNight === 6 && r.nights === 5, 'died night 6 after paying 5 rents');
  A(/measly/.test(r.epitaph), 'short by 5g epitaph: ' + r.epitaph); }
// size up
{ const s = run('s'); s.phase = 'sell'; s.focus = 2; s.cur = { kind: 'buyer', b: { type: 'tourist', name: 'T', mult: 1, patience: 3 }, patience: 3 };
  s.used = { sizeup: true }; A(E.sizeUpCost(s) === 1 && E.sizeUp(s).ok && s.focus === 1 && s.cur.sized, 'Size up costs 1⚡ after the free one (v1.7)');
  A(!E.sizeUp(s).ok, 'Size up once per buyer');
  const it = E.genItem(s, 2, 'honest'); A(E.sizeUpPrice(s, it) % 5 === 0 && E.sizeUpPrice(s, it) > 0, 'size-up price rounded to 5g: ' + E.sizeUpPrice(s, it));
  const regId = Object.keys(P.REGULARS)[0]; s.regs = s.regs || {}; s.regs[regId] = Object.assign({}, s.regs[regId] || {}, { rel: 1 });
  s.cur = { kind: 'buyer', b: { type: 'tourist', name: 'R', regId, mult: 1, patience: 3 }, patience: 3 };
  A(E.sizeUpCost(s) === 0, 'Size up free with a ❤️ regular'); }
console.log(fails ? fails + ' FAILED' : 'all v1.6 tests passed'); process.exit(fails ? 1 : 0);
