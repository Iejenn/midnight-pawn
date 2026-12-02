// v1.7 engine tests: node tools/test_v17.js
require('../js/data.js'); require('../js/engine.js');
const P = globalThis.PAWN, E = P.E;
let fails = 0; const A = (c, m) => { if (!c) { fails++; console.error('FAIL', m); } else console.log('ok  ', m); };
const run = (seed, o) => E.newRun(Object.assign({ seedStr: seed, meta: {}, asc: 0 }, o || {}));
// content volume (v1.6: 36 items, 43 named ghosts, 6 events, 0 omens, 1 district)
{ const T = E.contentTotals(); A(T.items >= 108 && T.ghosts >= 129 && T.events >= 18 && T.omens >= 6 && T.districts === 4, 'content ≈3×: ' + JSON.stringify(T));
  for (const b of ['victorian', 'sunken', 'carnival']) { const B = P.BATCHES[b]; A(Object.keys(B.items).length === 7 && Object.keys(B.regulars).length === 4 && B.events.length >= 5 && Object.values(B.regulars).every((r) => r.voice && r.voice.up && r.voice.down), b + ': items in all 7 categories, 4 regulars with voice lines, ≥5 events'); } }
// districts change the mix
{ const cnt = (d, f) => { let n = 0, tot = 0; for (let i = 0; i < 150; i++) { const s = run('m' + i, { district: d }); for (let k = 0; k < 4; k++) { const r = f(s); n += r[0]; tot += r[1]; s.phase = 'perk'; E.startNight(s); } } return n / tot; };
  const tour = (d) => cnt(d, (s) => [s.buyers.filter((b) => b.type === 'tourist').length, s.buyers.length]);
  A(tour('carnival') > tour('oldtown') * 1.3, 'Carnival: more tourists (' + tour('carnival').toFixed(2) + ' vs ' + tour('oldtown').toFixed(2) + ')');
  const wet = cnt('docks', (s) => [s.sellers.filter((x) => x.item.wet).length, s.sellers.length]);
  A(wet > 0.2 && wet < 0.4 && cnt('oldtown', (s) => [s.sellers.filter((x) => x.item.wet).length, 1]) === 0, 'Docks: ~30% waterlogged (' + wet.toFixed(2) + '), none in Old Town');
  const prim = cnt('victorian', (s) => [s.sellers.filter((x) => x.item.batch === 'victorian').length, s.sellers.length]);
  A(prim > 0.5 && prim < 0.7, 'Gaslight Row: ~60% of items from its own batch (' + prim.toFixed(2) + ')');
  const s = run('w', { district: 'docks' }); const it = E.genItem(s, 2, 'honest', 'relics', { wet: true }); const b = { type: 'fence', mult: 0.7 };
  const w = E.maxPay(s, b, it); it.wet = false; A(Math.abs(w - E.maxPay(s, b, it) * 0.85) <= 1, 'waterlogged items sell for 15% less');
  const vic = run('v', { district: 'victorian' }); vic.night = 1; vic.phase = 'perk'; let nob = 0; for (let i = 0; i < 60; i++) { const x = run('vn' + i, { district: 'victorian' }); x.phase = 'perk'; E.startNight(x); if (x.buyers.some((b) => b.type === 'noble')) nob++; }
  A(nob > 0, 'Gaslight Row: Noble Patrons from night 2 (' + nob + '/60)'); }
