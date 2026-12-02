/* Midnight Pawn — pure game engine (no DOM). State is JSON-serialisable. */
(function () {
  const P = (globalThis.PAWN = globalThis.PAWN || {});
  const E = (P.E = {});

  /* ---------- RNG (mulberry32, state kept in s.rng) ---------- */
  function rnd(s) {
    s.rng = (s.rng + 0x6D2B79F5) | 0;
    let t = Math.imul(s.rng ^ (s.rng >>> 15), 1 | s.rng);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const rr = (s, a, b) => a + rnd(s) * (b - a);
  const ri = (s, a, b) => a + Math.floor(rnd(s) * (b - a + 1));
  const pick = (s, arr) => arr[Math.floor(rnd(s) * arr.length)];
  const r5 = (n) => Math.max(5, Math.round(n / 5) * 5);
  function wpick(s, entries) { // [[value, weight], ...]
    const tot = entries.reduce((a, e) => a + e[1], 0);
    let x = rnd(s) * tot;
    for (const e of entries) { x -= e[1]; if (x <= 0) return e[0]; }
    return entries[entries.length - 1][0];
  }
  E.hashSeed = function (str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h | 0;
  };
  E.rnd = rnd;

  /* ---------- helpers ---------- */
  const has = (s, p) => s.perks.includes(p);
  E.has = has;
  const hasMod = (s, m) => !!(s.mods && s.mods.includes(m));
  E.hasMod = hasMod;
  E.shelfMax = (s) => 6 + (s.extraShelf || 0) + (has(s, 'shelf') ? 2 : 0) + (s.ups && s.ups.shelf ? 2 : 0) - (hasMod(s, 'cramped') ? 2 : 0);
  E.worth = (it) => (it.real ? it.base : Math.max(5, Math.round(it.base * 0.15)));
  E.rentFor = function (s, night) {
    const hm = P.HAUNT_RENT ? P.HAUNT_RENT[Math.min(s.asc || 0, P.HAUNT_RENT.length - 1)] : 1 + 0.12 * s.asc;
    let r = P.RENT[night - 1] * hm * (s.char.rentMult || 1);
    if (has(s, 'cashbox')) r *= 0.9;
    if (night === 1 && s.metaRent) r = 0;
    return Math.round(r);
  };
  E.maxNights = 7;

  /* ---------- v1.7: districts, batches, omens, discovery ---------- */
  E.district = (s) => P.DISTRICTS[(s && s.district) || 'oldtown'] || P.DISTRICTS.oldtown;
  E.nmod = (s, night) => (s.nmods && s.nmods[night == null ? s.night : night]) || null;
  const isN = (s, id) => E.nmod(s) === id;
  E.isNmod = isN;
  E.batchW = function (s) {
    const prim = E.district(s).batch, ids = Object.keys(P.BATCHES), w = {};
    for (const id of ids) w[id] = prim === 'oldtown' ? (id === 'oldtown' ? 0.7 : 0.3 / (ids.length - 1)) : (id === prim ? 0.6 : id === 'oldtown' ? 0.25 : 0.15 / Math.max(1, ids.length - 2));
    return w;
  };
  E.runBatches = (s) => Array.from(new Set(['oldtown', E.district(s).batch]));
  function pickBatch(s) { const w = E.batchW(s); return P.BATCHES[wpick(s, Object.keys(w).map((k) => [k, w[k]]))]; }
  function see(s, kind, key) { if (!s.seen) s.seen = { items: {}, ghosts: {}, events: {}, omens: {} }; if (key) s.seen[kind][key] = 1; }
  E.see = see;
  E.contentTotals = function () {
    const items = new Set(), ghosts = new Set();
    for (const c of Object.values(P.CATS)) for (const n of c.items) items.add(n[0]);
    for (const b of Object.values(P.BATCHES)) for (const arr of Object.values(b.items || {})) for (const n of arr) items.add(n[0]);
    for (const d of Object.values(P.SELLERS)) d.names.forEach((n) => ghosts.add(n));
    for (const d of Object.values(P.BUYERS)) d.names.forEach((n) => ghosts.add(n));
    for (const b of Object.values(P.BATCHES)) { for (const arr of Object.values(b.sellers || {})) arr.forEach((x) => ghosts.add(x[0])); for (const arr of Object.values(b.buyers || {})) arr.forEach((n) => ghosts.add(n)); }
    for (const R of Object.values(P.REGULARS)) ghosts.add(R.name);
    const coded = [].concat(...Object.values(P.BATCHES).map((b) => b.coded || []));
    return { items: items.size, ghosts: ghosts.size, events: coded.length + Object.keys(P.EVENTS).length, omens: Object.keys(P.NIGHT_MODS).length, districts: Object.keys(P.DISTRICTS).length };
  };
  /* run-state serialisation (save between nights now; the campaign will store several of these) */
  E.migrate = function (s) {
    if (!s || typeof s !== 'object') return null;
    if (!s.v || s.v > (P.STATE_V || 2)) return null;
    s.fireLog = s.fireLog || []; s.mods = s.mods || []; s.ups = s.ups || {}; s.quests = s.quests || []; s.used = s.used || {};
    if (s.freeTell == null) s.freeTell = 0; if (s.hold === undefined) s.hold = null;
    if (s.v < 2) { s.district = 'oldtown'; s.nmods = {}; s.seen = { items: {}, ghosts: {}, events: {}, omens: {} }; s.evLast = {}; s.extraShelf = 0; s.focusBonus = 0; s.v = 2; }
    return s;
  };
  E.serialize = (s) => JSON.stringify(s);
  E.deserialize = (str) => { try { return E.migrate(JSON.parse(str)); } catch (e) { return null; } };

  /* ---------- regulars & codex helpers ---------- */
  E.rel = (s, id) => (id && s.regs && s.regs[id] ? s.regs[id].rel : 0);
  function bumpReg(s, id, delta, mem) {
    if (!id) return;
    s.regs = s.regs || {};
    const r = s.regs[id] || (s.regs[id] = { rel: 0, mem: '', met: 0 });
    r.rel = Math.max(-3, Math.min(3, r.rel + delta));
    const V = P.REGULARS[id] && P.REGULARS[id].voice; // v1.7: each regular has their own voice
    if (mem) r.mem = V && delta ? mem + ' ' + (delta > 0 ? V.up : V.down) : mem;
  }
  E.bumpReg = bumpReg;
  /* what a regular's standing actually does (shown on their card) */
  E.relFx = function (rel, kind) {
    const fx = { askMult: 1, resMult: 1, pat: 0, payMult: 1, saveChance: 0, fakeChance: 0, lines: [] };
    if (kind === 'seller') {
      fx.askMult = 1 - 0.07 * rel; fx.resMult = 1 - 0.06 * rel;
      fx.pat = (rel >= 1 ? 1 : 0) + (rel >= 3 ? 1 : 0) - (rel <= -2 ? 1 : 0);
      fx.saveChance = rel >= 3 ? 1 : rel >= 2 ? 0.5 : 0;
      fx.fakeChance = rel <= -2 ? 0.5 : 0;
      if (rel > 0) fx.lines.push('asks ' + Math.round(7 * rel) + '% less', '+' + fx.pat + ' patience');
      if (rel >= 2) fx.lines.push(rel >= 3 ? 'always saves you a genuine piece' : '50%: saves you a genuine piece');
      if (rel < 0) fx.lines.push('asks ' + Math.round(7 * -rel) + '% more');
      if (rel <= -2) fx.lines.push('−1 patience', 'may slip you a fake');
    } else {
      fx.payMult = 1 + 0.06 * rel; fx.pat = (rel >= 1 ? 1 : 0) - (rel <= -2 ? 1 : 0);
      if (rel > 0) fx.lines.push('pays ' + Math.round(6 * rel) + '% more', '+1 patience');
      if (rel < 0) fx.lines.push('pays ' + Math.round(6 * -rel) + '% less');
      if (rel <= -2) fx.lines.push('−1 patience');
    }
    return fx;
  };
  function cx(s, type) {
    s.codex = s.codex || {};
    s.codex.types = s.codex.types || {};
    return s.codex.types[type] || (s.codex.types[type] = { met: 0, read: 0, demeanors: [], appraised: 0, fakes: 0, seanced: 0, cursed: 0, chills: 0, chillsReal: 0 });
  }
  E.codexType = cx;

  /* ---------- run creation ---------- */
  E.newRun = function (opts) {
    const meta = opts.meta || {};
    const char = P.CHARS[opts.char || 'quill'];
    const seedStr = opts.seedStr || String(Math.floor(Math.random() * 1e9));
    const s = {
      v: P.STATE_V || 2, district: P.DISTRICTS[opts.district] ? opts.district : 'oldtown', practice: !!opts.practice, seedStr, daily: !!opts.daily, asc: opts.asc || 0, charId: opts.char || 'quill',
      char: { rentMult: char.rentMult, occ: char.occ || 1, patBuyer: char.patBuyer || 0 },
      rng: E.hashSeed(seedStr), night: 0, phase: 'brief',
      gold: char.gold + (meta.gold1 ? 25 : 0) + (meta.gold2 ? 25 : 0),
      startGold: 0,
      rep: Math.min(10, 5 + (meta.rep ? 1 : 0)),
      focusBase: char.focus + (meta.focus ? 1 : 0), focus: 0, focusPenalty: 0,
      perks: char.perks.slice(), pool: [], inv: [], sellers: [], buyers: [], sIdx: 0, bIdx: 0,
      cur: null, nightStats: null, totalProfit: 0, nightsDone: 0, itemSeq: 0, used: {}, mid: null, rentInfo: null,
      perkChoices: null, metaRent: !!meta.rent, result: null, history: [], sold: 0, bought: 0, bestSale: 0,
      regs: JSON.parse(JSON.stringify(opts.regs || {})), codex: JSON.parse(JSON.stringify(opts.codex || {})), fireLog: [], boss: null,
      mods: (opts.mods || []).filter((m) => P.MODS[m]), ups: {}, upsBought: 0, quests: [], questsDone: 0, questInk: 0, freeTell: 1, hold: null, bossOwned: null, collectedHold: false
    };
    s.startGold = s.gold;
    s.weekly = opts.weekly || null; s.setsDone = {}; s.setInk = 0;
    s.seen = { items: {}, ghosts: {}, events: {}, omens: {} }; s.evLast = {}; s.extraShelf = 0; s.focusBonus = 0;
    { const B = P.BATCHES[E.district(s).batch] || {}; const own = (B.owners || []).slice(), os = P.OWNERS.slice(); s.estates = [];
      while (s.estates.length < 2 && own.length) s.estates.push(own.splice(Math.floor(rnd(s) * own.length), 1)[0]);
      while (s.estates.length < 4) s.estates.push(os.splice(Math.floor(rnd(s) * os.length), 1)[0]); }
    // v1.7 night omens: about 1 night in 3, never night 1 or 7, never the same twice in a row
    s.nmods = {};
    if (!E.NO_NMODS) { const ids = Object.keys(P.NIGHT_MODS); let prev = null; for (let n = 2; n <= 6; n++) { if (rnd(s) < 0.36) { const id = pick(s, ids.filter((x) => x !== prev)); s.nmods[n] = id; prev = id; } else prev = null; } }
    // perk pool
    s.pool = Object.keys(P.PERKS).filter((id) => !P.PERKS[id].locked || meta[P.PERKS[id].locked]);
    if (meta.gift) {
      const opts2 = s.pool.filter((p) => !s.perks.includes(p));
      s.perks.push(pick(s, opts2));
    }
    applyPerkInstant(s);
    E.startNight(s);
    return s;
  };
  function applyPerkInstant(s) {
    // banner is applied when picked; nothing here
  }

  /* ---------- item generation ---------- */
  E.genItem = function (s, night, sellerType, forceCat, o) {
    o = o || {};
    const D = E.district(s), cw = D.catW || {};
    const catId = forceCat || wpick(s, Object.keys(P.CATS).map((c) => [c, cw[c] || 1]));
    const cat = P.CATS[catId];
    const B = pickBatch(s) || {};
    const noun = pick(s, (B.items && B.items[catId]) || cat.items);
    const adj = pick(s, B.adj && rnd(s) < 0.6 ? B.adj : P.ADJ);
    const cond = wpick(s, P.COND.map((c) => [c, c.w]));
    const scale = 1 + 0.09 * (night - 1);
    const base = r5(rr(s, cat.range[0], cat.range[1]) * cond.mult * scale);
    const sp = sellerType ? P.SELLERS[sellerType] : { fake: 0.1, curse: 0.12 };
    const fakeBoost = Math.min(0.1, (night - 1) * 0.015);
    let cursed = rnd(s) < ((sp.curse + (night - 1) * 0.01) * (hasMod(s, 'restless') ? 1.5 : 1) * (E.nmod(s, night) === 'bloodmoon' ? 1.6 : 1) + (o.curseBoost || 0));
    let real = !(!cursed && rnd(s) < (sp.fake + fakeBoost) * (hasMod(s, 'fog') ? 1.5 : 1) * (D.fakeMult || 1));
    if (o.real != null) real = o.real; if (o.cursed != null) cursed = o.cursed;
    const tells = [];
    if (!real) { if (rnd(s) < 0.6) tells.push(pick(s, P.FAKE_TELLS)); }
    else if (!cursed && rnd(s) < 0.12) tells.push(pick(s, P.FAKE_TELLS)); // false alarm
    if (cursed) { if (rnd(s) < 0.65) tells.push(pick(s, P.CURSE_TELLS)); }
    else if (rnd(s) < 0.1) tells.push(pick(s, P.CURSE_TELLS)); // false alarm
    if (!tells.length && rnd(s) < 0.5) tells.push(pick(s, P.REAL_TELLS));
    const chill = sellerType === 'mystic' || tells.some((x) => P.CURSE_TELLS.includes(x));
    const centre = base * rr(s, 0.85, 1.15), half = centre * 0.3;
    const wet = !!(o.wet || (D.wet && rnd(s) < D.wet)); // v1.7 Docks: waterlogged items look (and sell) 15% worse; sellers take 30% less
    return {
      id: ++s.itemSeq, cat: catId, icon: noun[1], name: adj + ' ' + noun[0], noun: noun[0], batch: B.id || 'oldtown', wet,
      from: pick(s, s.estates || P.OWNERS), cond: cond.id, condLabel: cond.label, base, real, cursed,
      tells, chill, est: [r5(centre - half), r5(centre + half)].map((x) => (wet ? Math.max(5, r5(x * 0.85)) : x)), appraised: !!o.appraised, seanced: !!o.appraised, paid: 0
    };
  };

  /* ---------- night setup ---------- */
  E.focusMax = (s) => s.focusBase + (has(s, 'tea') ? 1 : 0) - (s.asc >= 3 ? 1 : 0) + (s.night >= 4 && s.asc < 2 ? 1 : 0) + (s.ups && s.ups.lamp ? 1 : 0);
  function buyerName(s, type) { const B = pickBatch(s); return B && B.buyers && B.buyers[type] ? pick(s, B.buyers[type]) : pick(s, P.BUYERS[type].names); }
  function extraBuyer(s, type) {
    const def = P.BUYERS[type], m0 = rr(s, def.mult[0], def.mult[1]), tier = (m0 - def.mult[0]) / (def.mult[1] - def.mult[0]);
    const cats = s.sellers.map((x) => x.item.cat);
    s.buyers.push({ id: s.buyers.length, type, regId: null, name: buyerName(s, type), want: type === 'collector' || type === 'noble' ? pick(s, cats) : type === 'tourist' && rnd(s) < 0.5 ? pick(s, cats) : null, mult: m0,
      patience: def.patience + (s.char.patBuyer || 0) + (E.nmod(s) === 'fullmoon' ? 1 : 0), dress: tier < 0.33 ? 'shabby' : tier < 0.66 ? 'smart' : 'lavish' });
  }
  E.startNight = function (s) {
    s.night += 1;
    s.focus = Math.max(1, E.focusMax(s) - s.focusPenalty + (s.focusBonus || 0) + (isN(s, 'still') ? 1 : 0));
    s.focusPenalty = 0; s.focusBonus = 0;
    const D = E.district(s), nm = E.nmod(s);
    if (nm) see(s, 'omens', nm);
    s.used = {};
    s.nightStats = { bought: 0, sold: 0, spent: 0, earned: 0, profit: 0, goldStart: s.gold };
    s.mid = null; s.rentInfo = null; s.perkChoices = null; s.cur = null;
    const night = s.night;
    const nS = (nm === 'market' ? 1 : 0) + 4 + (has(s, 'stool') ? 1 : 0) - (s.rep <= 2 ? 1 : 0) + (night >= 4 && !E.NO5TH ? 1 : 0); // v1.5: a 5th seller once late nights add Focus
    const nB = 3 + (has(s, 'window') ? 1 : 0) + (s.rep >= 8 ? 1 : 0);
    const dealIdx = s.asc >= 1 ? -1 : Math.floor(rnd(s) * nS); // one Desperate seller with a genuine item per night (Haunting 0 only)
    s.sellers = []; s.buyers = [];
    const sw = [['honest', 3], ['con', 2], ['desperate', 2], ['greedy', 2], ['mystic', night >= 2 ? 2 : 0.8]].map(([k, w]) => [k, D.sellerW && D.sellerW[k] != null ? D.sellerW[k] : w]);
    const regP = D.regChance || 0.33, inRun = (k) => E.runBatches(s).includes(P.REGULARS[k].batch || 'oldtown');
    const regMax = night >= 4 ? 2 : 1;
    let regS = 0;
    const usedReg = {};
    for (let i = 0; i < nS; i++) {
      let regId = null;
      const isDeal = i === dealIdx;
      if (!isDeal && regS < regMax && rnd(s) < regP) {
        const pool = Object.keys(P.REGULARS).filter((k) => P.REGULARS[k].kind === 'seller' && !usedReg[k] && inRun(k));
        if (pool.length) { regId = pick(s, pool); usedReg[regId] = 1; regS++; }
      }
      const R = regId ? P.REGULARS[regId] : null;
      const type = R ? R.type : isDeal ? 'desperate' : wpick(s, sw), def = P.SELLERS[type];
      const item = E.genItem(s, night, type);
      const rel = E.rel(s, regId);
      const fx = E.relFx(rel, 'seller');
      let favour = null;
      const clean = () => { item.real = true; item.cursed = false; item.tells = item.tells.filter((x) => !P.FAKE_TELLS.includes(x) && !P.CURSE_TELLS.includes(x)); item.chill = type === 'mystic'; };
      // v1.4: the Desperate seller is cheap, not safe: fakes and curses at the usual odds
      if (R && fx.saveChance && rnd(s) < fx.saveChance) {
        clean();
        if (item.cond === 'poor' || item.cond === 'fair') { item.base = r5(item.base * 1.25); item.est = item.est.map((v) => r5(v * 1.25)); item.cond = 'good'; item.condLabel = 'Good'; }
        favour = '“I saved this one for you, dear.” Genuine, clean, and in good shape.';
      } else if (R && fx.fakeChance && item.real && !item.cursed && rnd(s) < fx.fakeChance) {
        item.real = false;
      }
      const wetK = item.wet ? 0.7 : 1, rainK = nm === 'downpour' ? 0.9 : 1;
      const ask = r5(item.base * rr(s, def.ask[0], def.ask[1]) * fx.askMult * (E.ASK_K || P.ASK_MULT || 1) * wetK * rainK);
      let reserve = Math.max(5, Math.round(ask * rr(s, def.reserve[0], def.reserve[1]) * (1 + 0.05 * s.asc) * fx.resMult * (hasMod(s, 'stingy') ? 1.1 : 1)));
      const SB = pickBatch(s), sn = !R && SB && SB.sellers && SB.sellers[type] ? pick(s, SB.sellers[type]) : null;
      if (isDeal) reserve = Math.min(reserve, Math.max(5, Math.round(item.base * 0.55)));
      s.sellers.push({
        id: i, type, regId, favour, name: R ? R.name : sn ? sn[0] : pick(s, def.names), avatar: R ? R.avatar : sn ? sn[1] : pick(s, def.avatar), demeanor: pick(s, def.demeanor), line: pick(s, def.line),
        item, ask, reserve, patience: Math.max(1, def.patience + (has(s, 'smooth') ? 1 : 0) + fx.pat - (nm === 'downpour' ? 1 : 0)), read: false,
        readRange: [reserve, reserve]
      });
    }
    if (night === 1 && !E.NOAFF) { // v1.5: at least two sellers you can afford on night 1
      const cap = Math.max(10, Math.round(s.gold * 0.6));
      const okN = () => s.sellers.filter((x) => x.reserve <= cap).length;
      for (const x of s.sellers.slice().sort((a, b) => a.reserve - b.reserve)) {
        if (okN() >= 2) break;
        if (x.reserve <= cap || x.regId) continue;
        const f = cap * rr(s, 0.75, 0.95) / x.reserve, it = x.item;
        it.base = Math.max(5, r5(it.base * f)); it.est = it.est.map((v) => Math.max(5, r5(v * f)));
        x.reserve = Math.max(5, Math.round(x.reserve * f)); x.ask = Math.max(x.reserve + 2, r5(x.ask * f)); x.affordable = true;
      }
    }
    const cats = s.sellers.map((x) => x.item.cat);
    const bw = [['collector', 3], ['tourist', 3], ['fence', 1.4], ['occultist', night >= 2 ? 1.6 : 0], ['noble', night >= (D.nobleFrom || 3) ? 1.2 : 0]]
      .map(([k, w]) => [k, w > 0 && D.buyerW && D.buyerW[k] != null ? D.buyerW[k] : w]).map(([k, w]) => [k, nm === 'festival' && k === 'tourist' ? w * 3 : w]);
    let regB = 0;
    for (let i = 0; i < nB; i++) {
      let regId = null;
      if (regB < regMax && rnd(s) < regP) {
        const pool = Object.keys(P.REGULARS).filter((k) => P.REGULARS[k].kind === 'buyer' && !usedReg[k] && inRun(k) && bw.find((w) => w[0] === P.REGULARS[k].type)[1] > 0);
        if (pool.length) { regId = pick(s, pool); usedReg[regId] = 1; regB++; }
      }
      const R = regId ? P.REGULARS[regId] : null;
      const rel = E.rel(s, regId);
      const type = R ? R.type : wpick(s, bw), def = P.BUYERS[type];
      let want = null;
      const align = night === 1 ? 0.9 : 0.6;
      if (type === 'collector' || type === 'noble') want = rnd(s) < align ? pick(s, cats) : pick(s, Object.keys(P.CATS));
      else if (type === 'tourist') want = rnd(s) < 0.5 ? (rnd(s) < align ? pick(s, cats) : pick(s, Object.keys(P.CATS))) : null;
      const mult0 = rr(s, def.mult[0], def.mult[1]);
      const tier = (mult0 - def.mult[0]) / (def.mult[1] - def.mult[0]);
      const bfx = E.relFx(rel, 'buyer');
      const mult = mult0 * bfx.payMult;
      s.buyers.push({
        id: i, type, regId, name: R ? R.name : buyerName(s, type), want, mult, patience: Math.max(1, def.patience + (s.char.patBuyer || 0) + bfx.pat + (nm === 'fullmoon' ? 1 : 0)),
        dress: tier < 0.33 ? 'shabby' : tier < 0.66 ? 'smart' : 'lavish'
      });
    }
    // v1.5: every night someone takes anything (a Fence or a Junk Ghost)
    if (!E.NOJUNK && !s.buyers.some((b) => b.type === 'fence' || b.type === 'junk')) {
      const def = P.BUYERS.junk, m0 = rr(s, def.mult[0], def.mult[1]), tier = (m0 - def.mult[0]) / (def.mult[1] - def.mult[0]);
      const jb = { id: 0, type: 'junk', regId: null, name: pick(s, def.names), want: null, mult: m0, patience: def.patience + (s.char.patBuyer || 0), dress: tier < 0.33 ? 'shabby' : tier < 0.66 ? 'smart' : 'lavish' };
      jb.id = s.buyers.length; s.buyers.push(jb); // an extra buyer, not a replacement
    }
    if (s.ups && s.ups.bell) addBellBuyer(s);
    if (nm === 'festival') extraBuyer(s, 'tourist');
    if (nm === 'still') extraBuyer(s, wpick(s, [['tourist', 2], ['collector', 2], ['fence', 1]]));
    if (nm === 'bloodmoon' && !s.buyers.some((b) => b.type === 'occultist')) extraBuyer(s, 'occultist');
    for (const x of s.sellers) { see(s, 'ghosts', x.name); see(s, 'items', x.item.noun); }
    for (const b of s.buyers) see(s, 'ghosts', b.name);
    // the Collector's collection, foreshadowed from night 6
    if (night >= 6 && !s.bossOwned) { const cs = Object.keys(P.CATS); const a = pick(s, cs); s.bossOwned = [a, pick(s, cs.filter((x) => x !== a))]; }
    questsForNight(s);
    s.phase = 'brief';
  };
  function addBellBuyer(s) {
    const def = P.BUYERS.tourist, cats = s.sellers.map((x) => x.item.cat);
    const mult0 = rr(s, def.mult[0], def.mult[1]), tier = (mult0 - def.mult[0]) / (def.mult[1] - def.mult[0]);
    s.buyers.push({ id: s.buyers.length, type: 'tourist', regId: null, bell: true, name: pick(s, def.names), want: rnd(s) < 0.5 ? pick(s, cats) : null, mult: mult0, patience: def.patience + (s.char.patBuyer || 0), dress: tier < 0.33 ? 'shabby' : tier < 0.66 ? 'smart' : 'lavish' });
  }

  /* ---------- v1.3: regular requests (quests) ---------- */
  function questsForNight(s) {
    s.quests = s.quests || [];
    for (const q of s.quests) {
      if (q.state === 'open' && q.due < s.night) {
        q.state = 'failed';
        bumpReg(s, q.regId, -1, 'Still waiting for the ' + (q.cat ? P.CATS[q.cat].label.toLowerCase() : 'cursed thing') + ' you promised.');
      }
    }
    const open = s.quests.filter((q) => q.state === 'open');
    if (s.night > 5 || open.length >= 2) return;
    if (rnd(s) > (s.night === 1 ? 0.7 : 0.5)) return;
    const pool = Object.keys(P.QUESTS).filter((id) => E.runBatches(s).includes((P.REGULARS[id] && P.REGULARS[id].batch) || 'oldtown') && !s.quests.some((q) => q.regId === id && q.state === 'open') && E.rel(s, id) > -2);
    if (!pool.length) return;
    const regId = pick(s, pool), Q = P.QUESTS[regId];
    const q = { id: (s.quests.length + 1), regId, cat: Q.cursed ? null : pick(s, Object.keys(P.CATS)), due: Math.min(7, s.night + (Q.cursed ? 3 : 2)), state: 'open', posted: s.night };
    s.quests.push(q);
  }
  E.questFits = function (s, q, it) {
    const Q = P.QUESTS[q.regId];
    if (Q.cursed) return !!(it.cursed && (it.seanced || it.whispered));
    return it.cat === q.cat;
  };
  E.questFor = function (s, it) { // the best open request this item could fill (v1.6)
    let best = null;
    for (const q of (s.quests || [])) { if (q.state !== 'open' || !E.questFits(s, q, it)) continue; const pay = E.questPay(it, P.QUESTS[q.regId]); if (!best || pay > best.pay) best = { q, pay, regId: q.regId, name: P.REGULARS[q.regId].name }; }
    return best;
  };
  E.questCap = (it) => Math.max(it.paid * 2, it.paid + 30);
  E.questPay = (it, Q) => Math.max(10, Math.min(Math.round((Q.basis === 'worth' ? E.worth(it) : it.base) * Q.pay), E.questCap(it)));
  E.deliverQuest = function (s, qid, itemId) {
    if (!['brief', 'midnight'].includes(s.phase)) return { ok: false, msg: 'Requests are handled before opening or at the witching hour.' };
    const q = (s.quests || []).find((x) => x.id === qid && x.state === 'open');
    const it = s.inv.find((x) => x.id === itemId);
    if (!q || !it) return { ok: false, msg: 'Nothing to deliver.' };
    if (!E.questFits(s, q, it)) return { ok: false, msg: 'That isn\u2019t what they asked for.' };
    const Q = P.QUESTS[q.regId], R = P.REGULARS[q.regId];
    if (Q.real && !it.real) {
      q.state = 'failed'; s.rep = Math.max(0, s.rep - 1);
      bumpReg(s, q.regId, -2, 'You tried to fob ' + R.pron + ' off with a forged ' + it.name + '.');
      return { ok: false, caught: true, msg: R.name + ' sees through the fake ' + it.name + '. Request failed. (−2 ❤️, −1 Reputation)' };
    }
    const pay = E.questPay(it, Q);
    s.gold += pay; s.inv = s.inv.filter((x) => x !== it);
    s.totalProfit += pay - it.paid; s.bestSale = Math.max(s.bestSale, pay - it.paid);
    if (s.nightStats) { s.nightStats.earned += pay; s.nightStats.profit += pay - it.paid; s.nightStats.sold++; }
    q.state = 'done'; q.paid = pay; q.item = it.name; s.questsDone = (s.questsDone || 0) + 1; s.questInk = (s.questInk || 0) + 2;
    bumpReg(s, q.regId, 1, 'Still talks about the ' + it.name + ' you found for ' + R.pron + '.');
    return { ok: true, pay, msg: R.name + ' pays ' + pay + 'g for the ' + it.name + '! (+1 ❤️, +2 Soul Ink)' };
  };

  /* ---------- v1.4: provenance sets (3 items once owned by the same ghost) ---------- */
  E.setCount = (s, from) => s.inv.filter((x) => x.from === from).length;
  E.checkSets = function (s) {
    s.setsDone = s.setsDone || {};
    for (const from of new Set(s.inv.map((x) => x.from))) {
      if (!s.setsDone[from] && E.setCount(s, from) >= 3) {
        s.setsDone[from] = 1; s.rep = Math.min(10, s.rep + 2); s.setInk = (s.setInk || 0) + 4;
        s.setMsg = '📜 Estate set complete: three pieces once owned by ' + from + '! Word spreads. (+2 Reputation, +4 Soul Ink)';
      }
    }
  };

  /* ---------- v1.4: Sister Odile cleanses one known curse a night ---------- */
  E.canCleanse = (s) => s.charId === 'odile' && !(s.used && s.used.cleanse) && ['brief', 'midnight'].includes(s.phase);
  E.cleansable = (s) => s.inv.filter((it) => it.cursed && (it.seanced || it.whispered));
  E.cleanse = function (s, id) {
    if (!E.canCleanse(s)) return { ok: false, msg: 'Only Sister Odile can cleanse, once a night.' };
    const it = s.inv.find((x) => x.id === id && x.cursed && (x.seanced || x.whispered));
    if (!it) return { ok: false, msg: 'Pick a known cursed item.' };
    s.used.cleanse = true; it.cursed = false; it.whispered = false; it.cleansed = true; it.chill = false;
    it.base = r5(it.base * 1.15); it.est = it.est.map((v) => r5(v * 1.15)); s.gold += 10;
    return { ok: true, msg: '🕯️ Odile cleanses the ' + it.name + '. It is clean, worth 15% more, and the freed spirit tips 10g.' };
  };

  /* ---------- v1.4: what known curses may cost at midnight ---------- */
  E.curseRisk = function (s) {
    const known = s.inv.filter((it) => it.cursed && (it.seanced || it.whispered));
    const k = 1 + 0.15 * (s.night - 1);
    return { n: known.length, lo: Math.round(10 * k), hi: Math.round(25 * k), salt: has(s, 'salt'), jar: !!(s.ups && s.ups.saltjar) };
  };

  /* ---------- v1.3: shop upgrades ---------- */
  E.upgradeCost = (s, id) => Math.round(P.UPGRADES[id].cost * (1 + 0.1 * s.asc));
  E.upgradeFrom = (id) => (id === 'saltjar' ? 1 : 3); // v1.7 (round 7): early upgrades were a trap; they open on night 3
  E.canUpgrade = (s, id) => s.night >= E.upgradeFrom(id) && !(P.UPGRADES[id].once && s.ups[id]) && !(id === 'saltjar' && s.ups.saltjar);
  E.buyUpgrade = function (s, id) {
    const U = P.UPGRADES[id];
    if (!U || !['brief', 'midnight'].includes(s.phase)) return { ok: false, msg: 'Upgrades are bought before opening or at the witching hour.' };
    if (s.night < E.upgradeFrom(id)) return { ok: false, msg: 'Upgrades open on night ' + E.upgradeFrom(id) + '.' };
    if (!E.canUpgrade(s, id)) return { ok: false, msg: 'You already have that.' };
    const cost = E.upgradeCost(s, id);
    if (s.gold < cost) return { ok: false, msg: 'Not enough gold.' };
    s.gold -= cost; s.ups[id] = (s.ups[id] || 0) + 1; s.upsBought = (s.upsBought || 0) + 1;
    if (s.nightStats) s.nightStats.spent += cost;
    if (id === 'lamp') s.focus += 1;
    if (id === 'bell' && s.phase === 'brief') addBellBuyer(s);
    return { ok: true, msg: U.icon + ' ' + U.name + ' installed.' };
  };

  /* ---------- v1.3: free Bestiary peek (once per run) ---------- */
  E.peekTell = function (s) {
    const c = s.cur;
    if (!c || c.kind !== 'seller' || c.done || !(s.freeTell > 0)) return { ok: false, msg: 'No free peek left this run.' };
    s.freeTell -= 1; c.sel.peeked = true;
    const k = cx(s, c.sel.type);
    if (!k.demeanors.includes(c.sel.demeanor)) { k.demeanors.push(c.sel.demeanor); c.newTell = true; }
    return { ok: true };
  };

  /* ---------- v1.3: lay-away (hold until midnight) ---------- */
  E.holdDeposit = (s) => Math.max(5, Math.round(s.cur.ask * 0.2));
  E.holdItem = function (s) {
    const c = s.cur;
    if (!c || c.kind !== 'seller' || c.done) return { ok: false, msg: 'Not now.' };
    if (s.hold) return { ok: false, msg: 'You already have something on hold tonight.' };
    if (s.gold >= c.ask) return { ok: false, msg: 'You can afford it now.' };
    const dep = E.holdDeposit(s);
    if (s.gold < dep) return { ok: false, msg: 'You can\u2019t even cover the deposit.' };
    s.gold -= dep; s.nightStats.spent += dep;
    s.hold = { item: c.sel.item, price: c.ask, deposit: dep, name: c.sel.name, avatar: c.sel.avatar, regId: c.sel.regId };
    c.done = true; c.outcome = 'held'; c.msg = '“I\u2019ll keep it under the counter until midnight. ' + (c.ask - dep) + 'g more, or the deposit is mine.”';
    return { ok: true };
  };
  E.collectHold = function (s) {
    const h = s.hold; if (!h || s.phase !== 'midnight') return { ok: false, msg: 'Nothing on hold.' };
    const rest = h.price - h.deposit;
    if (s.gold < rest) return { ok: false, msg: 'You need ' + rest + 'g.' };
    if (s.inv.length >= E.shelfMax(s)) return { ok: false, msg: 'Your shelves are full.' };
    s.gold -= rest; h.item.paid = h.price; h.item.fromReg = h.regId || null; s.inv.push(h.item); E.checkSets(s); s.bought++; s.nightStats.bought++; s.nightStats.spent += rest;
    if (h.regId) bumpReg(s, h.regId, 1, 'Remembers you kept your word on the ' + h.item.name + '.');
    s.hold = null; s.collectedHold = true;
    return { ok: true, msg: 'You collect the ' + h.item.name + '.' };
  };
  E.forfeitHold = function (s) {
    const h = s.hold; if (!h) return null;
    s.hold = null; s.lostHold = h.item.name + ' (' + h.deposit + 'g deposit lost)';
    return { ok: true };
  };

  E.beginBuying = function (s) { s.phase = 'buy'; s.sIdx = 0; openSeller(s); };
  function openSeller(s) {
    if (s.sIdx >= s.sellers.length) return E.beginSelling(s);
    const sel = s.sellers[s.sIdx];
    s.cur = { kind: 'seller', sel, ask: sel.ask, patience: sel.patience, msg: sel.line, done: false, outcome: null };
    cx(s, sel.type).met++;
    if (sel.regId) { bumpReg(s, sel.regId, 0, null); s.regs[sel.regId].met++; }
  }

  /* ---------- tools ---------- */
  E.toolBlocked = (s, tool) => (tool === 'appraise' && isN(s, 'fog') ? 'Too foggy to appraise tonight.' : null);
  E.toolCost = function (s, tool) {
    if (tool === 'read' && isN(s, 'fog') && !s.used.read) return 0;
    const freeKey = { appraise: 'loupe', seance: 'candle', read: 'spectacles' }[tool];
    if (has(s, freeKey) && !s.used[tool]) return 0;
    // v1.6: a second look at the same item (Appraise after Séance or vice versa) is free
    const c = s.cur, it = c && c.kind === 'seller' && c.sel && c.sel.item;
    if (!E.NOFREE2 && it && ((tool === 'appraise' && it.seanced) || (tool === 'seance' && it.appraised))) return 0;
    return 1;
  };
  E.useTool = function (s, tool) {
    const c = s.cur;
    if (!c || c.kind !== 'seller' || c.done) return { ok: false, msg: 'Not now.' };
    if (E.toolBlocked(s, tool)) return { ok: false, msg: E.toolBlocked(s, tool) };
    const cost = E.toolCost(s, tool);
    if (s.focus < cost) return { ok: false, msg: 'Out of Focus.' };
    const it = c.sel.item;
    if (tool === 'appraise' && it.appraised) return { ok: false, msg: 'Already appraised.' };
    if (tool === 'seance' && it.seanced) return { ok: false, msg: 'Already sensed.' };
    if (tool === 'read' && c.sel.read) return { ok: false, msg: 'Already read.' };
    s.focus -= cost; s.used[tool] = true;
    const k = cx(s, c.sel.type);
    if (tool === 'appraise') { it.appraised = true; k.appraised++; if (!it.real) k.fakes++; }
    if (tool === 'seance') { it.seanced = true; k.seanced++; if (it.cursed) k.cursed++; if (it.chill) { k.chills++; if (it.cursed) k.chillsReal++; } }
    if (tool === 'read') { c.sel.read = true; c.sel.readRange = [c.sel.reserve, c.sel.reserve]; k.read++; if (!k.demeanors.includes(c.sel.demeanor)) { k.demeanors.push(c.sel.demeanor); c.newTell = true; } }
    return { ok: true };
  };

  /* ---------- buying ---------- */
  E.offerBuy = function (s, price) {
    const c = s.cur;
    if (!c || c.kind !== 'seller' || c.done) return null;
    price = Math.round(price);
    if (!(price >= 1)) return { outcome: 'invalid', msg: 'Name a price.' };
    if (s.inv.length >= E.shelfMax(s)) return { outcome: 'full', msg: 'Your shelves are full! Sell something first.' };
    const sel = c.sel;
    if (price >= c.ask) return finishBuy(s, c.ask, 'Deal at their asking price.');
    if (price >= sel.reserve) return finishBuy(s, price, pick(s, ['Fine. Take it.', 'Pleasure doing business.', 'Hmph. Deal.']));
    const ratio = price / sel.reserve;
    const R = sel.regId ? P.REGULARS[sel.regId] : null;
    if (ratio >= 0.9) {
      c.patience -= 1;
      if (c.patience <= 0) return sellerLeaves(s, 'So close… but they have no patience left. “I\u2019ll find another shop.”');
      c.ask = Math.min(c.ask, sel.reserve + Math.max(1, Math.floor(sel.reserve * 0.04)));
      c.grade = 'warm';
      c.msg = 'So close! “I could do ' + c.ask + 'g.”';
      return { outcome: 'close', msg: c.msg, grade: 'warm' };
    }
    if (ratio >= 0.75) {
      c.patience -= 1;
      if (c.patience <= 0) return sellerLeaves(s, 'Getting warmer, but they\u2019ve run out of patience. “Goodbye.”');
      c.ask = Math.min(c.ask, sel.reserve + Math.max(1, Math.floor(sel.reserve * 0.1)));
      c.grade = 'tepid';
      c.msg = 'Getting warmer. “I could come down to ' + c.ask + 'g.”';
      return { outcome: 'tepid', msg: c.msg, grade: 'tepid' };
    }
    const insult = ratio < 0.5;
    c.patience -= insult ? 2 : 1;
    if (R && !c.insulted) { c.insulted = true; bumpReg(s, sel.regId, -1, 'Remembers you lowballed ' + R.pron + '.'); }
    if (c.patience <= 0) {
      if (R && !c.insulted) bumpReg(s, sel.regId, -1, 'Stormed out of your shop.');
      return sellerLeaves(s, insult ? 'Insulting! “How DARE you! I\u2019m leaving.”' : 'Not even close, and they\u2019re out of patience. “Goodbye.”');
    }
    c.grade = 'cold';
    c.msg = insult ? 'Insulting! “That\u2019s less than half. Try again, if you dare.”' : 'Not even close. “You\u2019ll have to do much better.”';
    return { outcome: 'insult', msg: c.msg, grade: 'cold' };
  };
  function finishBuy(s, price, msg) {
    const c = s.cur, it = c.sel.item;
    if (price > s.gold) return { outcome: 'broke', msg: 'You can\u2019t afford that.' };
    s.gold -= price; it.paid = price; it.fromReg = s.cur.sel.regId || null; s.inv.push(it); E.checkSets(s);
    s.nightStats.bought++; s.nightStats.spent += price; s.bought++;
    c.done = true; c.outcome = 'bought'; c.price = price; c.msg = msg;
    const sel = c.sel;
    if (sel.regId) {
      const fair = price >= sel.reserve + 0.4 * (sel.ask - sel.reserve);
      if (fair) bumpReg(s, sel.regId, 1, 'Remembers you paid fair for the ' + it.name + '.');
      else if (!c.insulted) bumpReg(s, sel.regId, 0, 'Sold you the ' + it.name + ' after a hard haggle.');
    }
    return { outcome: 'deal', msg, price };
  }
  function sellerLeaves(s, msg) {
    notePass(s);
    s.cur.done = true; s.cur.outcome = 'left'; s.cur.msg = msg;
    return { outcome: 'leave', msg };
  }
  /* v1.7 (round 7): a flip you passed on (dismissed or let walk) counts as a missed chance if it was within reach */
  function notePass(s) {
    const c = s.cur; if (!c || c.kind !== 'seller' || !s.nightStats) return;
    const it = c.sel.item, cost = c.sel.reserve;
    if (cost > s.gold * 1.25 + 5 || s.inv.length >= E.shelfMax(s)) return;
    let best = 0, who = null;
    for (const b of s.buyers) { const m = E.maxPay(s, b, it); if (m > best) { best = m; who = b; } }
    const q = E.questFor(s, Object.assign({}, it, { paid: cost })); if (q && q.pay > best) { best = q.pay; who = { name: q.name }; }
    const diff = best - cost;
    if (who && diff >= 30) { const miss = { kind: 'pass', name: it.name, who: who.name, diff: r5(diff), cost, pay: r5(best), short: cost > s.gold ? cost - s.gold : 0, cursed: !!it.cursed, real: it.real };
      if (!s.nightStats.missed || (s.nightStats.missed.kind !== 'quest' && miss.diff > s.nightStats.missed.diff)) s.nightStats.missed = miss; }
  }
  E.notePass = notePass;
  E.dismissSeller = function (s) {
    if (!s.cur || s.cur.done) return;
    notePass(s);
    s.cur.done = true; s.cur.outcome = 'dismissed'; s.cur.msg = 'You wave them off.';
  };
  E.acceptAsk = function (s) { return E.offerBuy(s, s.cur.ask); };

  E.next = function (s) {
    if (s.phase === 'buy') { s.sIdx++; openSeller(s); }
    else if (s.phase === 'sell') { s.bIdx++; openBuyer(s); }
  };

  /* ---------- selling ---------- */
  E.beginSelling = function (s) {
    s.phase = 'sell'; s.bIdx = 0; s.reviews = []; s.troubles = [];
    openBuyer(s);
  };
  function openBuyer(s) {
    if (s.bIdx >= s.buyers.length) return E.beginMidnight(s);
    const b = s.buyers[s.bIdx];
    s.cur = { kind: 'buyer', b, patience: b.patience, counter: null, done: false, outcome: null, msg: buyerGreeting(b) };
    if (b.regId) { bumpReg(s, b.regId, 0, null); s.regs[b.regId].met++; }
  }
  function buyerGreeting(b) {
    const w = b.want ? P.CATS[b.want].label.toLowerCase() : null;
    switch (b.type) {
      case 'collector': return '“I\u2019m here for ' + w + '. Show me something rare.”';
      case 'tourist': return w ? '“Ooh, do you have any ' + w + '? I pay extra for that — but I\u2019ll look at other souvenirs too.”' : '“Got any souvenirs? Anything spooky!”';
      case 'occultist': return '“Do you have\u2026 something with a past?”';
      case 'fence': return '“Whatcha got? Make it quick.”';
      case 'junk': return '“Bits and bobs? Broken, haunted, dodgy, I don\u2019t mind. I don\u2019t pay much, mind.”';
      case 'noble': return '“I seek ' + w + ' of fine quality. Nothing common.”';
    }
  }
  /* what this buyer would pay at most for the item (0 = not interested) */
  E.maxPay = function (s, b, it) {
    const bonus = (has(s, 'charm') ? 1.08 : 1) * (has(s, 'cloth') ? 1.1 : 1) * (1 + (s.rep - 5) * 0.02);
    let v = 0;
    switch (b.type) {
      case 'collector':
        if (it.cat !== b.want) return 0;
        v = E.worth(it) * b.mult; break;
      case 'tourist': {
        const f = it.real ? 1 : 0.75;
        const m = (b.want && it.cat === b.want) ? 1 : (b.want ? 0.7 : 0.85);
        v = it.base * f * b.mult * m * (E.district(s).touristPay || 1); break;
      }
      case 'occultist':
        if (!it.cursed) return 0;
        v = it.base * b.mult * (s.char.occ || 1) * (isN(s, 'bloodmoon') ? 1.3 : 1); break;
      case 'fence':
        v = E.worth(it) * b.mult * (it.cursed ? 0.75 : 1); break;
      case 'junk':
        v = it.base * b.mult * (it.real ? 1 : 0.85); break;
      case 'noble':
        if (it.cat !== b.want || !it.real || (it.cond !== 'good' && it.cond !== 'mint')) return 0;
        v = it.base * b.mult; break;
    }
    return Math.max(0, Math.round(v * bonus * (it.wet ? 0.85 : 1)));
  };
  /* v1.3: reasons a buyer certainly won't take an item, using only what the player already knows */
  E.sellBlock = function (s, b, it) {
    if ((b.type === 'collector' || b.type === 'noble') && it.cat !== b.want) return 'Only buys ' + P.CATS[b.want].label;
    if (b.type === 'noble' && it.cond !== 'good' && it.cond !== 'mint') return 'Only Good or Mint';
    if ((b.type === 'collector' || b.type === 'noble') && it.appraised && !it.real) return 'Known fake: they\u2019d spot it';
    if (b.type === 'occultist' && (it.seanced || it.whispered) && !it.cursed) return 'Known clean: only buys cursed';
    return null;
  };
  E.ledger = function (s, it) { // rough estimate for the Ledger perk
    const b = s.cur && s.cur.b; if (!b) return null;
    const m = E.maxPay(s, b, it); if (!m) return 0;
    return [r5(m * 0.88), r5(m * 1.12)];
  };

  E.offerSell = function (s, itemId, price) {
    const c = s.cur;
    if (!c || c.kind !== 'buyer' || c.done) return null;
    const it = s.inv.find((x) => x.id === itemId);
    if (!it) return { outcome: 'invalid', msg: 'Pick an item first.' };
    price = Math.round(price);
    if (!(price >= 1)) return { outcome: 'invalid', msg: 'Name a price.' };
    const b = c.b;
    // fakes get spotted by experts
    if ((b.type === 'collector' || b.type === 'noble') && !it.real && E.maxPay(s, b, it) > 0) {
      s.rep = Math.max(0, s.rep - 1);
      c.done = true; c.outcome = 'caught'; c.msg = '“This is a FORGERY!” They storm out. Word will spread. (−1 Reputation)';
      if (b.regId) bumpReg(s, b.regId, -2, 'Caught you passing off a forgery.');
      return { outcome: 'caught', msg: c.msg };
    }
    const max = E.maxPay(s, b, it);
    if (max <= 0) {
      c.msg = refusal(b, it);
      return { outcome: 'refuse', msg: c.msg };
    }
    c.offeredId = it.id;
    if (c.counter && price > c.counter && price > max) { return leave(s, '“Enough games. Goodbye.”'); }
    if (price <= max) return finishSell(s, it, price);
    if (price <= max * 1.15) {
      c.patience -= 1;
      c.counter = Math.max(1, Math.round(max * rr(s, 0.9, 1.0)));
      if (c.patience <= 0) { c.counter = null; return leave(s, 'So close, but they won\u2019t stretch. “Too rich for me. Goodbye.”'); }
      c.grade = 'warm';
      c.msg = 'So close! “A bit steep. How about ' + c.counter + 'g?”';
      return { outcome: 'close', msg: c.msg, counter: c.counter, grade: 'warm' };
    }
    if (price <= max * 1.35) {
      c.patience -= 1;
      c.counter = null;
      if (c.patience <= 0) return leave(s, 'Getting warmer, but they won\u2019t go that high. “Goodbye.”');
      c.grade = 'tepid';
      c.msg = 'Getting warmer, but still too high. “You\u2019ll have to come down.”';
      return { outcome: 'tepid', msg: c.msg, grade: 'tepid' };
    }
    c.patience -= 1;
    c.counter = null;
    if (c.patience <= 0) return leave(s, 'Not even close. “Ha! No. I\u2019m off.”');
    c.grade = 'cold';
    if (b.regId && !c.insulted) { c.insulted = true; bumpReg(s, b.regId, -1, 'Thinks you tried to gouge ' + P.REGULARS[b.regId].pron + '.'); }
    c.msg = 'Not even close. “You must be joking.” They raise a ghostly eyebrow.';
    return { outcome: 'insult', msg: c.msg, grade: 'cold' };
  };
  function refusal(b, it) {
    if (b.type === 'collector' || b.type === 'noble') {
      if (it.cat !== b.want) return '“That isn\u2019t what I\u2019m looking for.”';
      return '“Not quite the quality I expect.”';
    }
    if (b.type === 'occultist') return '“There\u2019s no darkness in this one. Pass.”';
    return '“Nah.”';
  }
  function leave(s, msg) { s.cur.done = true; s.cur.outcome = 'left'; s.cur.msg = msg; return { outcome: 'leave', msg }; }
  function finishSell(s, it, price) {
    const c = s.cur, b = c.b;
    s.gold += price; s.inv = s.inv.filter((x) => x !== it);
    s.nightStats.sold++; s.nightStats.earned += price; s.nightStats.profit += price - it.paid; s.sold++;
    s.totalProfit += price - it.paid;
    s.bestSale = Math.max(s.bestSale, price - it.paid);
    const flip = { name: it.name, icon: it.icon, paid: it.paid, price, profit: price - it.paid, night: s.night };
    if (!s.bestFlip || flip.profit > s.bestFlip.profit) s.bestFlip = flip;
    if (!s.nightStats.bestFlip || flip.profit > s.nightStats.bestFlip.profit) s.nightStats.bestFlip = flip;
    const qf = E.questFor(s, it);
    if (qf && qf.pay > price) { const miss = { kind: 'quest', name: it.name, who: qf.name, diff: qf.pay - price }; if (!s.nightStats.missed || miss.diff > s.nightStats.missed.diff) s.nightStats.missed = miss; }
    c.done = true; c.outcome = 'sold'; c.price = price; c.profit = price - it.paid; c.item = it;
    c.msg = pick(s, ['“Sold! Pleasure.”', '“I\u2019ll take it!”', '“Ooh, lovely.”', '“Done.”']);
    if (b.regId) {
      if (!it.real && b.type !== 'fence') bumpReg(s, b.regId, -1, 'Came back furious: the ' + it.name + ' was a fake.');
      else if (it.cursed && b.type !== 'occultist' && b.type !== 'fence') bumpReg(s, b.regId, -1, 'Haunted by the ' + it.name + ' you sold ' + P.REGULARS[b.regId].pron + '.');
      else bumpReg(s, b.regId, 1, 'Loved the ' + it.name + ' you sold ' + P.REGULARS[b.regId].pron + '.');
    }
    if (!it.real && b.type === 'tourist' && rnd(s) < 0.35) s.reviews.push(it.name);
    if (it.cursed && !['occultist', 'fence', 'junk'].includes(b.type) && rnd(s) < 0.4) s.troubles.push(it.name);
    return { outcome: 'sold', msg: c.msg, price, profit: c.profit };
  }
  E.acceptCounterFor = function (s, itemId) {
    const c = s.cur;
    if (!c || c.kind !== 'buyer' || c.done || !c.counter) return null;
    const it = s.inv.find((x) => x.id === itemId) || s.inv.find((x) => x.id === c.offeredId);
    if (!it) return null;
    return finishSell(s, it, c.counter);
  };
  /* v1.6 buyer tells: Size Up costs 1 Focus (free with a ❤️ regular) and shows patience + top prices */
  E.sizeUpCost = (s) => (!(s.used && s.used.sizeup) || (s.cur && s.cur.b && s.cur.b.regId && E.rel(s, s.cur.b.regId) >= 1) ? 0 : 1); // v1.7: first Size up each night is free
  E.sizeUp = function (s) {
    const c = s.cur; if (!c || c.kind !== 'buyer' || c.done) return { ok: false, msg: 'Not now.' };
    if (c.sized) return { ok: false, msg: 'Already sized up.' };
    const cost = E.sizeUpCost(s); if (s.focus < cost) return { ok: false, msg: 'Out of Focus.' };
    s.focus -= cost; c.sized = true; s.used.sizeup = true;
    return { ok: true, msg: cost ? 'You size them up (1⚡).' : 'An old friend: they tell you straight.' };
  };
  E.sizeUpPrice = (s, it) => { const m = E.maxPay(s, s.cur.b, it); return m > 0 ? Math.max(5, Math.round(m / 5) * 5) : 0; };
  E.skipBuyer = function (s) {
    if (!s.cur || s.cur.done) return;
    const b = s.cur.b;
    if (b && s.cur.kind === 'buyer') { // v1.6 recap: did a good buyer walk while you held something they wanted?
      let bestIt = null, bv = 0; for (const it of s.inv) { const m = E.maxPay(s, b, it); if (m - it.paid > bv && !E.sellBlock(s, b, it)) { bv = m - it.paid; bestIt = it; } }
      if (bestIt && bv >= 25) { const miss = { kind: 'walk', name: bestIt.name, who: b.name, diff: Math.round(bv / 5) * 5 }; if (!s.nightStats.missed || (s.nightStats.missed.kind !== 'quest' && miss.diff > s.nightStats.missed.diff)) s.nightStats.missed = miss; }
    }
    s.cur.done = true; s.cur.outcome = 'skipped'; s.cur.msg = 'They shuffle out into the night.';
  };

  /* ---------- midnight ---------- */
  E.beginMidnight = function (s) {
    s.phase = 'midnight'; s.cur = null;
    const lines = [];
    // reviews
    for (const nm of s.reviews || []) {
      s.rep = Math.max(0, s.rep - 1);
      lines.push({ t: 'bad', txt: '⭐ A tourist posted a one-star review: “The ' + nm + ' was a FAKE!” (−1 Reputation)' });
    }
    for (const nm of s.troubles || []) {
      s.rep = Math.max(0, s.rep - 1);
      lines.push({ t: 'bad', txt: '👻 The ' + nm + ' you sold is haunting its new owner. (−1 Reputation)' });
    }
    // curses
    if (!has(s, 'salt')) {
      for (const it of s.inv.slice()) {
        if (!it.cursed) continue;
        if (s.ups && s.ups.saltjar) { s.ups.saltjar = 0; lines.push({ t: 'good', txt: '🧂 Your salt jar swallows the ' + it.name + '\u2019s curse for tonight. (Salt jar used up)' }); continue; }
        const k = 1 + 0.15 * (s.night - 1);
        const eff = pick(s, ['till', 'till', 'vanish', 'mare']);
        if (eff === 'till') {
          const loss = Math.min(s.gold, Math.round(ri(s, 10, 25) * k));
          s.gold -= loss;
          lines.push({ t: 'bad', txt: '💀 The cursed ' + it.name + ' rattles your till. (−' + loss + 'g)' + (loss > E.upgradeCost(s, 'saltjar') ? ' A ' + E.upgradeCost(s, 'saltjar') + 'g Salt Jar would have saved ' + loss + 'g.' : '') });
        } else if (eff === 'vanish') {
          s.inv = s.inv.filter((x) => x !== it);
          lines.push({ t: 'bad', txt: '🌫️ The cursed ' + it.name + ' dissolves into smoke. It\u2019s gone. (A ' + E.upgradeCost(s, 'saltjar') + 'g Salt Jar would have saved it.)' });
        } else {
          s.focusPenalty = Math.min(2, s.focusPenalty + 1);
          lines.push({ t: 'bad', txt: '😱 The cursed ' + it.name + ' fills your sleep with nightmares. (−1 Focus tomorrow; a Salt Jar would have stopped it.)' });
        }
      }
    } else if (s.inv.some((i) => i.cursed)) {
      lines.push({ t: 'good', txt: '🧂 Your salt circle holds. The cursed items stay quiet.' });
    }
    s.mid = { lines, event: null, resolved: false, outcome: null };
    const evChance = isN(s, 'still') ? 0 : hasMod(s, 'restless') ? 1 : s.night === 1 ? 0.35 : 0.6;
    if (rnd(s) < evChance) {
      // v1.7: events come from the district's batches; none repeats within 3 nights (round 7: the tax man came 4 nights of 5)
      const w = E.batchW(s), pool = [];
      s.evLast = s.evLast || {};
      const fresh = (id) => !(s.evLast[id] && s.night - s.evLast[id] < 3);
      for (const b of Object.values(P.BATCHES)) { for (const id of b.coded || []) if (fresh(id)) pool.push([id, w[b.id]]); for (const ev of b.events || []) if (fresh(ev.id)) pool.push([ev.id, w[b.id]]); }
      if (pool.length) { const id = wpick(s, pool); s.evLast[id] = s.night; see(s, 'events', id); s.mid.event = P.EVENTS[id] ? buildDecl(s, id) : buildEvent(s, id); }
    }
    if (!s.mid.event) s.mid.resolved = true;
  };

  /* v1.7 declarative events (content batches). Effects: see applyFx. */
  function interp(str, v) { return String(str || '').replace(/\{(\w+)\}/g, (m, k) => (v[k] != null ? v[k] : m)); }
  function buildDecl(s, id) {
    const S = P.EVENTS[id], k = 1 + 0.2 * (s.night - 1), v = {};
    for (const [n, r] of Object.entries(S.vars || {})) v[n] = r5(rr(s, r[0], r[1]) * k);
    if (v.g != null) v.gg = v.g * 2;
    const ev = { id, decl: true, title: S.title, icon: S.icon, text: interp(S.text, v), vars: v, choices: (S.choices || []).map((c) => ({ id: c.id, label: interp(c.label, v) })) };
    if (S.auto) { const ctx = applyFx(s, S.auto_fx || [], v); ev.auto = true; s.mid.resolved = true; ev.outcome = s.mid.outcome = interp(S.autoText, Object.assign({}, v, ctx, { out: ctx.outIdx != null && S.outs ? interp(S.outs[ctx.outIdx], v) : ctx.out })); }
    return ev;
  }
  function applyFx(s, list, v, ctx) {
    ctx = ctx || {};
    const val = (x) => (typeof x === 'number' ? x : x[0] === '-' ? -(v[x.slice(1)] || 0) : (v[x] || 0));
    for (const f of list) {
      const op = f[0];
      if (op === 'gold') { const g = val(f[1]); s.gold = Math.max(0, s.gold + g); }
      else if (op === 'goldPct') { const g = Math.round(s.gold * f[1]); s.gold = Math.max(0, s.gold + g); ctx.out = ctx.out || (g < 0 ? '(−' + (-g) + 'g)' : '(+' + g + 'g)'); }
      else if (op === 'rep') s.rep = Math.max(0, Math.min(10, s.rep + f[1]));
      else if (op === 'focusTomorrow') { if (f[1] < 0) s.focusPenalty = Math.min(2, s.focusPenalty - f[1]); else s.focusBonus = (s.focusBonus || 0) + f[1]; }
      else if (op === 'shelf') s.extraShelf = (s.extraShelf || 0) + f[1];
      else if (op === 'chance') { const hit = rnd(s) < f[1]; ctx.outIdx = hit ? 0 : 1; applyFx(s, hit ? f[2] : f[3], v, ctx); }
      else if (op === 'revealCurses') { for (const it of s.inv) it.seanced = true; }
      else if (op === 'gainItem') {
        if (s.inv.length >= E.shelfMax(s)) { ctx.item = 'nothing you can keep (your shelves are full)'; continue; }
        const o = Object.assign({}, f[1] || {}); const it = E.genItem(s, s.night, null, o.cat, o);
        if (o.maxBase && it.base > o.maxBase) { const r = o.maxBase / it.base; it.base = r5(it.base * r); it.est = it.est.map((x) => Math.max(5, r5(x * r))); }
        it.paid = 0; s.inv.push(it); E.checkSets(s); see(s, 'items', it.noun); ctx.item = it.icon + ' ' + it.name + (it.wet ? ' (💧 waterlogged)' : '');
      } else if (op === 'loseItem') {
        let pool = s.inv.slice();
        if (f[1] === 'fake') pool = pool.filter((i) => !i.real);
        if (!pool.length) continue;
        const it = f[1] === 'best' ? pool.sort((a, b) => E.worth(b) - E.worth(a))[0] : f[1] === 'cheap' || f[1] === 'fake' ? pool.sort((a, b) => E.worth(a) - E.worth(b))[0] : pick(s, pool);
        s.inv = s.inv.filter((x) => x !== it); ctx.lost = it.name;
      } else if (op === 'dryAll') { const w = s.inv.filter((i) => i.wet); w.forEach((i) => { i.wet = false; }); ctx.out = w.length ? 'You dry out ' + w.length + ' waterlogged item' + (w.length > 1 ? 's' : '') + '. They sell at full price now.' : 'Nothing of yours is waterlogged. A pleasant night, anyway.'; }
      else if (op === 'mirrorItem') {
        const pool = s.inv.filter((i) => i.real && !i.cursed);
        if (!pool.length) { ctx.out = 'The mirror finds nothing worth doubling.'; continue; }
        const it = pick(s, pool); it.base = r5(it.base * 1.4); it.est = it.est.map((x) => r5(x * 1.4)); it.real = false; it.appraised = true; it.tells.push('It looks… a little too good.');
        ctx.out = 'Your ' + it.name + ' gleams. It looks 40% better, and it is now a fake (marked as appraised).';
      }
    }
    return ctx;
  }
  function resolveDecl(s, ev, choice) {
    const S = P.EVENTS[ev.id], C = (S.choices || []).find((c) => c.id === choice) || (S.choices || [])[0];
    const v = ev.vars || {};
    const needG = (C.fx || []).filter((f) => f[0] === 'gold' && typeof f[1] === 'string' && f[1][0] === '-').reduce((a, f) => a + (v[f[1].slice(1)] || 0), 0);
    let out;
    if (needG > s.gold) out = 'You can’t afford it. Nothing happens.';
    else {
      const ctx = applyFx(s, C.fx || [], v);
      out = interp(C.text, Object.assign({}, v, ctx, { out: ctx.outIdx != null && C.outs ? interp(C.outs[ctx.outIdx], v) : ctx.out || '', item: ctx.item || 'nothing', lost: ctx.lost || 'nothing' }));
      if (ctx.lost && ev.id === 'vi_peeler') out = 'He confiscates your ' + ctx.lost + ' (a fake!) as evidence, but thanks you for your honesty. (+1 Reputation)';
    }
    ev.outcome = out; s.mid.resolved = true; s.mid.outcome = out;
  }
  E.applyFx = applyFx;
  function buildEvent(s, id) {
    const k = 1 + 0.2 * (s.night - 1);
    const ev = { id, choices: [] };
    switch (id) {
      case 'burglar':
        ev.title = 'A burglar in the window'; ev.icon = '🦹';
        if (has(s, 'dog')) { ev.text = 'A masked ghost tries the window. Your guard dog chases him off howling. 🐕'; ev.auto = true; break; }
        ev.text = 'A masked figure is jimmying the back window. What do you do?';
        ev.choices = [{ id: 'fight', label: 'Confront him (50%: grab his loot · 50%: he steals your most valuable item)' }, { id: 'cash', label: 'Leave cash out (lose 12% of your gold: ' + Math.round(s.gold * 0.12) + 'g)' }];
        break;
      case 'tax':
        ev.title = 'The Ghost Tax Office'; ev.icon = '🧾';
        ev.text = 'A pale clerk demands tax on tonight\u2019s dealings. “Twelve percent. Or\u2026 creative alternatives.”';
        ev.choices = [{ id: 'pay', label: 'Pay 12% (' + Math.round(s.gold * 0.12) + 'g)' }, { id: 'hide', label: 'Claim you have nothing (50%: free · 50%: 25% penalty, ' + Math.round(s.gold * 0.25) + 'g)' }];
        break;
      case 'lucky':
        ev.title = 'A generous ghost'; ev.icon = '🍀';
        ev.text = 'A ghost you helped years ago slips a purse under the door.'; ev.auto = true; break;
      case 'estate': {
        const it = E.genItem(s, s.night, null);
        const cost = r5((20 + 10 * s.night) * rr(s, 0.95, 1.05));
        ev.title = 'Estate sale crate'; ev.icon = '📦'; ev.item = it; ev.cost = cost;
        ev.text = 'A mover offers a sealed crate from a haunted estate: “' + cost + 'g, no peeking, no refunds.” Crates cost about 10g more each night (contents get a little richer too). What\u2019s inside is a gamble: it could be fake or cursed.';
        ev.choices = [{ id: 'buy', label: 'Buy the crate (' + cost + 'g)' }, { id: 'pass', label: 'Pass' }];
        break;
      }
      case 'critic':
        ev.title = 'The Antiques Critic'; ev.icon = '🖋️';
        ev.text = 'A famous critic is wandering past. A free gift might earn you a glowing write-up. Or she might skewer your shop.';
        ev.choices = [{ id: 'gift', label: 'Gift her your cheapest item (+2 Reputation, you lose the item)' }, { id: 'ignore', label: 'Ignore her (50%: a snide column, −1 Reputation)' }];
        break;
      case 'whisper':
        ev.title = 'The Shop Whispers'; ev.icon = '🗣️';
        ev.text = 'A voice from the shelves: “I\u2019ll give you ' + Math.round(70 * k) + ' gold. In return one of your things becomes\u2026 mine.” (A random item becomes cursed.)';
        ev.gold = Math.round(70 * k);
        ev.choices = [{ id: 'take', label: 'Take the gold (+' + Math.round(70 * k) + 'g, a random item becomes cursed)' }, { id: 'refuse', label: 'Refuse (nothing happens)' }];
        break;
    }
    if (ev.auto) resolveEvent(s, ev, null);
    return ev;
  }
  function resolveEvent(s, ev, choice) {
    const k = 1 + 0.2 * (s.night - 1);
    let out = '';
    switch (ev.id) {
      case 'burglar':
        if (has(s, 'dog')) { out = 'The thief flees. Nothing lost.'; break; }
        if (choice === 'fight') {
          if (rnd(s) < 0.5) { const g = Math.round(ri(s, 15, 35) * k); s.gold += g; out = 'You chase him off and he drops his loot. (+' + g + 'g)'; }
          else if (s.inv.length) {
            const it = s.inv.slice().sort((a, b) => E.worth(b) - E.worth(a))[0];
            s.inv = s.inv.filter((x) => x !== it); out = 'He knocks you down and flees with your ' + it.name + '! (Item lost)';
          } else out = 'He sees your empty shelves and leaves in disgust.';
        } else { const g = Math.min(s.gold, Math.round(s.gold * 0.12)); s.gold -= g; out = 'He takes the cash and tips his hat. (−' + g + 'g)'; }
        break;
      case 'tax':
        if (choice === 'pay') { const g = Math.round(s.gold * 0.12); s.gold -= g; out = 'You pay the clerk. (−' + g + 'g)'; }
        else if (rnd(s) < 0.5) out = 'The clerk squints, shrugs, and floats away. Nothing paid.';
        else { const g = Math.round(s.gold * 0.25); s.gold -= g; out = 'Busted! A 25% penalty. (−' + g + 'g)'; }
        break;
      case 'lucky': { const g = Math.round(ri(s, 25, 55) * k); s.gold += g; out = 'The purse holds ' + g + 'g. (+' + g + 'g)'; break; }
      case 'estate':
        if (choice === 'buy') {
          if (s.inv.length >= E.shelfMax(s)) out = 'Your shelves are full, so he takes the crate away.';
          else if (s.gold < ev.cost) out = 'You can\u2019t afford it. He shrugs and leaves.';
          else {
            s.gold -= ev.cost; ev.item.paid = ev.cost; s.inv.push(ev.item); E.checkSets(s);
            out = 'Inside: a ' + ev.item.icon + ' ' + ev.item.name + '!' + (ev.item.cursed ? ' It\u2026 feels cold.' : '');
          }
        } else out = 'You let the crate go.';
        break;
      case 'critic':
        if (choice === 'gift') {
          if (!s.inv.length) { out = 'You have nothing to give. She sniffs and leaves.'; break; }
          const it = s.inv.slice().sort((a, b) => E.worth(a) - E.worth(b))[0];
          s.inv = s.inv.filter((x) => x !== it); s.rep = Math.min(10, s.rep + 2);
          out = 'She adores the ' + it.name + ' and raves about your shop! (+2 Reputation, item given)';
        } else if (rnd(s) < 0.5) { s.rep = Math.max(0, s.rep - 1); out = 'She writes a snide column about you. (−1 Reputation)'; }
        else out = 'She doesn\u2019t even look up. Nothing happens.';
        break;
      case 'whisper':
        if (choice === 'take') {
          s.gold += ev.gold;
          const cand = s.inv.filter((i) => !i.cursed);
          if (cand.length) { const it = pick(s, cand); it.cursed = true; it.seanced = true; it.chill = true; it.whispered = true; it.tells.push('It wasn\u2019t cold before…'); out = 'Gold clinks onto the counter. Your ' + it.name + ' shivers \u2014 it is now cursed (marked 👻 on your shelf). (+' + ev.gold + 'g)'; }
          else out = 'Gold clinks onto the counter. The shop seems satisfied. (+' + ev.gold + 'g)';
        } else out = 'The whispers fade, sulking.';
        break;
    }
    ev.outcome = out;
    s.mid.resolved = true; s.mid.outcome = out;
  }
  E.resolveEvent = function (s, choice) {
    const ev = s.mid && s.mid.event;
    if (!ev || s.mid.resolved) return;
    if (ev.decl) return resolveDecl(s, ev, choice);
    resolveEvent(s, ev, choice);
  };
  // lucky event auto-resolved at build time needs s.mid to exist: handled since buildEvent runs after s.mid set.

  /* ---------- rent ---------- */
  E.fireValue = (it) => Math.max(5, Math.round(E.worth(it) * 0.4));
  /* ---------- v1.5: pawn advance (a loan against your shelves) ---------- */
  E.loanLimit = (s) => Math.max(0, r5(P.LOAN.share * s.inv.reduce((a, it) => a + (it.est[0] + it.est[1]) / 2, 0)));
  E.loanRepay = (amt) => Math.ceil(amt * (1 + P.LOAN.fee));
  E.canLoan = (s) => !s.loan && s.night <= 5 && ['brief', 'midnight', 'firesale'].includes(s.phase) && E.loanLimit(s) >= 10;
  E.markerAmt = (s) => 20 + 5 * s.night; // v1.6: a once-per-run unsecured marker
  // v1.7 (round 7): 15% interest from night 4 (30% before), repaid in two halves over the next two dawns (one if the second would be night 7)
  E.markerRepay = (s, amt) => Math.ceil(amt * (1 + (s.night >= 4 ? 0.15 : P.LOAN.fee)));
  E.markerParts = (s, total) => (s.night + 2 <= 6 ? [[s.night + 1, Math.ceil(total / 2)], [s.night + 2, total - Math.ceil(total / 2)]] : [[s.night + 1, total]]);
  E.canMarker = (s) => !s.loan && !s.markerUsed && s.night <= 5 && ['brief', 'midnight', 'firesale', 'buy', 'sell'].includes(s.phase);
  E.takeMarker = function (s) {
    if (!E.canMarker(s)) return { ok: false, msg: s.markerUsed ? 'The pawnbroker\u2019s pawnbroker only trusts you once.' : s.loan ? 'Repay your advance first.' : 'Not now.' };
    const amt = E.markerAmt(s), total = E.markerRepay(s, amt), parts = E.markerParts(s, total);
    s.gold += amt; s.markerUsed = true; s.rep = Math.max(0, s.rep - 1); s.loan = { amt, repay: total, dueNight: parts[0][0], marker: true, parts };
    const out = { ok: true, msg: '✍️ You sign a marker for ' + amt + 'g (−1 Reputation). Repay ' + parts.map((p) => p[1] + 'g on night ' + p[0]).join(' and ') + '.' };
    if (s.phase === 'firesale' && s.gold >= s.fire.due) settleRent(s, s.fire.due);
    return out;
  };
  E.takeLoan = function (s, amt) {
    if (!E.canLoan(s)) return { ok: false, msg: s.loan ? 'You already owe the pawn advance.' : s.night > 5 ? 'No advances this close to the Collector.' : 'Not enough stock to borrow against.' };
    amt = Math.max(10, Math.min(E.loanLimit(s), Math.round(amt || E.loanLimit(s))));
    s.gold += amt; s.loan = { amt, repay: E.loanRepay(amt), dueNight: s.night + 1 }; s.loansTaken = (s.loansTaken || 0) + 1;
    if (s.phase === 'firesale' && s.gold >= s.fire.due) settleRent(s, s.fire.due);
    return { ok: true, msg: '🏦 Advance of ' + amt + 'g against your shelves. Repay ' + s.loan.repay + 'g with tomorrow\u2019s rent.' };
  };
  E.taxFor = (s, night) => (E.nmod(s, night) === 'tax' && night === s.night && s.nightStats ? Math.round(0.1 * (s.nightStats.earned || 0)) : 0);
  E.loanDue = (s, night) => (!s.loan ? 0 : s.loan.parts ? s.loan.parts.filter((p) => p[0] === night).reduce((a, p) => a + p[1], 0) : s.loan.dueNight === night ? s.loan.repay : 0);
  E.dueFor = (s, night) => E.rentFor(s, night) + E.loanDue(s, night) + E.taxFor(s, night);
  E.payRent = function (s) {
    if (s.hold) E.forfeitHold(s);
    if (s.night >= E.maxNights && !(s.boss && s.boss.done)) return E.beginBoss(s);
    const due = E.dueFor(s, s.night);
    if (s.gold < due && (s.inv.length || E.canMarker(s))) {
      const pot = s.inv.reduce((a, it) => a + E.fireValue(it), 0);
      const credit = (E.canMarker(s) ? E.markerAmt(s) : 0) + (E.canLoan(s) || (!s.loan && s.night <= 5 && E.loanLimit(s) >= 10) ? E.loanLimit(s) : 0);
      if (s.gold + pot + credit >= due) { s.phase = 'firesale'; s.fire = { due }; return { firesale: true }; }
      for (const it of s.inv.slice()) fireOne(s, it);
    }
    return settleRent(s, due);
  };
  function fireOne(s, it) {
    const v = E.fireValue(it);
    s.gold += v; s.inv = s.inv.filter((x) => x !== it);
    s.fireLog.push({ name: it.name, icon: it.icon, v });
  }
  E.giveUp = function (s) { if (s.phase !== 'firesale') return null; return settleRent(s, s.fire.due); }; // v1.6: out of stock and credit
  E.fireSell = function (s, id) {
    if (s.phase !== 'firesale') return null;
    const it = s.inv.find((x) => x.id === id); if (!it) return null;
    fireOne(s, it);
    if (s.gold >= s.fire.due) return settleRent(s, s.fire.due);
    return { ok: true };
  };
  E.autoFire = function (s) { // bots / fallback: dump most valuable first (the v1.1 behaviour)
    while (s.phase === 'firesale') { const it = s.inv.slice().sort((a, b) => E.worth(b) - E.worth(a))[0]; if (!it) { E.giveUp(s); break; } E.fireSell(s, it.id); }
  };
  function settleRent(s, due) {
    const fire = s.fireLog.slice(); s.fireLog = [];
    const info = { due, fire, fireTotal: fire.reduce((a, f) => a + f.v, 0), paid: 0, ok: true, lostHold: s.lostHold || null }; s.lostHold = null;
    info.tax = E.taxFor(s, s.night) || 0;
    if (s.loan && s.loan.parts) { const d = E.loanDue(s, s.night); if (d) { info.loan = d; info.marker = !!s.loan.marker; s.loan.parts = s.loan.parts.filter((p) => p[0] !== s.night); s.loan.repay = s.loan.parts.reduce((a, p) => a + p[1], 0); if (s.loan.parts.length) s.loan.dueNight = s.loan.parts[0][0]; else s.loan = null; } }
    else if (s.loan && s.loan.dueNight === s.night) { info.loan = s.loan.repay; s.loan = null; }
    if (s.gold >= due) { s.gold -= due; info.paid = due; } else { info.ok = false; }
    s.rentInfo = info; s.phase = 'rent'; s.fire = null;
    if (info.ok) {
      s.nightsDone = s.night;
      s.history.push({ night: s.night, gold: s.gold });
      if (s.night >= E.maxNights) finish(s, true);
    } else finish(s, false);
    return info;
  }

  /* ---------- night 7 boss: the Collector (v1.4: rising price, demands, twists, variants) ---------- */
  E.collectorFor = (s) => P.COLLECTORS[Math.min(s.asc || 0, P.COLLECTORS.length - 1)];
  E.bossVariant = (s) => P.COLLECTORS.find((v) => v.id === (s.boss && s.boss.variant)) || E.collectorFor(s);
  E.bossWealth = (s) => s.gold + s.inv.reduce((a, it) => a + (it.real ? E.worth(it) : 0), 0);
  function bossTakes(s, V, owned, it) {
    if (V.goldOnly) return false;
    if (owned.includes(it.cat)) return false;
    if (V.cursedOnly && !it.cursed) return false;
    return true;
  }
  E.bossTakes = (s, it) => bossTakes(s, E.bossVariant(s), (s.boss && s.boss.owned) || s.bossOwned || [], it);
  E.beginBoss = function (s) {
    const V = E.collectorFor(s);
    const rent = E.rentFor(s, E.maxNights);
    const base = Math.round(rent * 1.15);
    const D = Math.round(base + (E.WEALTH_K || 0.3) * Math.max(0, E.bossWealth(s) - base)); // the Debt grows with your wealth
    const regs = s.regs || {};
    const friends = Object.keys(regs).filter((k) => regs[k].rel >= 2 && regs[k].met > 0);
    const foes = Object.keys(regs).filter((k) => regs[k].rel <= -2 && regs[k].met > 0);
    const f = 1 - 0.03 * Math.min(3, friends.length) + 0.03 * Math.min(3, foes.length) - (s.rep - 5) * 0.015;
    const soulless = hasMod(s, 'soulless');
    const min = Math.max(10, Math.round(D * rr(s, 0.86, 0.94) * f * (soulless ? 1.05 : 1)));
    const claimed = Math.round(D * 1.25 * (soulless ? 1.1 : 1));
    if (!s.bossOwned) { const cs = Object.keys(P.CATS); const a = pick(s, cs); s.bossOwned = [a, pick(s, cs.filter((x) => x !== a))]; }
    const owned = s.bossOwned.slice();
    // his special demand: a piece from a regular who trusts you, else your finest piece he would take
    const takeable = s.inv.filter((it) => it.real && bossTakes(s, V, owned, it));
    const trusted = takeable.filter((it) => it.fromReg && E.rel(s, it.fromReg) >= 2);
    const pool = trusted.length ? trusted : takeable;
    const demand = pool.length ? pool.slice().sort((x, y) => y.base - x.base)[0] : null;
    s.boss = { D, rent, min, claimed, ask: claimed, patience: V.patience, max: V.patience, round: 0, done: false, friends, foes, grade: null, owned,
      creep: Math.max(3, Math.round(D * V.creep)), variant: V.id, history: [claimed], countered: false, twist: null, coin: false,
      demandId: demand ? demand.id : null, demandName: demand ? demand.name : null, demandIcon: demand ? demand.icon : null,
      demandWhy: demand ? (trusted.length ? 'a piece from ' + P.REGULARS[demand.fromReg].name + ', who trusts you' : 'the finest piece on your shelves') : null,
      msg: '“The Debt, shopkeeper. ' + claimed + 'g. Not a coin less.”' + (demand ? ' His eyes settle on your ' + demand.name + '.' : '') };
    s.phase = 'boss';
    return { boss: true };
  };
  E.bossValue = function (s, it) {
    const B = s.boss, V = E.bossVariant(s);
    if (!it.real) return 0;
    if (!bossTakes(s, V, (B && B.owned) || [], it)) return 0;
    let v = it.cursed ? Math.round(it.base * (V.cursedOnly ? 2 : 1.5)) : Math.round(E.worth(it) * 1.2);
    if (B && B.demandId === it.id) v = Math.max(v * 2, Math.round(B.D * 0.25));
    return v;
  };
  function bossDeal(s, gold, items, how) {
    const B = s.boss;
    s.gold -= gold;
    s.inv = s.inv.filter((x) => !items.includes(x));
    const total = gold + items.reduce((a, it) => a + E.bossValue(s, it), 0);
    B.done = true; B.paid = total; B.gold = gold; B.items = items.map((it) => it.icon + ' ' + it.name); B.how = how;
    B.saved = Math.max(0, B.claimed - total);
    if (how === 'coin') B.saved = Math.round(B.saved / 2); // luck counts half
    s.rentInfo = { due: B.D, fire: s.fireLog.splice(0), fireTotal: 0, paid: total, ok: true, boss: true, gold, items: B.items, how, saved: B.saved, claimed: B.claimed, rent: B.rent || B.D };
    s.phase = 'rent';
    s.nightsDone = s.night; s.history.push({ night: s.night, gold: s.gold });
    if (how === 'haggle' && total <= B.claimed * 0.7) s.bossBonus = true;
    finish(s, true);
    return { outcome: 'deal', total };
  }
  function bossItems(s, ids) { return (ids || []).map((id) => s.inv.find((x) => x.id === id)).filter(Boolean); }
  function bossTwist(s) {
    const B = s.boss;
    if (B.twist || B.done || B.patience > Math.floor(B.max / 2)) return null;
    const cut = Math.round(B.D * 0.1);
    let msg;
    if (B.friends.length) {
      const who = P.REGULARS[B.friends[0]].name;
      B.min = Math.max(10, B.min - cut); B.ask = Math.max(B.min + B.creep, B.ask - cut);
      msg = '🕯️ The door bangs open: ' + who + ' storms in and vouches for you. The Collector grudgingly knocks ' + cut + 'g off. “Fine. ' + B.ask + 'g.”';
    } else if (B.foes.length) {
      const who = P.REGULARS[B.foes[0]].name;
      B.min += cut; B.ask = Math.min(B.claimed, B.ask + cut);
      msg = '💀 ' + who + ' slips in and whispers in his ear. His price jumps by ' + cut + 'g: “' + B.ask + 'g.”';
    } else msg = '🕯️ The candles gutter. He flips a black coin across his knuckles.';
    B.coin = true;
    msg += ' “Or\u2026 double or nothing, shopkeeper? Heads, I take half. Tails, I take far more.”';
    B.twist = msg;
    return msg;
  }
  E.bossOffer = function (s, gold, ids) {
    const B = s.boss; if (!B || B.done || s.phase !== 'boss') return null;
    const V = E.bossVariant(s);
    gold = Math.max(0, Math.round(gold || 0));
    if (gold > s.gold) return { outcome: 'invalid', msg: 'You don\u2019t have that much gold.' };
    const items = bossItems(s, ids);
    if (!gold && !items.length) return { outcome: 'invalid', msg: 'Put some gold or items on the table.' };
    if (V.goldOnly && items.length) { B.grade = 'cold'; B.msg = '“Gold. Only gold. I audit, I do not collect.” Take your trinkets back.'; return { outcome: 'owned', msg: B.msg }; }
    const owned = items.find((it) => B.owned.includes(it.cat));
    if (owned) {
      B.grade = 'cold';
      B.msg = '“' + P.CATS[owned.cat].label + '? I already own the finest ' + P.CATS[owned.cat].label.toLowerCase() + ' in the afterlife. Take that ' + owned.name + ' off my table.”';
      return { outcome: 'owned', msg: B.msg };
    }
    if (V.cursedOnly) { const plain = items.find((it) => !it.cursed && it.real); if (plain) { B.grade = 'cold'; B.msg = '“Clean? How dull. The Widow only takes what is cursed. Remove the ' + plain.name + '.”'; return { outcome: 'owned', msg: B.msg }; } }
    const fake = items.find((it) => !it.real);
    if (fake) {
      B.patience -= 1; B.grade = 'cold';
      if (B.patience <= 0) return E.bossWalk(s);
      B.msg = '“A FORGERY? You offer ME a forged ' + fake.name + '?” The candles gutter.';
      const tw = bossTwist(s);
      return { outcome: 'caught', msg: B.msg };
    }
    const total = gold + items.reduce((a, it) => a + E.bossValue(s, it), 0);
    B.round += 1;
    const hasDemand = B.demandId && s.inv.some((x) => x.id === B.demandId);
    const missing = V.demandRequired && hasDemand && !items.some((x) => x.id === B.demandId);
    if (!missing) {
      if (total >= B.ask) return bossDeal(s, gold, items, 'haggle');
      if (B.round >= 2 && total >= B.min) return bossDeal(s, gold, items, 'haggle');
    }
    const ratio = total / B.min;
    let grade;
    if (missing) { B.patience -= 1; grade = 'cold'; }
    else if (ratio >= 1) grade = 'warm'; // only on round 1: he never takes the first offer
    else if (ratio >= 0.9) { B.patience -= 1; grade = 'warm'; }
    else if (ratio >= 0.75) { B.patience -= 1; grade = 'tepid'; }
    else { B.patience -= ratio < 0.5 ? 2 : 1; grade = 'cold'; }
    if (B.patience <= 0) return E.bossWalk(s);
    B.min += B.creep; // the floor rises every round...
    const margin = Math.round(B.D * (grade === 'warm' ? 0.04 : grade === 'tepid' ? 0.1 : 0.16));
    const counter = Math.min(B.claimed, B.min + margin);
    B.ask = B.countered ? Math.min(B.claimed, Math.max(B.ask + B.creep, counter)) : counter; // ...and once he has named a price, so does his ask
    B.countered = true; B.grade = grade; B.history.push(B.ask);
    if (missing) B.msg = '“Where is my ' + B.demandName + '? No ' + B.demandName + ', no deal.” Now: ' + B.ask + 'g, and the ' + B.demandName + '.';
    else if (ratio >= 1) B.msg = 'He taps the table, unimpressed. “Nobody pays the Collector on the first try. ' + B.ask + 'g, and the hour grows late.”';
    else if (grade === 'warm') B.msg = 'So close. “' + B.ask + 'g. Each hour you waste costs you more.”';
    else if (grade === 'tepid') B.msg = 'Getting warmer. “' + B.ask + 'g. My price only rises from here.”';
    else B.msg = ratio < 0.5 ? 'Insulting. “You mock the Collector? ' + B.ask + 'g.” The temperature drops.' : 'Not even close. “' + B.ask + 'g. Your soul is worth more than that offer.”';
    const tw = bossTwist(s);
    return { outcome: grade === 'warm' ? 'close' : grade === 'tepid' ? 'tepid' : 'insult', msg: B.msg, twist: tw };
  };
  E.bossAccept = function (s, ids) {
    const B = s.boss; if (!B || B.done) return null;
    const V = E.bossVariant(s);
    const all = bossItems(s, ids);
    if (all.some((it) => !it.real) || (V.goldOnly && all.length) || all.some((it) => !bossTakes(s, V, B.owned, it))) return E.bossOffer(s, 0, ids);
    const missing = V.demandRequired && B.demandId && s.inv.some((x) => x.id === B.demandId) && !all.some((x) => x.id === B.demandId);
    if (missing) return { outcome: 'invalid', msg: 'He wants the ' + B.demandName + ' on the table first.' };
    const itemVal = all.reduce((a, it) => a + E.bossValue(s, it), 0);
    const need = Math.max(0, B.ask - itemVal);
    if (s.gold < need) return { outcome: 'invalid', msg: 'You need ' + need + 'g in gold (plus the items on the table) to accept.' };
    return bossDeal(s, need, all, 'haggle');
  };
  E.bossCoin = function (s) {
    const B = s.boss; if (!B || B.done || !B.coin) return null;
    B.coin = false;
    if (rnd(s) < 0.5) {
      const due = Math.round(B.min * 0.5);
      if (s.gold < due) for (const it of s.inv.slice().sort((a, b) => E.worth(a) - E.worth(b))) { if (s.gold >= due) break; fireOne(s, it); }
      if (s.gold >= due) { B.coinWon = true; return bossDeal(s, due, [], 'coin'); }
    }
    B.coinLost = true;
    return E.bossWalk(s, Math.round(B.claimed * 1.2));
  };
  E.bossSoul = function (s) {
    const B = s.boss; if (!B || B.done || hasMod(s, 'soulless')) return null;
    s.soulSold = true; B.done = true; B.how = 'soul';
    s.rentInfo = { due: B.D, fire: s.fireLog.splice(0), fireTotal: 0, paid: 0, ok: true, boss: true, how: 'soul', items: [] };
    s.phase = 'rent';
    finish(s, false);
    return { outcome: 'deal', soul: true };
  };
  E.bossWalk = function (s, override) {
    const B = s.boss; B.walked = true; B.done = true;
    const due = override || B.claimed;
    if (s.gold < due) for (const it of s.inv.slice().sort((a, b) => E.worth(b) - E.worth(a))) { if (s.gold >= due) break; fireOne(s, it); }
    const fire = s.fireLog.splice(0);
    const ok = s.gold >= due;
    if (ok) s.gold -= due;
    s.rentInfo = { due, fire, fireTotal: fire.reduce((a, f) => a + f.v, 0), paid: ok ? due : 0, ok, boss: true, walked: true, coinLost: !!B.coinLost };
    s.phase = 'rent';
    if (ok) { s.nightsDone = s.night; s.history.push({ night: s.night, gold: s.gold }); }
    finish(s, ok);
    return { outcome: 'walk', ok };
  };

  E.afterRent = function (s) {
    if (s.phase === 'over' || s.phase === 'win') return;
    const owned = new Set(s.perks);
    const avail = s.pool.filter((p) => !owned.has(p));
    const choices = [];
    const a = avail.slice();
    while (choices.length < 3 && a.length) choices.push(a.splice(Math.floor(rnd(s) * a.length), 1)[0]);
    s.perkChoices = choices; s.phase = 'perk';
  };
  E.pickPerk = function (s, id) {
    if (s.phase !== 'perk') return;
    if (id) {
      s.perks.push(id);
      if (id === 'banner') s.rep = Math.min(10, s.rep + 2);
    }
    E.startNight(s);
  };
  E.modInk = (s) => (s.mods || []).reduce((a, m) => a + (P.MODS[m] ? P.MODS[m].ink : 0), 0);
  function finish(s, win) {
    s.phase = win ? 'win' : 'over';
    const invWorth = s.inv.reduce((a, i) => a + E.worth(i), 0);
    const nMods = (s.mods || []).length;
    let score = Math.max(0, s.gold + Math.round(invWorth * 0.5) + s.rep * 10 + (win ? 100 : 0) + s.nightsDone * 10);
    const saved = s.boss && s.boss.saved ? s.boss.saved : 0;
    score = Math.round((score + saved) * (1 + 0.1 * nMods));
    let ink = s.nightsDone * 3 + Math.floor(Math.max(0, s.totalProfit) / 50) + (win ? 20 : 0) + s.asc * 5 + (s.bossBonus ? 5 : 0) + (s.questInk || 0) + (s.setInk || 0) + (s.boss && s.boss.claimed ? Math.round(15 * saved / s.boss.claimed) : 0);
    ink = Math.round(ink * (1 + E.modInk(s)));
    if (s.practice) ink = 0;
    if (has(s, 'inkwell')) ink = Math.round(ink * 1.3);
    const fscore = s.soulSold ? Math.round(score / 2) : score;
    let epitaph = null;
    if (!win) {
      const ri = s.rentInfo || {}, short = ri.due ? ri.due - s.gold : 0;
      const curse = s.mid && s.mid.lines && s.mid.lines.find((l) => l.t === 'bad' && /cursed/.test(l.txt));
      const cm = curse && curse.txt.match(/The cursed (.+?) (rattles|dissolves|fills)/);
      if (s.soulSold) epitaph = 'Sold their soul for a clean ledger';
      else if (s.night >= 7) epitaph = 'Collected by the Collector';
      else if (cm) epitaph = 'Haunted by a cursed ' + cm[1];
      else if (short > 0 && short <= 10) epitaph = 'Evicted over ' + short + ' measly gold';
      else if (ri.loan) epitaph = 'Owed the pawnbroker\u2019s pawnbroker';
      else if (s.night <= 2) epitaph = 'Spent it all on the first ghost they met';
      else epitaph = 'The rent ghost always collects';
    }
    s.result = { practice: !!s.practice, district: s.district || 'oldtown', win, diedNight: win ? null : s.night, epitaph, bestFlip: s.bestFlip || null, friends: Object.values(s.regs || {}).filter((r) => r.rel >= 2).length, bossPaid: s.boss && s.boss.paid != null ? s.boss.paid : (s.boss && s.boss.walked && s.rentInfo ? s.rentInfo.paid : null), score: fscore, ink, nights: s.nightsDone, profit: s.totalProfit, gold: s.gold, rep: s.rep, soul: !!s.soulSold, bossBonus: !!s.bossBonus, walked: !!(s.boss && s.boss.walked), mods: (s.mods || []).slice(), quests: s.questsDone || 0, saved, weekly: s.weekly || null, coin: !!(s.boss && (s.boss.coinWon || s.boss.coinLost)) };
  }
  /* v1.4: weekly seeded challenge (same character, modifiers and ghosts for everyone, all ISO week) */
  E.isoWeek = function (date) {
    const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    const day = d.getUTCDay() || 7; d.setUTCDate(d.getUTCDate() + 4 - day);
    const y = d.getUTCFullYear(), w = Math.ceil(((d - Date.UTC(y, 0, 1)) / 864e5 + 1) / 7);
    return y + '-W' + String(w).padStart(2, '0');
  };
  E.weeklySpec = function (week) {
    let h = 2166136261; for (const ch of 'weekly-' + week) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
    const chars = ['quill', 'gus', 'odile', 'dottie'], pool = ['fog', 'cramped', 'stingy', 'restless'];
    const a = h % 4, b = (a + 1 + ((h >>> 3) % 3)) % 4;
    const ds = Object.keys(P.DISTRICTS);
    return { week, seed: 'weekly-' + week, char: chars[(h >>> 7) % 4], mods: [pool[a], pool[b]], district: ds[(h >>> 11) % ds.length] };
  };

  /* v1.7 (round 7): rehearse the Collector. Starts at night-7 dawn with typical stock and gold (sim medians for
     a run that reaches night 7 at that Haunting level). Gives no Ink and doesn't count in stats. */
  E.PRACTICE = { gold: [165, 140, 130, 120, 110, 110], items: 4 }; // sim medians when the Collector arrives (H0 163g, H1 119g…), plus a human-sized shelf
  E.newPractice = function (opts) {
    const s = E.newRun(Object.assign({}, opts, { practice: true }));
    const asc = s.asc || 0;
    s.night = 6; s.nightsDone = 6; E.startNight(s);
    s.gold = r5(E.PRACTICE.gold[Math.min(asc, 5)] * rr(s, 0.9, 1.1));
    s.inv = [];
    for (let i = 0; i < E.PRACTICE.items; i++) {
      const it = E.genItem(s, ri(s, 4, 7), pick(s, ['honest', 'honest', 'desperate', 'greedy', 'mystic', 'con']));
      it.paid = r5(it.base * rr(s, 0.5, 0.8)); if (rnd(s) < 0.6) { it.appraised = true; it.seanced = true; }
      s.inv.push(it);
    }
    s.history = [1, 2, 3, 4, 5, 6].map((n) => ({ night: n, gold: 0 }));
    s.phase = 'midnight'; s.mid = { lines: [], event: null, resolved: true, outcome: null }; s.quests = [];
    E.payRent(s); // night 7 dawn: the Collector arrives
    return s;
  };

  /* v1.3 achievements: L = lifetime counters from the save */
  E.achChecks = {
    night3: (s) => s.nightsDone >= 3,
    debt: (s) => !!(s.result && s.result.win),
    haggler: (s) => !!s.bossBonus,
    friend: (s) => Object.values(s.regs || {}).some((r) => r.rel >= 3),
    errands: (s, L) => (L.questsDone || 0) >= 3,
    spotter: (s, L) => (L.fakesFound || 0) >= 10,
    bigsale: (s) => s.bestSale >= 120,
    renovate: (s) => (s.upsBought || 0) >= 3,
    credit: (s) => !!s.collectedHold,
    modded: (s) => !!(s.result && s.result.win && (s.mods || []).length),
    haunted: (s) => !!(s.result && s.result.win && s.asc >= 2),
    estate: (s) => Object.keys(s.setsDone || {}).length > 0,
    weekly: (s) => !!(s.weekly && s.result),
    soul: (s) => !!s.soulSold
  };
  E.newAchievements = function (s, L, have) {
    return Object.keys(E.achChecks).filter((id) => !(have && have[id]) && E.achChecks[id](s, L || {}));
  };
})();
