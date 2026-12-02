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
  E.shelfMax = (s) => 6 + (has(s, 'shelf') ? 2 : 0);
  E.worth = (it) => (it.real ? it.base : Math.max(5, Math.round(it.base * 0.15)));
  E.rentFor = function (s, night) {
    let r = P.RENT[night - 1] * (1 + 0.12 * s.asc) * (s.char.rentMult || 1);
    if (has(s, 'cashbox')) r *= 0.9;
    if (night === 1 && s.metaRent) r = 0;
    return Math.round(r);
  };
  E.maxNights = 7;

  /* ---------- regulars & codex helpers ---------- */
  E.rel = (s, id) => (id && s.regs && s.regs[id] ? s.regs[id].rel : 0);
  function bumpReg(s, id, delta, mem) {
    if (!id) return;
    s.regs = s.regs || {};
    const r = s.regs[id] || (s.regs[id] = { rel: 0, mem: '', met: 0 });
    r.rel = Math.max(-3, Math.min(3, r.rel + delta));
    if (mem) r.mem = mem;
  }
  E.bumpReg = bumpReg;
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
      v: 1, seedStr, daily: !!opts.daily, asc: opts.asc || 0, charId: opts.char || 'quill',
      char: { rentMult: char.rentMult, occ: char.occ || 1, patBuyer: char.patBuyer || 0 },
      rng: E.hashSeed(seedStr), night: 0, phase: 'brief',
      gold: char.gold + (meta.gold1 ? 25 : 0) + (meta.gold2 ? 25 : 0),
      startGold: 0,
      rep: Math.min(10, 5 + (meta.rep ? 1 : 0)),
      focusBase: char.focus + (meta.focus ? 1 : 0), focus: 0, focusPenalty: 0,
      perks: char.perks.slice(), pool: [], inv: [], sellers: [], buyers: [], sIdx: 0, bIdx: 0,
      cur: null, nightStats: null, totalProfit: 0, nightsDone: 0, itemSeq: 0, used: {}, mid: null, rentInfo: null,
      perkChoices: null, metaRent: !!meta.rent, result: null, history: [], sold: 0, bought: 0, bestSale: 0,
      regs: JSON.parse(JSON.stringify(opts.regs || {})), codex: JSON.parse(JSON.stringify(opts.codex || {})), fireLog: [], boss: null
    };
    s.startGold = s.gold;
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
  E.genItem = function (s, night, sellerType, forceCat) {
    const catId = forceCat || pick(s, Object.keys(P.CATS));
    const cat = P.CATS[catId];
    const noun = pick(s, cat.items);
    const cond = wpick(s, P.COND.map((c) => [c, c.w]));
    const scale = 1 + 0.09 * (night - 1);
    const base = r5(rr(s, cat.range[0], cat.range[1]) * cond.mult * scale);
    const sp = sellerType ? P.SELLERS[sellerType] : { fake: 0.1, curse: 0.12 };
    const fakeBoost = Math.min(0.1, (night - 1) * 0.015);
    let cursed = rnd(s) < sp.curse + (night - 1) * 0.01;
    let real = !(!cursed && rnd(s) < sp.fake + fakeBoost);
    const tells = [];
    if (!real) { if (rnd(s) < 0.6) tells.push(pick(s, P.FAKE_TELLS)); }
    else if (!cursed && rnd(s) < 0.12) tells.push(pick(s, P.FAKE_TELLS)); // false alarm
    if (cursed) { if (rnd(s) < 0.65) tells.push(pick(s, P.CURSE_TELLS)); }
    else if (rnd(s) < 0.1) tells.push(pick(s, P.CURSE_TELLS)); // false alarm
    if (!tells.length && rnd(s) < 0.5) tells.push(pick(s, P.REAL_TELLS));
    const chill = sellerType === 'mystic' || tells.some((x) => P.CURSE_TELLS.includes(x));
    const centre = base * rr(s, 0.85, 1.15), half = centre * 0.3;
    return {
      id: ++s.itemSeq, cat: catId, icon: noun[1], name: pick(s, P.ADJ) + ' ' + noun[0],
      from: pick(s, P.OWNERS), cond: cond.id, condLabel: cond.label, base, real, cursed,
      tells, chill, est: [r5(centre - half), r5(centre + half)], appraised: false, seanced: false, paid: 0
    };
  };

  /* ---------- night setup ---------- */
  E.startNight = function (s) {
    s.night += 1;
    s.focus = Math.max(1, s.focusBase + (has(s, 'tea') ? 1 : 0) - s.focusPenalty - (s.asc >= 3 ? 1 : 0));
    s.focusPenalty = 0;
    s.used = {};
    s.nightStats = { bought: 0, sold: 0, spent: 0, earned: 0, profit: 0, goldStart: s.gold };
    s.mid = null; s.rentInfo = null; s.perkChoices = null; s.cur = null;
    const night = s.night;
    const nS = 4 + (has(s, 'stool') ? 1 : 0) - (s.rep <= 2 ? 1 : 0);
    const nB = 3 + (has(s, 'window') ? 1 : 0) + (s.rep >= 8 ? 1 : 0);
    s.sellers = []; s.buyers = [];
    const sw = [['honest', 3], ['con', 2], ['desperate', 2], ['greedy', 2], ['mystic', night >= 2 ? 2 : 0.8]];
    const regMax = night >= 4 ? 2 : 1;
    let regS = 0;
    const usedReg = {};
    for (let i = 0; i < nS; i++) {
      let regId = null;
      if (regS < regMax && rnd(s) < 0.33) {
        const pool = Object.keys(P.REGULARS).filter((k) => P.REGULARS[k].kind === 'seller' && !usedReg[k]);
        if (pool.length) { regId = pick(s, pool); usedReg[regId] = 1; regS++; }
      }
      const R = regId ? P.REGULARS[regId] : null;
      const type = R ? R.type : wpick(s, sw), def = P.SELLERS[type];
      const item = E.genItem(s, night, type);
      const rel = E.rel(s, regId);
      let favour = null;
      if (R && rel >= 2) {
        if (!item.real) { item.real = true; item.tells = item.tells.filter((x) => !P.FAKE_TELLS.includes(x)); }
        if (item.cond === 'poor' || item.cond === 'fair') { item.base = r5(item.base * 1.2); item.est = item.est.map((v) => r5(v * 1.2)); }
        favour = R.name + ' saved a good one for you.';
      } else if (R && rel <= -2 && item.real && !item.cursed && rnd(s) < 0.5) {
        item.real = false; favour = null;
      }
      const ask = r5(item.base * rr(s, def.ask[0], def.ask[1]));
      const reserve = Math.max(5, Math.round(ask * rr(s, def.reserve[0], def.reserve[1]) * (1 + 0.05 * s.asc) * (1 - 0.06 * rel)));
      s.sellers.push({
        id: i, type, regId, favour, name: R ? R.name : pick(s, def.names), avatar: R ? R.avatar : pick(s, def.avatar), demeanor: pick(s, def.demeanor), line: pick(s, def.line),
        item, ask, reserve, patience: Math.max(1, def.patience + (has(s, 'smooth') ? 1 : 0) + (rel >= 2 ? 1 : 0) - (rel <= -2 ? 1 : 0)), read: false,
        readRange: [reserve, reserve]
      });
    }
    const cats = s.sellers.map((x) => x.item.cat);
    const bw = [['collector', 3], ['tourist', 3], ['fence', 1.4], ['occultist', night >= 2 ? 1.6 : 0], ['noble', night >= 3 ? 1.2 : 0]];
    let regB = 0;
    for (let i = 0; i < nB; i++) {
      let regId = null;
      if (regB < regMax && rnd(s) < 0.33) {
        const pool = Object.keys(P.REGULARS).filter((k) => P.REGULARS[k].kind === 'buyer' && !usedReg[k] && bw.find((w) => w[0] === P.REGULARS[k].type)[1] > 0);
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
      const mult = mult0 * (1 + 0.05 * rel);
      s.buyers.push({
        id: i, type, regId, name: R ? R.name : pick(s, def.names), want, mult, patience: Math.max(1, def.patience + (s.char.patBuyer || 0) + (rel >= 2 ? 1 : 0) - (rel <= -2 ? 1 : 0)),
        dress: tier < 0.33 ? 'shabby' : tier < 0.66 ? 'smart' : 'lavish'
      });
    }
    s.phase = 'brief';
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
  E.toolCost = function (s, tool) {
    const freeKey = { appraise: 'loupe', seance: 'candle', read: 'spectacles' }[tool];
    if (has(s, freeKey) && !s.used[tool]) return 0;
    return 1;
  };
  E.useTool = function (s, tool) {
    const c = s.cur;
    if (!c || c.kind !== 'seller' || c.done) return { ok: false, msg: 'Not now.' };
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
      const m = Math.max(1, Math.round(sel.reserve * 0.05));
      c.ask = Math.min(c.ask, sel.reserve + Math.min(Math.max(m, Math.round((c.ask - sel.reserve) * 0.15)), Math.max(m, Math.round(sel.reserve * 0.1))));
      c.grade = 'warm';
      c.msg = 'So close! “I could do ' + c.ask + 'g.”';
      return { outcome: 'close', msg: c.msg, grade: 'warm' };
    }
    if (ratio >= 0.75) {
      c.patience -= 1;
      if (c.patience <= 0) return sellerLeaves(s, 'Getting warmer, but they\u2019ve run out of patience. “Goodbye.”');
      c.ask = Math.min(c.ask, sel.reserve + Math.round((c.ask - sel.reserve) * 0.5));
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
    s.gold -= price; it.paid = price; s.inv.push(it);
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
    s.cur.done = true; s.cur.outcome = 'left'; s.cur.msg = msg;
    return { outcome: 'leave', msg };
  }
  E.dismissSeller = function (s) {
    if (!s.cur || s.cur.done) return;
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
        v = it.base * f * b.mult * m; break;
      }
      case 'occultist':
        if (!it.cursed) return 0;
        v = it.base * b.mult * (s.char.occ || 1); break;
      case 'fence':
        v = E.worth(it) * b.mult * (it.cursed ? 0.75 : 1); break;
      case 'noble':
        if (it.cat !== b.want || !it.real || (it.cond !== 'good' && it.cond !== 'mint')) return 0;
        v = it.base * b.mult; break;
    }
    return Math.max(0, Math.round(v * bonus));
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
    c.done = true; c.outcome = 'sold'; c.price = price; c.profit = price - it.paid; c.item = it;
    c.msg = pick(s, ['“Sold! Pleasure.”', '“I\u2019ll take it!”', '“Ooh, lovely.”', '“Done.”']);
    if (b.regId) {
      if (!it.real && b.type !== 'fence') bumpReg(s, b.regId, -1, 'Came back furious: the ' + it.name + ' was a fake.');
      else if (it.cursed && b.type !== 'occultist' && b.type !== 'fence') bumpReg(s, b.regId, -1, 'Haunted by the ' + it.name + ' you sold ' + P.REGULARS[b.regId].pron + '.');
      else bumpReg(s, b.regId, 1, 'Loved the ' + it.name + ' you sold ' + P.REGULARS[b.regId].pron + '.');
    }
    if (!it.real && b.type === 'tourist' && rnd(s) < 0.35) s.reviews.push(it.name);
    if (it.cursed && b.type !== 'occultist' && b.type !== 'fence' && rnd(s) < 0.4) s.troubles.push(it.name);
    return { outcome: 'sold', msg: c.msg, price, profit: c.profit };
  }
  E.acceptCounterFor = function (s, itemId) {
    const c = s.cur;
    if (!c || c.kind !== 'buyer' || c.done || !c.counter) return null;
    const it = s.inv.find((x) => x.id === itemId) || s.inv.find((x) => x.id === c.offeredId);
    if (!it) return null;
    return finishSell(s, it, c.counter);
  };
  E.skipBuyer = function (s) {
    if (!s.cur || s.cur.done) return;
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
        const k = 1 + 0.15 * (s.night - 1);
        const eff = pick(s, ['till', 'till', 'vanish', 'mare']);
        if (eff === 'till') {
          const loss = Math.min(s.gold, Math.round(ri(s, 10, 25) * k));
          s.gold -= loss;
          lines.push({ t: 'bad', txt: '💀 The cursed ' + it.name + ' rattles your till. (−' + loss + 'g)' });
        } else if (eff === 'vanish') {
          s.inv = s.inv.filter((x) => x !== it);
          lines.push({ t: 'bad', txt: '🌫️ The cursed ' + it.name + ' dissolves into smoke. It\u2019s gone.' });
        } else {
          s.focusPenalty = Math.min(2, s.focusPenalty + 1);
          lines.push({ t: 'bad', txt: '😱 The cursed ' + it.name + ' fills your sleep with nightmares. (−1 Focus tomorrow)' });
        }
      }
    } else if (s.inv.some((i) => i.cursed)) {
      lines.push({ t: 'good', txt: '🧂 Your salt circle holds. The cursed items stay quiet.' });
    }
    s.mid = { lines, event: null, resolved: false, outcome: null };
    const evChance = s.night === 1 ? 0.35 : 0.6;
    if (rnd(s) < evChance) {
      const id = pick(s, ['burglar', 'tax', 'lucky', 'estate', 'critic', 'whisper']);
      s.mid.event = buildEvent(s, id);
    }
    if (!s.mid.event) s.mid.resolved = true;
  };

  function buildEvent(s, id) {
    const k = 1 + 0.2 * (s.night - 1);
    const ev = { id, choices: [] };
    switch (id) {
      case 'burglar':
        ev.title = 'A burglar in the window'; ev.icon = '🦹';
        if (has(s, 'dog')) { ev.text = 'A masked ghost tries the window. Your guard dog chases him off howling. 🐕'; ev.auto = true; break; }
        ev.text = 'A masked figure is jimmying the back window. What do you do?';
        ev.choices = [{ id: 'fight', label: 'Confront him (risky)' }, { id: 'cash', label: 'Leave a little cash out to appease him' }];
        break;
      case 'tax':
        ev.title = 'The Ghost Tax Office'; ev.icon = '🧾';
        ev.text = 'A pale clerk demands tax on tonight\u2019s dealings. “Twelve percent. Or\u2026 creative alternatives.”';
        ev.choices = [{ id: 'pay', label: 'Pay 12% of your gold' }, { id: 'hide', label: 'Claim you have nothing (coin flip)' }];
        break;
      case 'lucky':
        ev.title = 'A generous ghost'; ev.icon = '🍀';
        ev.text = 'A ghost you helped years ago slips a purse under the door.'; ev.auto = true; break;
      case 'estate': {
        const it = E.genItem(s, s.night, null);
        const cost = r5(it.base * rr(s, 0.35, 0.55));
        ev.title = 'Estate sale crate'; ev.icon = '📦'; ev.item = it; ev.cost = cost;
        ev.text = 'A mover offers a sealed crate from a haunted estate: “' + cost + 'g, no peeking, no refunds.” Estate prices climb each night — this is a Night ' + s.night + ' lot.';
        ev.choices = [{ id: 'buy', label: 'Buy the crate (' + cost + 'g)' }, { id: 'pass', label: 'Pass' }];
        break;
      }
      case 'critic':
        ev.title = 'The Antiques Critic'; ev.icon = '🖋️';
        ev.text = 'A famous critic is wandering past. A free gift might earn you a glowing write-up. Or she might skewer your shop.';
        ev.choices = [{ id: 'gift', label: 'Gift her your cheapest item' }, { id: 'ignore', label: 'Ignore her' }];
        break;
      case 'whisper':
        ev.title = 'The Shop Whispers'; ev.icon = '🗣️';
        ev.text = 'A voice from the shelves: “I\u2019ll give you ' + Math.round(70 * k) + ' gold. In return one of your things becomes\u2026 mine.” (A random item becomes cursed.)';
        ev.gold = Math.round(70 * k);
        ev.choices = [{ id: 'take', label: 'Take the gold' }, { id: 'refuse', label: 'Refuse' }];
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
            s.gold -= ev.cost; ev.item.paid = ev.cost; s.inv.push(ev.item);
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
    resolveEvent(s, ev, choice);
  };
  // lucky event auto-resolved at build time needs s.mid to exist: handled since buildEvent runs after s.mid set.

  /* ---------- rent ---------- */
  E.fireValue = (it) => Math.max(5, Math.round(E.worth(it) * 0.4));
  E.payRent = function (s) {
    if (s.night >= E.maxNights && !(s.boss && s.boss.done)) return E.beginBoss(s);
    const due = E.rentFor(s, s.night);
    if (s.gold < due && s.inv.length) {
      const pot = s.inv.reduce((a, it) => a + E.fireValue(it), 0);
      if (s.gold + pot >= due) { s.phase = 'firesale'; s.fire = { due }; return { firesale: true }; }
      for (const it of s.inv.slice()) fireOne(s, it);
    }
    return settleRent(s, due);
  };
  function fireOne(s, it) {
    const v = E.fireValue(it);
    s.gold += v; s.inv = s.inv.filter((x) => x !== it);
    s.fireLog.push({ name: it.name, icon: it.icon, v });
  }
  E.fireSell = function (s, id) {
    if (s.phase !== 'firesale') return null;
    const it = s.inv.find((x) => x.id === id); if (!it) return null;
    fireOne(s, it);
    if (s.gold >= s.fire.due) return settleRent(s, s.fire.due);
    return { ok: true };
  };
  E.autoFire = function (s) { // bots / fallback: dump most valuable first (the v1.1 behaviour)
    while (s.phase === 'firesale') { const it = s.inv.slice().sort((a, b) => E.worth(b) - E.worth(a))[0]; if (!it) break; E.fireSell(s, it.id); }
  };
  function settleRent(s, due) {
    const fire = s.fireLog.slice(); s.fireLog = [];
    const info = { due, fire, fireTotal: fire.reduce((a, f) => a + f.v, 0), paid: 0, ok: true };
    if (s.gold >= due) { s.gold -= due; info.paid = due; } else { info.ok = false; }
    s.rentInfo = info; s.phase = 'rent'; s.fire = null;
    if (info.ok) {
      s.nightsDone = s.night;
      s.history.push({ night: s.night, gold: s.gold });
      if (s.night >= E.maxNights) finish(s, true);
    } else finish(s, false);
    return info;
  }

  /* ---------- night 7 boss: the Collector ---------- */
  E.beginBoss = function (s) {
    const D = E.rentFor(s, E.maxNights);
    const regs = s.regs || {};
    const friends = Object.keys(regs).filter((k) => regs[k].rel >= 2 && regs[k].met > 0);
    const foes = Object.keys(regs).filter((k) => regs[k].rel <= -2 && regs[k].met > 0);
    const f = 1 - 0.03 * Math.min(3, friends.length) + 0.03 * Math.min(3, foes.length) - (s.rep - 5) * 0.015;
    const min = Math.max(10, Math.round(D * rr(s, 0.88, 0.98) * f));
    const claimed = Math.round(D * 1.3);
    s.boss = { D, min, claimed, ask: claimed, patience: 4, max: 4, done: false, friends, foes, grade: null,
      msg: '“The Debt, shopkeeper. ' + claimed + 'g. Not a coin less.” His smile says otherwise.' };
    s.phase = 'boss';
    return { boss: true };
  };
  E.bossValue = function (s, it) {
    if (!it.real) return 0;
    if (it.cursed) return Math.round(it.base * 1.5);
    return Math.round(E.worth(it) * 1.2);
  };
  function bossDeal(s, gold, items, how) {
    const B = s.boss;
    s.gold -= gold;
    s.inv = s.inv.filter((x) => !items.includes(x));
    const total = gold + items.reduce((a, it) => a + E.bossValue(s, it), 0);
    B.done = true; B.paid = total; B.gold = gold; B.items = items.map((it) => it.icon + ' ' + it.name); B.how = how;
    s.rentInfo = { due: B.D, fire: s.fireLog.splice(0), fireTotal: 0, paid: total, ok: true, boss: true, gold, items: B.items, how };
    s.phase = 'rent';
    s.nightsDone = s.night; s.history.push({ night: s.night, gold: s.gold });
    if (how === 'haggle' && total <= B.D * 0.85) s.bossBonus = true;
    finish(s, true);
    return { outcome: 'deal', total };
  }
  E.bossOffer = function (s, gold, ids) {
    const B = s.boss; if (!B || B.done || s.phase !== 'boss') return null;
    gold = Math.max(0, Math.round(gold || 0));
    if (gold > s.gold) return { outcome: 'invalid', msg: 'You don\u2019t have that much gold.' };
    const items = (ids || []).map((id) => s.inv.find((x) => x.id === id)).filter(Boolean);
    if (!gold && !items.length) return { outcome: 'invalid', msg: 'Put some gold or items on the table.' };
    const fake = items.find((it) => !it.real);
    if (fake) {
      B.patience -= 1; B.grade = 'cold';
      if (B.patience <= 0) return E.bossWalk(s);
      B.msg = '“A FORGERY? You offer ME a forged ' + fake.name + '?” The candles gutter.';
      return { outcome: 'caught', msg: B.msg };
    }
    const total = gold + items.reduce((a, it) => a + E.bossValue(s, it), 0);
    if (total >= B.min || total >= B.ask) return bossDeal(s, gold, items, 'haggle');
    const ratio = total / B.min;
    B.patience -= ratio < 0.5 ? 2 : 1;
    if (B.patience <= 0) return E.bossWalk(s);
    if (ratio >= 0.9) {
      B.ask = Math.min(B.ask, B.min + Math.max(2, Math.round((B.ask - B.min) * 0.3)));
      B.grade = 'warm'; B.msg = 'So close. “Very well\u2026 ' + B.ask + 'g, and the Debt is settled.”';
      return { outcome: 'close', msg: B.msg };
    }
    if (ratio >= 0.75) {
      B.ask = Math.min(B.ask, B.min + Math.round((B.ask - B.min) * 0.65));
      B.grade = 'tepid'; B.msg = 'Getting warmer. “' + B.ask + 'g. My patience is not eternal.”';
      return { outcome: 'tepid', msg: B.msg };
    }
    B.grade = 'cold'; B.msg = ratio < 0.5 ? 'Insulting. “You mock the Collector?” The temperature drops.' : 'Not even close. “Your soul is worth more than that offer.”';
    return { outcome: 'insult', msg: B.msg };
  };
  E.bossAccept = function (s) {
    const B = s.boss; if (!B || B.done) return null;
    if (s.gold < B.ask) return { outcome: 'invalid', msg: 'You need ' + B.ask + 'g in gold to accept. Put items on the table instead.' };
    return bossDeal(s, B.ask, [], 'haggle');
  };
  E.bossSoul = function (s) {
    const B = s.boss; if (!B || B.done) return null;
    s.soulSold = true;
    return bossDeal(s, 0, [], 'soul');
  };
  E.bossWalk = function (s) {
    const B = s.boss; B.walked = true; B.done = true;
    const due = B.claimed;
    if (s.gold < due) for (const it of s.inv.slice().sort((a, b) => E.worth(b) - E.worth(a))) { if (s.gold >= due) break; fireOne(s, it); }
    const fire = s.fireLog.splice(0);
    const ok = s.gold >= due;
    if (ok) s.gold -= due;
    s.rentInfo = { due, fire, fireTotal: fire.reduce((a, f) => a + f.v, 0), paid: ok ? due : 0, ok, boss: true, walked: true };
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
  function finish(s, win) {
    s.phase = win ? 'win' : 'over';
    const invWorth = s.inv.reduce((a, i) => a + E.worth(i), 0);
    const score = Math.max(0, s.gold + Math.round(invWorth * 0.5) + s.rep * 10 + (win ? 100 : 0) + s.nightsDone * 10);
    let ink = s.nightsDone * 3 + Math.floor(Math.max(0, s.totalProfit) / 50) + (win ? 20 : 0) + s.asc * 5 + (s.bossBonus ? 5 : 0);
    if (has(s, 'inkwell')) ink = Math.round(ink * 1.3);
    const fscore = s.soulSold ? Math.round(score / 2) : score;
    s.result = { win, score: fscore, ink, nights: s.nightsDone, profit: s.totalProfit, gold: s.gold, rep: s.rep, soul: !!s.soulSold, bossBonus: !!s.bossBonus, walked: !!(s.boss && s.boss.walked) };
  }
})();