// omens
{ let nights = 0, om = 0, bad = 0, rep = 0; const seen = {};
  for (let i = 0; i < 400; i++) { const s = run('o' + i); for (let n = 1; n <= 7; n++) { const m = s.nmods[n]; if (n === 1 || n === 7) { if (m) bad++; continue; } nights++; if (m) { om++; seen[m] = 1; if (s.nmods[n - 1] === m) rep++; } } }
  A(!bad && om / nights > 0.28 && om / nights < 0.44 && !rep, 'omens on ~1 in 3 of nights 2-6 (' + (om / nights).toFixed(2) + '), never night 1/7, never twice in a row');
  A(Object.keys(seen).length === Object.keys(P.NIGHT_MODS).length, 'all ' + Object.keys(P.NIGHT_MODS).length + ' omens occur');
  const at = (id, seed) => { const s = run(seed || 'x'); s.nmods = { 2: id }; s.phase = 'perk'; E.startNight(s); return s; };
  const base = (() => { const s = run('x'); s.nmods = {}; s.phase = 'perk'; E.startNight(s); return s; })();
  A(at('market').sellers.length === base.sellers.length + 1, 'Market Day: +1 seller');
  A(at('festival').buyers.filter((b) => b.type === 'tourist').length >= 1 + base.buyers.filter((b) => b.type === 'tourist').length - 0 && at('festival').buyers.length > base.buyers.length, 'Festival: an extra tourist');
  A(at('bloodmoon').buyers.some((b) => b.type === 'occultist'), 'Blood Moon: an Occultist always visits');
  const fm = at('fullmoon'); A(fm.buyers.every((b, i) => b.patience >= 2), 'Full Moon: buyers +1 patience');
  const fg = at('fog'); E.beginBuying(fg); A(!E.useTool(fg, 'appraise').ok && E.toolCost(fg, 'read') === 0, 'Fog: no Appraise, first Read Them free');
  const st = at('still'); A(st.focus === base.focus + 1, 'Still Night: +1 Focus'); st.phase = 'sell'; st.inv = []; E.beginMidnight(st); A(!st.mid.event, 'Still Night: no witching-hour event');
  const dp = at('downpour', 'x'); A(dp.sellers.every((x, i) => x.patience <= Math.max(1, base.sellers[i] ? base.sellers[i].patience : 9)), 'Downpour: sellers less patient');
  const tx = at('tax'); tx.nightStats.earned = 200; A(E.dueFor(tx, 2) === E.rentFor(tx, 2) + 20, 'Tax Night: +10% of tonight\u2019s sales on the rent'); }
// events: all resolve, cooldown
{ let errs = 0; for (const id of Object.keys(P.EVENTS)) for (const ch of (P.EVENTS[id].choices || [{ id: null }])) { try { const s = run('e' + id, { district: { oldtown: 'oldtown', victorian: 'victorian', sunken: 'docks', carnival: 'carnival' }[P.EVENTS[id].batch] }); s.night = 3; s.gold = 300; s.inv = [E.genItem(s, 3, 'honest'), E.genItem(s, 3, 'con')]; s.inv[1].real = false; s.mid = { lines: [], event: null, resolved: false };
    const sd = P.EVENTS; const ev = (function () { s.mid.event = null; return null; })(); s.evLast = {}; // build via engine by forcing the pool
    const save = Object.assign({}, P.BATCHES); for (const k in P.BATCHES) if (k !== P.EVENTS[id].batch) delete P.BATCHES[k];
    const keepCoded = P.BATCHES[P.EVENTS[id].batch].coded, keepEv = P.BATCHES[P.EVENTS[id].batch].events; P.BATCHES[P.EVENTS[id].batch].coded = []; P.BATCHES[P.EVENTS[id].batch].events = [P.EVENTS[id]];
    s.nmods = {}; s.phase = 'sell'; let g = 0; while (!s.mid.event && g++ < 50) E.beginMidnight(s);
    P.BATCHES[P.EVENTS[id].batch].coded = keepCoded; P.BATCHES[P.EVENTS[id].batch].events = keepEv; Object.assign(P.BATCHES, save);
    if (!s.mid.event || s.mid.event.id !== id) throw new Error('not built');
    if (!s.mid.resolved) E.resolveEvent(s, ch.id);
    if (!s.mid.resolved || !s.mid.outcome || /\{\w+\}|undefined|NaN/.test(s.mid.outcome + s.mid.event.text + s.mid.event.choices.map((c) => c.label).join())) throw new Error('bad text: ' + s.mid.outcome);
  } catch (e) { errs++; console.error('   event', id, ch.id, e.message); } }
  A(!errs, 'all ' + Object.keys(P.EVENTS).length + ' content events build and resolve with clean text');
  let rep3 = 0, taxMax = 0;
  for (let i = 0; i < 300; i++) { const s = run('c' + i, { mods: ['restless'] }); const hist = []; for (let n = 1; n <= 6; n++) { s.night = n; s.phase = 'sell'; s.nightStats = { earned: 0 }; E.beginMidnight(s); const id = s.mid.event && s.mid.event.id; if (id) { if (hist.slice(-2).includes(id)) rep3++; } hist.push(id); }
    taxMax = Math.max(taxMax, hist.filter((x) => x === 'tax').length); }
  A(!rep3 && taxMax <= 2, 'no event repeats within 3 nights; the tax man comes at most twice in 6 nights (max ' + taxMax + ')'); }
