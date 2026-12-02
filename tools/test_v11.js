require('../js/data.js'); require('../js/engine.js');
const P = globalThis.PAWN, E = P.E;
let fails = 0;
function assert(cond, msg) { if (!cond) { fails++; console.error('FAIL', msg); } }

// Read Them is exact and consistent with accept/insult thresholds
for (let seed = 0; seed < 200; seed++) {
  const s = E.newRun({ seedStr: 'read' + seed, char: 'quill', meta: {} });
  E.beginBuying(s);
  while (s.phase === 'buy') {
    const sel = s.cur.sel;
    // generate the old lying range the way v1.0 did, for contrast on a copy of reserve
    E.useTool(s, 'read');
    assert(sel.readRange[0] === sel.reserve && sel.readRange[1] === sel.reserve, 'readRange not exact reserve ' + sel.readRange + ' vs ' + sel.reserve);
    const r = E.offerBuy(s, sel.reserve);
    if (s.gold >= sel.reserve && s.inv.length <= E.shelfMax(s)) {
      assert(r && r.outcome === 'deal', 'offer at reserve should deal, got ' + (r && r.outcome) + ' reserve=' + sel.reserve + ' ask=' + s.cur.ask);
    }
    if (!s.cur.done) E.dismissSeller(s);
    E.next(s);
  }
}

// offer 1 below reserve is never a deal (unless ask somehow equals it)
for (let seed = 0; seed < 80; seed++) {
  const s = E.newRun({ seedStr: 'below' + seed, char: 'quill', meta: {} });
  E.beginBuying(s);
  const sel = s.cur.sel;
  if (sel.reserve > 5 && sel.reserve < s.cur.ask) {
    const r = E.offerBuy(s, sel.reserve - 1);
    assert(r.outcome !== 'deal', 'reserve-1 should not deal');
  }
}

// tourist with a want still buys other categories
{
  const s = E.newRun({ seedStr: 'tour', char: 'quill', meta: {} });
  const b = { type: 'tourist', want: 'jewelry', mult: 1.2, patience: 2, dress: 'smart' };
  const dagger = { cat: 'weapons', base: 80, real: true, cursed: false, cond: 'good' };
  const ring = { cat: 'jewelry', base: 80, real: true, cursed: false, cond: 'good' };
  const payD = E.maxPay(s, b, dagger), payR = E.maxPay(s, b, ring);
  assert(payD > 0, 'tourist still pays for a dagger');
  assert(payR > payD, 'tourist pays more for preferred jewelry (' + payR + ' vs ' + payD + ')');
}
// collector does not
{
  const s = E.newRun({ seedStr: 'col', char: 'quill', meta: {} });
  const b = { type: 'collector', want: 'jewelry', mult: 1.4, patience: 2, dress: 'smart' };
  const dagger = { cat: 'weapons', base: 80, real: true, cursed: false, cond: 'good' };
  assert(E.maxPay(s, b, dagger) === 0, 'collector refuses off-category');
}

console.log(fails ? ('FAILED ' + fails) : 'All v1.1 engine tests passed');
process.exit(fails ? 1 : 0);
