// Win rate per district and Haunting level: node tools/sim_districts.js [runs] [levels]
// First run = Quill, no meta, no modifiers. Also records gold/stock when the Collector arrives (for "Rehearse the Collector").
process.argv[2] = process.argv[2] || '600';
const N = +process.argv[2];
const levels = (process.argv[3] || '0,1,2,3,4,5').split(',').map(Number);
const src = require('fs').readFileSync(__dirname + '/sim.js', 'utf8').replace(/^const N =[\s\S]*$/m, 'module.exports={run,E,P};').replace("require('../js/data.js'); require('../js/engine.js');", `require('${__dirname}/../js/data.js'); require('${__dirname}/../js/engine.js');`) + '\nvar UPG=!process.env.NOUPG;';
const m = new module.constructor(); m.paths = module.paths; m._compile(src, __dirname + '/_simdist.js');
const { run, E, P } = m.exports;
const boss = {}; const ob = E.beginBoss;
E.beginBoss = function (s) { const k = s.asc; (boss[k] = boss[k] || []).push([s.gold, s.inv.length]); return ob.apply(this, arguments); };
const rows = [];
for (const d of Object.keys(P.DISTRICTS)) for (const strat of ['smart', 'careless']) {
  const cells = levels.map((asc) => { let w = 0; for (let i = 0; i < N; i++) if (run(strat, 'd' + i, 'quill', asc, {}, d).phase === 'win') w++; return Math.round(100 * w / N); });
  const flag = strat === 'smart' && levels[0] === 0 && (cells[0] < 35 || cells[0] > 45) ? ' ⚠️' : '';
  rows.push(`| ${P.DISTRICTS[d].name} | ${strat} | ${cells.map((c) => c + '%').join(' | ')} |${flag}`);
}
console.log('| district | bot | ' + levels.map((l) => 'H' + l).join(' | ') + ' |\n|---|---|' + levels.map(() => '---').join('|') + '|\n' + rows.join('\n'));
if (process.env.BOSSDATA) for (const k of Object.keys(boss)) { const a = boss[k].map((x) => x[0]).sort((x, y) => x - y), b = boss[k].map((x) => x[1]).sort((x, y) => x - y); console.log('H' + k, 'at Collector: median gold', a[a.length >> 1], 'median items', b[b.length >> 1], 'n', a.length); }
