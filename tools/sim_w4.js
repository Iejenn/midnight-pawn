// v2.2: the week-4 Landlord in numbers. node tools/sim_w4.js [runs] [H]
// For every smart-bot lease that reaches the Landlord: gold, stock (full worth and its 40% fire-sale value), base rent, his opening bill,
// the bill after demands and after the talk, and whether you paid. Prints averages, quartiles and win rate by bill/means bucket.
const N = +(process.argv[2] || 1000), H = +(process.argv[3] || 0);
process.argv[2] = String(N);
const src = require('fs').readFileSync(__dirname + '/sim.js', 'utf8').replace(/^const N =[\s\S]*$/m, 'module.exports={run,E,P,campaign,playNight};').replace("require('../js/data.js'); require('../js/engine.js');", `require('${__dirname}/../js/data.js'); require('${__dirname}/../js/engine.js');`) + '\nvar UPG=!process.env.NOUPG;';
const m = new module.constructor(); m.paths = module.paths; m._compile(src, __dirname + '/_simw4.js');
const { campaign, E, P, playNight } = m.exports;
if (process.env.LWK) E.LORD_WK = +process.env.LWK; if (process.env.LORD) Object.assign(E.LORD, JSON.parse(process.env.LORD));
const rows = []; let cur = null;
const bf = E.beginFinale; E.beginFinale = function (s, kind) { const r = bf.apply(this, arguments); if (kind === 'landlord') { const F = s.finale; cur = { gold: s.gold, stock: s.inv.reduce((a, it) => a + (it.real ? E.worth(it) : 0), 0), fire: s.inv.reduce((a, it) => a + E.fireValue(it), 0), base: F.base, open: F.rent, n: s.inv.length }; rows.push(cur); } return r; };
const ft = E.finaleTalk; E.finaleTalk = function (s) { const r = ft.apply(this, arguments); if (cur && s.finale && s.finale.kind === 'landlord') cur.afterDemands = s.finale.bill; return r; };
const fp = E.finalePay; E.finalePay = function (s) { const F = s.finale; if (cur && F && F.kind === 'landlord') { cur.final = F.stage === 'haggle' || F.stage === 'demands' ? null : F.bill; cur.means = s.gold + s.inv.reduce((a, it) => a + E.fireValue(it), 0); } const r = fp.apply(this, arguments); if (cur && F && F.kind === 'landlord') { cur.won = !!(r && r.ok); if (cur.final == null) cur.final = F.bill; cur = null; } return r; };
const FROM = process.env.FROM_W4; // v2.2: FROM_W4=1 plays week 4 from the ?lease=w4 debug state (E.DEBUG_WEEK[4]) instead of whole leases
let endings = {};
for (let i = 0; i < N; i++) {
  if (FROM) { const s = E.newCampaignWeek(4, { seedStr: 'w4sim-' + i, asc: H }); let g = 0; while (s.phase !== 'win' && s.phase !== 'over' && g++ < 20) playNight(s, 'smart'); endings[s.campaign.ending] = (endings[s.campaign.ending] || 0) + 1; }
  else campaign('smart', i, 'quill', H, {});
}
if (FROM) console.log('From ?lease=w4 (' + N + ' runs), endings: ' + JSON.stringify(endings));
const q = (a, p) => { const b = a.slice().sort((x, y) => x - y); return b[Math.floor(p * (b.length - 1))]; };
const avg = (a) => Math.round(a.reduce((x, y) => x + y, 0) / a.length);
const cols = [['gold at the boss', 'gold'], ['stock, full worth', 'stock'], ['stock, fire-sale value', 'fire'], ['gold + fire value (what you can pay)', 'pay0'], ['base rent', 'base'], ['opening bill', 'open'], ['bill after demands', 'afterDemands'], ['final bill', 'final']];
rows.forEach((r) => { r.pay0 = r.gold + r.fire; });
console.log(`Landlord reached in ${rows.length} of ${N} ${FROM ? 'week-4 runs from ?lease=w4' : 'smart-bot leases'} (H${H}); paid: ${Math.round(100 * rows.filter((r) => r.won).length / rows.length)}%\n`);
console.log('| | average | p10 | p25 | median | p75 | p90 |\n|---|---|---|---|---|---|---|');
for (const [lab, k] of cols) { const a = rows.map((r) => r[k]).filter((x) => x != null); console.log(`| ${lab} | ${avg(a)} | ${q(a, 0.1)} | ${q(a, 0.25)} | ${q(a, 0.5)} | ${q(a, 0.75)} | ${q(a, 0.9)} |`); }
const argues = rows.length; console.log('\n| opening bill ÷ what you can pay | leases | paid |\n|---|---|---|');
const bk = [[0, 0.6], [0.6, 0.8], [0.8, 0.9], [0.9, 1], [1, 1.1], [1.1, 1.3], [1.3, 99]];
for (const [a, b] of bk) { const g = rows.filter((r) => r.open / Math.max(1, r.pay0) >= a && r.open / Math.max(1, r.pay0) < b); if (g.length) console.log(`| ${a}–${b === 99 ? '∞' : b} | ${g.length} | ${Math.round(100 * g.filter((r) => r.won).length / g.length)}% |`); }
console.log('\n| what you can pay (gold + fire value) | leases | paid |\n|---|---|---|');
const qs = [0, 0.25, 0.5, 0.75, 1].map((p) => q(rows.map((r) => r.pay0), p));
for (let i = 0; i < 4; i++) { const g = rows.filter((r) => r.pay0 >= qs[i] && (i === 3 ? r.pay0 <= qs[4] : r.pay0 < qs[i + 1])); console.log(`| ${['poorest quarter', 'second', 'third', 'richest quarter'][i]} (${qs[i]}–${qs[i + 1]}g) | ${g.length} | ${Math.round(100 * g.filter((r) => r.won).length / g.length)}% |`); }
if (global.__lordStats) console.log('\nanswers:', JSON.stringify(global.__lordStats));
