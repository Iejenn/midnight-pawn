// Win rate per Haunting level: node tools/sim_levels.js [runs] [chars]
// First run = Quill (or given char), no meta, no modifiers. Full meta = every Back Room unlock.
process.argv[2] = process.argv[2] || '600';
const N = +process.argv[2];
const src = require('fs').readFileSync(__dirname + '/sim.js', 'utf8').replace(/^const N =[\s\S]*$/m, 'module.exports={run,E,P};').replace("require('../js/data.js'); require('../js/engine.js');", `require('${__dirname}/../js/data.js'); require('${__dirname}/../js/engine.js');`) + '\nvar UPG=!process.env.NOUPG;';
const m = new module.constructor(); m.paths = module.paths; m._compile(src, __dirname + '/_simlevels.js');
const { run } = m.exports;
const all = { gold1: 1, gold2: 1, focus: 1, rep: 1, fair: 1, gift: 1, rent: 1 };
const chars = (process.argv[3] || 'quill').split(',');
const levels = [0, 1, 2, 3, 4, 5];
const rows = [];
for (const char of chars) for (const [label, meta] of [['first run', {}], ['full meta', all]]) for (const strat of ['smart', 'careless']) {
  const cells = levels.map((asc) => { let w = 0, n = 0; for (let i = 0; i < N; i++) { const s = run(strat, 'lv' + i, char, asc, meta); if (s.phase === 'win') w++; n += s.nightsDone; } return [(100 * w / N).toFixed(0) + '%', (n / N).toFixed(1)]; });
  rows.push(`| ${char} ${label} ${strat} | ${cells.map((c) => c[0] + ' (' + c[1] + 'n)').join(' | ')} |`);
}
console.log('| bot | ' + levels.map((l) => 'H' + l).join(' | ') + ' |\n|---|' + levels.map(() => '---').join('|') + '|\n' + rows.join('\n'));
