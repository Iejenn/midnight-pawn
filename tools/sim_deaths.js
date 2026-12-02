// Night-of-death breakdown: node tools/sim_deaths.js [runs] [asc list]
process.argv[2] = process.argv[2] || '1500';
const N = +process.argv[2];
const src = require('fs').readFileSync(__dirname + '/sim.js', 'utf8').replace(/^const N =[\s\S]*$/m, 'module.exports={run,E,P};').replace("require('../js/data.js'); require('../js/engine.js');", `require('${__dirname}/../js/data.js'); require('${__dirname}/../js/engine.js');`) + '\nvar UPG=!process.env.NOUPG;';
const m = new module.constructor(); m.paths = module.paths; m._compile(src, __dirname + '/_simdeaths.js');
const { run } = m.exports;
const ascs = (process.argv[3] || '0,1').split(',').map(Number);
console.log('| setup | win | ' + [1, 2, 3, 4, 5, 6].map((n) => 'died n' + n).join(' | ') + ' | lost to Collector | n5+n6 share of losses |');
console.log('|---|---|' + [1, 2, 3, 4, 5, 6].map(() => '---').join('|') + '|---|---|');
for (const asc of ascs) for (const strat of ['smart', 'careless']) {
  const d = {}; let w = 0;
  for (let i = 0; i < N; i++) { const s = run(strat, 'dn' + i, 'quill', asc, {}); if (s.phase === 'win') { w++; continue; } const k = s.night >= 7 ? 'boss' : s.night; d[k] = (d[k] || 0) + 1; }
  const L = N - w, pc = (x) => (100 * (x || 0) / N).toFixed(0) + '%';
  console.log(`| H${asc} ${strat} | ${pc(w)} | ${[1, 2, 3, 4, 5, 6].map((n) => pc(d[n])).join(' | ')} | ${pc(d.boss)} | ${L ? (100 * ((d[5] || 0) + (d[6] || 0)) / L).toFixed(0) + '%' : '-'} |`);
}
