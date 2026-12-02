/* Midnight Pawn — UI layer */
(function () {
  const P = globalThis.PAWN, E = P.E, A = P.audio;
  const $app = document.getElementById('app');
  const SAVE_KEY = 'midnightpawn.save.v1', RUN_KEY = 'midnightpawn.run.v1';

  /* ---------- persistence ---------- */
  const defaults = () => ({ ink: 0, meta: {}, chars: { quill: true }, runs: 0, wins: 0, best: 0, bestNights: 0, totalProfit: 0, maxAsc: 0, daily: {}, muted: false, seenHow: false, news: '', regulars: {}, codex: {}, codexRewards: {} });
  function loadSave() {
    try { return Object.assign(defaults(), JSON.parse(localStorage.getItem(SAVE_KEY) || '{}')); } catch (e) { return defaults(); }
  }
  let save = loadSave();
  function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {} }
  function persistRun() { try { if (G) localStorage.setItem(RUN_KEY, JSON.stringify(G)); else localStorage.removeItem(RUN_KEY); } catch (e) {} }
  function loadRun() { try { const r = JSON.parse(localStorage.getItem(RUN_KEY) || 'null'); return r && r.v === 1 ? r : null; } catch (e) { return null; } }
  A.muted = !!save.muted;

  /* ---------- state ---------- */
  let G = loadRun();
  if (G) { G.fireLog = G.fireLog || []; G.regs = G.regs || JSON.parse(JSON.stringify(save.regulars || {})); G.codex = G.codex || JSON.parse(JSON.stringify(save.codex || {})); }
  if (G && (G.phase === 'over' || G.phase === 'win') && G.settled) { G = null; persistRun(); }
  const ui = { screen: 'title', table: [], modal: null, price: 0, sel: null, rentShown: false, fx: '', setup: { char: 'quill', asc: 0, seed: '' }, lastGold: null, lastSig: '' };
  if (G) { ui.rentShown = !!G.rentInfo && ['rent', 'over', 'win'].includes(G.phase); }

  /* ---------- helpers ---------- */
  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const g = (n) => '<span class="gold">' + Math.round(n) + 'g</span>';
  const cat = (id) => P.CATS[id];
  const catTag = (id) => '<span class="tag">' + cat(id).icon + ' ' + cat(id).label + '</span>';
  const pips = (n, max, cls) => '<span class="pips ' + (cls || '') + '">' + Array.from({ length: max }, (_, i) => '<i class="' + (i < n ? 'on' : '') + '"></i>').join('') + '</span>';
  function toast(t) { const d = document.createElement('div'); d.className = 'toast'; d.textContent = t; document.getElementById('toasts').appendChild(d); setTimeout(() => d.remove(), 2600); }
  function sfx(n) { A.play(n); }
  function today() { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  const r5 = (n) => Math.max(5, Math.round(n / 5) * 5);

  /* ---------- rendering ---------- */
  function render() {
    let html = '';
    if (ui.screen === 'title') html = titleScreen();
    else if (ui.screen === 'setup') html = setupScreen();
    else if (ui.screen === 'back') html = backScreen();
    else if (ui.screen === 'codex') html = codexScreen();
    else if (ui.screen === 'game' && G) html = gameScreen();
    if (ui.modal) html += modal();
    $app.innerHTML = html;
    const haggling = ui.screen === 'game' && G && (G.phase === 'buy' || G.phase === 'sell') && G.cur && !['over','win'].includes(G.phase);
    $app.classList.toggle('has-haggle', !!haggling);
    $app.classList.toggle('has-tools', !!(haggling && G.phase === 'buy' && G.cur && !G.cur.done));
    padForBar();
    // gold float
    if (G && ui.screen === 'game') {
      if (ui.lastGold !== null && ui.lastGold !== G.gold) {
        const el = document.getElementById('goldchip');
        if (el) { const d = G.gold - ui.lastGold, f = document.createElement('span'); f.className = 'float ' + (d > 0 ? 'green' : 'red'); f.textContent = (d > 0 ? '+' : '') + d; el.appendChild(f); }
      }
      ui.lastGold = G.gold;
    }
    syncPrice();
    const stage = document.querySelector('.stage');
    if (stage && ui.fx) { stage.classList.add(ui.fx); ui.fx = ''; }
    const sig = ui.screen + (G ? G.phase + G.night + G.sIdx + G.bIdx : '');
    if (sig !== ui.lastSig) { ui.lastSig = sig; window.scrollTo({ top: 0 }); const fi = document.querySelector('.stage') || $app.firstElementChild; if (fi) fi.classList.add('fade-in');
      if (G && G.phase === 'midnight' && G.mid && G.mid.lines && G.mid.lines.some((l) => l.t === 'bad' && /cursed|haunt|nightmare|till|dissolves/i.test(l.txt))) curseShake();
    }
  }

  function titleScreen() {
    const run = G && G.phase !== 'over' && G.phase !== 'win' ? G : null;
    return `<div class="title">
      <div class="moon">🌙</div>
      <div class="logo"><small>A HAGGLING ROGUELITE</small>MIDNIGHT<br>PAWN</div>
      <p class="tagline">You run the only pawn shop in the afterlife. Buy from shady ghosts, spot the fakes, dodge the curses, sell at midnight &mdash; and pay the rent for seven nights. Or join the customers.</p>
      <div class="menu">
        ${run ? `<button class="btn primary big" data-act="continue">▶ Continue: ${esc(P.CHARS[run.charId] ? P.CHARS[run.charId].name : 'Ms. Quill')}, Night ${run.night}${run.phase === 'boss' ? ' (the Collector)' : ''}</button>` : ''}
        <button class="btn ${run ? '' : 'primary big'}" data-act="setup">🕯️ New Run</button>
        <button class="btn teal" data-act="daily">📅 Daily Haunt${save.daily[today()] != null ? ' · best ' + save.daily[today()] : ''}</button>
        <button class="btn" data-act="codex">📖 Ghost Bestiary <span class="tag">${codexProgress()}</span></button>
        <button class="btn" data-act="back">🗝️ The Back Room <span class="tag gold">${save.ink} ✒️ Ink</span></button>
        <div class="row" style="justify-content:center"><button class="btn sm ghost" data-act="how">How to play</button><button class="btn sm ghost" data-act="news">What&rsquo;s new${save.news !== (P.VERSION || '1.1') ? ' <span class="news-dot">NEW</span>' : ''}</button><button class="btn sm ghost" data-act="stats">Stats</button><button class="btn sm ghost" data-act="mute">${A.muted ? '🔇 Sound off' : '🔊 Sound on'}</button></div>
      </div>
      <div class="stats-line"><span>Runs: ${save.runs}</span><span>Wins: ${save.wins}</span><span>Best score: ${save.best}</span></div>
      <div class="ver">v${P.VERSION || '1.1'}</div>
    </div>`;
  }

  function setupScreen() {
    const s = ui.setup;
    const chars = Object.entries(P.CHARS).map(([id, c]) => {
      const un = save.chars[id];
      return `<button class="perk char ${s.char === id ? 'sel' : ''} ${un ? '' : 'locked'}" data-act="pickchar" data-id="${id}">
        <span class="ico">${c.avatar}</span><b>${c.name}</b><span class="dim">${c.blurb}</span>
        ${un ? '' : `<span class="tag gold">🔒 Unlock in the Back Room · ${c.cost} Ink</span>`}</button>`;
    }).join('');
    return `<div class="col" style="padding-top:10px">
      <div class="row"><button class="btn sm" data-act="title">← Back</button><h2>Choose your shopkeeper</h2></div>
      <div class="cards">${chars}</div>
      ${save.maxAsc > 0 ? `<div class="panel row"><b>Haunting level</b><button class="btn sm" data-act="asc" data-d="-1">−</button><b class="gold">${s.asc}</b><button class="btn sm" data-act="asc" data-d="1">+</button><span class="dim">Rent +${s.asc * 12}%, sellers +${s.asc * 5}% stingier${s.asc >= 3 ? ', −1 Focus' : ''} (win to unlock higher levels)</span></div>` : ''}
      <div class="panel row"><label for="seed" class="dim">Custom seed (optional, same seed = same ghosts)</label><input id="seed" class="seedin" value="${esc(s.seed)}" placeholder="random" maxlength="24" style="background:#0006;color:var(--txt);border:1px solid var(--line);border-radius:10px;padding:8px 10px;font:inherit"></div>
      <button class="btn primary big" data-act="start" ${save.chars[s.char] ? '' : 'disabled'}>Open the shop 🕯️</button>
    </div>`;
  }

  function backScreen() {
    const items = P.META.map((m) => {
      const owned = save.meta[m.id], locked = m.req && !save.meta[m.req];
      return `<div class="panel row" style="opacity:${locked ? .5 : 1}"><span style="font-size:2rem">${m.icon}</span><div style="flex:1;min-width:180px"><b>${m.name}</b><div class="dim">${m.desc}</div></div>
        ${owned ? '<span class="tag good">Owned</span>' : `<button class="btn sm primary" data-act="buymeta" data-id="${m.id}" ${locked || save.ink < m.cost ? 'disabled' : ''}>${m.cost} ✒️</button>`}</div>`;
    }).join('');
    const chars = Object.entries(P.CHARS).filter(([id, c]) => c.cost).map(([id, c]) =>
      `<div class="panel row"><span style="font-size:2rem">${c.avatar}</span><div style="flex:1;min-width:180px"><b>${c.name}</b><div class="dim">${c.blurb}</div></div>
      ${save.chars[id] ? '<span class="tag good">Hired</span>' : `<button class="btn sm primary" data-act="buychar" data-id="${id}" ${save.ink < c.cost ? 'disabled' : ''}>${c.cost} ✒️</button>`}</div>`).join('');
    return `<div class="col" style="padding-top:10px">
      <div class="row"><button class="btn sm" data-act="title">← Back</button><h2>The Back Room</h2><span class="spacer"></span><span class="tag gold" style="font-size:1rem">${save.ink} ✒️ Soul Ink</span></div>
      <p class="dim" style="margin:0">Every run earns Soul Ink &mdash; even the ones that end badly. Spend it on permanent upgrades.</p>
      <h3>Upgrades</h3>${items}<h3>Shopkeepers</h3>${chars}</div>`;
  }

  function modal() {
    if (!ui.modal) return '';
    const shell = (inner) => `<div class="modal-bg"><div class="panel modal" data-modal-panel="1">${inner}</div></div>`;
    if (ui.modal === 'how') return shell(`
      <h2>How to play</h2>
      <p><b>Survive 7 nights.</b> At dawn the rent is due. Can&rsquo;t pay (even after a fire sale)? You&rsquo;re out.</p>
      <ul>
        <li><b>Dusk &mdash; buy.</b> Ghosts bring you items. Haggle: offer less than their ask. You&rsquo;ll hear how close you were (Not even close / Getting warmer / So close). Watch the patience meter &mdash; when it hits zero, they leave.</li>
        <li><b>Check the goods.</b> Each night you have a few ⚡ Focus. <b>Appraise</b> 🔍 reveals fakes and the true value. <b>Séance</b> 🕯️ reveals curses. <b>Read Them</b> 👁️ shows the exact lowest price a seller will take. Free clues (the italic notes) can lie.</li>
        <li><b>Midnight &mdash; sell.</b> The night&rsquo;s buyers are previewed before you open. Collectors and Nobles want <i>only</i> their category. Tourists who &ldquo;prefer&rdquo; a category pay more for it, but will still buy other things. Pick an item and name a price. Slightly too high and they counter-offer.</li>
        <li><b>Fakes</b> are nearly worthless &mdash; but Tourists can&rsquo;t tell. Collectors and Nobles can (and will hurt your Reputation).</li>
        <li><b>Curses</b> haunt your till and nightmares while unsold. Occultists pay a fortune for them. A faint cold breath on an item is a hint that a Séance might be wise &mdash; it can also be a false chill.</li>
        <li><b>After each night</b> pick a perk. Between runs, spend Soul Ink in the Back Room.</li>
        <li><b>Regulars.</b> Some ghosts (Widow Marrow, Slick Eddie, Prof. Pemberton&hellip;) come back, across nights <i>and</i> runs. ❤️ treat them fairly and they save better items, lower prices and give you more patience. 💀 lowball them or sell them fakes and they charge more, lose patience, or try to pass you a fake.</li>
        <li><b>Ghost Bestiary.</b> Every <b>Read Them</b> teaches you a seller&rsquo;s tell (their mannerism). Once learned, that tell names the seller type for free, with fake and cold-breath rates tracked over all your runs. Completing a type pays Soul Ink.</li>
        <li><b>Night 7: the Collector.</b> Instead of rent, you haggle with the Collector over the Debt. He lies about his minimum, takes items at his own appraisal (fakes enrage him, curses delight him), and remembers your regulars. If his patience runs out he takes the full claimed Debt.</li>
        <li><b>Haunting levels.</b> Win a run to unlock higher difficulty on the New Run screen. Each level raises rent and makes sellers stingier; from level 3 you also get &minus;1 Focus.</li>
      </ul>
      <button class="btn primary" data-act="closemodal">Got it</button>`);
    if (ui.modal === 'news') return shell(`
      <h2>What&rsquo;s new in v${P.VERSION}</h2>
      <h3>New</h3>
      <ul>
        <li><b>Regulars with memory.</b> Eight ghosts recur across nights and runs, with ❤️/💀 standing and a one-line memory (&ldquo;Remembers you lowballed her&rdquo;). Friends bring better items and prices; enemies charge more or slip you fakes.</li>
        <li><b>Ghost Bestiary.</b> Learn each seller type&rsquo;s tell through Read Them, track fake and cold-breath reliability over runs, earn Soul Ink for completing entries. From the title or pause menu.</li>
        <li><b>Night-7 boss: the Collector.</b> Haggle over the Debt with gold <i>and</i> items. He lies about his minimum, your regulars vouch for (or against) you, and you can always&hellip; offer your soul.</li>
      </ul>
      <h3>Fixed</h3>
      <ul>
        <li>Seller counters now land just above their real minimum and keep dropping each round, so accepting a counter is a fair deal.</li>
        <li>Warmth is graded by distance to the real minimum, the same for every seller: 90%+ So close, 75%+ Getting warmer, below that Not even close; only offers under half are an insult (−2 patience).</li>
        <li>Fences have 2 patience and a lower starting price.</li>
        <li>Fire sale: you choose what to dump.</li>
        <li>Shop Whispers marks the item it cursed. Shelf badges no longer cover names. Bottom bar no longer covers the shelf.</li>
        <li>Continue shows your shopkeeper and night.</li>
      </ul>
      <button class="btn primary" data-act="closemodal">Nice</button>`);
    if (ui.modal === 'stats') return shell(`
      <h2>Stats</h2><div class="sum"><div><b>${save.runs}</b><span>Runs</span></div><div><b>${save.wins}</b><span>Wins</span></div><div><b>${save.best}</b><span>Best score</span></div><div><b>${save.bestNights}</b><span>Most nights</span></div><div><b>${save.totalProfit}g</b><span>Lifetime profit</span></div><div><b>${save.ink}</b><span>Ink</span></div></div>
      <p><button class="btn" data-act="reset">Reset all progress</button> <button class="btn primary" data-act="closemodal">Close</button></p>`);
    if (ui.modal === 'menu') return `<div class="modal-bg"><div class="panel modal col" data-modal-panel="1">
      <h2>Paused</h2><button class="btn primary" data-act="closemodal">Resume</button><button class="btn" data-act="how">How to play</button><button class="btn" data-act="news">What&rsquo;s new</button><button class="btn" data-act="codex">📖 Ghost Bestiary</button><button class="btn" data-act="mute">${A.muted ? '🔇 Sound off' : '🔊 Sound on'}</button><button class="btn" data-act="title">Save &amp; quit to title</button><button class="btn danger" data-act="abandon">Abandon run</button></div></div>`;
    return '';
  }

  /* ---- game ---- */
  function hud() {
    const s = G, due = E.rentFor(s, Math.min(s.night + (s.phase === 'perk' ? 1 : 0), 7));
    const nights = Array.from({ length: 7 }, (_, i) => '<i class="' + (i + 1 < s.night ? 'done' : i + 1 === s.night ? 'now' : '') + '"></i>').join('');
    return `<div class="hud">
      <div class="chip"><div class="nights" title="Night ${s.night} of 7">${nights}</div></div>
      <div class="chip" id="goldchip">🪙 ${s.gold}g</div>
      <div class="chip" title="Reputation: affects customers and prices">⭐ ${s.rep}<small>/10</small></div>
      <div class="chip" title="Focus: spent on Appraise, Séance, Read Them">⚡ ${pips(s.focus, Math.max(s.focus, s.focusBase + (E.has(s, 'tea') ? 1 : 0) - (s.asc >= 3 ? 1 : 0)))} </div>
      <div class="chip" title="Rent due at dawn">🏚️ ${due}g<small> due</small></div>
      <button class="btn sm menu-btn" data-act="menu" aria-label="Menu">☰</button></div>`;
  }

  function shelf() {
    const s = G, max = E.shelfMax(s), selling = s.phase === 'sell' && s.cur && !s.cur.done;
    const slots = s.inv.map((it) => {
      const mk = [];
      if (it.appraised) mk.push(it.real ? '<span class="tag good">✅ real</span>' : '<span class="tag bad">❌ fake</span>');
      if (it.seanced) mk.push(it.cursed ? '<span class="tag cursed">👻 cursed' + (it.whispered ? ' (whispers)' : '') + '</span>' : '<span class="tag good">✨ clean</span>');
      else if (it.chill) mk.push('<span class="tag">💨 chill</span>');
      const body = `<span class="ico">${it.icon}</span><span class="slot-body"><div class="nm">${esc(it.name)}</div><div class="sub">${cat(it.cat).icon} ${it.condLabel} · paid ${it.paid}g</div><div class="sub">~${it.est[0]}–${it.est[1]}g${it.appraised ? ' · worth ' + E.worth(it) + 'g' : ''}</div>${mk.length ? '<div class="mks">' + mk.join('') + '</div>' : ''}</span>`;
      if (s.phase === 'firesale') return `<button class="slot ${it.whispered ? 'whispered' : ''}" data-act="fire" data-id="${it.id}">${body}<span class="firev">Dump for ${E.fireValue(it)}g</span></button>`;
      if (s.phase === 'boss' && !s.boss.done) { const on = ui.table.includes(it.id); return `<button class="slot ${on ? 'sel' : ''}" data-act="table" data-id="${it.id}">${body}<span class="firev">${it.appraised && !it.real ? '⚠ known fake: he’ll spot it' : (on ? '✔ on table · ' : '+ ') + (it.appraised ? bossShown(it) + 'g' : '~' + bossShown(it) + 'g?')}</span></button>`; }
      return selling ? `<button class="slot ${ui.sel === it.id ? 'sel' : ''} ${it.whispered ? 'whispered' : ''}" data-act="selitem" data-id="${it.id}">${body}</button>` : `<div class="slot ${it.whispered ? 'whispered' : ''}">${body}</div>`;
    });
    const emptyN = max - s.inv.length;
    for (let i = 0; i < emptyN; i++) slots.push('<div class="slot empty dim desktop-empty">empty shelf</div>');
    if (emptyN) slots.push('<div class="slot empty dim mobile-empty">' + emptyN + ' empty</div>');
    return `<aside class="panel shelf"><h3><span>🗄️ Your shelves</span><span class="dim">${s.inv.length}/${max}</span></h3><div class="inv">${slots.join('')}</div></aside>`;
  }

  function gameScreen() {
    const s = G;
    let body = '';
    if (ui.rentShown && s.rentInfo) body = rentPanel();
    else if (s.phase === 'brief') body = briefPanel();
    else if (s.phase === 'buy') body = buyPanel();
    else if (s.phase === 'sell') body = sellPanel();
    else if (s.phase === 'midnight') body = midnightPanel();
    else if (s.phase === 'perk') body = perkPanel();
    else if (s.phase === 'firesale') body = firePanel();
    else if (s.phase === 'boss') body = bossPanel();
    else if (s.phase === 'over' || s.phase === 'win') return `<div class="end-wrap">${endPanel()}</div>`;
    return hud() + `<div class="layout ${s.phase === 'sell' || s.phase === 'firesale' || s.phase === 'boss' ? 'sellmode' : ''}"><div class="stage">${body}</div>${shelf()}</div>`;
  }

  function briefPanel() {
    const s = G, due = E.rentFor(s, s.night);
    const b = s.buyers.map((x) => {
      const d = P.BUYERS[x.type];
      let want = '';
      if (x.type === 'collector' || x.type === 'noble') want = ' wants only ' + cat(x.want).icon + ' ' + cat(x.want).label + (x.type === 'noble' ? ' (Good/Mint)' : '');
      else if (x.type === 'tourist' && x.want) want = ' prefers ' + cat(x.want).icon + ' ' + cat(x.want).label + ' (pays more, still buys other things)';
      else if (x.type === 'tourist') want = ' will buy anything spooky';
      else if (x.type === 'occultist') want = ' wants only 👻 cursed items';
      const reg = x.regId ? ` · <b>${esc(x.name)}</b> ${relBadge(x.regId)}` : '';
      return `<div class="qchip"><span class="i">${d.icon}</span><span><b>${d.label}</b>${reg}${want}<br><span class="dim">${esc(d.desc)}</span>${x.regId ? regMemory(x.regId) : ''}</span></div>`;
    }).join('');
    return `<div class="phase-title"><h2>Night ${s.night} <span class="dim">of 7</span></h2><span class="dim">${P.NIGHT_TITLES[s.night - 1]}</span></div>
      <div class="panel col">
        <div class="row" style="flex-wrap:nowrap"><span style="font-size:2rem">🏚️</span><div><b>Rent at dawn: ${g(due)}</b><div class="dim">You have ${g(s.gold)}.${s.night === 7 ? ' <b class="red">Final night.</b>' : ''}</div></div></div>
        <div><b>🔮 Tonight&rsquo;s buyers (they arrive at midnight)</b><div class="queue" style="margin-top:8px;flex-direction:column">${b}</div></div>
        <div class="hint">${s.night <= 2 ? 'Tip: buy stock these buyers want, cheap enough to leave a profit. ' : ''}${s.sellers.length} sellers will visit you at dusk. You have ${s.focus} ⚡ Focus tonight.</div>
        <button class="btn primary big" data-act="open">Open the shop 🔔</button>
      </div>`;
  }

  function sellerTools(c) {
    const it = c.sel.item, s = G;
    const t = (id, ico, name, desc, done) => {
      const cost = E.toolCost(s, id);
      return `<button class="btn tool" data-act="tool" data-id="${id}" ${done || c.done || s.focus < cost ? 'disabled' : ''}><b>${ico} ${name}</b><span>${desc} <span class="cost">${done ? '✔ done' : cost === 0 ? 'FREE' : cost + '⚡'}</span></span></button>`;
    };
    return `<div class="tools">${t('appraise', '🔍', 'Appraise', 'Real or fake? True value.', it.appraised)}${t('seance', '🕯️', 'Séance', 'Is it cursed?', it.seanced)}${t('read', '👁️', 'Read Them', 'Their lowest price.', c.sel.read)}</div>`;
  }

  function askSignal(ask, it) {
    const mid = (it.est[0] + it.est[1]) / 2;
    if (ask >= it.est[1] * 1.1 || ask >= mid * 1.35) return '<span class="tag bad">Steep ask</span>';
    if (ask <= it.est[0] * 0.95 || ask <= mid * 0.8) return '<span class="tag good">Bargain ask</span>';
    return '<span class="tag">Fair-looking ask</span>';
  }
  function bubbleClass(c) {
    if (c.outcome === 'bought' || c.outcome === 'sold') return 'good';
    if (c.outcome === 'left' || c.outcome === 'caught') return 'bad';
    if (c.grade === 'warm' || (c.counter && !c.done)) return 'close grade-warm';
    if (c.grade === 'tepid') return 'close grade-tepid';
    if (c.grade === 'cold' || (c.msg && c.msg.indexOf('Not even close') === 0)) return 'bad grade-cold';
    return '';
  }
  function isRisky(it, sel) {
    if (it.seanced) return false;
    return sel.type === 'mystic' || it.tells.some((x) => P.CURSE_TELLS.includes(x));
  }

  function buyPanel() {
    const s = G, c = s.cur; if (!c) return '';
    const sel = c.sel, it = sel.item, def = P.SELLERS[sel.type];
    const badges = [];
    if (it.appraised) badges.push(it.real ? `<span class="tag good">✅ Genuine · worth ${E.worth(it)}g</span>` : `<span class="tag bad">❌ FAKE · worth ~${E.worth(it)}g (looks like ${it.base}g)</span>`);
    if (it.seanced) badges.push(it.cursed ? '<span class="tag cursed">👻 CURSED</span>' : '<span class="tag good">✨ Not cursed</span>');
    const risky = isRisky(it, sel);
    const queue = s.sellers.map((x, i) => `<div class="qchip ${i === s.sIdx ? 'now' : i < s.sIdx ? 'past' : ''}"><span class="i">${x.avatar}</span></div>`).join('');
    const readBox = sel.read ? `<div class="hint">👁️ <b>${def.label}.</b> Will go as low as <b>${sel.reserve}g</b> — offers at or above that are a deal.</div>` : '';
    const tells = it.tells.length ? `<ul class="tells">${it.tells.map((x) => '<li>' + esc(x) + '</li>').join('')}</ul>` : '<div class="dim" style="font-size:.9rem">Nothing unusual about it&hellip; as far as you can tell.</div>';
    const nudge = risky ? '<div class="hint seance-nudge">💨 A faint cold breath. A Séance could tell you if this chill is real.</div>' : '';
    const countered = !c.done && c.ask < sel.ask;
    let controls;
    if (c.done) {
      controls = `<div class="actions"><button class="btn primary big" data-act="next">${s.sIdx + 1 >= s.sellers.length ? 'Close up for dusk → midnight' : 'Next seller →'}</button></div>`;
    } else {
      controls = `<div class="pricebox"><div class="row"><span class="dim">Your offer</span><span class="spacer"></span>${askSignal(c.ask, it)}<span class="dim">Asking</span> <span class="ask">${c.ask}g</span></div>${priceControls(1, c.ask)}
        <div class="actions"><button class="btn teal" data-act="offerbuy">Make offer</button><button class="btn ${countered ? 'primary' : ''}" data-act="payask">${countered ? 'Accept' : 'Pay'} ${c.ask}g</button><button class="btn danger" data-act="dismiss">Send away</button></div></div>`;
    }
    return `<div class="phase-title"><h2>🌆 Dusk <span class="dim">· seller ${s.sIdx + 1}/${s.sellers.length}</span></h2></div>
      <div class="queue">${queue}</div>
      <div class="panel col" id="sellercard">
        <div class="person"><div class="avatar ${sel.regId ? 'regular' : ''}">${sel.avatar}</div><div style="flex:1"><b style="font-size:1.1rem">${esc(sel.name)}</b> ${sel.regId ? relBadge(sel.regId) : ''} ${sel.read || knownTell(sel) ? `<span class="tag">${def.label}</span>` : ''}<span class="pat">Patience ${pips(c.patience, sel.patience, 'p')}</span>
          <div class="dim" style="font-size:.88rem">${esc(sel.demeanor)}${knownTell(sel) && !sel.read ? ' <span class="tag gold">📖 known tell</span>' : ''}</div>
          ${sel.regId ? regMemory(sel.regId) : ''}${sel.favour ? `<div class="hint favour">❤️ ${esc(sel.favour)}</div>` : ''}${knownTell(sel) ? tellStats(sel.type) : ''}${c.newTell ? `<div class="hint favour">📖 New Bestiary entry: &ldquo;${esc(sel.demeanor)}&rdquo; = ${def.label}.</div>` : ''}
          <div class="bubble ${bubbleClass(c)}">${esc(c.msg)}</div></div></div>
        ${readBox}
        <div class="item ${risky ? 'has-frost' : ''}"><div class="ico-wrap"><div class="ico">${it.icon}</div>${risky ? '<span class="frost" title="A faint cold breath">💨</span>' : ''}</div><div><h3>${esc(it.name)}</h3><div class="row" style="gap:6px;margin:4px 0">${catTag(it.cat)}<span class="tag">${it.condLabel} condition</span></div><div class="dim from-line">Once owned by ${esc(it.from)}.</div>
          <div class="est">Looks worth ~<b class="gold">${it.est[0]}–${it.est[1]}g</b></div>${tells}${nudge}<div class="badges">${badges.join('')}</div></div></div>
        </div>
      <div class="haggle-bar">${c.done ? '' : sellerTools(c)}${controls}</div>
      ${s.sIdx === 0 && s.night === 1 ? '<div class="hint">Tip: the italic notes are clues, but clues can lie. A tool gives you the truth. Offer well below the ask&mdash;most ghosts will settle for far less.</div>' : ''}`;
  }

  function sellPanel() {
    const s = G, c = s.cur; if (!c) return '';
    const b = c.b, def = P.BUYERS[b.type];
    const queue = s.buyers.map((x, i) => `<div class="qchip ${i === s.bIdx ? 'now' : i < s.bIdx ? 'past' : ''}"><span class="i">${P.BUYERS[x.type].icon}</span>${x.want ? cat(x.want).icon : ''}</div>`).join('');
    let wants;
    if (b.type === 'collector' || b.type === 'noble') wants = 'Wants only ' + catTag(b.want) + (b.type === 'noble' ? ' <span class="tag">Good or Mint</span>' : '');
    else if (b.type === 'tourist' && b.want) wants = 'Prefers ' + catTag(b.want) + ' <span class="tag gold">pays more</span> <span class="dim">— still buys other things</span>';
    else if (b.type === 'tourist') wants = 'Wants <span class="tag">anything spooky</span>';
    else if (b.type === 'occultist') wants = 'Wants only <span class="tag cursed">👻 cursed items</span>';
    else wants = 'Buys anything';
    const it = G.inv.find((x) => x.id === ui.sel);
    const offered = c.offeredId ? G.inv.find((x) => x.id === c.offeredId) : null;
    let controls;
    if (c.done) {
      let extra = '';
      if (c.outcome === 'sold') { extra = `<div class="hint">Sold <b>${esc(c.item.name)}</b> for ${g(c.price)} — profit ${c.profit >= 0 ? '<b class="green">+' + c.profit + 'g</b>' : '<b class="red">' + c.profit + 'g</b>'}.${c.item.cursed ? ' 👻 Cursed item gone.' : ''}</div>`; }
      controls = extra + `<div class="actions"><button class="btn primary big" data-act="next">${s.bIdx + 1 >= s.buyers.length ? 'Midnight strikes →' : 'Next buyer →'}</button></div>`;
    } else if (!s.inv.length) {
      controls = `<div class="hint">Your shelves are empty. Nothing to sell tonight!</div><div class="actions"><button class="btn" data-act="skipbuyer">Let them go</button></div>`;
    } else {
      let ledger = '';
      if (it && E.has(s, 'ledger')) { const l = E.ledger(s, it); ledger = `<div class="hint">📒 Ledger: they&rsquo;d pay ${l ? '~' + l[0] + '–' + l[1] + 'g' : '<b>nothing</b> for this'}.</div>`; }
      const acceptBtn = c.counter ? `<div class="actions"><button class="btn primary" data-act="acceptcounter">Accept their ${c.counter}g${offered ? ' for ' + esc(offered.name) : ''}</button></div>` : '';
      controls = `<div class="pricebox">${it ? `<div class="row"><span class="dim">Selling</span><b>${it.icon} ${esc(it.name)}</b><span class="spacer"></span><span class="dim">paid ${it.paid}g · looks ~${it.est[0]}–${it.est[1]}g${it.appraised ? ' · worth ' + E.worth(it) + 'g' : ''}</span></div>${ledger}${priceControls(1, Math.max(300, r5(it.est[1] * 3.2)))}` : '<div class="hint">👉 Pick an item from your shelves to offer.</div>'}
        ${acceptBtn}
        <div class="actions"><button class="btn teal" data-act="offersell" ${it ? '' : 'disabled'}>Make offer</button><button class="btn danger" data-act="skipbuyer">Let them go</button></div></div>`;
    }
    return `<div class="phase-title"><h2>🌙 Midnight <span class="dim">· buyer ${s.bIdx + 1}/${s.buyers.length}</span></h2></div>
      <div class="queue">${queue}</div>
      <div class="panel col">
        <div class="person"><div class="avatar buyer ${b.regId ? 'regular' : ''}">${def.icon}</div><div style="flex:1"><b style="font-size:1.1rem">${esc(b.name)}</b> <span class="tag">${def.label}</span> ${b.regId ? relBadge(b.regId) : ''}${b.regId ? regMemory(b.regId) : ''}
          <div class="dim" style="font-size:.88rem">${esc(def.desc)}</div>
          <div class="row" style="margin-top:4px">${wants}<span class="tag">Dressed ${b.dress}</span><span class="pat">Patience ${pips(c.patience, b.patience, 'p')}</span></div>
          <div class="bubble ${bubbleClass(c)}">${esc(c.msg)}</div></div></div>
      </div>
      <div class="haggle-bar">${controls}</div>`;
  }

  function midnightPanel() {
    const s = G, m = s.mid, ev = m.event;
    const lines = m.lines.length ? m.lines.map((l) => `<div class="l ${l.t}">${esc(l.txt)}</div>`).join('') : '<div class="l good">The night is quiet. The shop creaks, but nothing worse.</div>';
    let evHtml = '';
    if (ev) {
      evHtml = `<div class="panel col" style="border-color:var(--purple)"><div class="row" style="flex-wrap:nowrap"><span style="font-size:2.4rem">${ev.icon}</span><div><h3>${esc(ev.title)}</h3><div>${esc(ev.text)}</div></div></div>
        ${m.resolved ? `<div class="report"><div class="l ${/\(\+|lose|Nothing lost|adores|chase/i.test(ev.outcome) ? 'good' : ''}">${esc(ev.outcome)}</div></div>` : `<div class="actions">${ev.choices.map((c) => `<button class="btn" data-act="event" data-id="${c.id}">${esc(c.label)}</button>`).join('')}</div>`}</div>`;
    }
    const ns = s.nightStats, due = E.rentFor(s, s.night), profit = ns.profit || 0;
    const dawnWhy = (!m.resolved && ev) ? ({ estate: 'Resolve the crate first', burglar: 'Deal with the burglar first', tax: 'Deal with the tax clerk first', critic: 'Deal with the critic first', whisper: 'Answer the shop first', lucky: 'Wait for the purse first' }[ev.id] || 'Resolve the event first') : '';
    return `<div class="phase-title"><h2>🕛 The witching hour</h2></div>
      <div class="panel col"><div class="sum"><div><b>${ns.spent}g</b><span>spent</span></div><div><b>${ns.earned}g</b><span>earned</span></div><div><b class="${profit >= 0 ? 'green' : 'red'}">${profit >= 0 ? '+' : ''}${profit}g</b><span>profit on sold</span></div><div><b>${s.night >= 7 ? '💀 ' + due : due}g</b><span>${s.night >= 7 ? 'the Debt (haggle!)' : 'rent at dawn'}</span></div></div>
      <div class="report">${lines}</div></div>${evHtml}
      <button class="btn primary big" data-act="dawn" ${m.resolved ? '' : 'disabled'} title="${esc(dawnWhy)}">${s.night >= 7 ? 'Dawn breaks — face the Collector 💀' : 'Dawn breaks — pay the rent 🏚️'}</button>
      ${dawnWhy ? `<div class="hint dawn-why">${esc(dawnWhy)} — then ${s.night >= 7 ? 'you can face the Collector' : 'you can pay the rent'}.</div>` : ''}`;
  }

  function rentPanel() {
    const s = G, r = s.rentInfo;
    const fire = r.fire.length ? `<div class="report"><div class="l bad">🔥 Fire sale! You had to dump: ${r.fire.map((f) => f.icon + ' ' + esc(f.name) + ' (' + f.v + 'g)').join(', ')}</div></div>` : '';
    const win = s.phase === 'win';
    return `<div class="phase-title"><h2>☀️ Dawn</h2></div><div class="panel col">
      ${r.ok ? `<div class="row" style="flex-wrap:nowrap"><span style="font-size:2.4rem">${s.night === 7 ? '💀' : '🏚️'}</span><div><b style="font-size:1.2rem">${bossLine(s, r)}</b><div class="dim">You have ${g(s.gold)} left.${r.items && r.items.length ? ' He also took: ' + esc(r.items.join(', ')) + '.' : ''}</div></div></div>${fire}`
        : `<div class="row" style="flex-wrap:nowrap"><span style="font-size:2.4rem">🔒</span><div><b class="red" style="font-size:1.2rem">You can&rsquo;t pay the ${r.due}g.</b><div class="dim">You only have ${s.gold}g and nothing left to sell.</div></div></div>${fire}`}
      <button class="btn primary big" data-act="afterrent">${r.ok ? (win ? 'See what happens →' : 'Continue →') : 'The lights go out →'}</button></div>`;
  }

  function perkPanel() {
    const s = G;
    return `<div class="phase-title"><h2>🎁 Pick a perk</h2><span class="dim">Night ${s.night} survived. Choose how your shop evolves.</span></div>
      <div class="cards">${s.perkChoices.map((id) => { const p = P.PERKS[id]; return `<button class="perk" data-act="perk" data-id="${id}"><span class="ico">${p.icon}</span><b>${p.name}</b><span class="dim">${p.desc}</span></button>`; }).join('')}</div>
      <div class="row"><button class="btn sm ghost" data-act="perk" data-id="">Skip</button>${s.perks.length ? '<span class="dim">Owned: ' + s.perks.map((p) => P.PERKS[p].icon).join(' ') + '</span>' : ''}</div>`;
  }

  function endPanel() {
    const s = G, r = s.result, win = r.win;
    return `<div class="panel col" style="text-align:center;align-items:center;padding:26px">
      <div style="font-size:4rem">${win ? '🏆' : '💀'}</div>
      <h2 style="font-size:2rem">${win ? (r.soul ? 'The Debt is paid. With you.' : 'You paid the Debt!') : 'The shop goes dark'}</h2>
      <p class="dim" style="max-width:460px">${win ? 'Seven nights, one very satisfied Collector, and a shop full of dubious antiques. You are now officially the afterlife\u2019s finest pawnbroker.' : 'Night ' + (s.night) + ' was one too many. The rent ghost seals the door. A new tenant moves in within the hour.'}</p>
      ${r.soul ? '<div class="hint">🕯️ You signed over your soul. The shop is yours&hellip; but your score is halved, and the Collector will be back.</div>' : ''}${r.bossBonus ? '<div class="hint favour">💀 You out-haggled the Collector: +5 Soul Ink.</div>' : ''}${r.walked ? '<div class="hint">The Collector lost patience and took the full claimed Debt.</div>' : ''}
      <div class="sum" style="width:100%"><div><b>${r.score}</b><span>score</span></div><div><b>${r.nights}/7</b><span>nights</span></div><div><b>${r.profit}g</b><span>trade profit</span></div><div><b>+${r.ink} ✒️</b><span>Soul Ink</span></div></div>
      ${s.daily ? `<div class="tag gold">Daily Haunt · best today ${save.daily[today()] || r.score}</div>` : ''}
      <div class="actions" style="width:100%;max-width:420px"><button class="btn primary big" data-act="setup">Another run</button><button class="btn" data-act="back">🗝️ Back Room</button><button class="btn" data-act="share">📋 Copy result</button><button class="btn ghost" data-act="title">Title</button></div></div>`;
  }

  /* ---------- v1.2 helpers: regulars, bestiary, fire sale, boss ---------- */
  function relBadge(id) {
    const r = (G && G.regs && G.regs[id]) || save.regulars[id] || { rel: 0 };
    const n = r.rel;
    const icons = n > 0 ? '❤️'.repeat(n) : n < 0 ? '💀'.repeat(-n) : '';
    return `<span class="tag rel ${n > 0 ? 'good' : n < 0 ? 'bad' : ''}" title="Regular: standing ${n}">Regular${icons ? ' ' + icons : (r.met ? ' · neutral' : ' · new')}</span>`;
  }
  function regMemory(id) {
    const r = (G && G.regs && G.regs[id]) || save.regulars[id];
    if (!r || !r.mem) return '';
    return `<div class="memory">🧠 ${esc(r.mem)}</div>`;
  }
  function knownTell(sel) {
    const k = save.codex && save.codex.types && save.codex.types[sel.type];
    const kk = G && G.codex && G.codex.types && G.codex.types[sel.type];
    return !!((k && k.demeanors.includes(sel.demeanor)) || (kk && kk.demeanors.includes(sel.demeanor)));
  }
  function pct(a, b) { return b ? Math.round(100 * a / b) + '%' : '?'; }
  function tellStats(type) {
    const k = (G && G.codex && G.codex.types && G.codex.types[type]) || {};
    return `<div class="memory">📖 ${P.SELLERS[type].label}: fakes ${k.fakes || 0}/${k.appraised || 0} appraised (${pct(k.fakes, k.appraised)}) · cold breath real ${k.chillsReal || 0}/${k.chills || 0} (${pct(k.chillsReal, k.chills)})</div>`;
  }
  function codexProgress() {
    const types = (save.codex && save.codex.types) || {};
    let got = 0, all = 0;
    for (const id in P.SELLERS) { all += P.SELLERS[id].demeanor.length; got += (types[id] ? types[id].demeanors.length : 0); }
    return got + '/' + all;
  }
  function syncMemory() {
    if (!G) return;
    if (G.regs) save.regulars = JSON.parse(JSON.stringify(G.regs));
    if (G.codex) save.codex = JSON.parse(JSON.stringify(G.codex));
    // bestiary rewards
    save.codexRewards = save.codexRewards || {};
    const types = (save.codex && save.codex.types) || {};
    let complete = 0;
    for (const id in P.SELLERS) {
      const k = types[id];
      if (k && k.demeanors.length >= P.SELLERS[id].demeanor.length) {
        complete++;
        if (!save.codexRewards[id]) { save.codexRewards[id] = 1; save.ink += 5; toast('📖 Bestiary entry complete: ' + P.SELLERS[id].label + ' (+5 Soul Ink)'); sfx('bell'); }
      }
    }
    if (complete === Object.keys(P.SELLERS).length && !save.codexRewards.all) { save.codexRewards.all = 1; save.ink += 15; toast('📖 Bestiary complete! +15 Soul Ink'); }
    persist();
  }
  function codexScreen() {
    const types = (save.codex && save.codex.types) || {};
    const entries = Object.entries(P.SELLERS).map(([id, d]) => {
      const k = types[id] || { met: 0, demeanors: [], appraised: 0, fakes: 0, seanced: 0, cursed: 0, chills: 0, chillsReal: 0 };
      const tells = d.demeanor.map((x) => k.demeanors.includes(x) ? `<li>&ldquo;${esc(x)}&rdquo;</li>` : '<li class="dim">??? (Read Them on this type to learn)</li>').join('');
      const done = k.demeanors.length >= d.demeanor.length;
      return `<div class="panel col codex-entry"><div class="row" style="flex-wrap:nowrap"><span style="font-size:2rem">${d.avatar[0]}</span><div style="flex:1"><b>${d.label}</b> ${done ? '<span class="tag good">complete · +5 ✒️</span>' : `<span class="tag">${k.demeanors.length}/${d.demeanor.length} tells</span>`}<div class="dim">Met ${k.met || 0} times</div></div></div>
        <ul class="tells">${tells}</ul>
        <div class="sum"><div><b>${pct(k.fakes, k.appraised)}</b><span>fakes (${k.fakes || 0}/${k.appraised || 0} appraised)</span></div><div><b>${pct(k.cursed, k.seanced)}</b><span>cursed (${k.cursed || 0}/${k.seanced || 0} séanced)</span></div><div><b>${pct(k.chillsReal, k.chills)}</b><span>cold breath real (${k.chillsReal || 0}/${k.chills || 0})</span></div></div></div>`;
    }).join('');
    const regs = Object.entries(P.REGULARS).map(([id, R]) => {
      const r = save.regulars[id];
      if (!r || !r.met) return `<div class="qchip past"><span class="i">❔</span><span class="dim">Not met yet</span></div>`;
      const icon = R.avatar || P.BUYERS[R.type].icon;
      return `<div class="qchip"><span class="i">${icon}</span><span><b>${esc(R.name)}</b> ${relBadge(id)}<br><span class="dim">${R.kind === 'seller' ? P.SELLERS[R.type].label + ' seller' : P.BUYERS[R.type].label + ' buyer'} · met ${r.met}×</span>${r.mem ? '<div class="memory">🧠 ' + esc(r.mem) + '</div>' : ''}</span></div>`;
    }).join('');
    return `<div class="col" style="padding-top:10px">
      <div class="row"><button class="btn sm" data-act="${G && G.phase !== 'over' && G.phase !== 'win' ? 'continue' : 'title'}">← Back</button><h2>📖 Ghost Bestiary</h2><span class="spacer"></span><span class="tag">${codexProgress()} tells</span></div>
      <p class="dim" style="margin:0">Every Read Them reveals a seller&rsquo;s tell. Learned tells name the seller type for free in future runs. Rates are tracked across all your runs. Each completed type pays 5 Soul Ink; the full book pays 15 more.</p>
      <h3>Seller types</h3><div class="cards">${entries}</div>
      <h3>Regulars</h3><div class="queue" style="flex-direction:column">${regs}</div></div>`;
  }
  function firePanel() {
    const s = G, due = s.fire.due, short = Math.max(0, due - s.gold);
    const dumped = s.fireLog.length ? `<div class="report"><div class="l bad">Dumped so far: ${s.fireLog.map((f) => f.icon + ' ' + esc(f.name) + ' (' + f.v + 'g)').join(', ')}</div></div>` : '';
    return `<div class="phase-title"><h2>🔥 Fire sale</h2></div><div class="panel col">
      <div class="row" style="flex-wrap:nowrap"><span style="font-size:2.4rem">🕶️</span><div><b style="font-size:1.1rem">You&rsquo;re <span class="red">${short}g</span> short of the ${due}g rent.</b><div class="dim">The alley fence pays 40% of what an item is really worth. Pick what to dump from your shelves — keep your best pieces if you can.</div></div></div>
      ${dumped}<div class="hint">👇 Tap an item on your shelves: “Dump for Xg”. Rent is paid as soon as you have enough.</div></div>`;
  }
  function bossLine(s, r) {
    if (!r.boss) return 'Rent paid: ' + g(r.paid);
    if (r.walked) return 'The Collector lost patience and took the full ' + g(r.paid);
    if (r.how === 'soul') return 'The Collector takes… your soul. The Debt is clear.';
    return 'The Collector accepts ' + g(r.paid) + ' for the Debt' + (r.gold != null ? ' (' + r.gold + 'g in gold)' : '');
  }
  function bossShown(it) { return it.appraised ? E.bossValue(G, it) : Math.round((it.est[0] + it.est[1]) / 2 * (it.cursed && it.seanced ? 1.5 : 1.2)); }
  function bossTableValue() { return ui.table.reduce((a, id) => { const it = G.inv.find((x) => x.id === id); return a + (it ? bossShown(it) : 0); }, 0); }
  function updateBossTotal() {
    const el = document.getElementById('bossTotal');
    if (!el || !G || !G.boss) return;
    const items = bossTableValue();
    el.innerHTML = `Your offer: <b class="gold">${(ui.price || 0) + items}g</b> <span class="dim">= ${ui.price || 0}g gold + ${items}g in items${ui.table.some((id) => { const it = G.inv.find((x) => x.id === id); return it && !it.appraised; }) ? ' (his appraisal may differ)' : ''}</span>`;
    document.querySelectorAll('[data-act=table]').forEach((b) => b.classList.toggle('sel', ui.table.includes(+b.dataset.id)));
  }
  function bossPanel() {
    const s = G, B = s.boss;
    const friends = (B.friends || []).map((id) => P.REGULARS[id].name).join(', ');
    const foes = (B.foes || []).map((id) => P.REGULARS[id].name).join(', ');
    const regLine = (friends ? `<div class="memory">❤️ ${esc(friends)} vouched for you. He seems… softer.</div>` : '') + (foes ? `<div class="memory">💀 ${esc(foes)} ha${(B.foes.length > 1) ? 've' : 's'} been whispering about you.</div>` : '') + (!friends && !foes ? '<div class="memory dim">No regular has spoken up for you. Yet.</div>' : '');
    const counter = B.ask < B.claimed;
    return `<div class="phase-title"><h2>💀 Night 7 · The Collector</h2><span class="dim">The Debt is due</span></div>
      <div class="panel col boss-card">
        <div class="person"><div class="avatar boss">🎩</div><div style="flex:1"><b style="font-size:1.15rem">The Collector</b> <span class="tag bad">Boss</span><span class="pat">Patience ${pips(B.patience, B.max, 'p')}</span>
          <div class="dim" style="font-size:.88rem">Claims the Debt is <b class="gold">${B.claimed}g</b>${counter ? ` · now asks <b class="gold">${B.ask}g</b>` : ''}. Tonight&rsquo;s rent would have been ${B.D}g.</div>
          <div class="bubble ${bubbleClass({ grade: B.grade, msg: B.msg })}">${esc(B.msg)}</div>${regLine}</div></div>
        <div class="hint rule">📜 <b>His rules:</b> he <b>lies about his minimum</b>. He takes <b>items as payment</b> at his own appraisal — real items ×1.2, cursed items ×1.5, fakes make him furious. If his patience runs out, he takes the <b>full ${B.claimed}g</b> (with a fire sale if needed).</div>
      </div>
      <div class="haggle-bar"><div class="pricebox"><div class="row"><span class="dim">Gold on the table</span><span class="spacer"></span><span id="bossTotal"></span></div>${priceControls(0, Math.max(0, s.gold))}
        <div class="actions"><button class="btn teal" data-act="bossoffer">Make offer</button>${counter ? `<button class="btn primary" data-act="bossaccept" ${s.gold >= B.ask ? '' : 'disabled'}>Accept ${B.ask}g</button>` : ''}<button class="btn danger" data-act="bosssoul">Offer your soul</button></div>
        <div class="dim" style="font-size:.82rem">Tap items on your shelves to add them to the table.</div></div></div>`;
  }
  function padForBar() {
    const bar = document.querySelector('.haggle-bar');
    const mobile = window.matchMedia && window.matchMedia('(max-width:820px)').matches;
    if (bar && mobile) $app.style.paddingBottom = (bar.offsetHeight + 24) + 'px';
    else $app.style.paddingBottom = '';
  }

  /* ---------- price controls ---------- */
  function priceControls(min, max) {
    return `<div class="stepper"><button class="btn" data-act="adj" data-d="-10">−10</button><button class="btn" data-act="adj" data-d="-1">−1</button><input id="priceNum" type="number" inputmode="numeric" min="${min}" max="${max}" aria-label="Price"><button class="btn" data-act="adj" data-d="1">+1</button><button class="btn" data-act="adj" data-d="10">+10</button></div>
      <input id="priceRange" type="range" min="${min}" max="${max}" step="1" aria-label="Price slider">`;
  }
  function priceBounds() { const r = document.getElementById('priceRange'); return r ? [+r.min, +r.max] : [1, 999]; }
  function syncPrice() {
    const n = document.getElementById('priceNum'), r = document.getElementById('priceRange');
    if (!n || !r) return;
    const [lo, hi] = priceBounds();
    ui.price = Math.max(lo, Math.min(hi, Math.round(ui.price) || lo));
    n.value = ui.price; r.value = ui.price;
    updateBossTotal();
  }
  function setDefaultPrice() {
    const s = G; if (!s || !s.cur) return;
    if (s.cur.kind === 'seller') ui.price = Math.max(1, Math.round(s.cur.ask * 0.6));
    else {
      const it = s.inv.find((x) => x.id === ui.sel);
      if (!it) { ui.price = 0; return; }
      const mid = (it.est[0] + it.est[1]) / 2;
      const val = it.appraised ? E.worth(it) : mid;
      const typ = s.cur.b.type, want = s.cur.b.want;
      let m = 0.9;
      if (typ === 'occultist') m = 1.4;
      else if (typ === 'fence') m = 0.55;
      else if (typ === 'tourist') m = (want && it.cat === want) ? 0.95 : 0.85;
      else if (typ === 'collector' || typ === 'noble') m = 1.0;
      ui.price = r5(val * m);
    }
  }

  /* ---------- run lifecycle ---------- */
  function startRun(opts) {
    const meta = opts.daily ? {} : save.meta;
    G = E.newRun({ seedStr: opts.seed, char: opts.char, asc: opts.asc, meta, daily: opts.daily, regs: save.regulars, codex: save.codex });
    ui.table = [];
    ui.screen = 'game'; ui.rentShown = false; ui.sel = null; ui.lastGold = G.gold;
    persistRun();
  }
  function settle() {
    if (!G || G.settled || !G.result) return;
    G.settled = true; const r = G.result;
    save.ink += r.ink; save.runs++; if (r.win) { save.wins++; save.maxAsc = Math.max(save.maxAsc, Math.min(6, G.asc + 1)); }
    save.best = Math.max(save.best, r.score); save.bestNights = Math.max(save.bestNights, r.nights);
    save.totalProfit += Math.max(0, r.profit);
    if (G.daily) save.daily[today()] = Math.max(save.daily[today()] || 0, r.score);
    persist(); persistRun();
  }
  function afterAction() { persistRun(); render(); }

  /* ---------- actions ---------- */
  const act = {
    title() { ui.screen = 'title'; ui.modal = null; },
    continue() { ui.screen = 'game'; ui.lastGold = G.gold; setDefaultPrice(); },
    setup() { ui.screen = 'setup'; ui.setup.seed = ''; ui.setup.asc = Math.min(ui.setup.asc, save.maxAsc); },
    daily() { startRun({ seed: 'daily-' + today(), char: 'quill', asc: 0, daily: true }); setDefaultPrice(); },
    back() { ui.screen = 'back'; ui.modal = null; },
    how() { ui.modal = 'how'; save.seenHow = true; persist(); },
    news() { ui.modal = 'news'; save.news = P.VERSION || '1.1'; persist(); },
    stats() { ui.modal = 'stats'; },
    menu() { ui.modal = 'menu'; },
    closemodal() { ui.modal = null; },
    mute() { A.muted = !A.muted; save.muted = A.muted; persist(); },
    reset() { if (confirm('Erase ALL progress?')) { save = defaults(); persist(); G = null; persistRun(); ui.modal = null; ui.screen = 'title'; } },
    abandon() { if (confirm('Abandon this run? You keep any Ink earned so far only if it finished.')) { G = null; persistRun(); ui.modal = null; ui.screen = 'title'; } },
    pickchar(el) { ui.setup.char = el.dataset.id; },
    asc(el) { ui.setup.asc = Math.max(0, Math.min(save.maxAsc, ui.setup.asc + +el.dataset.d)); },
    start() {
      const seedIn = document.getElementById('seed'); const seed = (seedIn && seedIn.value.trim()) || String(Math.floor(Math.random() * 1e9));
      startRun({ seed, char: ui.setup.char, asc: ui.setup.asc }); setDefaultPrice();
    },
    buymeta(el) { const m = P.META.find((x) => x.id === el.dataset.id); if (m && save.ink >= m.cost && !save.meta[m.id]) { save.ink -= m.cost; save.meta[m.id] = true; persist(); sfx('bell'); } },
    buychar(el) { const c = P.CHARS[el.dataset.id]; if (c && save.ink >= c.cost && !save.chars[el.dataset.id]) { save.ink -= c.cost; save.chars[el.dataset.id] = true; persist(); sfx('bell'); } },
    open() { E.beginBuying(G); setDefaultPrice(); sfx('bell'); },
    tool(el) { const r = E.useTool(G, el.dataset.id); if (!r.ok) toast(r.msg); else { sfx('tool'); const it = G.cur && G.cur.sel && G.cur.sel.item; if (el.dataset.id === 'seance' && it && it.cursed) { sfx('spook'); curseShake(); } } },
    adj(el) { ui.price += +el.dataset.d; syncPrice(); return 'noRender'; },
    offerbuy() { const r = E.offerBuy(G, ui.price); handleBuyResult(r); },
    payask() { handleBuyResult(E.acceptAsk(G)); },
    dismiss() { E.dismissSeller(G); sfx('click'); },
    next() { ui.sel = null; E.next(G); setDefaultPrice(); sfx('click'); },
    selitem(el) { ui.sel = +el.dataset.id; setDefaultPrice(); sfx('click'); },
    offersell() { const r = E.offerSell(G, ui.sel, ui.price); handleSellResult(r); },
    acceptcounter() { handleSellResult(E.acceptCounterFor(G, ui.sel || (G.cur && G.cur.offeredId))); },
    skipbuyer() { E.skipBuyer(G); sfx('click'); },
    event(el) { E.resolveEvent(G, el.dataset.id); sfx('spook'); },
    dawn() { E.payRent(G); afterMoney(); },
    fire(el) { E.fireSell(G, +el.dataset.id); sfx('nope'); afterMoney(); },
    table(el) { const id = +el.dataset.id; ui.table = ui.table.includes(id) ? ui.table.filter((x) => x !== id) : ui.table.concat(id); updateBossTotal(); },
    bossoffer() { const r = E.bossOffer(G, ui.price, ui.table); handleBoss(r); },
    bossaccept() { const r = E.bossAccept(G); handleBoss(r); },
    bosssoul() { if (confirm('Offer your soul? The Debt is cleared and you win, but your score is halved.')) { const r = E.bossSoul(G); handleBoss(r); } },
    codex() { ui.screen = 'codex'; ui.modal = null; },
    afterrent() { ui.rentShown = false; E.afterRent(G); },
    perk(el) { E.pickPerk(G, el.dataset.id || null); setDefaultPrice(); sfx('bell'); },
    share() {
      const r = G.result, txt = `Midnight Pawn: ${r.win ? 'Paid the Debt in 7 nights' : 'Evicted on night ' + r.nights} \u2014 score ${r.score}. ${location.href.split('#')[0]}`;
      (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(() => toast('Copied!'), () => toast(txt));
    }
  };
  function reducedMotion() {
    return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }
  function coinShower() {
    if (reducedMotion()) return;
    const origin = document.getElementById('goldchip');
    const rect = origin ? origin.getBoundingClientRect() : { left: window.innerWidth / 2, top: 40, width: 40 };
    for (let i = 0; i < 14; i++) {
      const bit = document.createElement('span');
      bit.className = 'coin-bit';
      bit.textContent = '🪙';
      bit.style.left = (rect.left + rect.width / 2 + (Math.random() * 40 - 20)) + 'px';
      bit.style.top = (rect.top + 8) + 'px';
      bit.style.setProperty('--dx', (Math.random() * 140 - 70) + 'px');
      bit.style.animationDelay = (i * 0.03) + 's';
      document.body.appendChild(bit);
      setTimeout(() => bit.remove(), 1200);
    }
  }
  function curseShake() {
    if (reducedMotion()) return;
    document.body.classList.remove('curse-shake');
    void document.body.offsetWidth;
    document.body.classList.add('curse-shake');
    setTimeout(() => document.body.classList.remove('curse-shake'), 500);
  }

  function afterMoney() {
    if (G.rentInfo && ['rent', 'over', 'win'].includes(G.phase)) {
      ui.rentShown = true;
      if (G.phase === 'win' || G.phase === 'over') { settle(); sfx(G.phase === 'win' ? 'win' : 'lose'); } else sfx('bell');
    } else if (G.phase === 'boss') { ui.table = []; ui.price = Math.min(G.gold, Math.round(G.boss.claimed * 0.55)); sfx('spook'); }
    else if (G.phase === 'firesale') sfx('nope');
  }
  function handleBoss(r) {
    if (!r) return;
    if (r.outcome === 'invalid') { toast(r.msg); return; }
    if (r.outcome === 'deal' || r.outcome === 'walk') { ui.table = []; afterMoney(); if (r.outcome === 'deal' && !G.soulSold) { sfx('kaching'); setTimeout(coinShower, 40); } return; }
    if (r.outcome === 'close' || r.outcome === 'tepid') sfx('close'); else { sfx('nope'); ui.fx = 'shake'; }
    ui.table = ui.table.filter((id) => G.inv.some((x) => x.id === id));
  }
  function handleBuyResult(r) {
    if (!r) return;
    if (r.outcome === 'deal') sfx('buy');
    else if (r.outcome === 'close' || r.outcome === 'tepid') sfx('close');
    else { sfx('nope'); if (r.outcome === 'insult' || r.outcome === 'leave') ui.fx = 'shake'; if (['full', 'broke', 'invalid'].includes(r.outcome)) toast(r.msg); }
    if (r.outcome === 'close' || r.outcome === 'insult' || r.outcome === 'tepid') ui.price = Math.max(1, Math.min(ui.price, G.cur.ask - 1));
  }
  function handleSellResult(r) {
    if (!r) return;
    if (r.outcome === 'sold') {
      const big = r.profit >= 40;
      sfx(big ? 'kaching' : 'coin');
      if (big) setTimeout(coinShower, 40);
    } else if (r.outcome === 'close' || r.outcome === 'tepid') sfx('close');
    else { sfx('nope'); if (['insult', 'leave', 'caught'].includes(r.outcome)) ui.fx = 'shake'; if (r.outcome === 'invalid') toast(r.msg); }
    if (r.outcome === 'close' && r.counter) ui.price = r.counter;
  }

  $app.addEventListener('click', (e) => {
    if (e.target.classList.contains('modal-bg')) { ui.modal = null; render(); return; }
    const el = e.target.closest('[data-act]');
    if (!el || el.disabled) return;
    const name = el.dataset.act;
    if (!act[name]) return;
    if (name !== 'mute' && name !== 'adj') A.play('click');
    const ret = act[name](el);
    if (ret === 'noRender') return;
    if (G && ui.screen === 'game') { persistRun(); syncMemory(); }
    render();
  });
  $app.addEventListener('input', (e) => {
    if (e.target.id === 'priceNum' || e.target.id === 'priceRange') { ui.price = +e.target.value || 0; const n = document.getElementById('priceNum'), r = document.getElementById('priceRange'); if (e.target.id === 'priceRange') n.value = ui.price; else r.value = ui.price; }
    if (e.target.id === 'seed') ui.setup.seed = e.target.value;
    updateBossTotal();
  });
  $app.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.id === 'priceNum') { const b = document.querySelector('[data-act="offerbuy"],[data-act="offersell"]'); if (b && !b.disabled) b.click(); }
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && ui.modal) { ui.modal = null; render(); } });

  window.addEventListener('resize', padForBar);
  // debugging/test hook
  window.__pawn = { get G() { return G; }, ui, save: () => save };
  render();
})();
