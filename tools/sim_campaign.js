// v2.0/v2.1 The Long Lease: campaign bot sim. node tools/sim_campaign.js [runs] [levels]
// Reports campaign win %, the per-week survival curve, boss loss per boss (of those who reach it), endings, and nights per week.
process.argv[2] = process.argv[2] || '400';
const N = +process.argv[2];
const levels = (process.argv[3] || '0,1').split(',').map(Number);
const src = require('fs').readFileSync(__dirname + '/sim.js', 'utf8').replace(/^const N =[\s\S]*$/m, 'module.exports={run,E,P,campaign};').replace("require('../js/data.js'); require('../js/engine.js');", `require('${__dirname}/../js/data.js'); require('${__dirname}/../js/engine.js');`) + '\nvar UPG=!process.env.NOUPG;';
const m = new module.constructor(); m.paths = module.paths; m._compile(src, __dirname + '/_simcamp.js');
const { campaign, E, P } = m.exports;
if (process.env.RK) P.CAMPAIGN.rentK = JSON.parse(process.env.RK); if (process.env.RA) P.CAMPAIGN.rentAdd = JSON.parse(process.env.RA); if (process.env.LWK) E.LORD_WK = +process.env.LWK; if (process.env.DWK) E.DEATH_WK = +process.env.DWK; if (process.env.FK) P.CAMPAIGN.floorK = +process.env.FK; if (process.env.BK) Object.assign(P.CAMPAIGN.bossK, JSON.parse(process.env.BK));
if (process.env.DBASE) E.DEATH.base = JSON.parse(process.env.DBASE); if (process.env.DSIN) E.DEATH.sinUp = +process.env.DSIN; if (process.env.LCRED) E.LORD.credit = +process.env.LCRED; if (process.env.LPEN) E.LORD.pen = +process.env.LPEN; if (process.env.LRK) E.LORD.raiseK = +process.env.LRK; if (process.env.LARG) E.LORD.argue = +process.env.LARG;
const strats = (process.env.STRATS || 'smart,careless').split(',');
const pct = (x, d) => (d ? Math.round(100 * x / d) + '%' : '-');
console.log('| bot | H | campaign win | survived wk1 / wk2 / wk3 / wk4 | boss loss: Collector / Grimshaw / Vex / Landlord / Death | non-boss deaths wk1/2/3/4 | endings lease / deed / bargain / taken / evicted / fell | Death share of finales | avg score (winners) |');
console.log('|---|---|---|---|---|---|---|---|---|');
for (const strat of strats) for (const asc of levels) {
  let win = 0; const surv = [0, 0, 0, 0], reach = {}, lost = {}, nonBoss = [0, 0, 0, 0], end = {}; let finales = 0, deaths = 0, sc = 0;
  for (let i = 0; i < N; i++) {
    const s = campaign(strat, i, 'quill', asc, {});
    const C = s.campaign;
    for (const w of C.log) {
      if (w.ok) surv[w.week - 1]++;
      const reached = w.ok || w.nights >= w.len - 1;
      if (reached) { reach[w.boss] = (reach[w.boss] || 0) + 1; if (!w.ok) lost[w.boss] = (lost[w.boss] || 0) + 1; }
      else nonBoss[w.week - 1]++;
      if (w.week === 4 && reached) { finales++; if (w.boss === 'death') deaths++; }
    }
    end[C.ending] = (end[C.ending] || 0) + 1;
    if (C.ending === 'lease' || C.ending === 'deed' || C.ending === 'bargain') { win++; sc += C.total; }
  }
  const bl = ['collector', 'inspector', 'rival', 'landlord', 'death'].map((b) => pct(lost[b] || 0, reach[b] || 0) + (reach[b] ? '' : ''));
  console.log(`| ${strat} | H${asc} | ${pct(win, N)} | ${surv.map((x) => pct(x, N)).join(' / ')} | ${bl.join(' / ')} | ${nonBoss.map((x) => pct(x, N)).join(' / ')} | ${['lease', 'deed', 'bargain', 'taken', 'evicted', 'fell'].map((k) => pct(end[k] || 0, N)).join(' / ')} | ${pct(deaths, finales)} | ${win ? Math.round(sc / win) : '-'} |`);
}
