// v2.2: what a smart-bot lease looks like on night 1 of weeks 2, 3 and 4 (the medians feed E.DEBUG_WEEK). node tools/sim_w4start.js [runs]
const N = +(process.argv[2] || 1000); process.argv[2] = String(N);
const src = require('fs').readFileSync(__dirname + '/sim.js', 'utf8').replace(/^const N =[\s\S]*$/m, 'module.exports={run,E,P,campaign};').replace("require('../js/data.js'); require('../js/engine.js');", `require('${__dirname}/../js/data.js'); require('${__dirname}/../js/engine.js');`) + '\nvar UPG=!process.env.NOUPG;';
const m = new module.constructor(); m.paths = module.paths; m._compile(src, __dirname + '/_simw4s.js');
const { campaign, E, P } = m.exports;
const rec = { 2: [], 3: [], 4: [] };
const nw = E.nextWeek; E.nextWeek = function (prev) { const s = nw.apply(this, arguments); const C = s.campaign; if (rec[C.week]) rec[C.week].push({ gold: s.gold, rep: s.rep, deposit: C.deposit || 0, sins: E.campSins(C, s), relics: s.relics.length, hearts: Object.values(s.regs || {}).map((r) => r.rel || 0).sort((a, b) => b - a).slice(0, 5).join(''), ups: Object.keys(s.ups || {}).filter((k) => s.ups[k]).length }); return s; };
for (let i = 0; i < N; i++) campaign('smart', i, 'quill', 0, {});
const med = (a) => { const b = a.slice().sort((x, y) => x - y); return b[Math.floor(b.length / 2)]; };
for (const w of [2, 3, 4]) { const R = rec[w]; const hc = {}; R.forEach((r) => (hc[r.hearts] = (hc[r.hearts] || 0) + 1)); const topH = Object.entries(hc).sort((a, b) => b[1] - a[1]).slice(0, 3).map((x) => x[0] + ' (' + x[1] + ')').join(', ');
  console.log(`week ${w} (${R.length} leases): median gold ${med(R.map((r) => r.gold))}, rep ${med(R.map((r) => r.rep))}, deposit ${med(R.map((r) => r.deposit))}, sins ${med(R.map((r) => r.sins))}, relics ${med(R.map((r) => r.relics))}, upgrades ${med(R.map((r) => r.ups))}; commonest top-5 hearts ${topH}`); }