// discovery + serialisation
{ const s = run('d', { district: 'carnival' }); A(Object.keys(s.seen.items).length >= 3 && Object.keys(s.seen.ghosts).length >= 5, 'seen items/ghosts tracked from night 1');
  const t = E.deserialize(E.serialize(s)); A(t && t.district === 'carnival' && JSON.stringify(t) === JSON.stringify(s), 'run state round-trips through serialize/deserialize');
  const old = JSON.parse(E.serialize(s)); old.v = 1; delete old.district; delete old.nmods; delete old.seen; const m = E.migrate(old); A(m && m.v === P.STATE_V && m.district === 'oldtown' && m.nmods && m.seen, 'v1 saves migrate (Old Town, no omens)');
  A(E.deserialize('{"v":99}') === null && E.deserialize('garbage') === null, 'unknown/garbage saves are rejected');
  const w = E.weeklySpec('2026-W49'); A(P.DISTRICTS[w.district] && E.weeklySpec('2026-W49').district === w.district, 'weekly has a fixed district: ' + w.district); }
// round 7 fixes
{ const p = E.newPractice({ seedStr: 'p', meta: {}, asc: 0 }); A(p.phase === 'boss' && p.night === 7 && p.inv.length === 4 && p.gold > 120 && p.practice, 'rehearsal starts at the Collector with ' + p.gold + 'g and 4 items');
  let g = 0; while (p.phase === 'boss' && g++ < 10) E.bossOffer(p, p.gold, []); if (p.phase === 'boss') E.bossWalk(p); A(p.result && p.result.ink === 0 && p.result.practice, 'rehearsal gives no Ink');
  const s = run('mp'); E.beginBuying(s); const c = s.cur; s.gold = 500; s.buyers = [{ type: 'fence', mult: 0.9, name: 'Nod' }]; c.sel.item.real = true; c.sel.item.cursed = false; c.sel.reserve = 5; E.dismissSeller(s);
  A(s.nightStats.missed && s.nightStats.missed.kind === 'pass', 'passing a clear flip counts as a missed chance (' + JSON.stringify(s.nightStats.missed) + ')');
  const g1 = run('gus', { char: 'gus' }), q1 = run('gus', { char: 'quill' }); A(E.rentFor(g1, 3) <= Math.round(E.rentFor(q1, 3) * 1.2) + 1, 'Gus rent +20% (' + E.rentFor(g1, 3) + ' vs ' + E.rentFor(q1, 3) + ')');
  const u = run('u'); u.gold = 999; A(!E.buyUpgrade(u, 'lamp').ok && E.buyUpgrade(u, 'saltjar').ok, 'upgrades closed on night 1 (Salt Jar open)'); u.night = 3; A(E.buyUpgrade(u, 'lamp').ok, 'upgrades open on night 3');
  const z = run('z'); z.phase = 'sell'; z.focus = 0; z.used = {}; z.cur = { kind: 'buyer', b: { type: 'tourist', mult: 1 }, patience: 2 }; A(E.sizeUpCost(z) === 0 && E.sizeUp(z).ok, 'first Size up each night is free'); z.cur = { kind: 'buyer', b: { type: 'tourist', mult: 1 }, patience: 2 }; A(E.sizeUpCost(z) === 1, 'second costs 1⚡');
  const mk = run('mk'); mk.night = 4; mk.phase = 'midnight'; E.takeMarker(mk); A(mk.loan.repay === Math.ceil(40 * 1.15) && mk.loan.parts.length === 2 && E.loanDue(mk, 5) + E.loanDue(mk, 6) === mk.loan.repay, 'night-4 marker: 15% interest, two halves (' + JSON.stringify(mk.loan.parts) + ')');
  const mk2 = run('mk2'); mk2.night = 2; mk2.phase = 'midnight'; E.takeMarker(mk2); A(mk2.loan.repay === Math.ceil(30 * 1.3), 'night-2 marker: 30% interest');
  const mk5 = run('mk5'); mk5.night = 5; mk5.phase = 'midnight'; E.takeMarker(mk5); A(mk5.loan.parts.length === 1 && mk5.loan.parts[0][0] === 6, 'night-5 marker: repaid on night 6 (no split into the Collector)');
  mk.night = 5; mk.gold = 999; mk.phase = 'midnight'; mk.hold = null; E.payRent(mk); A(mk.loan && mk.loan.parts.length === 1 && mk.rentInfo.loan > 0, 'first half paid at dawn 5, second still owed'); }
console.log(fails ? fails + ' FAILED' : 'all v1.7 tests passed'); process.exit(fails ? 1 : 0);
