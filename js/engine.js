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
      perkChoices: null, metaRent: !!meta.rent, result: null, history: [], sold: 0, bought: 0, bestSale: 0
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
    const centre = base * rr(s, 0.85, 1.15), half = centre * 0.3;
    return {
      id: ++s.itemSeq, cat: catId, icon: noun[1], name: pick(s, P.ADJ) + ' ' + noun[0],
      from: pick(s, P.OWNERS), cond: cond.id, condLabel: cond.label, base, real, cursed,
      tells, est: [r5(centre - half), r5(centre + half)], appraised: false, seanced: false, paid: 0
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
    for (let i = 0; i < nS; i++) {
      const type = wpick(s, sw), def = P.SELLERS[type];
      const item = E.genItem(s, night, type);
      const ask = r5(item.base * rr(s, def.ask[0], def.ask[1]));
      const reserve = Math.max(5, Math.round(ask * rr(s, def.reserve[0], def.reserve[1]) * (1 + 0.05 * s.asc)));
      s.sellers.push({
        id: i, type, name: pick(s, def.names), avatar: pick(s, def.avatar), demeanor: pick(s, def.demeanor), line: pick(s, def.line),
        item, ask, reserve, patience: def.patience + (has(s, 'smooth') ? 1 : 0), read: false,
        readRange: [reserve, reserve]
      });
    }
    const cats = s.sellers.map((x) => x.item.cat);
    const bw = [['collector', 3], ['tourist', 3], ['fence', 1.4], ['occultist', night >= 2 ? 1.6 : 0], ['noble', night >= 3 ? 1.2 : 0]];
    for (let i = 0; i < nB; i++) {
      const type = wpick(s, bw), def = P.BUYERS[type];
      let want = null;
      const align = night === 1 ? 0.9 : 0.6;
      if (type === 'collector' || type === 'noble') want = rnd(s) < align ? pick(s, cats) : pick(s, Object.keys(P.CATS));
      else if (type === 'tourist') want = rnd(s) < 0.5 ? (rnd(s) < align ? pick(s, cats) : pick(s, Object.keys(P.CATS))) : null;
      const mult = rr(s, def.mult[0], def.mult[1]);
      const tier = (mult - def.mult[0]) / (def.mult[1] - def.mult[0]);
      s.buyers.push({
        id: i, type, name: pick(s, def.names), want, mult, patience: def.patience + (s.char.patBuyer || 0),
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
    if (tool === 'appraise') it.appraised = true;
    if (tool === 'seance') it.seanced = true;
    if (tool === 'read') { c.sel.read = true; c.sel.readRange = [c.sel.reserve, c.sel.reserve]; }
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
    if (ratio >= 0.85) {
      c.patience -= 1;
      if (c.patience <= 0) return sellerLeaves(s, 'So close… but they have no patience left. “I\u2019ll find another shop.”');
      c.ask = Math.max(sel.reserve, Math.round((c.ask + sel.reserve) / 2));
      c.grade = 'warm';
      c.msg = 'So close! “I could do ' + c.ask + 'g.”';
      return { outcome: 'close', msg: c.msg, grade: 'warm' };
    }
    if (ratio >= 0.7) {
      c.patience -= 1;
      if (c.patience <= 0) return sellerLeaves(s, 'Getting warmer, but they\u2019ve run out of patience. “Goodbye.”');
      c.grade = 'tepid';
      c.msg = 'Getting warmer. “You\u2019ll have to come up from there.”';
      return { outcome: 'tepid', msg: c.msg, grade: 'tepid' };
    }
    c.patience -= 2;
    if (c.patience <= 0) return sellerLeaves(s, 'Not even close. “How DARE you! I\u2019m leaving.”');
    c.grade = 'cold';
    c.msg = 'Not even close. “That\u2019s insulting.” They glare at you.';
    return { outcome: 'insult', msg: c.msg, grade: 'cold' };
  };
  function finishBuy(s, price, msg) {
    const c = s.cur, it = c.sel.item;
    if (price > s.gold) return { outcome: 'broke', msg: 'You can\u2019t afford that.' };
    s.gold -= price; it.paid = price; s.inv.push(it);
    s.nightStats.bought++; s.nightStats.spent += price; s.bought++;
    c.done = true; c.outcome = 'bought'; c.price = price; c.msg = msg;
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
          if (cand.length) { const it = pick(s, cand); it.cursed = true; it.tells.push('It wasn\u2019t cold before…'); out = 'Gold clinks onto the counter. Something on the shelf shivers. (+' + ev.gold + 'g, a random item is now cursed)'; }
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
  E.payRent = function (s) {
    const due = E.rentFor(s, s.night);
    const info = { due, fire: [], fireTotal: 0, paid: 0, ok: true };
    if (s.gold < due && s.inv.length) {
      // fire sale: most valuable first
      const items = s.inv.slice().sort((a, b) => E.worth(b) - E.worth(a));
      for (const it of items) {
        if (s.gold >= due) break;
        const v = Math.max(5, Math.round(E.worth(it) * 0.4));
        s.gold += v; s.inv = s.inv.filter((x) => x !== it);
        info.fire.push({ name: it.name, icon: it.icon, v }); info.fireTotal += v;
      }
    }
    if (s.gold >= due) { s.gold -= due; info.paid = due; } else { info.ok = false; }
    s.rentInfo = info; s.phase = 'rent';
    if (info.ok) {
      s.nightsDone = s.night;
      s.history.push({ night: s.night, gold: s.gold });
      if (s.night >= E.maxNights) finish(s, true);
    } else finish(s, false);
    return info;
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
    let ink = s.nightsDone * 3 + Math.floor(Math.max(0, s.totalProfit) / 50) + (win ? 20 : 0) + s.asc * 5;
    if (has(s, 'inkwell')) ink = Math.round(ink * 1.3);
    s.result = { win, score, ink, nights: s.nightsDone, profit: s.totalProfit, gold: s.gold, rep: s.rep };
  }
})();
