/* Midnight Pawn v2.0 — "The Long Lease": a four-week campaign (pure engine, no DOM).
   Week 1 (5 nights) the Collector · Week 2 (6) Inspector Grimshaw · Week 3 (6) the Rival · Week 4 (7) the Landlord, or Death.
   Each week is an ordinary run state with s.campaign attached; E.nextWeek builds the next one from the last. */
(function () {
  const P = globalThis.PAWN, E = P.E;
  const rnd = E.rnd, rr = (s, a, b) => a + rnd(s) * (b - a), pick = (s, a) => a[Math.floor(rnd(s) * a.length)];
  const r5 = (n) => Math.max(5, Math.round(n / 5) * 5);
  const mid = (it) => (it.est[0] + it.est[1]) / 2;

  P.CAMPAIGN = {
    weeks: [5, 6, 6, 7],
    bosses: ['collector', 'inspector', 'rival', 'landlord'],
    rentK: [1, 0.85, 0.85, 0.9], rentAdd: [0, 10, 15, 20], floorK: 1.4, // each week's rent restarts from a higher base (+Ng every night) and climbs a little less steeply; sim-tuned (v2.0)
    bossK: { inspector: 1.1, rival: 1.05, landlord: 1.55, death: 1.7 }, // the last night's rent, per boss
    goldCap: 150, capShare: 0.25, stockSale: 0.6, endBonus: { lease: 300, bargain: 150 }
  };
  P.CAMP_BOSSES = {
    collector: { name: 'The Collector', icon: '🎩', blurb: 'Haggle over the Debt (week 1).' },
    inspector: { name: 'Inspector Grimshaw', icon: '🧐', blurb: 'Audits your shelves: fines fakes, curses and stolen goods; clean stock earns a request bonus.' },
    rival: { name: 'Madame Vex, the Rival', icon: '🦊', blurb: 'A bidding war over three prize lots in one night. She poaches a regular unless they love you (3 ❤️).' },
    landlord: { name: 'The Landlord', icon: '🏰', blurb: 'The lease in one sum, plus a list of demands drawn from your whole campaign.' },
    death: { name: 'Death', icon: '💀', blurb: 'Comes instead of the Landlord if you sold your soul or passed on more than 3 curses.' }
  };
  P.CLAUSES = {
    lantern: { name: 'Late Hours', icon: '🏮', perk: '+1 seller every night', bad: 'Rent +10%' },
    window: { name: 'Bay Window', icon: '🪟', perk: '+1 buyer every night', bad: '−1 shelf slot' },
    insurance: { name: 'Ghost Insurance', icon: '🧿', perk: 'The first curse each midnight does nothing', bad: 'Sellers ask 8% more' },
    appraiser: { name: 'House Appraiser', icon: '🔍', perk: 'Your first Appraise each night is free', bad: 'Buyers have 1 less patience' },
    holiday: { name: 'Rent Holiday', icon: '🌴', perk: 'No rent on nights 1 and 2', bad: 'The week\u2019s boss asks 12% more' },
    lounge: { name: 'Regulars\u2019 Lounge', icon: '🛋️', perk: 'Regulars visit more often (+15%)', bad: '−1 Reputation' },
    consign: { name: 'Consignment Deal', icon: '📦', perk: 'Leftover stock sells at 85% at the week\u2019s end (not 60%)', bad: 'Start the week with 30g less' },
    owl: { name: 'Night Owl', icon: '🦉', perk: '+1 ⚡ Focus every night', bad: 'Sellers have 1 less patience' },
    bonus: { name: 'Signing Bonus', icon: '💰', perk: '+50g now', bad: 'At the week\u2019s end you keep only 120g + 20% (not 150g + 25%)' }
  };
  P.LETTERS = [
    null,
    'Tenant,\n\nThe Collector tells me you paid {paid}. Charming. Rent rises this week. My inspector, Grimshaw, will look over your shelves on the last night: he fines fakes, curses and stolen goods, and he likes a clean shop.{sins}\n\nThe Landlord',
    'Tenant,\n\nGrimshaw\u2019s report is on my desk ({audit}). Rent rises again. A competitor has opened across the street: Madame Vex. She will bid against you for the best stock in town, and she steals regulars.{sins}\n\nThe Landlord',
    'Tenant,\n\nOne week left on your lease. On the last night I come for the whole sum, and I have a list. I remember everything you sold.{sins}\n\nThe Landlord'
  ];

  /* ---------- rules ---------- */
  E.campSlots = (C) => Math.min(3, C.week);
  E.campFloor = (C) => Math.round(((P.CHARS[C.char] || {}).gold || 60) * (P.CAMPAIGN.floorK != null ? P.CAMPAIGN.floorK : 1)); // a new week never starts below your shopkeeper's starting purse
  E.campSins = (C, s) => (C.cursedSales || 0) + ((s && s.cursedSales) || 0);
  E.campDeath = (C, s) => !!(C.soul || (s && s.soulSold) || E.campSins(C, s) > 3);
  E.campBoss = (s) => { const C = s.campaign; if (C.week >= 4) return E.campDeath(C, s) ? 'death' : 'landlord'; return P.CAMPAIGN.bosses[C.week - 1]; };
  E.campRent = function (s, night, r) {
    const C = s.campaign, K = P.CAMPAIGN;
    return r * E.campRentK(s, night) + (E.campRentK(s, night) ? (K.rentAdd[C.week - 1] || 0) : 0);
  };
  E.campRentK = function (s, night) {
    const C = s.campaign, K = P.CAMPAIGN, L = E.lastNight(s);
    let k = K.rentK[C.week - 1] || 1;
    if (night === L) { k *= K.bossK[E.campBoss(s)] || 1; if (C.clause === 'holiday') k *= 1.12; }
    if (C.clause === 'lantern') k *= 1.1;
    if (C.clause === 'holiday' && night <= 2 && night < L) k = 0;
    return k;
  };
  E.bossEpitaph = function (s) {
    const k = E.weekBoss(s);
    return { collector: 'Collected by the Collector', inspector: 'Fined out of business by Inspector Grimshaw', rival: 'Outbid and out of rent', landlord: 'Evicted by the Landlord on the last night of the lease', death: 'Taken by Death' }[k] || 'Collected by the Collector';
  };
  function rollNmods(seed, len) {
    const t = { rng: E.hashSeed(seed) }, ids = Object.keys(P.NIGHT_MODS), out = {};
    let prev = null;
    for (let n = 2; n <= len - 1; n++) { if (rnd(t) < 0.36) { const id = pick(t, ids.filter((x) => x !== prev)); out[n] = id; prev = id; } else prev = null; }
    return out;
  }
  E.rollNmods = rollNmods;

  /* ---------- start ---------- */
  E.newCampaign = function (o) {
    o = o || {};
    const seed = o.seedStr || String(Math.floor(Math.random() * 1e9));
    const C = { v: 1, seed, char: o.char || 'quill', asc: o.asc || 0, week: 1, weeks: P.CAMPAIGN.weeks.slice(), district: o.district || 'oldtown', clause: null, clauses: [], relics: (o.relics || []).filter((id) => P.RELICS[id]).slice(0, 1),
      deposit: 0, scores: [], cursedSales: 0, soul: false, seal: false, poached: [], log: [], sold: {}, districts: [o.district || 'oldtown'], ending: null, total: 0, meta: o.meta || {}, debug: !!o.debug };
    return E.newRun({ seedStr: seed + '-w1', char: C.char, asc: C.asc, district: C.district, len: C.weeks[0], campaign: C, meta: C.meta, regs: o.regs, codex: o.codex, relics: C.relics, ownedRelics: o.ownedRelics, startPerks: {}, noLegend: o.noLegend });
  };

  /* ---------- each night: stolen goods; the Rival's auction night ---------- */
  E.campNight = function (s) {
    const L = E.lastNight(s);
    for (const x of s.sellers) {
      const it = x.item; if (x.regId || it.frag || it.stolen != null) continue;
      const p = { con: 0.3, desperate: 0.2, greedy: 0.1 }[x.type] || 0.04;
      it.stolen = rnd(s) < p;
      if (it.stolen) { if (rnd(s) < 0.7) it.tells.push('No bill of sale, and they keep glancing at the door.'); x.ask = r5(x.ask * 0.85); x.reserve = Math.max(5, Math.round(x.reserve * 0.85)); x.readRange = [x.reserve, x.reserve]; }
      if (E.clause(s) === 'insurance') { x.ask = r5(x.ask * 1.08); x.reserve = Math.round(x.reserve * 1.08); x.readRange = [x.reserve, x.reserve]; }
    }
    if (E.clause(s) === 'owl') for (const x of s.sellers) x.patience = Math.max(1, x.patience - 1);
    if (s.night === L && E.campBoss(s) === 'rival') setupRival(s);
  };
  function setupRival(s) {
    const lots = [];
    for (let i = 0; i < 3; i++) {
      const type = pick(s, ['honest', 'greedy', 'mystic', 'desperate', 'con']);
      const it = E.genItem(s, E.lastNight(s) + 1, type);
      it.base = r5(it.base * 1.35); it.est = it.est.map((v) => r5(v * 1.35)); it.stolen = false;
      const herMax = !it.real ? r5(it.base * 0.3) : it.cursed ? r5(it.base * rr(s, 0.55, 0.7)) : r5(it.base * rr(s, 0.82, 1.02));
      const open = r5(it.base * 0.3);
      lots.push({ item: it, type, herMax: Math.max(open, herMax), bid: open, step: r5(Math.max(5, it.base * 0.08)), state: 'open', paid: 0, bids: 0, tell: null });
    }
    s.rival = { lots, idx: 0, done: false, wins: 0, losses: 0, poached: null, msg: null };
    s.sellers = []; // tonight, the lots are all the stock in town
    // the auction draws serious buyers for the lots
    for (const L of lots.slice(0, 2)) {
      s.buyers.push({ id: s.buyers.length, type: 'collector', regId: null, name: 'An auction-goer', want: L.item.cat, mult: rr(s, 1.05, 1.25), patience: 3, dress: 'lavish', lotHunter: true });
    }
  }

  /* ---------- the Rival: a bidding war ---------- */
  function lotCur(s) {
    const R = s.rival, L = R.lots[R.idx];
    s.cur = { kind: 'seller', lot: true, done: false, outcome: null, ask: L.bid, patience: 9, msg: R.msg || '“Lot ' + (R.idx + 1) + '. I open at ' + L.bid + 'g.” Madame Vex doesn\u2019t look at you.',
      sel: { id: 100 + R.idx, type: L.type, name: 'Lot ' + (R.idx + 1), avatar: '📦', demeanor: 'up for auction', line: '', item: L.item, ask: L.bid, reserve: L.herMax, patience: 9, read: false, readRange: [L.herMax, L.herMax] } };
  }
  E.beginRival = function (s) { s.phase = 'rival'; s.rival.idx = 0; s.rival.msg = null; lotCur(s); return { rival: true }; };
  E.rivalLot = (s) => (s.rival && s.rival.lots[s.rival.idx]) || null;
  E.rivalMin = (s) => { const L = E.rivalLot(s); return L ? L.bid + L.step : 0; };
  function herTell(L) {
    const gap = (L.herMax - L.bid) / Math.max(1, L.herMax);
    return gap <= 0 ? 'Her knuckles whiten on the fan. That was everything she had for it.' : gap < 0.15 ? 'She hesitates before she raises.' : 'She raises without looking up.';
  }
  E.rivalBid = function (s, amount) {
    const R = s.rival, L = E.rivalLot(s); if (!L || s.phase !== 'rival' || L.state !== 'open') return null;
    amount = Math.round(amount || 0);
    if (amount < L.bid + L.step) return { outcome: 'invalid', msg: 'Bid at least ' + (L.bid + L.step) + 'g (her ' + L.bid + 'g + ' + L.step + 'g).' };
    if (amount > s.gold) return { outcome: 'invalid', msg: 'You don\u2019t have ' + amount + 'g.' };
    if (s.inv.length >= E.shelfMax(s)) return { outcome: 'invalid', msg: 'Your shelves are full.' };
    L.bids++;
    if (amount > L.herMax) {
      const it = L.item; s.gold -= amount; it.paid = amount; s.inv.push(it); L.state = 'won'; L.paid = amount; R.wins++;
      s.bought++; s.nightStats.bought++; s.nightStats.spent += amount;
      R.msg = 'She snaps her fan shut. “Take it, then.” Lot ' + (R.idx + 1) + ' (' + it.name + ') is yours for ' + amount + 'g.';
      s.cur.done = true; s.cur.outcome = 'won'; s.cur.msg = R.msg;
      return { outcome: 'won', msg: R.msg, price: amount };
    }
    const raise = Math.min(L.herMax, amount + L.step);
    L.bid = raise; s.cur.ask = raise; s.cur.sel.ask = raise;
    L.tell = raise === amount ? 'She matches you. “Ties go to the house of Vex.”' : herTell(L);
    R.msg = '“' + raise + 'g.” ' + L.tell; s.cur.msg = R.msg;
    return { outcome: 'raised', bid: raise, msg: R.msg };
  };
  E.rivalFold = function (s) {
    const R = s.rival, L = E.rivalLot(s); if (!L || L.state !== 'open') return null;
    L.state = 'lost'; R.losses++;
    R.msg = 'Madame Vex takes Lot ' + (R.idx + 1) + ' (' + L.item.name + ') for ' + L.bid + 'g.' + (L.item.real ? '' : ' (She seemed to know it was a fake: she never bid much.)');
    s.cur.done = true; s.cur.outcome = 'lost'; s.cur.msg = R.msg;
    return { outcome: 'lost', msg: R.msg };
  };
  E.rivalNext = function (s) {
    const R = s.rival; if (!R || R.done) return null;
    const L = E.rivalLot(s); if (L && L.state === 'open') E.rivalFold(s);
    R.idx++; R.msg = null;
    if (R.idx < R.lots.length) { lotCur(s); return { next: true }; }
    R.done = true; s.cur = null;
    if (R.wins >= 2) R.poachMsg = '🦊 Madame Vex loses the auction and storms out. Your regulars stay yours.';
    else {
      const regs = s.regs || {}, C = s.campaign;
      const cand = Object.keys(regs).filter((k) => P.REGULARS[k] && regs[k].met > 0 && regs[k].rel < 3 && !C.poached.includes(k)).sort((a, b) => regs[b].rel - regs[a].rel);
      const safe = Object.keys(regs).filter((k) => P.REGULARS[k] && regs[k].rel >= 3);
      if (cand.length) { R.poached = cand[0]; C.poached.push(cand[0]); R.poachMsg = '🦊 Madame Vex hands ' + P.REGULARS[cand[0]].name + ' her card. They won\u2019t be back to your shop this lease.' + (safe.length ? ' (' + safe.map((k) => P.REGULARS[k].name).join(', ') + ' love' + (safe.length > 1 ? '' : 's') + ' you too much to leave.)' : ' Only a regular at 3 ❤️ is safe from her.'); }
      else R.poachMsg = '🦊 Madame Vex looks for one of your regulars to poach, and finds no one worth the trouble.' + (safe.length ? ' (' + safe.map((k) => P.REGULARS[k].name).join(', ') + ' would never leave you.)' : '');
    }
    return { done: true };
  };
  E.rivalClose = function (s) { if (!s.rival || !s.rival.done || s.phase !== 'rival') return null; E.beginSelling(s); return { ok: true }; };

  /* ---------- Inspector Grimshaw: the audit ---------- */
  E.beginInspector = function (s) {
    const items = s.inv.filter((it) => !it.frag).sort((a, b) => mid(b) - mid(a));
    s.audit = { rent: E.rentFor(s, E.lastNight(s)), ids: items.map((it) => it.id), idx: 0, log: [], fines: 0, rebate: 0, clean: 0, done: false, seal: false, conf: [] };
    s.phase = 'inspector';
    if (!items.length) finishAudit(s);
    return { inspector: true };
  };
  E.auditItem = (s) => (s.audit && !s.audit.done ? s.inv.find((x) => x.id === s.audit.ids[s.audit.idx]) : null);
  E.auditFine = (it, how) => { const v = mid(it); return how === 'vouch' ? r5(Math.max(10, v * 0.6)) : !it.real ? r5(v * 0.1) : it.cursed ? r5(v * 0.15) : 0; };
  E.auditRebate = (it) => r5(Math.max(5, mid(it) * 0.12));
  E.auditChoose = function (s, how) {
    const A = s.audit, it = E.auditItem(s); if (!it || (how !== 'vouch' && how !== 'declare')) return null;
    const dodgy = !it.real || it.cursed || it.stolen;
    const what = !it.real ? 'a forgery' : it.stolen ? 'stolen' : it.cursed ? 'cursed' : 'clean';
    let t, txt, fine = 0;
    if (how === 'vouch') {
      if (!dodgy) { const rb = E.auditRebate(it); A.rebate += rb; A.clean++; t = 'good'; txt = '✅ ' + it.name + ': clean, as you swore. Stamped. (−' + rb + 'g off the rent)'; }
      else { fine = E.auditFine(it, 'vouch'); s.rep = Math.max(0, s.rep - 1); t = 'bad'; txt = '🚨 ' + it.name + ': you swore it was clean. It\u2019s ' + what + '. Fine ' + fine + 'g, −1 Reputation' + (!it.real || it.stolen ? ', and he confiscates it.' : '.'); }
    } else {
      if (!dodgy) { t = ''; txt = '🤷 ' + it.name + ': you weren\u2019t sure. “Nothing wrong with it.” No fine, no stamp.'; }
      else { fine = E.auditFine(it, 'declare'); t = ''; txt = '📝 ' + it.name + ': you owned up. It\u2019s ' + what + '. ' + (fine ? 'Fine ' + fine + 'g' : 'No fine') + (!it.real || it.stolen ? '; he confiscates it.' : '; he seals it in wax.'); }
    }
    A.fines += fine;
    it.appraised = true; it.seanced = true;
    if (dodgy && (!it.real || it.stolen)) { s.inv = s.inv.filter((x) => x !== it); A.conf.push(it.name); }
    if (it.stolen) it.stolenKnown = true;
    A.log.push({ t, txt, how, what, fine });
    A.idx++;
    while (A.idx < A.ids.length && !s.inv.some((x) => x.id === A.ids[A.idx])) A.idx++;
    if (A.idx >= A.ids.length) finishAudit(s);
    return { ok: true, t, msg: txt, fine };
  };
  function finishAudit(s) {
    const A = s.audit; A.done = true;
    A.seal = A.clean >= 3;
    A.due = E.dueFor(s, s.night);
    A.msg = A.ids.length ? (A.seal ? '🏅 “A clean shop. Rare.” Grimshaw presses his Seal of Good Standing on your door: requests pay +50% next week.' : '“Hmph.” He closes his ledger.' + (A.clean ? ' (' + A.clean + ' clean item' + (A.clean > 1 ? 's' : '') + ' stamped; 3 earn his Seal: requests +50% next week.)' : ''))
      : '“Empty shelves. Nothing to fine, nothing to praise.” He closes his ledger.';
  }

  /* ---------- week 4: the Landlord, or Death ---------- */
  function campDemands(s) {
    const C = s.campaign, out = [], sold = Object.assign({}, C.sold); for (const k in s.catSold || {}) sold[k] = (sold[k] || 0) + s.catSold[k];
    const t = { rng: E.hashSeed(C.seed + '-demands') };
    const topCat = Object.keys(sold).sort((a, b) => sold[b] - sold[a])[0] || pick(t, Object.keys(P.CATS));
    out.push({ id: 'cat', cat: topCat, label: P.CATS[topCat].icon + ' A genuine ' + P.CATS[topCat].label.toLowerCase().replace(/s$/, ''), why: 'You sold ' + (sold[topCat] || 0) + ' of them this lease. He wants one for himself.' });
    const dists = C.districts.filter((d, i, a) => a.indexOf(d) === i && d !== 'oldtown');
    const opts = [];
    if (dists.length) { const d = pick(t, dists); opts.push({ id: 'district', district: d, batch: P.DISTRICTS[d].batch, label: P.DISTRICTS[d].icon + ' A piece from ' + P.DISTRICTS[d].name, why: 'You spent a week there. Bring something back.' }); }
    opts.push({ id: 'fine', label: '💎 Something in Good or Mint condition', why: 'He has standards.' });
    if (E.campSins(C, s) > 0) opts.push({ id: 'cursed', label: '👻 Something cursed (known)', why: 'You passed on ' + E.campSins(C, s) + ' curse' + (E.campSins(C, s) > 1 ? 's' : '') + '. He wants to see what you\u2019ve been selling.' });
    const friends = Object.keys(s.regs || {}).filter((k) => P.REGULARS[k] && s.regs[k].rel >= 2 && P.REGULARS[k].kind === 'seller');
    if (friends.length) { const f = pick(t, friends); opts.push({ id: 'friend', reg: f, label: P.REGULARS[f].avatar + ' A piece from ' + P.REGULARS[f].name, why: 'They speak well of you. Prove it.' }); }
    opts.push({ id: 'big', label: '🪙 A genuine piece worth 60g or more', why: 'Nothing cheap on his mantel.' });
    while (out.length < 3 && opts.length) out.push(opts.splice(Math.floor(rnd(t) * opts.length), 1)[0]);
    return out;
  }
  E.finaleFits = function (s, d, it) {
    if (!it || it.frag) return false;
    if (d.id === 'cursed') return !!(it.cursed && (it.seanced || it.whispered));
    if (!it.real && it.appraised) return false;
    if (d.id === 'cat') return it.cat === d.cat;
    if (d.id === 'district') return it.batch === d.batch;
    if (d.id === 'fine') return it.cond === 'good' || it.cond === 'mint';
    if (d.id === 'friend') return it.fromReg === d.reg;
    if (d.id === 'big') return E.worth(it) >= 60 || (!it.appraised && mid(it) >= 60);
    return false;
  };
  E.beginFinale = function (s, kind) {
    const C = s.campaign, base = E.rentFor(s, E.lastNight(s));
    const rent = Math.round(base + (kind === 'death' ? (E.DEATH_WK || 0.75) : (E.LORD_WK || 0.4)) * Math.max(0, E.bossWealth(s) - base)); // like the Debt, the lease grows with your wealth
    const friends = Object.keys(s.regs || {}).filter((k) => P.REGULARS[k] && s.regs[k].rel >= 2);
    if (kind === 'death') {
      const sins = E.campSins(C, s), soul = C.soul || s.soulSold;
      s.finale = { kind, base, rent, sins, soul, price: r5(rent + (E.DEATH_SIN || 20) * sins + (soul ? rent * 0.25 : 0)), given: [], deck: null, done: false, friends: [] };
    } else {
      const co = Math.min(3, friends.length) * 0.04;
      const demands = campDemands(s).map((d) => Object.assign(d, { credit: r5(rent * 0.12), pen: r5(rent * 0.07), item: null }));
      s.finale = { kind, base, rent, sum: r5(rent * (1 - co)), co, friends: friends.slice(0, 3), demands, done: false };
    }
    s.phase = 'finale';
    return { finale: kind };
  };
  E.finaleGive = function (s, di, id) {
    const F = s.finale; if (!F || F.done) return null;
    if (F.kind === 'death') { const it = s.inv.find((x) => x.id === id && x.cursed && (x.seanced || x.whispered)); if (!it) return { ok: false, msg: 'Death only takes curses you know about.' }; F.given = F.given.includes(id) ? F.given.filter((x) => x !== id) : F.given.concat(id); return { ok: true }; }
    const d = F.demands[di]; if (!d) return null;
    if (d.item === id) { d.item = null; return { ok: true }; }
    const it = s.inv.find((x) => x.id === id); if (!E.finaleFits(s, d, it)) return { ok: false, msg: 'That doesn\u2019t meet his demand.' };
    for (const o of F.demands) if (o.item === id) o.item = null;
    d.item = id; return { ok: true };
  };
  E.deathCredit = (it) => Math.round(1.5 * Math.max(10, E.worth(it))); // Death takes back a curse at 1.5× its worth
  E.finaleTotal = function (s) {
    const F = s.finale; if (!F) return 0;
    if (F.kind === 'death') { const off = F.given.map((id) => s.inv.find((x) => x.id === id)).filter(Boolean).reduce((a, it) => a + E.deathCredit(it), 0); return Math.max(0, F.price - off); }
    return Math.max(0, F.sum + F.demands.reduce((a, d) => a + (d.item ? -d.credit : d.pen), 0));
  };
  E.finaleDeck = function (s) {
    const F = s.finale; if (!F || F.kind !== 'death' || F.deck || F.done) return null;
    const win = rnd(s) < 0.5; F.deck = win ? 'won' : 'lost';
    F.price = r5(F.price * (win ? 0.7 : 1.3));
    return { win, price: F.price };
  };
  E.finalePay = function (s) {
    const F = s.finale; if (!F || F.done) return null;
    const due = E.finaleTotal(s);
    const given = F.kind === 'death' ? F.given.slice() : F.demands.filter((d) => d.item).map((d) => d.item);
    const items = given.map((id) => s.inv.find((x) => x.id === id)).filter(Boolean);
    s.inv = s.inv.filter((x) => !items.includes(x));
    if (s.gold < due) for (const it of s.inv.slice().sort((a, b) => E.fireValue(b) - E.fireValue(a))) { if (s.gold >= due) break; const v = E.fireValue(it); s.gold += v; s.inv = s.inv.filter((x) => x !== it); s.fireLog.push({ name: it.name, icon: it.icon, v }); }
    const ok = s.gold >= due; if (ok) s.gold -= due;
    F.done = true; F.paid = ok ? due : 0; F.items = items.map((it) => it.icon + ' ' + it.name);
    const fire = s.fireLog.splice(0);
    s.rentInfo = { due, fire, fireTotal: fire.reduce((a, f) => a + f.v, 0), paid: F.paid, ok, finale: F.kind, items: F.items };
    s.phase = 'rent';
    if (ok) { s.nightsDone = s.night; s.history.push({ night: s.night, gold: s.gold }); }
    E.finish(s, ok);
    return { ok, due };
  };

  /* ---------- the end of a week ---------- */
  E.campFinish = function (s, win) {
    const C = s.campaign; if (s.weekClosed) return;
    s.weekClosed = true;
    const boss = E.campBoss(s);
    C.cursedSales = (C.cursedSales || 0) + (s.cursedSales || 0); s.cursedSales = 0;
    if (s.soulSold) C.soul = true;
    for (const k in s.catSold || {}) C.sold[k] = (C.sold[k] || 0) + s.catSold[k];
    const wk = { week: C.week, district: s.district, boss, ok: !!win, nights: s.nightsDone, len: E.lastNight(s), score: Math.max(0, (s.result.score || 0) - (s.carriedGold || 0)), clause: C.clause };
    if (s.audit) wk.audit = { fines: s.audit.fines, rebate: s.audit.rebate, clean: s.audit.clean, seal: s.audit.seal };
    if (s.rival) wk.rival = { wins: s.rival.wins, poached: s.rival.poached };
    if (s.boss && s.boss.done) wk.paid = s.boss.paid != null ? s.boss.paid : s.rentInfo && s.rentInfo.paid;
    if (s.finale) wk.finale = s.finale.kind;
    C.log.push(wk); C.scores.push(wk.score);
    if (!win) { C.ending = C.week === 4 ? (boss === 'death' ? 'taken' : 'evicted') : 'fell'; C.over = true; }
    else if (C.week === 4) { C.ending = boss === 'death' ? 'bargain' : 'lease'; C.over = true; }
    else closeWeek(s);
    C.total = C.scores.reduce((a, b) => a + b, 0) + C.deposit + (P.CAMPAIGN.endBonus[C.ending] || 0);
    s.result.campaign = { week: C.week, weeks: C.log.filter((w) => w.ok).length, ending: C.ending, total: C.total, over: !!C.over, deposit: C.deposit, boss };
    if (C.over) s.result.score = C.total;
  };
  function closeWeek(s) {
    const C = s.campaign, K = P.CAMPAIGN;
    const share = C.clause === 'consign' ? 0.85 : K.stockSale;
    const sold = s.inv.map((it) => ({ name: it.name, icon: it.icon, v: Math.round(E.worth(it) * share) }));
    const sale = sold.reduce((a, x) => a + x.v, 0);
    s.inv = []; s.gold += sale;
    const before = s.gold, capB = C.clause === 'bonus' ? 120 : K.goldCap, capS = C.clause === 'bonus' ? 0.2 : K.capShare;
    const kept = before <= capB ? before : Math.round(capB + capS * (before - capB));
    const deposit = before - kept; C.deposit += deposit; s.gold = kept;
    // what's next: two districts (with their omens), two lease clauses, a relic, and a letter
    const t = { rng: E.hashSeed(C.seed + '-end' + C.week) };
    const ds = Object.keys(P.DISTRICTS).filter((d) => d !== s.district), dOpts = [];
    while (dOpts.length < 2 && ds.length) dOpts.push(ds.splice(Math.floor(rnd(t) * ds.length), 1)[0]);
    const len = C.weeks[C.week];
    const nmods = {}; for (const d of dOpts) nmods[d] = rollNmods(C.seed + '-w' + (C.week + 1) + '-' + d, len);
    const cs = Object.keys(P.CLAUSES).filter((c) => c !== C.clause), cOpts = [];
    while (cOpts.length < 2 && cs.length) cOpts.push(cs.splice(Math.floor(rnd(t) * cs.length), 1)[0]);
    const relics = E.relicChoices(t, (C.relics || []).slice(), 3);
    const sins = E.campSins(C);
    const sinTxt = C.soul ? '\n\nP.S. A cold draught tells me you sold your soul. Death keeps a ledger too, and he collects on the last night.' : sins ? '\n\nP.S. I hear ' + sins + ' of your customers are haunted. Death keeps a ledger too' + (sins > 3 ? ', and yours is full.' : ': past 3, he comes instead of me.') : '';
    const last = C.log[C.log.length - 1];
    const letter = (P.LETTERS[C.week] || '').replace('{paid}', last.paid != null ? last.paid + 'g' : 'in full').replace('{audit}', last.audit ? last.audit.fines + 'g in fines, ' + last.audit.clean + ' clean stamp' + (last.audit.clean === 1 ? '' : 's') : 'unread').replace('{sins}', sinTxt);
    s.weekEnd = { sold, sale, before, kept, deposit, cap: capB, capShare: capS, districts: dOpts, nmods, clauses: cOpts, relics, letter, next: C.week + 1, nextLen: len, nextBoss: C.week + 1 === 4 ? (E.campDeath(C) ? 'death' : 'landlord') : K.bosses[C.week], pick: { district: null, clause: null, relic: relics.length ? null : 'none' } };
  }
  E.weekPick = function (s, kind, id) {
    const W = s.weekEnd; if (!W) return null;
    if (kind === 'district' && W.districts.includes(id)) W.pick.district = id;
    else if (kind === 'clause' && W.clauses.includes(id)) W.pick.clause = id;
    else if (kind === 'relic' && W.relics.includes(id)) W.pick.relic = id;
    else return { ok: false };
    return { ok: true };
  };
  E.weekReady = (s) => !!(s.weekEnd && s.weekEnd.pick.district && s.weekEnd.pick.clause && s.weekEnd.pick.relic);
  E.nextWeek = function (prev, pk) {
    const W = prev.weekEnd; pk = pk || W.pick;
    const C = JSON.parse(JSON.stringify(prev.campaign));
    const prevLen = E.lastNight(prev);
    C.week++; C.district = pk.district; C.clause = pk.clause; C.clauses.push(pk.clause); C.districts.push(pk.district);
    if (pk.relic && pk.relic !== 'none' && !C.relics.includes(pk.relic)) C.relics.push(pk.relic);
    C.seal = !!(prev.audit && prev.audit.seal);
    let loan = null;
    if (prev.loan && prev.loan.parts) { const parts = prev.loan.parts.filter((p) => p[0] > prevLen).map((p) => [p[0] - prevLen, p[1]]); if (parts.length) loan = Object.assign({}, prev.loan, { parts, repay: parts.reduce((a, p) => a + p[1], 0), dueNight: parts[0][0] }); }
    const float = E.campFloor(C);
    const gold = Math.max(0, Math.max(prev.gold, float) + (pk.clause === 'bonus' ? 50 : 0) - (pk.clause === 'consign' ? 30 : 0));
    const carry = { gold, rep: Math.max(2, prev.rep - (pk.clause === 'lounge' ? 1 : 0)), ups: prev.ups || {}, upsBought: prev.upsBought || 0, loan, carriedGold: gold, setsDone: prev.setsDone || {}, markerUsed: false };
    const s = E.newRun({ seedStr: C.seed + '-w' + C.week, char: C.char, asc: C.asc, district: pk.district, len: C.weeks[C.week - 1], campaign: C, meta: C.meta, regs: prev.regs, codex: prev.codex,
      relics: C.relics.slice(0, E.campSlots(C)), ownedRelics: prev.relicsOwned, nmods: W.nmods[pk.district], startPerks: {}, carry });
    return s;
  };

  /* ---------- debug jumps: ?boss=inspector|rival|landlord|death ---------- */
  E.CAMP_DEBUG = { inspector: { week: 2, gold: 150 }, rival: { week: 3, gold: 260 }, landlord: { week: 4, gold: 240 }, death: { week: 4, gold: 240 } };
  E.newCampaignAt = function (kind, o) {
    const D = E.CAMP_DEBUG[kind]; if (!D) return null;
    o = Object.assign({ seedStr: 'debug-' + kind + '-' + Math.floor(Math.random() * 1e6) }, o || {});
    let s = E.newCampaign(Object.assign({}, o, { debug: true }));
    const C = s.campaign;
    const dists = ['oldtown', 'victorian', 'docks', 'carnival'];
    for (let w = 1; w < D.week; w++) { C.log.push({ week: w, district: C.districts[w - 1], boss: P.CAMPAIGN.bosses[w - 1], ok: true, nights: C.weeks[w - 1], len: C.weeks[w - 1], score: 300, debug: true }); C.scores.push(300); C.districts.push(dists[w]); }
    C.week = D.week; C.district = C.districts[D.week - 1]; s.district = C.district;
    if (kind === 'death') C.cursedSales = 4;
    s.len = C.weeks[D.week - 1];
    s.nmods = {}; s.bossOwned = null;
    s.night = s.len - 1; s.nightsDone = s.len - 1;
    s.regs = s.regs || {};
    E.startNight(s); // the last night of the week
    s.gold = r5(D.gold * rr(s, 0.95, 1.05));
    if (kind !== 'rival') {
      s.inv = [];
      for (let i = 0; i < 5; i++) {
        const it = E.genItem(s, 6, pick(s, ['honest', 'desperate', 'greedy', 'mystic', 'con']));
        it.paid = r5(it.base * rr(s, 0.5, 0.8)); if (rnd(s) < 0.5) { it.appraised = true; it.seanced = true; }
        if (kind === 'inspector' && i === 1) { it.stolen = true; it.real = true; }
        if (kind === 'inspector' && i === 2) { it.real = false; }
        if (kind === 'death' && i < 2) { it.cursed = true; it.real = true; it.seanced = true; it.appraised = true; }
        s.inv.push(it);
      }
      s.history = Array.from({ length: s.len - 1 }, (_, i) => ({ night: i + 1, gold: 0 }));
      s.phase = 'midnight'; s.mid = { lines: [], event: null, resolved: true, outcome: null }; s.quests = [];
      E.payRent(s);
    }
    return s;
  };
})();
