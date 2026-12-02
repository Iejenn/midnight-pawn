// v1.5 engine tests: node tools/test_v15.js
require('../js/data.js'); require('../js/engine.js');
const P = globalThis.PAWN, E = P.E;
E.NO_NMODS = true; // v1.7 omens (Market Day) change seller counts
let fails = 0; const A = (c, m) => { if (!c) { fails++; console.error('FAIL', m); } else console.log('ok  ', m); };
// rent curve
{ const a = E.newRun({ seedStr: 'r', meta: {}, asc: 0 }), b = E.newRun({ seedStr: 'r', meta: {}, asc: 1 }), c = E.newRun({ seedStr: 'r', meta: {}, asc: 2 });
  const ra = [1, 2, 3, 4].map((n) => E.rentFor(a, n)), rb = [1, 2, 3, 4].map((n) => E.rentFor(b, n)), rc = [1, 2, 3, 4].map((n) => E.rentFor(c, n));
  A(ra.join() === '18,28,41,58', 'H0 rent nights 1-4: ' + ra.join('/'));
  A(rb.every((v, i) => v <= Math.round(ra[i] * 1.07) + 1), 'H1 rent ≈ +6%: ' + rb.join('/') + ' (v1.4 H1 was 22/35/52/72)');
  A(rc.every((v, i) => v <= Math.round(ra[i] * 1.15) + 1), 'H2 rent ≈ +14%: ' + rc.join('/')); }
// someone always buys + 5th seller
{ let nights = 0, ok = 0, five = 0, four = 0;
  for (let i = 0; i < 150; i++) for (const asc of [0, 1, 2]) {
    const s = E.newRun({ seedStr: 'b' + i, meta: {}, asc });
    for (let n = 1; n <= 6; n++) { s.night = n - 1; s.phase = 'perk'; s.rep = 5; E.startNight(s); nights++; if (s.buyers.some((b) => b.type === 'fence' || b.type === 'junk')) ok++; if (n >= 4 && s.sellers.length === 5) five++; if (n === 3 && s.sellers.length === 4) four++; }
  }
  A(ok === nights, 'every night has a Fence or Junk Ghost (' + ok + '/' + nights + ')');
  A(five === 450 * 3 && four === 450, '5 sellers from night 4, 4 before (' + five + ', ' + four + ')'); }
// junk ghost takes anything
{ const s = E.newRun({ seedStr: 'j', meta: {} }); const b = { type: 'junk', mult: 0.5 };
  const it = E.genItem(s, 2, 'honest'); it.real = false; it.cursed = true;
  A(E.maxPay(s, b, it) > 0 && !E.sellBlock(s, b, it), 'Junk Ghost takes a cursed fake'); }
// night 1 affordability
{ let bad = 0, worst = '';
  for (let i = 0; i < 400; i++) for (const char of ['quill', 'odile', 'gus', 'dottie']) {
    const s = E.newRun({ seedStr: 'a' + i, meta: {}, char, asc: i % 3 }); const n = s.sellers.filter((x) => x.reserve <= s.gold * 0.6).length; if (n < 2) { bad++; worst = char + ' ' + s.gold + 'g ' + s.sellers.map((x) => x.reserve).join(','); } }
  A(bad === 0, 'night 1 always has ≥2 sellers whose lowest price ≤ 60% of your gold ' + worst);
  const w = E.weeklySpec('2026-W49'); const s = E.newRun({ seedStr: w.seed, char: w.char, mods: w.mods, meta: {}, weekly: w.week });
  A(s.sellers.filter((x) => x.reserve <= s.gold * 0.6).length >= 2, 'Weekly W49 night 1: reserves ' + s.sellers.map((x) => x.reserve).join('/') + ' on ' + s.gold + 'g'); }
// pawn advance
{ const s = E.newRun({ seedStr: 'l', meta: {} }); s.inv = []; A(!E.canLoan(s), 'no stock, no loan');
  for (let k = 0; k < 3; k++) { const it = E.genItem(s, 2, 'honest'); it.est = [40, 60]; s.inv.push(it); }
  A(E.loanLimit(s) === 55, 'limit = 35% of look-value (' + E.loanLimit(s) + ')');
  const g0 = s.gold, r1 = E.rentFor(s, 2); const r = E.takeLoan(s, 50); A(r.ok && s.gold === g0 + 50 && s.loan.repay === 65, 'borrow 50, repay 65');
  A(!E.takeLoan(s, 10).ok, 'one advance at a time'); A(E.dueFor(s, 2) === r1 + 65 && E.dueFor(s, 1) === E.rentFor(s, 1), 'repayment added to the next dawn only');
  E.payRent(s); A(s.loan && s.phase === 'rent', 'loan survives tonight\'s rent'); E.afterRent(s); if (s.phase === 'perk') E.pickPerk(s, null);
  s.gold = 500; E.beginBuying(s); s.phase = 'midnight'; s.mid = { lines: [], event: null, resolved: true }; const before = s.gold; E.payRent(s);
  A(!s.loan && s.rentInfo.loan === 65 && before - s.gold === r1 + 65, 'repaid with night-2 rent');
  const t = E.newRun({ seedStr: 'l2', meta: {} }); t.inv = s.inv.slice(); t.night = 6; A(!E.canLoan(t), 'no advances after night 5'); }
// requests 1.3-1.8
{ const pays = Object.values(P.QUESTS).map((q) => q.pay); A(Math.min(...pays) === 1.3 && Math.max(...pays) <= 1.9, 'request multipliers ' + pays.join('/')); }
console.log(fails ? 'FAILED ' + fails : 'All v1.5 engine tests passed');
process.exit(fails ? 1 : 0);
