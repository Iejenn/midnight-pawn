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
    goldCap: 150, capShare: 0.25, stockSale: 0.6, endBonus: { lease: 300, deed: 300, bargain: 200 }, clauseN: 3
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
  E.campSins = (C, s) => Math.max(0, (C.cursedSales || 0) + ((s && s.cursedSales) || 0) - (C.atoned || 0) - (s && E.hasRelic(s, 'rosary') ? 1 : 0)); // v2.1: atonement and the Pilgrim's Rosary take sins off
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
      if (it.stolen) { // v2.1: a stolen item always shows one tell: a nervous seller, a price that is too good, or no provenance
        const k = Math.floor(rnd(s) * 3);
        if (k === 0) it.tells.push('No bill of sale, and they keep glancing at the door.');
        else if (k === 1) { it.tells.push('Suspiciously cheap for what it is.'); x.ask = r5(x.ask * 0.85); x.reserve = Math.max(5, Math.round(x.reserve * 0.85)); }
        else { it.tells.push('No provenance: nobody\u2019s estate claims it.'); it.from = null; }
        x.ask = r5(x.ask * 0.85); x.reserve = Math.max(5, Math.round(x.reserve * 0.85)); x.readRange = [x.reserve, x.reserve];
        it.hot = true; it.stolenKnown = true; // v2.2: stolen goods always wear the same unambiguous tag (🧤 no papers); nothing else does
      }
      if (E.clause(s) === 'insurance') { x.ask = r5(x.ask * 1.08); x.reserve = Math.round(x.reserve * 1.08); x.readRange = [x.reserve, x.reserve]; }
    }
    if (E.clause(s) === 'owl') for (const x of s.sellers) x.patience = Math.max(1, x.patience - 1);
    if (s.night === L && E.campBoss(s) === 'rival') setupRival(s);
    const C = s.campaign;
    if (C.week === 2 && s.night === Math.max(2, L - 3) && !s.vexSeen) { // v2.1: Madame Vex scouts the shop in week 2
      s.vexSeen = true;
      s.buyers.splice(Math.min(1, s.buyers.length), 0, { id: 900, type: 'collector', regId: null, name: 'Madame Vex', vex: true, want: pick(s, Object.keys(P.CATS)), mult: rr(s, 1.15, 1.3), patience: 2, dress: 'lavish' });
      s.buyers.forEach((b, i) => { if (b.id !== 900) b.id = i; });
    }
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
    const wi = 1 + Math.floor(rnd(s) * 2), W = lots[wi]; W.wanted = true; W.herMax = r5(W.herMax * 1.2); // v2.1/v2.2: one lot she really wants (lot 2 or 3), +20% on her limit: winning it counts 1.5 against her poaching
    for (const L of lots) { const w = L.wanted ? 0.3 : 0.2, a = rr(s, 0.2, 0.8) * w; L.read = [Math.max(L.bid, r5(L.herMax * (1 - a))), r5(L.herMax * (1 - a + w))]; } // v2.2: Read Her gives a range; her tells while bidding narrow it
    s.rival = { lots, idx: 0, done: false, wins: 0, losses: 0, poached: null, msg: null, denied: false };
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
      sel: { id: 100 + R.idx, type: L.type, name: 'Lot ' + (R.idx + 1), avatar: '📦', demeanor: 'up for auction', line: '', item: L.item, ask: L.bid, reserve: L.herMax, patience: 9, read: false, readRange: L.read || [L.herMax, L.herMax] } };
  }
  E.beginRival = function (s) { s.phase = 'rival'; s.rival.idx = 0; s.rival.msg = null; lotCur(s); return { rival: true }; };
  E.rivalLot = (s) => (s.rival && s.rival.lots[s.rival.idx]) || null;
  E.rivalMin = (s) => { const L = E.rivalLot(s); return L ? L.bid + L.step : 0; };
  function herTell(L) {
    const gap = (L.herMax - L.bid) / Math.max(1, L.herMax);
    return gap <= 0 ? 'Her knuckles whiten on the fan. That was everything she had for it.' : gap < 0.08 ? 'She hesitates a long time, then raises. Not much left in her.' : gap < 0.18 ? 'She hesitates before she raises.' : 'She raises without looking up.';
  }
  E.rivalBid = function (s, amount) {
    const R = s.rival, L = E.rivalLot(s); if (!L || s.phase !== 'rival' || L.state !== 'open') return null;
    amount = Math.round(amount || 0);
    if (amount < L.bid + L.step) return { outcome: 'invalid', msg: 'Bid at least ' + (L.bid + L.step) + 'g (her ' + L.bid + 'g + ' + L.step + 'g).' };
    if (amount > s.gold) return { outcome: 'invalid', msg: 'You don\u2019t have ' + amount + 'g.' };
    if (s.inv.length >= E.shelfMax(s)) return { outcome: 'invalid', msg: 'Your shelves are full.' };
    L.bids++;
    if (amount > L.herMax || (E.hasRelic(s, 'paddle') && amount >= L.herMax)) {
      const it = L.item; s.gold -= amount; it.paid = amount; s.inv.push(it); L.state = 'won'; L.paid = amount; R.wins++; if (L.wanted) R.denied = true;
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
    if (E.rivalScore(s) >= 2) R.poachMsg = '🦊 Madame Vex loses the auction and storms out. Your regulars stay yours.';
    else {
      const regs = s.regs || {}, C = s.campaign;
      const cand = Object.keys(regs).filter((k) => P.REGULARS[k] && regs[k].met > 0 && regs[k].rel < 3 && !C.poached.includes(k)).sort((a, b) => regs[b].rel - regs[a].rel);
      const safe = Object.keys(regs).filter((k) => P.REGULARS[k] && regs[k].rel >= 3);
      if (cand.length) { R.poached = cand[0]; C.poached.push(cand[0]); R.poachMsg = '🦊 Madame Vex hands ' + P.REGULARS[cand[0]].name + ' her card. They won\u2019t be back to your shop this lease.' + (safe.length ? ' (' + safe.map((k) => P.REGULARS[k].name).join(', ') + ' love' + (safe.length > 1 ? '' : 's') + ' you too much to leave.)' : ' Only a regular at 3 ❤️ is safe from her.'); }
      else R.poachMsg = '🦊 Madame Vex looks for one of your regulars to poach, and finds no one worth the trouble.' + (safe.length ? ' (' + safe.map((k) => P.REGULARS[k].name).join(', ') + ' would never leave you.)' : '');
    }
    return { done: true };
  };
  E.RIVAL_WANTED = 0.5; E.rivalScore = (s) => (s.rival ? s.rival.wins + (s.rival.denied ? E.RIVAL_WANTED : 0) : 0); // v2.2: the 💘 lot counts 1.5
  E.rivalClose = function (s) { if (!s.rival || !s.rival.done || s.phase !== 'rival') return null; E.beginSelling(s); return { ok: true }; };

  /* ---------- Inspector Grimshaw: the audit ---------- */
  E.beginInspector = function (s) {
    const items = s.inv.filter((it) => !it.frag).sort((a, b) => mid(b) - mid(a));
    s.audit = { rent: E.rentFor(s, E.lastNight(s)), ids: items.map((it) => it.id), idx: 0, log: [], fines: 0, rebate: 0, clean: 0, candour: 0, done: false, seal: false, conf: [] };
    s.phase = 'inspector';
    if (!items.length) finishAudit(s);
    return { inspector: true };
  };
  E.auditItem = (s) => (s.audit && !s.audit.done ? s.inv.find((x) => x.id === s.audit.ids[s.audit.idx]) : null);
  E.auditFine = (it, how, s) => { const v = mid(it), k = s && E.hasRelic(s, 'loupe') ? 0.75 : 1; return Math.round((how === 'vouch' ? r5(Math.max(10, v * 0.6)) : !it.real ? r5(v * 0.1) : it.cursed ? r5(v * 0.15) : 0) * k); };
  E.auditWaste = (it, s) => (s && E.hasRelic(s, 'loupe') ? 0 : r5(Math.max(40, Math.min(50, mid(it) * 0.3)))); // v2.2: owning up to a clean item wastes his time, and that costs 40–50g (nothing with the Forger's Loupe)
  E.SEAL_N = 3; E.auditStamps = (A) => (A.clean || 0) + (A.candour || 0); // v2.2: the Seal has two routes: clean items sworn to, and dirty ones owned up to
  E.auditOutcome = function (s, it, how) { // v2.1: what a choice will cost, when you know what the item is (null: unknown)
    const bad = (it.appraised && !it.real) || (it.seanced && it.cursed) || it.stolenKnown;
    if (bad) return how === 'vouch' ? { fine: E.auditFine(it, 'vouch', s), rep: -1 } : { fine: E.auditFine(it, 'declare', s), conf: (it.appraised && !it.real) || it.stolenKnown };
    if (it.appraised && it.real && it.seanced && !it.cursed) return how === 'vouch' ? { rebate: E.auditRebate(it) } : { fine: E.auditWaste(it, s) };
    return null;
  };
  E.auditProjection = function (s) { // the bill so far, and the best and worst this item can do to it
    const A = s.audit, it = E.auditItem(s), base = E.dueFor(s, s.night) + (A.done ? 0 : A.fines - A.rebate);
    if (!it) return { due: base };
    const o = { v: E.auditOutcome(s, it, 'vouch'), d: E.auditOutcome(s, it, 'declare') };
    const range = (x, how) => x ? [base + (x.fine || 0) - (x.rebate || 0), base + (x.fine || 0) - (x.rebate || 0)] : how === 'vouch' ? [base - E.auditRebate(it), base + E.auditFine(it, 'vouch', s)] : [base, base + Math.max(E.auditWaste(it, s), E.auditFine(it, 'declare', s))];
    return { due: base, vouch: range(o.v, 'vouch'), declare: range(o.d, 'declare'), known: !!o.v };
  };
  E.auditRebate = (it) => r5(Math.max(5, mid(it) * 0.12));
  E.auditChoose = function (s, how) {
    const A = s.audit, it = E.auditItem(s); if (!it || (how !== 'vouch' && how !== 'declare')) return null;
    const dodgy = !it.real || it.cursed || it.stolen;
    const what = !it.real ? 'a forgery' : it.stolen ? 'stolen' : it.cursed ? 'cursed' : 'clean';
    let t, txt, fine = 0;
    if (how === 'vouch') {
      if (!dodgy) { const rb = E.auditRebate(it); A.rebate += rb; A.clean++; t = 'good'; txt = '✅ ' + it.name + ': clean, as you swore. Stamped. (−' + rb + 'g off the rent)'; }
      else { fine = E.auditFine(it, 'vouch', s); s.rep = Math.max(0, s.rep - 1); t = 'bad'; txt = '🚨 ' + it.name + ': you swore it was clean. It\u2019s ' + what + '. Fine ' + fine + 'g, −1 Reputation' + (!it.real || it.stolen ? ', and he confiscates it.' : '.'); }
    } else {
      if (!dodgy) { fine = E.auditWaste(it, s); t = 'bad'; txt = '🤷 ' + it.name + ': you owned up to nothing. “Nothing wrong with it. You\u2019ve wasted my time.” ' + (fine ? fine + 'g fee, no stamp.' : 'No stamp.'); }
      else { fine = E.auditFine(it, 'declare', s); A.candour = (A.candour || 0) + 1; t = 'good'; txt = '📝 ' + it.name + ': you owned up. It\u2019s ' + what + '. ' + (fine ? 'Fine ' + fine + 'g' : 'No fine') + (!it.real || it.stolen ? '; he confiscates it.' : '; he seals it in wax.') + ' A stamp for candour.'; }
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
    A.seal = E.auditStamps(A) >= E.SEAL_N;
    A.due = E.dueFor(s, s.night);
    A.msg = A.ids.length ? (A.seal ? (A.candour > A.clean ? '🏅 “Dirty stock, honest owner. I can work with that.” Grimshaw' : '🏅 “A clean shop. Rare.” Grimshaw') + ' presses his Seal of Good Standing on your door: requests pay +50% next week.' : '“Hmph.” He closes his ledger.' + (E.auditStamps(A) ? ' (' + E.auditStamps(A) + ' stamp' + (E.auditStamps(A) > 1 ? 's' : '') + ': clean items sworn to, or dirty ones owned up to. 3 earn his Seal: requests +50% next week.)' : ''))
      : '“Empty shelves. Nothing to fine, nothing to praise.” He closes his ledger.';
  }

  /* ---------- week 4: the Landlord, or Death ---------- */
  function campDemands(s) {
    const C = s.campaign, out = [], sold = Object.assign({}, C.sold); for (const k in s.catSold || {}) sold[k] = (sold[k] || 0) + s.catSold[k];
    const t = { rng: E.hashSeed(C.seed + '-demands') };
    const topCat = Object.keys(sold).sort((a, b) => sold[b] - sold[a])[0] || pick(t, Object.keys(P.CATS));
    out.push({ id: 'cat', cat: topCat, label: P.CATS[topCat].icon + ' Something genuine: ' + P.CATS[topCat].label.toLowerCase(), why: 'You sold ' + (sold[topCat] || 0) + ' of them this lease. He wants one for himself.' });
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
  /* ---------- week 4: the Landlord (a negotiation) or Death (a card duel) — v2.1 ---------- */
  E.LORD = { credit: 0.15, pen: 0.05, rounds: 3, argue: 0.06, failK: 1.5, raiseK: 1, k: 0.85, c: 0.1, floor: 0.5, odds0: 0.25, calm: 0.5, angry: 1.25, goodwill: 0.05 }; // v2.2: k = share of what you can pay; letting a grievance go calms his next raise (×calm) and earns goodwill for the deed; a lost argument angers him (next raise ×angry)
  const GRIEVANCES = [
    ['“Wear and tear on my floorboards.”', 0.16], ['“The neighbours complain about the moaning.”', 0.12], ['“Interest, tenant. For my patience.”', 0.2],
    ['“That smell from the cellar. Don\u2019t tell me it\u2019s the drains.”', 0.14], ['“Inflation. Even the dead feel it.”', 0.18], ['“My solicitor\u2019s fee. He bills by the century.”', 0.16]];
  const CARD_TXT = { discount: 'vouches for you: −{v}% off the bill', block: 'stares him down: cancels this round\u2019s raise', round: 'keeps him talking: adds a last round with no raise, where a lost argument costs you nothing' };
  function lordCards(s) {
    const C = s.campaign, regs = s.regs || {};
    const fr = Object.keys(regs).filter((k) => P.REGULARS[k] && regs[k].rel >= 2 && !(C.poached || []).includes(k)).sort((a, b) => regs[b].rel - regs[a].rel).slice(0, 3);
    const kinds = ['discount', 'block', 'round'];
    const cards = fr.map((k, i) => ({ reg: k, name: P.REGULARS[k].name, icon: P.REGULARS[k].avatar || (P.BUYERS[P.REGULARS[k].type] || {}).icon || '👻', kind: kinds[i % 3], v: regs[k].rel >= 3 ? 0.15 : 0.1, used: false }));
    if (E.hasRelic(s, 'seal')) cards.push({ reg: null, name: 'Co-signer\u2019s Seal', icon: '🔏', kind: 'discount', v: 0.12, used: false });
    return cards;
  }
  E.cardText = (c) => CARD_TXT[c.kind].replace('{v}', Math.round(c.v * 100));
  /* Death's game: his five cards (each sin makes one stronger) against yours (regulars by hearts, relics, candles, the ferryman's fare) */
  E.DEATH = { base: [2, 3, 4, 5, 7], sinUp: 1, soul: 11, need: 3, cutMax: 10 }; // v2.2: his top card is the Reaper, a 7 that ties go to: a 7 is no longer a sure thing
  const DEATH_NAMES = ['The Hourglass', 'The Shroud', 'The Raven', 'The Bell', 'The Reaper'];
  function deathHand(s) {
    const C = s.campaign, D = E.DEATH, sins = E.campSins(C, s), names = (C.sinNames || []).concat(s.sinNames || []);
    const his = D.base.map((v, i) => ({ v, name: DEATH_NAMES[i], sin: null, reaper: i === D.base.length - 1 }));
    const lower = his.filter((c) => !c.reaper); // sins sharpen his other cards; the Reaper stays a 7
    for (let i = 0; i < Math.min(sins, 10); i++) { const c = lower[i % lower.length]; c.v += D.sinUp; c.sin = names[i] || c.sin || 'a curse you sold'; }
    if (C.soul || s.soulSold) { const top = his.slice().sort((a, b) => b.v - a.v)[0]; top.v = Math.max(top.v, D.soul); top.name = 'Your Soul'; top.soul = true; }
    return his;
  }
  function myHand(s) {
    const C = s.campaign, regs = s.regs || {}, out = [];
    Object.keys(regs).filter((k) => P.REGULARS[k] && regs[k].rel >= 1 && !(C.poached || []).includes(k)).sort((a, b) => regs[b].rel - regs[a].rel).slice(0, 4)
      .forEach((k) => out.push({ v: 1 + 2 * Math.min(3, regs[k].rel), name: P.REGULARS[k].name, icon: P.REGULARS[k].avatar || (P.BUYERS[P.REGULARS[k].type] || {}).icon || '👻', kind: 'heart', hearts: Math.min(3, regs[k].rel), used: false }));
    for (const id of (s.relics || [])) if (P.RELICS[id]) out.push({ v: id === 'obol' ? 8 : id === 'rosary' ? 7 : 5, name: P.RELICS[id].name, icon: P.RELICS[id].icon, kind: 'relic', used: false });
    out.push({ v: 4, name: 'A Lit Candle', icon: '🕯️', kind: 'candle', used: false }, { v: 3, name: 'A Lit Candle', icon: '🕯️', kind: 'candle', used: false });
    out.push({ v: Math.min(8, 3 + Math.floor(Math.max(0, s.gold) / 120)), name: 'The Ferryman\u2019s Fare', icon: '🪙', kind: 'fare', used: false });
    return out.sort((a, b) => b.v - a.v);
  }
  /* v2.2: the Landlord's opening bill follows what you can actually pay (gold + every item at its 40% fire-sale value), not your shelves at full worth.
     k × means + c × base rent, never below half the base rent: a lean tenant faces a lean bill, a rich one pays more, and a careful player can always win. */
  E.lordMeans = (s) => s.gold + s.inv.reduce((a, it) => a + E.fireValue(it), 0);
  E.lordBill = (s, base) => { const L = E.LORD, k = E.LORD_WK || L.k; return r5(Math.max(base * L.floor, k * E.lordMeans(s) + L.c * base)); };
  E.beginFinale = function (s, kind) {
    const C = s.campaign, base = E.rentFor(s, E.lastNight(s));
    const rent = kind === 'death' ? Math.round(base + (E.DEATH_WK || 0.75) * Math.max(0, E.bossWealth(s) - base)) : E.lordBill(s, base); // like the Debt (v2.1: 75% of your wealth above the lease, but demands, co-signers and arguments cut it back), the lease grows with your wealth
    if (kind === 'death') {
      const his = deathHand(s), t = { rng: E.hashSeed(C.seed + '-death-' + s.night) };
      const order = his.map((_, i) => i); for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rnd(t) * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
      s.finale = { kind, base, rent, sins: E.campSins(C, s), soul: !!(C.soul || s.soulSold), his, order, mine: myHand(s), round: 0, me: 0, him: 0, cut: false, log: [], returned: [], stage: 'duel', done: false };
    } else {
      const credit = E.LORD.credit + (E.hasRelic(s, 'deed') ? 0.05 : 0);
      const demands = campDemands(s).map((d) => Object.assign(d, { credit: r5(rent * credit), pen: r5(rent * E.LORD.pen), item: null }));
      const t = { rng: E.hashSeed(C.seed + '-griev') }, gr = GRIEVANCES.slice(), moves = [];
      while (moves.length < E.LORD.rounds) { const m = gr.splice(Math.floor(rnd(t) * gr.length), 1)[0]; moves.push({ txt: m[0], pct: m[1] }); }
      s.finale = { kind, base, rent, demands, stage: 'demands', bill: 0, cards: lordCards(s), moves, round: 0, extra: 0, cardRound: -1, blocked: false, mood: 1, goodwill: 0, log: [], handed: [], done: false };
    }
    s.phase = 'finale';
    return { finale: kind };
  };
  E.finaleGive = function (s, di, id) {
    const F = s.finale; if (!F || F.done) return null;
    if (F.kind === 'death') { // hand a known curse back before the first card: it leaves your shelf and weakens one of his sin cards
      if (F.round > 0) return { ok: false, msg: 'The game has started.' };
      const it = s.inv.find((x) => x.id === id && x.cursed && (x.seanced || x.whispered)); if (!it) return { ok: false, msg: 'Death only takes curses you know about.' };
      s.inv = s.inv.filter((x) => x !== it); F.returned.push(it.icon + ' ' + it.name);
      const c = F.his.filter((x) => x.sin && !x.soul).sort((a, b) => b.v - a.v)[0] || F.his.filter((x) => !x.soul).sort((a, b) => b.v - a.v)[0];
      if (c) { c.v = Math.max(1, c.v - E.DEATH.sinUp); if (c.sin) c.sin = null; }
      return { ok: true, msg: 'Death takes the ' + it.name + ' back. ' + (c ? c.name + ' weakens to ' + c.v + '.' : '') };
    }
    if (F.stage !== 'demands') return { ok: false, msg: 'The demands are settled.' };
    const d = F.demands[di]; if (!d) return null;
    if (d.item === id) { d.item = null; return { ok: true }; }
    const it = s.inv.find((x) => x.id === id); if (!E.finaleFits(s, d, it)) return { ok: false, msg: 'That doesn\u2019t meet his demand.' };
    for (const o of F.demands) if (o.item === id) o.item = null;
    d.item = id; return { ok: true };
  };
  E.finaleTotal = function (s) {
    const F = s.finale; if (!F) return 0;
    if (F.kind === 'death') return 0;
    if (F.stage === 'demands') return Math.max(0, r5(F.rent + F.demands.reduce((a, d) => a + (d.item ? -d.credit : d.pen), 0)));
    return F.bill;
  };
  /* --- the Landlord: demands, then three rounds of grievances --- */
  E.finaleTalk = function (s) {
    const F = s.finale; if (!F || F.kind !== 'landlord' || F.stage !== 'demands') return null;
    F.bill = E.finaleTotal(s);
    const items = F.demands.filter((d) => d.item).map((d) => s.inv.find((x) => x.id === d.item)).filter(Boolean);
    s.inv = s.inv.filter((x) => !items.includes(x)); F.handed = items.map((it) => it.icon + ' ' + it.name); F.sins = F.demands.filter((d) => d.item && d.id !== 'cursed').map((d) => items.find((it) => it.id === d.item)).filter((it) => it && E.addSin(s, it, 'landlord')).map((it) => it.name); // he asked for a curse? then it isn't a sin
    F.met = items.length;
    F.log.push({ t: items.length ? 'good' : '', txt: items.length ? 'You hand over ' + F.handed.join(', ') + '. He sets ' + (items.length > 1 ? 'them' : 'it') + ' on his mantel. The bill: ' + F.bill + 'g.' : 'You bring him nothing from his list. The bill: ' + F.bill + 'g.' });
    F.stage = 'haggle';
    return { ok: true, bill: F.bill };
  };
  E.lordRounds = (F) => F.moves.length + F.extra;
  E.lordMove = (s) => { const F = s.finale; if (!F || F.stage !== 'haggle') return null; return F.round < F.moves.length ? F.moves[F.round] : { txt: '“…Well? Say your piece.”', pct: 0, extra: true }; };
  E.lordRaise = (s) => { const F = s.finale, m = E.lordMove(s); return m && !F.blocked && m.pct ? r5(F.bill * m.pct * (E.LORD.raiseK || 1) * (F.mood || 1)) : 0; };
  E.lordOdds = (s) => { const m = E.lordMove(s); return Math.max(0.15, Math.min(0.9, E.LORD.odds0 + 0.05 * (s.rep || 0) + (m && m.extra ? 0.2 : 0))); };
  /* v2.2: what each answer is expected to cost, counting its effect on his next raise (the UI and the bot use this) */
  E.lordEV = function (s) {
    const F = s.finale, m = E.lordMove(s); if (!m) return null;
    const raise = E.lordRaise(s), p = E.lordOdds(s), off = r5(F.bill * E.LORD.argue), fail = m.extra || F.blocked ? 0 : r5(raise * E.LORD.failK);
    const nx = F.round + 1 < F.moves.length ? F.moves[F.round + 1].pct * F.bill * (E.LORD.raiseK || 1) : 0; // the next raise at his normal mood
    const concede = raise - nx * (1 - E.LORD.calm), argue = -p * off + (1 - p) * (fail + (m.extra || F.blocked ? 0 : nx * (E.LORD.angry - 1)));
    return { raise, p, off, fail, concede: Math.round(concede), argue: Math.round(argue), calmNext: r5(nx * E.LORD.calm), nextRaise: r5(nx) };
  };
  E.lordCard = function (s, i) {
    const F = s.finale; if (!F || F.stage !== 'haggle') return { ok: false, msg: 'Not now.' };
    const c = F.cards[i]; if (!c || c.used) return { ok: false, msg: 'Already played.' };
    if (F.cardRound === F.round) return { ok: false, msg: 'One co-signer per round.' };
    c.used = true; F.cardRound = F.round;
    let txt;
    if (c.kind === 'discount') { const off = r5(F.bill * c.v); F.bill = Math.max(0, F.bill - off); txt = c.icon + ' ' + c.name + ' vouches for you. −' + off + 'g.'; }
    else if (c.kind === 'block') { F.blocked = true; txt = c.icon + ' ' + c.name + ' stares him down. He lets this one go.'; }
    else { F.extra++; txt = c.icon + ' ' + c.name + ' keeps him talking. One more round.'; }
    F.log.push({ t: 'good', txt });
    return { ok: true, msg: txt };
  };
  E.lordRespond = function (s, how, roll) {
    const F = s.finale, m = E.lordMove(s); if (!m || (how !== 'concede' && how !== 'argue')) return null;
    const raise = E.lordRaise(s); let txt, t = '';
    let mood = 1;
    if (how === 'concede') { F.bill += raise; mood = E.LORD.calm; if (!m.extra) F.goodwill = (F.goodwill || 0) + 1; txt = m.txt + (raise ? ' You let it go: +' + raise + 'g.' : F.blocked ? ' Blocked.' : '') + (m.extra ? '' : ' He softens: his next raise is halved, and he likes a tenant who pays without fuss.'); }
    else {
      const ok = (roll != null ? roll : rnd(s)) < E.lordOdds(s);
      if (ok) { const off = r5(F.bill * E.LORD.argue); F.bill = Math.max(0, F.bill - off); t = 'good'; txt = m.txt + ' You argue it down' + (raise ? ' (no raise)' : '') + ' and win a point: −' + off + 'g.'; }
      else if (m.extra) { txt = m.txt + ' He doesn\u2019t budge. Nothing changes.'; }
      else { const add = F.blocked ? 0 : r5(raise * E.LORD.failK); F.bill += add; t = 'bad'; if (!F.blocked) mood = E.LORD.angry; txt = m.txt + ' You argue and lose. ' + (add ? '+' + add + 'g, and he\u2019s annoyed: his next raise is 25% bigger.' : 'Blocked, luckily.'); }
    }
    F.log.push({ t, txt }); F.round++; F.blocked = false; F.mood = mood;
    if (F.round >= E.lordRounds(F)) { F.stage = 'pay'; F.log.push({ t: '', txt: '“Enough talk. ' + F.bill + 'g.”' }); }
    return { ok: true, msg: txt };
  };
  E.deedPrice = (s) => r5(s.finale.base * 1.2);
  // v2.2: the lease deposit you built up over weeks 1-3 counts toward the deed (it pays first, then gold).
  // With the bill now scaled to what you can pay, gold alone almost never covered the deed (1% of leases).
  E.deedFunds = (s) => s.gold + ((s.campaign && s.campaign.deposit) || 0);
  E.deedCan = (s) => E.deedFunds(s) >= E.deedPrice(s);
  E.deedPay = (s, amt) => { const C = s.campaign, d = Math.min(C.deposit || 0, amt); C.deposit -= d; s.gold -= amt - d; return d; };
  E.deedOdds = (s) => Math.min(0.95, (s.finale.cards.some((c) => !c.used) ? 0.85 : 0.65) + E.LORD.goodwill * (s.finale.goodwill || 0)); // v2.2: each grievance you let go is goodwill (+5%)
  /* --- Death: best of five --- */
  E.duelNext = (s) => { const F = s.finale; return F.his[F.order[F.round]]; };
  E.duelLeft = (s) => { const F = s.finale; return F.order.slice(F.round).map((i) => F.his[i]); };
  E.duelOdds = (s, v) => { const L = E.duelLeft(s); return L.length ? L.filter((h) => v > h.v).length / L.length : 0; };
  E.cutOdds = (s) => { const L = E.duelLeft(s), M = E.DEATH.cutMax, two = E.hasRelic(s, 'obol'); if (!L.length) return 0; return L.reduce((a, h) => { const p = Math.max(0, M - h.v) / M; return a + (two ? 1 - (1 - p) * (1 - p) : p); }, 0) / L.length; };
  function duelResolve(s, mine, label) {
    const F = s.finale, h = E.duelNext(s), win = mine > h.v;
    if (win) F.me++; else F.him++;
    F.log.push({ t: win ? 'good' : 'bad', txt: label + ' (' + mine + ') against ' + h.name + ' (' + h.v + ')' + (h.sin ? ', the ' + h.sin + ' you sold' : '') + ': ' + (win ? 'you take the hand.' : mine === h.v ? 'a tie goes to Death.' : 'Death takes the hand.'), mine, his: h.v });
    F.round++;
    if (F.me >= E.DEATH.need || F.him >= E.DEATH.need || F.round >= F.order.length) { F.stage = 'end'; F.won = F.me > F.him; }
    return { win, his: h.v };
  }
  E.duelPlay = function (s, i) {
    const F = s.finale; if (!F || F.kind !== 'death' || F.stage !== 'duel') return null;
    const c = F.mine[i]; if (!c || c.used) return { ok: false, msg: 'Already played.' };
    c.used = true; return Object.assign({ ok: true }, duelResolve(s, c.v, c.icon + ' ' + c.name));
  };
  E.duelCut = function (s) {
    const F = s.finale; if (!F || F.kind !== 'death' || F.stage !== 'duel' || F.cut) return null;
    F.cut = true; const M = E.DEATH.cutMax;
    let v = 1 + Math.floor(rnd(s) * M); if (E.hasRelic(s, 'obol')) v = Math.max(v, 1 + Math.floor(rnd(s) * M));
    return Object.assign({ ok: true, drew: v }, duelResolve(s, v, '✂️ You cut the deck: a ' + v));
  };
  E.finaleDeck = E.duelCut;
  function endFinale(s, ok, due) {
    const F = s.finale; F.done = true;
    const fire = s.fireLog.splice(0);
    s.rentInfo = { due, fire, fireTotal: fire.reduce((a, f) => a + f.v, 0), paid: ok ? due : 0, ok, finale: F.kind, items: F.handed || F.returned || [] };
    s.phase = 'rent';
    if (ok) { s.nightsDone = s.night; s.history.push({ night: s.night, gold: s.gold }); }
    E.finish(s, ok);
  }
  E.finalePay = function (s) {
    const F = s.finale; if (!F || F.done) return null;
    if (F.kind === 'death') { if (F.stage !== 'end') return { ok: false, msg: 'Finish the game first.' }; endFinale(s, !!F.won, 0); return { ok: !!F.won, due: 0 }; }
    if (F.stage === 'demands') E.finaleTalk(s);
    while (F.stage === 'haggle') E.lordRespond(s, 'concede');
    const due = F.bill;
    if (s.gold < due) for (const it of s.inv.slice().sort((a, b) => E.fireValue(b) - E.fireValue(a))) { if (s.gold >= due) break; const v = E.fireValue(it); s.gold += v; s.inv = s.inv.filter((x) => x !== it); s.fireLog.push({ name: it.name, icon: it.icon, v, sin: E.addSin(s, it, 'fire') }); }
    const ok = s.gold >= due;
    if (!ok) { endFinale(s, false, due); return { ok, due }; }
    s.gold -= due; F.paid = due; F.stage = 'renew';
    return { ok, due, renew: true };
  };
  E.finaleRenew = function (s, how, roll) {
    const F = s.finale; if (!F || F.kind !== 'landlord' || F.stage !== 'renew') return null;
    const C = s.campaign; let msg;
    if (how === 'buy') {
      const price = E.deedPrice(s); if (!E.deedCan(s)) return { ok: false, msg: 'You need ' + price + 'g (gold plus your lease deposit).' };
      const ok = (roll != null ? roll : rnd(s)) < E.deedOdds(s);
      if (ok) { E.deedPay(s, price); C.deed = price; msg = 'He signs the deed over. The shop is yours.'; }
      else { const lost = r5(price * 0.5); E.deedPay(s, lost); C.swindled = lost; msg = 'He pockets ' + lost + 'g of your deposit, and laughs. “Renewed, tenant. At the old terms.”'; }
      F.deed = ok ? 'bought' : 'swindled';
    } else { F.deed = 'renewed'; msg = 'You renew the lease. Another month of nights.'; }
    F.renewMsg = msg;
    endFinale(s, true, F.paid);
    return { ok: true, msg };
  };

  /* ---------- week 4: atonement (lower your sins before Death counts them) ---------- */
  E.cleanseCost = (s) => r5(40 + 20 * E.campSins(s.campaign, s));
  E.SOUL_PRICE = 160;
  E.canAtone = (s) => !!(s.campaign && s.campaign.week >= 4 && ['brief', 'midnight'].includes(s.phase) && s.night < E.lastNight(s) + 1);
  E.atone = function (s, how, id) {
    const C = s.campaign; if (!E.canAtone(s)) return { ok: false, msg: 'Not now.' };
    if (how === 'return') {
      if (!E.campSins(C, s)) return { ok: false, msg: 'You have no sins to atone for.' };
      const it = s.inv.find((x) => x.id === id && x.cursed && (x.seanced || x.whispered)); if (!it) return { ok: false, msg: 'Only a curse you know about.' };
      s.inv = s.inv.filter((x) => x !== it); C.atoned = (C.atoned || 0) + 1;
      return { ok: true, msg: 'You bury the ' + it.name + ' at the crossroads. −1 sin (' + E.campSins(C, s) + ' left).' };
    }
    if (how === 'cleanse') {
      if (!E.campSins(C, s)) return { ok: false, msg: 'You have no sins to atone for.' };
      if (s.used.atone) return { ok: false, msg: 'Once a night.' };
      const cost = E.cleanseCost(s); if (s.gold < cost) return { ok: false, msg: 'The priest wants ' + cost + 'g.' };
      s.gold -= cost; s.used.atone = true; C.atoned = (C.atoned || 0) + 1;
      return { ok: true, msg: 'A priest of the Unquiet Order cleanses your till (' + cost + 'g). −1 sin (' + E.campSins(C, s) + ' left).' };
    }
    if (how === 'soul') {
      if (!(C.soul || s.soulSold)) return { ok: false, msg: 'Your soul is your own.' };
      if (s.gold < E.SOUL_PRICE) return { ok: false, msg: 'It costs ' + E.SOUL_PRICE + 'g.' };
      s.gold -= E.SOUL_PRICE; C.soul = false; s.soulSold = false; C.soulBack = true;
      return { ok: true, msg: 'You buy your soul back from a crossroads demon (' + E.SOUL_PRICE + 'g). It smells faintly of sulphur.' };
    }
    return null;
  };

  /* ---------- the end of a week ---------- */
  E.campFinish = function (s, win) {
    const C = s.campaign; if (s.weekClosed) return;
    s.weekClosed = true;
    const boss = E.campBoss(s);
    C.cursedSales = (C.cursedSales || 0) + (s.cursedSales || 0); s.cursedSales = 0;
    C.sinNames = (C.sinNames || []).concat(s.sinNames || []); s.sinNames = [];
    if (s.soulSold) C.soul = true;
    for (const k in s.catSold || {}) C.sold[k] = (C.sold[k] || 0) + s.catSold[k];
    const wk = { week: C.week, district: s.district, boss, ok: !!win, nights: s.nightsDone, len: E.lastNight(s), score: Math.max(0, (s.result.score || 0) - (s.carriedGold || 0)), clause: C.clause, died: win ? null : s.night };
    if (s.audit) wk.audit = { fines: s.audit.fines, rebate: s.audit.rebate, clean: s.audit.clean, seal: s.audit.seal };
    if (s.rival) wk.rival = { wins: s.rival.wins, poached: s.rival.poached };
    if (s.boss && s.boss.done) wk.paid = s.boss.paid != null ? s.boss.paid : s.rentInfo && s.rentInfo.paid;
    if (s.finale) { wk.finale = s.finale.kind; if (s.finale.kind === 'death') wk.duel = s.finale.me + '–' + s.finale.him; if (s.finale.deed) wk.deed = s.finale.deed; }
    C.log.push(wk); C.scores.push(wk.score);
    if (!win) { C.ending = C.week === 4 && s.night >= E.lastNight(s) ? (boss === 'death' ? 'taken' : 'evicted') : 'fell'; C.over = true; }
    else if (C.week === 4) { C.ending = boss === 'death' ? 'bargain' : C.deed ? 'deed' : 'lease'; C.over = true; }
    else closeWeek(s);
    C.total = C.scores.reduce((a, b) => a + b, 0) + C.deposit + (P.CAMPAIGN.endBonus[C.ending] || 0) + (C.ending === 'deed' ? 2 * C.deed : 0);
    s.result.campaign = { week: C.week, weeks: C.log.filter((w) => w.ok).length, ending: C.ending, total: C.total, over: !!C.over, deposit: C.deposit, boss };
    if (C.over) s.result.score = C.total;
  };
  function closeWeek(s) {
    const C = s.campaign, K = P.CAMPAIGN;
    const share = C.clause === 'consign' ? 0.85 : K.stockSale;
    const sold = s.inv.map((it) => ({ name: it.name, icon: it.icon, v: it.cursed ? 0 : Math.round(E.worth(it) * share), burned: !!it.cursed })); // v2.2: the house clearer won't touch cursed stock: it is burned (no gold, no sin)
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
    while (cOpts.length < (K.clauseN || 3) && cs.length) cOpts.push(cs.splice(Math.floor(rnd(t) * cs.length), 1)[0]);
    const relics = E.campRelicChoices(t, C, (C.relics || []).concat(s.relicsOwned || []).filter((x, i, a) => a.indexOf(x) === i && C.relics.includes(x)), 3);
    const sins = E.campSins(C);
    const sinTxt = C.soul ? '\n\nP.S. A cold draught tells me you sold your soul. Death keeps a ledger too, and he collects on the last night.' : sins ? '\n\nP.S. I hear ' + sins + ' of your customers are haunted. Death keeps a ledger too' + (sins > 3 ? ', and yours is full.' : ': past 3, he comes instead of me.') : '';
    const last = C.log[C.log.length - 1];
    const letter = (P.LETTERS[C.week] || '').replace('{paid}', last.paid != null ? last.paid + 'g' : 'in full').replace('{audit}', last.audit ? last.audit.fines + 'g in fines, ' + last.audit.clean + ' clean stamp' + (last.audit.clean === 1 ? '' : 's') : 'unread').replace('{sins}', sinTxt);
    s.weekEnd = { sold, sale, before, kept, deposit, cap: capB, capShare: capS, districts: dOpts, nmods, clauses: cOpts, relics, letter, next: C.week + 1, nextLen: len, nextBoss: C.week + 1 === 4 ? (E.campDeath(C) ? 'death' : 'landlord') : K.bosses[C.week], pick: { district: null, clause: null, relic: relics.length ? null : 'none' } };
  }
  /* v2.1: relics offered between weeks must matter for the weeks ahead: nothing for a boss you've already beaten; two aimed at what's coming */
  E.campRelicChoices = function (t, C, owned, n) {
    const K = P.CAMPAIGN, past = K.bosses.slice(0, C.week), ahead = K.bosses.slice(C.week).concat(['death']);
    const pool = Object.keys(P.RELICS).filter((id) => !owned.includes(id) && !past.includes(P.RELICS[id].boss));
    const aimed = pool.filter((id) => ahead.includes(P.RELICS[id].boss)).sort((a, b) => ahead.indexOf(P.RELICS[a].boss) - ahead.indexOf(P.RELICS[b].boss));
    const general = pool.filter((id) => !P.RELICS[id].boss), out = [];
    const nextB = ahead[0], first = aimed.filter((id) => P.RELICS[id].boss === nextB);
    if (first.length) out.push(first.splice(Math.floor(rnd(t) * first.length), 1)[0]);
    const rest = aimed.filter((id) => !out.includes(id));
    if (rest.length) out.push(rest.splice(Math.floor(rnd(t) * rest.length), 1)[0]);
    while (out.length < n && general.length) out.push(general.splice(Math.floor(rnd(t) * general.length), 1)[0]);
    while (out.length < n && rest.length) out.push(rest.splice(Math.floor(rnd(t) * rest.length), 1)[0]);
    return out;
  };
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


  /* ---------- v2.1 debug saves: ?lease=w2|w3|w4 starts a real, saved lease at the start of that week, with a plausible carried state ---------- */
  // v2.2: each is the median smart-bot lease on night 1 of that week (tools/sim_w4start.js, 1,000 leases): gold, Reputation, deposit, sins, upgrades and hearts
  E.DEBUG_WEEK = { 2: { gold: 170, rep: 6, deposit: 5, sins: 0, regs: { marrow: 1, pemberton: 1 }, ups: {} },
    3: { gold: 190, rep: 7, deposit: 165, sins: 1, regs: { marrow: 1, pemberton: 1, chad: 1 }, ups: { shelf: 1 } },
    4: { gold: 215, rep: 9, deposit: 400, sins: 1, regs: { marrow: 2, pemberton: 1, chad: 1, ash: 1 }, ups: { shelf: 1, lamp: 1 } } };
  E.newCampaignWeek = function (w, o) {
    const D = E.DEBUG_WEEK[w]; if (!D) return null;
    o = Object.assign({ seedStr: 'lease-w' + w + '-' + Math.floor(Math.random() * 1e6) }, o || {});
    const s0 = E.newCampaign(o), C = s0.campaign, t = { rng: E.hashSeed(C.seed + '-jump') }, K = P.CAMPAIGN;
    const dists = ['oldtown', 'victorian', 'docks', 'carnival'];
    C.districts = [C.district];
    for (let k = 1; k < w; k++) {
      const d = C.districts[k - 1], boss = K.bosses[k - 1];
      C.log.push({ week: k, district: d, boss, ok: true, nights: C.weeks[k - 1], len: C.weeks[k - 1], score: 240 + Math.floor(rnd(t) * 80), clause: C.clause, jump: true });
      C.scores.push(C.log[C.log.length - 1].score);
      if (k > 1) { const cl = pick(t, Object.keys(P.CLAUSES)); C.clause = cl; C.clauses.push(cl); }
      if (k < w - 1) C.districts.push(pick(t, dists.filter((x) => x !== d)));
      C.week = k; const rel = E.campRelicChoices(t, C, C.relics, 2)[0]; if (rel && C.relics.length < 3) C.relics.push(rel);
    }
    C.week = w - 1; C.deposit = D.deposit; C.cursedSales = D.sins; C.sinNames = ['Haunted Music Box', 'Weeping Portrait', 'Cursed Pocket Watch'].slice(0, D.sins); C.jump = w;
    const regs = JSON.parse(JSON.stringify(s0.regs || {}));
    for (const k in D.regs) regs[k] = Object.assign({ rel: 0, mem: '', met: 0 }, regs[k] || {}, { rel: Math.max((regs[k] || {}).rel || 0, D.regs[k]), met: Math.max(2, (regs[k] || {}).met || 0) });
    const prevD = C.districts[C.districts.length - 1], nd = pick(t, dists.filter((x) => x !== prevD));
    const clause = pick(t, Object.keys(P.CLAUSES).filter((c) => !['bonus', 'consign'].includes(c)));
    const prev = { weekEnd: { nmods: { [nd]: rollNmods(C.seed + '-w' + w + '-' + nd, C.weeks[w - 1]) }, pick: { district: nd, clause, relic: 'none' } }, campaign: C, gold: D.gold, rep: D.rep, ups: D.ups, upsBought: Object.keys(D.ups).length, regs, codex: s0.codex, relicsOwned: s0.relicsOwned, loan: null, setsDone: {}, len: C.weeks[w - 2] };
    return E.nextWeek(prev);
  };

  /* ---------- debug jumps: ?boss=inspector|rival|landlord|death ---------- */
  E.CAMP_DEBUG = { inspector: { week: 2, gold: 150 }, rival: { week: 3, gold: 260 }, landlord: { week: 4, gold: 480 }, death: { week: 4, gold: 240 } }; // v2.2: the Landlord jump has the median means at his door (~625g with the stock at fire-sale value)
  E.newCampaignAt = function (kind, o) {
    const D = E.CAMP_DEBUG[kind]; if (!D) return null;
    o = Object.assign({ seedStr: 'debug-' + kind + '-' + Math.floor(Math.random() * 1e6) }, o || {});
    let s = E.newCampaign(Object.assign({}, o, { debug: true }));
    const C = s.campaign;
    const dists = ['oldtown', 'victorian', 'docks', 'carnival'];
    for (let w = 1; w < D.week; w++) { C.log.push({ week: w, district: C.districts[w - 1], boss: P.CAMPAIGN.bosses[w - 1], ok: true, nights: C.weeks[w - 1], len: C.weeks[w - 1], score: 300, debug: true }); C.scores.push(300); C.districts.push(dists[w]); }
    C.week = D.week; C.district = C.districts[D.week - 1]; s.district = C.district;
    if (kind === 'death') { C.cursedSales = 4; C.sinNames = ['Haunted Music Box', 'Weeping Portrait', 'Cursed Pocket Watch', 'Drowned Doll']; }
    if (D.week >= 4) { s.regs = JSON.parse(JSON.stringify(s.regs || {})); const R0 = { marrow: 3, pemberton: 2, chad: 1, ash: 2, eddie: 1 }; /* the boss jumps show every kind of co-signer card */ for (const k in R0) s.regs[k] = Object.assign({ rel: 0, mem: '', met: 2 }, s.regs[k] || {}, { rel: Math.max((s.regs[k] || {}).rel || 0, R0[k]), met: 2 }); }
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
