// Boss stats per Haunting level: node tools/sim_boss.js [runs] [levels] [district]
// First run = Quill, no meta. Reports win %, how many reach the Collector, boss loss rate (of those who reach him),
// rounds-to-resolve distribution, how the fight ended, paid vs claim, and legend completion.
process.argv[2] = process.argv[2] || '600';
const N = +process.argv[2];
const levels = (process.argv[3] || '0,1,2,3,4,5').split(',').map(Number);
const src = require('fs').readFileSync(__dirname + '/sim.js', 'utf8').replace(/^const N =[\s\S]*$/m, 'module.exports={run,E,P};').replace("require('../js/data.js'); require('../js/engine.js');", `require('${__dirname}/../js/data.js'); require('${__dirname}/../js/engine.js');`) + '\nvar UPG=!process.env.NOUPG;';
const m = new module.constructor(); m.paths = module.paths; m._compile(src, __dirname + '/_simboss.js');
const { run } = m.exports;
const strats = (process.env.STRATS || 'smart,careless').split(',');
console.log('| bot | H | win | reach boss | boss loss (of reached) | rounds 1/2/3/4/5/6+ | median rounds | ended: deal/coin/walk-paid/lost | paid ÷ claim | legend whole |');
console.log('|---|---|---|---|---|---|---|---|---|---|');
for (const strat of strats) for (const asc of levels) {
  let w = 0, reach = 0, bl = 0, leg = 0; const rd = [0, 0, 0, 0, 0, 0], rounds = [], end = { deal: 0, coin: 0, walkok: 0, lost: 0 }; let pc = 0, pcn = 0;
  for (let i = 0; i < N; i++) {
    const s = run(strat, 'b' + i, 'quill', asc, {}, process.argv[4]);
    if (s.phase === 'win') w++;
    if (s.legend && s.legend.stage === 3) leg++;
    if (!s.boss) continue;
    reach++; const B = s.boss, r = B.rounds || B.round || 1; rounds.push(r); rd[Math.min(5, r - 1)]++;
    if (s.phase !== 'win') { bl++; end.lost++; } else if (B.how === 'coin') end.coin++; else if (B.walked) end.walkok++; else end.deal++;
    if (s.phase === 'win' && B.paid) { pc += B.paid / B.claimed; pcn++; }
  }
  rounds.sort((a, b) => a - b);
  const pct = (x, d) => Math.round(100 * x / Math.max(1, d)) + '%';
  console.log(`| ${strat} | H${asc} | ${pct(w, N)} | ${pct(reach, N)} | ${pct(bl, reach)} | ${rd.map((x) => pct(x, reach)).join(' / ')} | ${rounds[rounds.length >> 1] || '-'} | ${[end.deal, end.coin, end.walkok, end.lost].map((x) => pct(x, reach)).join(' / ')} | ${pcn ? (pc / pcn).toFixed(2) : '-'} | ${pct(leg, N)} |`);
}
