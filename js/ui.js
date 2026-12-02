/* Midnight Pawn — UI layer */
(function () {
  const P = globalThis.PAWN, E = P.E, A = P.audio;
  const $app = document.getElementById('app');
  /* v2.2: debug links (?lease=w2|w3|w4, ?boss=inspector|rival|landlord|death, ?dev=1) run in a separate test slot. Nothing they do is ever written to
     the real save, run or lease: they read a copy of your real progress and write to midnightpawn.dev.* keys instead. */
  const QS = (() => { try { return new URLSearchParams(location.search); } catch (e) { return new Map(); } })();
  const DEV = !!(QS.get('dev') || QS.get('lease') || (QS.get('boss') && QS.get('boss') !== '1'));
  const REAL_SAVE = 'midnightpawn.save.v1', NS = DEV ? 'midnightpawn.dev.' : 'midnightpawn.';
  const SAVE_KEY = NS + 'save.v1', RUN_KEY = NS + 'run.v1', CAMP_KEY = NS + 'lease.v1', CAMP_START = NS + 'lease.week.v1'; // v2.0: the campaign has its own slot (+ a start-of-week save)

  /* ---------- persistence ---------- */
  const defaults = () => ({ ink: 0, meta: {}, chars: { quill: true }, runs: 0, wins: 0, best: 0, bestNights: 0, totalProfit: 0, maxAsc: 0, daily: {}, weekly: {}, muted: false, seenHow: false, news: '', regulars: {}, codex: {}, codexRewards: {}, ach: {}, questsLife: 0, soulSold: false, lastMods: [], districts: { oldtown: true, victorian: true }, seen: { items: {}, ghosts: {}, events: {}, omens: {}, districts: {}, regulars: {}, legends: {} }, relics: {}, equipped: [], codexPages: {}, titles: {}, title: '', startPerks: {}, relicPick: null });
  function loadSave() {
    try { return Object.assign(defaults(), JSON.parse(localStorage.getItem(SAVE_KEY) || (DEV ? localStorage.getItem(REAL_SAVE) : null) || '{}')); } catch (e) { return defaults(); } // test mode starts from a copy of your real progress
  }
  let save = loadSave();
  function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {} }
  function persistRun() { try { if (G && G.campaign) { if (!G.campaign.debug) localStorage.setItem(CAMP_KEY, E.serialize(G)); return; } if (G && !G.practice) localStorage.setItem(RUN_KEY, E.serialize(G)); else if (!G) localStorage.removeItem(RUN_KEY); } catch (e) {} }
  function loadRun() { try { return E.deserialize(localStorage.getItem(RUN_KEY) || 'null'); } catch (e) { return null; } } // v1.7: versioned run state (E.migrate)
  function loadCamp(key) { try { const c = E.deserialize(localStorage.getItem(key || CAMP_KEY) || 'null'); return c && c.campaign ? c : null; } catch (e) { return null; } }
  function dropCamp() { try { localStorage.removeItem(CAMP_KEY); localStorage.removeItem(CAMP_START); } catch (e) {} }
  function snapWeek() { try { if (G && G.campaign && !G.campaign.debug) localStorage.setItem(CAMP_START, E.serialize(G)); } catch (e) {} }
  function openCamp() { const c = G && G.campaign && !G.campaign.debug ? G : loadCamp(); return c && !(c.campaign.over && c.settled) ? c : null; }
  function openRun() { const r = G && !G.campaign ? G : loadRun(); return r && !['over', 'win'].includes(r.phase) ? r : null; }
  A.muted = !!save.muted;

  /* ---------- state ---------- */
  let G = loadRun();
  if (G) { G.fireLog = G.fireLog || []; G.regs = G.regs || JSON.parse(JSON.stringify(save.regulars || {})); G.codex = G.codex || JSON.parse(JSON.stringify(save.codex || {})); G.mods = G.mods || []; G.ups = G.ups || {}; G.quests = G.quests || []; if (G.freeTell == null) G.freeTell = 0; if (G.hold === undefined) G.hold = null; G.achNight = G.achNight || []; G.used = G.used || {}; }
  save.weekly = save.weekly || {}; save.districts = Object.assign({ oldtown: true, victorian: true }, save.districts || {}); save.seen = Object.assign({ items: {}, ghosts: {}, events: {}, omens: {}, districts: {}, regulars: {}, legends: {} }, save.seen || {}); save.relics = save.relics || {}; save.equipped = save.equipped || []; save.codexPages = save.codexPages || {}; save.titles = save.titles || {}; save.startPerks = save.startPerks || {};
  if (G && (G.phase === 'over' || G.phase === 'win') && G.settled) { G = null; persistRun(); }
  const ui = { warnOk: {}, sinOk: {}, pending: null, screen: 'title', table: [], modal: null, price: 0, sel: null, rentShown: false, fx: '', setup: { char: 'quill', asc: 0, seed: '', mods: [] }, lastGold: null, lastSig: '' };
  if (G) { ui.rentShown = !!G.rentInfo && ['rent', 'over', 'win'].includes(G.phase); }

  /* ---------- helpers ---------- */
  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const g = (n) => '<span class="gold">' + Math.round(n) + 'g</span>';
  const cat = (id) => P.CATS[id];
  const catTag = (id) => '<span class="tag">' + cat(id).icon + ' ' + cat(id).label + '</span>';
  const pips = (n, max, cls) => '<span class="pips ' + (cls || '') + '">' + Array.from({ length: max }, (_, i) => '<i class="' + (i < n ? 'on' : '') + '"></i>').join('') + '</span>';
  function toast(t, cls) { const d = document.createElement('div'); d.className = 'toast' + (cls ? ' ' + cls : ''); d.textContent = t; document.getElementById('toasts').appendChild(d); setTimeout(() => d.remove(), 2600); }
  function sfx(n) { A.play(n); }
  function today() { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  const r5 = (n) => Math.max(5, Math.round(n / 5) * 5);
  /* v1.8 relics + codex helpers */
  const relicSlots = () => P.RELIC_SLOTS(save.wins || 0);
  const equipped = () => (save.equipped || []).filter((id) => save.relics[id] && P.RELICS[id]).slice(0, relicSlots());
  const codexNow = () => E.codexPct(save.seen, Object.keys(save.relics || {}));
  function relicChip(id, extra) { const R = P.RELICS[id]; return `<span class="relic-chip" title="${esc(R.name + ': ' + R.desc)}">${R.icon}${extra ? ' ' + esc(R.name) : ''}</span>`; }
  function relicCard(id, act, label, cls) { const R = P.RELICS[id]; return `<button class="perk relic ${cls || ''}" data-act="${act}" data-id="${id}"><span class="ico">${R.icon}</span><b>${esc(R.name)}</b><span class="dim">${esc(R.desc)}</span>${R.boss && P.CAMP_BOSSES[R.boss] ? `<span class="tag relic-boss">vs ${P.CAMP_BOSSES[R.boss].icon} ${esc(P.CAMP_BOSSES[R.boss].name.replace(/, the Rival$/, ''))}${R.lease ? ' · this lease' : ''}</span>` : ''}${label ? `<span class="tag ${/Equipped|Pick/.test(label) ? 'good' : 'gold'}">${label}</span>` : ''}</button>`; }

  /* ---------- rendering ---------- */
  function render() {
    let html = ''; ui.tipShown = null; // one tip at a time
    if (ui.screen === 'title') html = titleScreen();
    else if (ui.screen === 'setup') html = setupScreen();
    else if (ui.screen === 'back') html = backScreen();
    else if (ui.screen === 'codex') html = codexScreen();
    else if (ui.screen === 'book') html = bookScreen();
    else if (ui.screen === 'lease') html = leaseScreen();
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
    if (G && ['buy', 'sell', 'boss'].includes(G.phase) && !ui.rentShown) document.querySelectorAll('.toast.ach').forEach((x) => x.remove());
    if (stage && ui.fx) { stage.classList.add(ui.fx); ui.fx = ''; }
    if (ui.modal === 'card') drawCard();
    const sig = ui.screen + (G ? G.phase + G.night + G.sIdx + G.bIdx : '');
    if (sig !== ui.lastSig) { ui.lastSig = sig; window.scrollTo({ top: 0 }); const fi = document.querySelector('.stage') || $app.firstElementChild; if (fi) fi.classList.add('fade-in');
      if (G && G.phase === 'midnight' && G.mid && G.mid.lines && G.mid.lines.some((l) => l.t === 'bad' && /cursed|haunt|nightmare|till|dissolves/i.test(l.txt))) curseShake();
    }
  }

  /* v2.2: one-time onboarding tips. Each shows the first time its system appears and goes away for good with "Got it". */
  const TIPS = {
    sins: ['🕯️', 'Sins', 'Every cursed item that leaves your shop for money is a sin (the chip in the bar counts them), unless it goes to an Occultist. Fire sales, requests, the Collector and the Landlord count too. At 4 sins, Death replaces the Landlord in week 4. You&rsquo;re asked before every known curse leaves.'],
    deliver: ['📜', 'Requests', 'A regular asked for something. Tap <b>Deliver</b> to hand it over for the request price: at dusk, at the witching hour, or right on their card when they come at midnight.'],
    sizeup: ['🔎', 'Size up', 'See a buyer&rsquo;s exact patience and what they&rsquo;d pay for each item. Pick <b>this buyer</b> or one still to come tonight. The first one each night is free.'],
    relics: ['🗝️', 'Relics', 'Relics bend one rule each. The tag shows which boss a relic is aimed at. In the lease they stay with you to the end (1 slot in week 1, then 2, then 3).'],
    clauses: ['✍️', 'Lease clauses', 'A clause is one perk and one drawback, for next week only. Pick the drawback you can live with.'],
    codex: ['📚', 'The Codex', 'Everything you meet is recorded: ghosts, items, events, omens. Finished pages pay Ink, titles and small perks. Tap to open it.'] };
  function tip(id) {
    if (!TIPS[id] || (save.tips || {})[id] || ui.tipShown && ui.tipShown !== id) return '';
    ui.tipShown = id; const T = TIPS[id];
    return `<div class="hint onboard-tip" data-tip="${id}"><span class="tip-ico">${T[0]}</span><div><b>New: ${T[1]}.</b> ${T[2]}</div><button class="btn sm ghost" data-act="tipok" data-id="${id}">Got it</button></div>`;
  }
  function devBanner() { return DEV ? `<div class="hint dev-banner">🧪 <b>Test mode.</b> Debug links play in a separate test slot: your real save, run and lease are never touched. <a href="${location.pathname}" class="btn sm ghost">Leave test mode</a></div>` : ''; }
  function titleScreen() {
    const run = openRun(), camp = openCamp();
    return `<div class="title">${devBanner()}
      <div class="moon">🌙</div>
      <div class="logo"><small>A HAGGLING ROGUELITE</small>MIDNIGHT<br>PAWN</div>
      <p class="tagline">You run the only pawn shop in the afterlife. Buy from shady ghosts, spot the fakes, dodge the curses, sell at midnight &mdash; and pay the rent for seven nights. Or join the customers.</p>
      <div class="menu">
        ${run ? `<button class="btn primary big" data-act="continue">▶ Continue: ${esc(P.CHARS[run.charId] ? P.CHARS[run.charId].name : 'Ms. Quill')}, Night ${run.night}${run.phase === 'boss' ? ' (the Collector)' : ''}</button>` : ''}
        ${camp ? `<button class="btn primary big lease-cont" data-act="leasecont">📜 Continue The Long Lease: Week ${camp.campaign.week} of 4${camp.phase === 'win' && camp.weekEnd ? ' · plan the next week' : ', night ' + camp.night}</button><button class="btn sm ghost" data-act="ledger">📒 Lease ledger</button>` : ''}
        <button class="btn ${run || camp ? '' : 'primary big'}" data-act="setup">🕯️ New Run</button>
        <button class="btn lease-btn" data-act="lease">📜 The Long Lease <span class="tag gold">NEW · campaign</span><span class="wk-sub">4 weeks · 4 bosses · relics and regulars carry over${save.lease && save.lease.played ? ' · best: ' + save.lease.bestWeeks + '/4 weeks' : ''}</span></button>
        <button class="btn teal" data-act="daily">📅 Daily Haunt${save.daily[today()] != null ? ' · best ' + save.daily[today()] : ''}</button>
        ${weeklyButton()}
        <button class="btn" data-act="book">📚 Codex <span class="tag">${codexNow().pct}%</span>${Object.values(save.codexPages || {}).length ? '' : ' <span class="news-dot">NEW</span>'}</button>
        <button class="btn" data-act="codex">📖 Ghost Bestiary <span class="tag">${codexProgress()}</span></button>
        <button class="btn" data-act="achs">🏆 Achievements <span class="tag">${Object.keys(save.ach || {}).length}/${Object.keys(P.ACH).length}</span></button>
        <button class="btn" data-act="back">🗝️ The Back Room <span class="tag gold">${save.ink} ✒️ Ink</span></button>
        <div class="row" style="justify-content:center"><button class="btn sm ghost" data-act="how">How to play</button><button class="btn sm ghost" data-act="news">What&rsquo;s new${save.news !== (P.VERSION || '1.1') ? ' <span class="news-dot">NEW</span>' : ''}</button><button class="btn sm ghost" data-act="stats">Stats</button><button class="btn sm ghost" data-act="mute">${A.muted ? '🔇 Sound off' : '🔊 Sound on'}</button></div>
      </div>
      ${save.title ? `<div class="title-badge">🎖️ ${esc(save.title)}</div>` : ''}
      <div class="stats-line"><span>Runs: ${save.runs}</span><span>Wins: ${save.wins}</span><span>Best score: ${save.best}</span></div>
      ${discoveryLine()}
      <div class="ver">v${P.VERSION || '1.1'}</div>
    </div>`;
  }

  function discoveryLine(cls) {
    const T = E.contentTotals(), S = save.seen || {}, n = (k) => Object.keys(S[k] || {}).length;
    return `<div class="discover ${cls || ''}" title="Groundwork for the collection book">📚 Discovered: <span>Items ${n('items')}/${T.items}</span><span>Ghosts ${n('ghosts')}/${T.ghosts}</span><span>Events ${n('events')}/${T.events}</span><span>Omens ${n('omens')}/${T.omens}</span><span>Districts ${n('districts')}/${T.districts}</span></div>`;
  }
  function districtUnlocked(id) { const D = P.DISTRICTS[id]; return !D.unlock || !!save.districts[id] || (D.unlock.win && save.wins > 0); }
  function districtsPanel() {
    const cur = districtUnlocked(ui.setup.district || 'oldtown') ? (ui.setup.district || 'oldtown') : 'oldtown';
    const cards = Object.entries(P.DISTRICTS).map(([id, D]) => {
      const un = districtUnlocked(id), on = cur === id && un;
      return `<button class="district ${on ? 'sel' : ''} ${un ? '' : 'locked'}" data-act="${un ? 'pickdistrict' : 'buydistrict'}" data-id="${id}" aria-pressed="${on}">
        <span class="ico">${D.icon}</span><b>${esc(D.name)}</b><span class="dim">${esc(D.blurb)}</span><span class="quirk">✦ ${esc(D.quirk)}</span>
        ${un ? '' : `<span class="tag gold">🔒 ${ui.armD === id ? 'Tap again to unlock for ' + D.unlock.ink + ' ✒️' : esc(D.unlock.label) + (save.ink >= D.unlock.ink ? ' · tap to unlock (you have ' + save.ink + ')' : '')}</span>`}</button>`;
    }).join('');
    return `<div class="panel col"><div class="row"><b>District</b><span class="dim">each has its own ghosts, items, events and one rule quirk</span></div><div class="districts">${cards}</div></div>`;
  }
  function thisWeek() { return E.weeklySpec(E.isoWeek(new Date())); }
  function weeklyButton() {
    const w = thisWeek(), best = save.weekly[w.week];
    return `<button class="btn teal weekly-btn" data-act="weekly">🗓️ Weekly Challenge <span class="tag">${w.week}</span><span class="wk-sub">${esc(P.CHARS[w.char].name)} · ${P.DISTRICTS[w.district].icon} ${esc(P.DISTRICTS[w.district].name)} · ${w.mods.map((m) => P.MODS[m].icon + ' ' + esc(P.MODS[m].name)).join(' + ')}${best != null ? ' · your best ' + best : ''}</span></button>`;
  }
  function hauntText(a) {
    const V = P.COLLECTORS[Math.min(a, P.COLLECTORS.length - 1)];
    const bits = ['Rent +' + Math.round((P.HAUNT_RENT[Math.min(a, P.HAUNT_RENT.length - 1)] - 1) * 100) + '%', 'sellers +' + a * 5 + '% stingier'];
    if (a >= 1) bits.push('no <i>guaranteed</i> cheap Desperate seller (random Desperate ghosts still visit)');
    if (a >= 2) bits.push('no night-4 Focus bonus (H1 keeps it)');
    if (a >= 3) bits.push('−1 Focus');
    return bits.join(', ') + '. Boss: <b>' + V.icon + ' ' + esc(V.name) + '</b> (' + esc(V.rules) + ')';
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
      ${save.maxAsc > 0 ? `<div class="panel row"><b>Haunting level</b><button class="btn sm" data-act="asc" data-d="-1">−</button><b class="gold">${s.asc}</b><button class="btn sm" data-act="asc" data-d="1">+</button><span class="dim haunt-txt">${hauntText(s.asc)} <i>(win to unlock higher levels)</i></span></div>` : ''}
      ${districtsPanel()}
      ${relicsPanel()}
      ${modsPanel()}
      <div class="panel row"><label for="seed" class="dim">Custom seed (optional, same seed = same ghosts)</label><input id="seed" class="seedin" value="${esc(s.seed)}" placeholder="random" maxlength="24" style="background:#0006;color:var(--txt);border:1px solid var(--line);border-radius:10px;padding:8px 10px;font:inherit"></div>
      <button class="btn primary big start-btn" data-act="start" ${save.chars[s.char] ? '' : 'disabled'}>Open the shop 🕯️<span class="start-sub">${esc(P.CHARS[s.char].name)} · ${P.DISTRICTS[districtUnlocked(s.district || 'oldtown') ? (s.district || 'oldtown') : 'oldtown'].icon} ${esc(P.DISTRICTS[districtUnlocked(s.district || 'oldtown') ? (s.district || 'oldtown') : 'oldtown'].name)} · Haunting ${s.asc} · ${(s.mods || []).length ? (s.mods || []).map((m) => P.MODS[m].icon + ' ' + esc(P.MODS[m].name)).join(' + ') : 'no modifiers'}</span></button>
    </div>`;
  }

  const STARTERS = ['glass', 'hbell', 'lantern']; // v1.8.1: one free starting relic so single runs can use them
  function relicsPanel() {
    const own = Object.keys(save.relics || {}).filter((id) => P.RELICS[id]), eq = equipped(), slots = relicSlots();
    if (!own.length && !save.starterTaken) return `<div class="panel col relics-panel starter"><div class="row"><b>🗝️ Pick a starting relic</b><span class="dim">free, once · rule-changers you carry into a run</span></div><div class="cards relic-cards">${STARTERS.map((id) => relicCard(id, 'starter', 'Take it (free)')).join('')}</div><div class="dim">More relics: face the Collector, assemble a legend, or buy them in the Back Room.</div></div>`;
    if (!own.length) return `<div class="panel col relics-panel"><div class="row"><b>🗝️ Relics</b><span class="dim">rule-changers you carry into a run (${slots} slot${slots > 1 ? 's' : ''})</span></div><div class="dim">You own none yet. Face the Collector to pick one, assemble a legend, or buy one in the Back Room.</div></div>`;
    return `<div class="panel col relics-panel"><div class="row"><b>🗝️ Relics</b><span class="dim">${eq.length}/${slots} equipped · a 2nd slot after your first win, a 3rd after three · off in the Daily and Weekly</span></div><div class="cards relic-cards">${own.map((id) => relicCard(id, 'equip', eq.includes(id) ? 'Equipped' : 'Tap to equip', eq.includes(id) ? 'sel' : '')).join('')}</div></div>`;
  }
  function modUnlocked(id) {
    const u = P.MODS[id].unlock;
    if (!u) return true;
    if (u.asc) return save.maxAsc >= u.asc;
    if (u.soul) return !!save.soulSold;
    return true;
  }
  function modsPanel() {
    const sel = ui.setup.mods || [];
    const chips = Object.entries(P.MODS).map(([id, m]) => {
      const un = modUnlocked(id), on = sel.includes(id);
      return `<button class="modchip ${on ? 'on' : ''} ${un ? '' : 'locked'}" data-act="mod" data-id="${id}" ${un ? '' : 'disabled'} aria-pressed="${on}"><b>${m.icon} ${m.name}</b><span>${un ? esc(m.desc) + ` <span class="gold">+${Math.round(m.ink * 100)}% Ink</span>` : '🔒 ' + esc(m.unlock.label)}</span></button>`;
    }).join('');
    const bonus = sel.reduce((a, id) => a + P.MODS[id].ink, 0);
    return `<div class="panel col"><div class="row"><b>Run modifiers</b><span class="dim">optional &mdash; harder runs pay more Soul Ink and +10% score each</span>${bonus ? `<span class="tag gold">+${Math.round(bonus * 100)}% Ink</span>` : ''}</div><div class="mods">${chips}</div></div>`;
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
      <div class="panel row practice"><span style="font-size:2rem">🎭</span><div style="flex:1;min-width:180px"><b>Rehearse the Collector</b><div class="dim">Skip to night-7 dawn with typical gold and stock and haggle over the Debt. No Ink, no stats; just practice. Link: <code>?boss=1</code> is Haunting 0; <code>?boss=1&amp;h=1</code> to <code>&amp;h=5</code> pick the Collector of that Haunting level (the same as the buttons).</div></div>
        <div class="row">${[0, 1, 2, 3, 4, 5].map((h) => `<button class="btn sm ${h ? '' : 'primary'}" data-act="practice" data-h="${h}" title="${esc(P.COLLECTORS[Math.min(h, P.COLLECTORS.length - 1)].name)}">H${h}${h ? '' : ' · start'}</button>`).join('')}</div></div>
      <h3>🗝️ Relics <span class="dim" style="font-size:.85rem">(${Object.keys(save.relics).filter((id) => P.RELICS[id] && !P.RELICS[id].lease).length}/${Object.keys(P.RELICS).filter((id) => !P.RELICS[id].lease).length} owned · ${relicSlots()} slot${relicSlots() > 1 ? 's' : ''})</span></h3><div class="cards relic-cards">${Object.keys(P.RELICS).filter((id) => !P.RELICS[id].lease).map((id) => save.relics[id] ? relicCard(id, 'equip', equipped().includes(id) ? 'Equipped' : 'Owned · tap to equip', equipped().includes(id) ? 'sel' : '') : relicCard(id, 'buyrelic', P.RELICS[id].ink + ' ✒️ Ink', save.ink < P.RELICS[id].ink ? 'locked' : '')).join('')}</div>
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
        <li><b>Ask tags</b> (Steep / Fair-looking / Low) compare the ask with how the item <i>looks</i> (its estimate), not its true worth. A &ldquo;Low ask&rdquo; fake is still a fake.</li>
        <li><b>Check the goods.</b> Each night you have a few ⚡ Focus. <b>Appraise</b> 🔍 reveals fakes and the true value. <b>Séance</b> 🕯️ reveals curses. <b>Read Them</b> 👁️ shows the exact lowest price a seller will take. Free clues (the italic notes) can lie.</li>
        <li><b>Midnight &mdash; sell.</b> The night&rsquo;s buyers are previewed before you open. Collectors and Nobles want <i>only</i> their category. Tourists who &ldquo;prefer&rdquo; a category pay more for it, but will still buy other things. Pick an item and name a price. Slightly too high and they counter-offer.</li>
        <li><b>Fakes</b> are nearly worthless &mdash; but Tourists can&rsquo;t tell. Collectors and Nobles can (and will hurt your Reputation).</li>
        <li><b>Curses</b> haunt your till and nightmares while unsold. Occultists pay a fortune for them. A faint cold breath on an item is a hint that a Séance might be wise &mdash; it can also be a false chill.</li>
        <li><b>After each night</b> pick a perk. Between runs, spend Soul Ink in the Back Room.</li>
        <li><b>Regulars.</b> Some ghosts (Widow Marrow, Slick Eddie, Prof. Pemberton&hellip;) come back, across nights <i>and</i> runs. ❤️ treat them fairly and they save better items, lower prices and give you more patience. 💀 lowball them or sell them fakes and they charge more, lose patience, or try to pass you a fake.</li>
        <li><b>Ghost Bestiary.</b> Every <b>Read Them</b> teaches you a seller&rsquo;s tell (their mannerism). Once learned, that tell names the seller type for free, with fake and cold-breath rates tracked over all your runs. Completing a type pays Soul Ink.</li>
        <li><b>Requests.</b> Regular buyers post requests (&ldquo;Prof. Pemberton wants genuine Books by night 5, pays 1.6&times;&rdquo;). Deliver from your shelves in the evening brief or at the witching hour for gold, ❤️ and Soul Ink. A request never pays more than double what you paid for the item (or +30g). Miss the deadline and they remember.</li>
        <li><b>Shop upgrades.</b> Spend gold in the evening brief or at the witching hour: Focus Lamp, Extra Shelf, Shop Bell, Salt Jar.</li>
        <li><b>Hold until midnight.</b> Can&rsquo;t afford something? Put down a 20% deposit and the seller keeps it until midnight. Pay the rest after your sales, or lose the deposit at dawn.</li>
        <li><b>Late nights.</b> At Haunting 0&ndash;1 you get +1 ⚡ Focus every night. From night 4 a fifth seller visits too. At Haunting 0, one seller each night is a guaranteed cheap <b>Desperate</b> ghost; the item can still be fake or cursed. (Random Desperate ghosts visit at every level.)</li>
        <li><b>Someone always buys.</b> Every night includes a Fence or a 🧺 Junk Ghost who takes anything, fakes and curses included, for a low price. Their card shows how much they pay.</li>
        <li><b>Pawn advance.</b> Short on rent? In the brief, at the witching hour or in a fire sale (nights 1&ndash;5) borrow up to 35% of your shelves&rsquo; look-value. You repay it +30% with the next dawn&rsquo;s rent. Your shelves show tonight&rsquo;s credit while you trade.</li>
        <li><b>The marker.</b> Once per run (nights 1&ndash;5) you can borrow a small unsecured sum (20g + 5g per night) even with empty shelves. It costs &minus;1 Reputation and is repaid +30% at the next dawn. You can&rsquo;t hold a marker and an advance at once.</li>
        <li><b>Second look is free.</b> Appraise an item and its Séance costs no ⚡ (and the other way round).</li>
        <li><b>Buyer tells.</b> You see each buyer&rsquo;s type, what they collect, and how they&rsquo;re dressed. Patience shows as a mood (&ldquo;tapping their foot&rdquo;), and Tourists only say their favourite kind at midnight. <b>🔎 Size them up</b> (1⚡, free for a ❤️ regular) to see exact patience and a price range for each item on your shelves (their true top is inside it).</li>
        <li><b>Requests have priority.</b> If an item fits an open request (📜 on your shelf), the game warns you before you sell it to someone else for less.</li>
        <li><b>Estate sets.</b> Every item once belonged to one of four ghosts this run (&ldquo;from the estate of&hellip;&rdquo;). Hold three from the same estate at once for +2 Reputation and +4 Soul Ink.</li>
        <li><b>Midnight curses.</b> Known cursed stock shows what it may cost you tonight. A 15g Salt Jar stops one curse. Sister Odile can cleanse one known curse a night.</li>
        <li><b>Night 7: the Collector.</b> Instead of rent, you haggle over the Debt (above a normal rent, and it grows with your wealth). You get a fixed number of <b>offers</b> (5 at Haunting 0), shown as &ldquo;N of 5 offers left&rdquo;. He won&rsquo;t settle before round 4 at Haunting 0 (round 2 at higher levels). After that he accepts any offer at or above his asking price, and gives change. One total counts everywhere: gold + items at his appraisal + the demanded item&rsquo;s credit. The <b>price strip</b> shows every round: your offer, his reply, and how his <b>ask falls</b> (▼) while his hidden <b>floor rises</b> (▲). They meet at his floor, usually after 3&ndash;4 rounds. Offers under half his floor are insults and cost two offers; so does a forgery. Each floor rise is itemised in the strip. He <b>demands</b> one item: put it on the table for a flat discount; hold it back and his floor rises twice as fast. Round 2: a regular may vouch for you (or against you). He inspects one of your items (round 2 at H0, round 3 above) and calls out a fake or a curse. Once he is at his floor he offers a <b>coin</b>: heads you pay half his floor, tails you pay his price <i>and</i> he keeps your best piece. Run out of offers and he takes his full claim, fire-selling your shelves at 40% of his appraisal (the warning shows what you&rsquo;d keep). Selling him your soul ends the run as a loss.</li>
        <li><b>🗝️ Relics.</b> Rule-changing curios you keep between runs: pick one after facing the Collector, trade a legend for one, or buy them in the Back Room. Equip 1 (2 after your first win, 3 after three) on the New Run screen. Off in the Daily and Weekly.</li>
        <li><b>✨ Legends.</b> Each run has one legend in pieces. Around night 2&ndash;4 a seller brings the first fragment; the next night a regular brings the second and asks about it. Hold both, then assemble it in the brief or at the witching hour: keep it (a big sale, and a legend-hunter comes) or trade it for a relic. Fragments are worth little to anyone else.</li>
        <li><b>📚 Codex.</b> Everything you meet goes in the Codex (title screen, HUD, end screen): items and ghosts per district, regulars, events, omens, relics, legends. Undiscovered entries are silhouettes. Each completed page pays Ink, a title, or a small starting perk.</li>
        <li><b>Run modifiers &amp; achievements.</b> Optional modifiers on the New Run screen make runs harder for more Soul Ink. Achievements pay Ink once.</li>
        <li><b>Haunting levels.</b> Win a run to unlock higher difficulty. Each level raises rent and makes sellers stingier. Level 1 removes the <i>guaranteed</i> Desperate seller, level 2 the +1 Focus bonus, level 3 costs &minus;1 Focus. Each level brings a different Collector: Ascendant (price climbs faster), Demanding (no deal without his item), the Widow (cursed items only), the Auditor (gold only).</li>
        <li><b>Districts.</b> Pick one on the New Run screen. Each has its own ghosts, items and events, a different mix of buyers and sellers, and one rule quirk shown on its card and in the night-1 brief. Waterlogged items (The Docks) sell for 15% less, so their asks are 30% lower.</li>
        <li><b>Night omens.</b> From night 2, about one night in three has an omen that changes the rules for that night only. You&rsquo;re told at the previous witching hour (🔭) and again in the brief.</li>
        <li><b>Upgrades</b> open on night 3 (the Salt Jar any time): early gold is better spent on stock.</li>
        <li><b>Rehearse the Collector</b> in the Back Room to practise the night-7 haggle without playing a whole run.</li>
        <li><b>📜 The Long Lease.</b> A four-week campaign (5/6/6/7 nights). Each week ends with a boss: the Collector, Inspector Grimshaw (audit), Madame Vex (auction) and the Landlord, or Death if you sold your soul or more than 3 curses. Between weeks, leftover stock sells at 60% and you keep 150g + 25% of the rest (the remainder is your lease deposit, which scores). Then you pick a relic, a district and a lease clause.</li>
        <li><b>🏰 The Landlord &amp; 💀 Death (v2.1).</b> The Landlord: hand over his demands, then three rounds where you let each grievance go or argue it (odds from Reputation); regulars at 2+ ❤️ are one-time co-signer cards. Pay, then renew or try to buy the shop. Death: a best-of-five card duel; each sin is one of his cards, your regulars, relics, candles and fare are yours, and you can cut the deck once. The 🕯️ Sins chip counts your sins; in week 4 you can atone. Test saves: <code>?lease=w2</code>, <code>?lease=w3</code>, <code>?lease=w4</code>.</li>
        <li><b>🕯️ Sins (v2.2).</b> A cursed item leaving your shop for money is a sin, unless an Occultist takes it (or the Landlord asks for a curse). Burned leftovers, Grimshaw&rsquo;s confiscations and curses you hand Death are not. At 4 sins, Death replaces the Landlord. The Landlord&rsquo;s bill follows your gold + stock; letting grievances go calms him, losing arguments annoys him, and your deposit pays toward the deed. Debug links run in a 🧪 test slot.</li>
        <li><b>Weekly Challenge.</b> One fixed seed, shopkeeper and two modifiers for the whole ISO week. Your best score is kept on this device; copy the result to compare with friends.</li>
      </ul>
      <button class="btn primary" data-act="closemodal">Got it</button>`);
    if (ui.modal === 'news') return shell(`
      <h2>What&rsquo;s new in v${P.VERSION}</h2>
      <h3>v2.2: pre-share polish</h3>
      <ul>
        <li><b>🏰 A Landlord you can beat:</b> his bill now follows what you can pay (85% of your gold + fire-sale stock, plus 10% of the lease). Letting a grievance go <b>calms</b> him (next raise halved, +5% deed odds); losing an argument <b>annoys</b> him (next raise +25%). The best answer is marked. Your <b>lease deposit pays toward the deed</b>.</li>
        <li><b>🕯️ One sin rule:</b> every cursed item that leaves your shop for money is a sin (buyers, Fences, Junk ghosts, fire sales, requests, the Collector, the Landlord) unless it goes to an <b>Occultist</b> (Brother Ash too). Curses on the shelf are tagged "sin, except Occultists"; every known curse asks first and every sin is toasted.</li>
        <li><b>Bosses:</b> Grimshaw: owning up to a clean item costs 40&ndash;50g, and 3 honest confessions also earn his Seal; stolen goods carry a 🧤 tag. Vex: her 💘 lot is lot 2 or 3, she pays 20% more for it, it counts 1.5, Read Her gives a range (2 Focus). Death: his last card is <b>the Reaper</b>, a 7 that ties go to.</li>
        <li><b>🧪 Test mode:</b> debug links (<code>?lease=w2..w4</code>, <code>?boss=…</code>) play in a separate slot and never touch your real save.</li>
        <li>One-time tips, a "How the lease works" card, a Codex endings gallery, a <b>weekly lease</b> seed, and the dawn gold now matches the HUD.</li>
      </ul>
      <h3>v2.1: real finales</h3>
      <ul>
        <li><b>🏰 The Landlord is a fight:</b> meet his demands (~15% off each), then three rounds of grievances. Let each one go or ⚖️ argue (odds shown). Your regulars are one-time co-signer cards: a discount, a block or an extra round. Then renew safely, or try to <b>buy the shop</b>.</li>
        <li><b>💀 Death plays cards:</b> best of five. Your sins are his cards; your regulars, relics, candles and fare are yours. Every card shows its odds, and you can cut the deck once. In week 4 you can atone.</li>
        <li><b>🕯️ Sins chip</b> on the HUD, and a confirm before you sell a known curse. <b>📜 Deliver</b> buttons on the requester&rsquo;s card and on the shelf.</li>
        <li>Interlude relics suit the weeks ahead (7 new lease-only relics), 3 clauses to choose from, stolen-goods tells, Grimshaw&rsquo;s live bill, a 💘 lot Vex wants, a 📒 Lease ledger, and fixes (requesters buy what they asked for, size-up picks a buyer, Bestiary count, Docks unlock, eviction night).</li>
      </ul>
      <h3>v2.0: 📜 The Long Lease</h3>
      <ul>
        <li><b>A four-week campaign</b> (5/6/6/7 nights) from the title screen. It is saved after every night, so you can Continue later.</li>
        <li><b>A boss every week:</b> 🎩 the Collector, then 🧐 Inspector Grimshaw&rsquo;s audit (swear each item is clean or own up), then 🦊 Madame Vex&rsquo;s three-lot auction (she poaches a regular if she wins), then 🏰 the Landlord: the whole lease plus three demands. If you sold your soul or more than 3 curses, 💀 Death comes instead.</li>
        <li><b>Between weeks:</b> leftover stock sells at 60%. You keep 150g plus 25% of the rest, and the remainder goes into your lease deposit. Pick a relic, next week&rsquo;s district and a lease clause (a perk with a catch), and read the Landlord&rsquo;s letter.</li>
        <li>Relics (up to 3 slots), regulars, upgrades, debts and sins carry over. Lose a week and the lease ends, but you keep Ink and Codex. At Haunting 0 you can retry the week.</li>
      </ul>
      <h3>v1.8.1: round 9 polish</h3>
      <ul>
        <li><b>🎩 The Collector:</b> a forgery now costs two offers, like an insult. The price strip lists each floor rise on its own line (every round / demand held back / forgery). A called-out fake leaves the table, and offering a known fake asks first. Your offer, his strip and the Accept button now show one total, with gold, items and demand credit underneath. The coin warns when even heads would force a fire sale. At Haunting 0 he settles from round 4, and inspects an item in round 2.</li>
        <li><b>✨ Legends:</b> the rumour says &ldquo;tomorrow night&rdquo;. Fragments get a gold frame (&ldquo;worthless alone, priceless together&rdquo;). A passed fragment comes back once, dearer. A ✨ HUD chip tracks an open trail.</li>
        <li><b>🗝️ Relics:</b> pick one starting relic for free on the New Run screen. The Debtor&rsquo;s Ledger now also raises your credit line (advances up to 50%, marker +50%).</li>
        <li><b>Midnight:</b> size up any of tonight&rsquo;s buyers, not just the one in front of you. A buyer with one shot left names their price once instead of walking. Each buyer buys one item. A warning before midnight lists cursed stock still on your shelves.</li>
        <li>The Codex uses district names (The Docks, The Carnival).</li>
      </ul>
      <h3>v1.8: the Collector, relics, legends, codex</h3>
      <ul>
        <li><b>🎩 The Collector, rebuilt.</b> Labelled offers (&ldquo;3 of 5 offers left&rdquo;), a price strip with his falling ask and rising floor, change when you overpay, a flat discount for his demanded item (his floor climbs faster without it), a round-3 inspection, and a coin only at his floor with a real stake. A warning before your last offers shows exactly what walking away would cost. Aim: 3&ndash;4 tense rounds.</li>
        <li><b>🗝️ 12 relics</b> that bend the rules (Cracked Monocle, Debtor&rsquo;s Ledger, Ghost Lantern, Haggler&rsquo;s Bell, Black Cat Statue, Collector&rsquo;s Calling Card and more). Pick one after facing the Collector, or buy with Ink. 1&ndash;3 slots.</li>
        <li><b>✨ Legends:</b> one per run, told over three nights. Find both fragments, assemble, then keep it or trade it for a relic.</li>
        <li><b>📚 The Codex:</b> every item, ghost, regular, omen, event, relic and legend, page by page, with rewards.</li>
        <li><b>Round 8 fixes:</b> request payouts are tax-free on Tax Night; events favour the district&rsquo;s own set; Size up shows price ranges (exact with the Monocle) and lists the top prices; the hold hint appears the moment you can&rsquo;t afford a seller; +1 Focus from night 1 at Haunting 0&ndash;1; Back Room rehearsal links fixed.</li>
      </ul>
      <h3>v1.7: variety</h3>
      <ul>
        <li><b>🗺️ Four districts</b>, each with its own ghosts, items, regulars, witching-hour events and one rule quirk: 🏚️ Old Town, 🎩 Gaslight Row, ⚓ The Docks (💧 waterlogged bargains), 🎪 The Carnival (tourists and fakes). Two are open now; unlock the others with Ink (or a win, for the Carnival). The Weekly picks one for everyone.</li>
        <li><b>🌙 Night omens</b> on about one night in three: Blood Moon, Fog, Festival of Lanterns, Market Day, Tax Night, Full Moon, Still Night, Downpour. Each is announced the midnight before and in the brief.</li>
        <li><b>Three times the content:</b> 110 items, 131 named ghosts, 25 events. Your title screen counts what you&rsquo;ve discovered.</li>
        <li><b>🎭 Rehearse the Collector</b> from the Back Room (or <code>?boss=1</code>): jump to night-7 dawn with typical gold and stock. No Ink, no stats.</li>
        <li><b>Round 7 fixes:</b> the recap now flags good flips you passed on; Gus&rsquo;s rent is +20% (was +25%) and his card says what the extra 50g is for; upgrades open on night 3 (Salt Jar any time); the first Size up each night is free; the marker costs 15% from night 4 and is repaid in two halves; no event repeats within 3 nights (goodbye, nightly tax man); the hold deposit is offered whenever you&rsquo;re short.</li>
      </ul>
      <h3>v1.6: credit, tells and recaps</h3>
      <ul>
        <li><b>📜 Request warning:</b> selling a request item to someone else for less now asks first (&ldquo;Pemberton would pay ~112g&rdquo;).</li>
        <li><b>✍️ The marker:</b> a once-per-run unsecured loan (&minus;1 Rep), usable even with empty shelves or in a fire sale. Your shelves show tonight&rsquo;s credit at dusk.</li>
        <li><b>Rent on nights 5&ndash;6 is a little softer</b> (75g / 98g, was 79g / 104g).</li>
        <li><b>⚡ Second look is free:</b> Appraise + Séance on the same item costs 1⚡ total.</li>
        <li><b>🔎 Buyer tells:</b> patience shows as a mood and Tourists keep their favourite kind secret until midnight. Size a buyer up to see exact patience and what they&rsquo;d pay.</li>
        <li><b>📊 Night recap:</b> your best flip and one missed chance each night.</li>
        <li><b>🖼️ Share card:</b> the night you fell, an epitaph, your best flip, regulars befriended, and &ldquo;Beat my score&rdquo;.</li>
        <li><b>🗓️ Weekly saves:</b> Continue on a weekly run shows the briefing with Continue / Restart.</li>
      </ul>
      <h3>v1.5: kinder early nights</h3>
      <ul>
        <li><b>Rent is 10% lower</b>, and Haunting rent rises gently: +6% at H1, +14% at H2 (was +12% per level).</li>
        <li><b>Someone always buys:</b> every night has a Fence or a new 🧺 <b>Junk Ghost</b> who takes anything. Their cards say how much they pay (&ldquo;takes up to ~70% of true worth&rdquo;).</li>
        <li><b>🏦 Pawn advance:</b> borrow against your shelves to bridge one night (repay +30% at the next dawn).</li>
        <li><b>A fifth seller</b> from night 4, so the extra Focus has somewhere to go. Night 1 always has at least two sellers you can afford.</li>
        <li>Requests pay 1.3&ndash;1.8&times; (still capped at double what you paid).</li>
        <li><b>Weekly briefing</b> before the Weekly Challenge, and a <b>🖼️ result card</b> image to download or copy after any run.</li>
        <li>Estate sets show progress in the brief and on the buy screen, and celebrate when completed. The Bestiary shows rough rates from 2 samples.</li>
        <li>Fixes: run modifiers no longer stay selected between runs (the start button lists what&rsquo;s on). Haunting text now says H1 removes only the <i>guaranteed</i> Desperate seller.</li>
      </ul>
      <h3>v1.4 highlights</h3>
      <h3>The Collector, rebuilt</h3>
      <ul>
        <li>The Debt is now well above a normal rent and <b>grows with your wealth</b>. His floor <i>and</i> his asking price rise every round. Stalling costs you.</li>
        <li>He <b>demands one item</b>, ideally one a trusting regular saved for you. At half patience comes a <b>twist</b>: a regular vouches for you (or against you), and a double-or-nothing coin.</li>
        <li><b>Five Collectors</b>, one per Haunting level: Classic, Ascendant, Demanding, the Widow (cursed items only), the Auditor (gold only).</li>
        <li>Every gold you save off his claim adds to your <b>score and Soul Ink</b>.</li>
      </ul>
      <h3>New</h3>
      <ul>
        <li><b>🗓️ Weekly Challenge:</b> same seed, shopkeeper and modifiers for everyone all week. Local best score and a copyable result.</li>
        <li><b>Sister Odile cleanses</b> one known curse a night: the item turns clean, worth 15% more, plus a 10g tip.</li>
        <li><b>Estate sets:</b> hold three pieces from the same ghost&rsquo;s estate for +2 Reputation and +4 Ink.</li>
        <li>Curse preview: known cursed stock shows what it may cost at midnight, and the report tells you when a Salt Jar would have saved you.</li>
      </ul>
      <h3>Balance &amp; fixes</h3>
      <ul>
        <li>Requests pay less (1.1&ndash;1.8&times;) and never more than double what you paid. Sellers open about 10% higher.</li>
        <li>Higher Haunting removes the Desperate seller (level 1+) and the night-4 Focus bonus (level 2+).</li>
        <li>The nightly cheap seller is now honestly labelled <b>Desperate</b>: cheap, not safe. &ldquo;Bargain ask&rdquo; is now &ldquo;Low ask&rdquo;.</li>
        <li>Items a buyer won&rsquo;t take are clearly struck out with a <b>WON&rsquo;T BUY</b> stamp.</li>
        <li>Achievement pop-ups wait until dawn instead of interrupting a haggle.</li>
      </ul>
      <button class="btn primary" data-act="closemodal">Nice</button>`);
    if (ui.modal === 'ach') {
      const rows = Object.entries(P.ACH).map(([id, a]) => { const got = save.ach && save.ach[id]; return `<div class="qchip ${got ? '' : 'past'}"><span class="i">${got ? a.icon : '🔒'}</span><span><b>${esc(a.name)}</b> ${a.ink ? `<span class="tag gold">+${a.ink} ✒️</span>` : ''}${got ? ' <span class="tag good">earned</span>' : ''}<br><span class="dim">${esc(a.desc)}</span></span></div>`; }).join('');
      return shell(`<h2>🏆 Achievements</h2><div class="queue" style="flex-direction:column">${rows}</div><button class="btn primary" data-act="closemodal">Close</button>`);
    }
    if (ui.modal === 'weekly') {
      const w = thisWeek(), C = P.CHARS[w.char], cont = !!(ui.weeklyCont && G && G.weekly && !['over', 'win'].includes(G.phase));
      const pv = E.newRun({ seedStr: w.seed, char: w.char, asc: 0, meta: {}, mods: w.mods, weekly: w.week, district: w.district }), WD = P.DISTRICTS[w.district];
      const rents = [1, 2, 3, 4, 5, 6].map((n) => E.rentFor(pv, n));
      const best = save.weekly[w.week];
      return shell(`<h2>🗓️ Weekly Challenge · ${w.week}</h2>
        <div class="wk-brief">
          <div class="wk-row"><span class="wk-ico">${C.avatar}</span><div><b>${esc(C.name)}</b><div class="dim">${C.blurb}</div></div></div>
          <div class="wk-row"><span class="wk-ico">${WD.icon}</span><div><b>${esc(WD.name)}</b><div class="dim">${esc(WD.quirk)}</div></div></div>
          <div class="wk-mods">${w.mods.map((m) => `<div class="modchip on"><b>${P.MODS[m].icon} ${esc(P.MODS[m].name)}</b><span>${esc(P.MODS[m].desc)}</span></div>`).join('')}</div>
          <div class="sum"><div><b>${pv.gold}g</b><span>starting gold</span></div><div><b>${rents[0]}g</b><span>night-1 rent</span></div><div><b>${best != null ? best : '—'}</b><span>your best this week</span></div></div>
          <div class="dim">Rent: ${rents.join(' / ')}g, then the Collector. Haunting 0, no Back Room bonuses: everyone plays the same shop, the same ghosts and the same seed (${esc(w.seed)}) until Sunday.</div>
        </div>
        ${cont ? `<div class="hint">You have a weekly run in progress${G.weekly !== w.week ? ' from <b>' + esc(G.weekly) + '</b> (an older week)' : ''}: night ${G.night}, ${G.gold}g.</div>` : ''}
        <div class="actions">${cont ? `<button class="btn primary big" data-act="weeklycont">▶ Continue (night ${G.night})</button><button class="btn danger" data-act="weeklyrestart">↺ Restart ${esc(w.week)}</button>` : '<button class="btn primary big" data-act="weeklygo">Open the shop 🕯️</button>'}<button class="btn ghost" data-act="closemodal">Not now</button></div>`);
    }
    if (ui.modal === 'card') return shell(`<h2>🖼️ Your result card</h2><canvas id="cardCanvas" width="1200" height="630" class="card-canvas"></canvas>
      <div class="actions"><button class="btn primary" data-act="carddl">⬇️ Download PNG</button><button class="btn teal" data-act="cardcopy">📋 Copy image</button><button class="btn ghost" data-act="closemodal">Close</button></div>`);
    if (ui.modal === 'sinwarn' && ui.pending) {
      const p = ui.pending, n = E.campSins(G.campaign, G);
      const verb = { buyer: 'Sell it to ' + esc(p.who), fire: 'Dump it in the fire sale', request: 'Hand it over for the request', collector: 'Hand it to the Collector', landlord: 'Hand it to the Landlord' }[p.to] || 'Pass it on';
      const btn = { buyer: 'Sell anyway', fire: 'Dump it anyway', request: 'Deliver anyway', collector: 'Offer it anyway', landlord: 'Hand it over anyway' }[p.to] || 'Go ahead';
      return shell(`<h2>🕯️ Passing on a known curse is a sin</h2>
        <p>Your ${p.it.icon} <b>${esc(p.it.name)}</b> is cursed. ${verb} and Death writes it down: <b class="${n + 1 > 3 ? 'red' : 'gold'}">+1 sin, ${n + 1}/3</b>.</p>
        <p>${n + 1 > 3 ? '<b class="red">That is past 3: Death comes instead of the Landlord on the last night of the lease</b> (unless you atone in week 4).' : 'At 4 sins, Death comes instead of the Landlord on the last night of the lease.'} <b>The rule:</b> only Occultists (and the Widow Collector) take curses without a sin. Every other buyer, a fire sale, a request, the Collector and the Landlord all count.</p>
        <div class="actions"><button class="btn primary" data-act="closemodal">Keep it</button><button class="btn danger" data-act="sinanyway">${btn} (+1 sin)</button></div>`);
    }
    if (ui.modal === 'ledger' && ui.ledgerS) return shell(ledgerHtml(ui.ledgerS));
    if (ui.modal === 'qwarn' && ui.pending) {
      const p = ui.pending;
      return shell(`<h2>📜 Wait: that&rsquo;s a request item</h2>
        <p><b>${esc(p.q.name)}</b> would pay <b class="gold">~${p.q.pay}g</b> for your ${p.it.icon} <b>${esc(p.it.name)}</b> (open request, due night ${p.q.q.due}).</p>
        <p>${esc(G.cur.b.name)} is about to get it for <b>${p.price}g</b>. That&rsquo;s <b class="red">${p.q.pay - p.price}g less</b>.</p>
        <div class="actions"><button class="btn primary" data-act="closemodal">Keep it for ${esc(p.q.name)}</button><button class="btn danger" data-act="sellanyway">Sell anyway</button></div>`);
    }
    if (ui.modal === 'stats') return shell(`
      <h2>Stats</h2><div class="sum"><div><b>${save.runs}</b><span>Runs</span></div><div><b>${save.wins}</b><span>Wins</span></div><div><b>${save.best}</b><span>Best score</span></div><div><b>${save.bestNights}</b><span>Most nights</span></div><div><b>${save.totalProfit}g</b><span>Lifetime profit</span></div><div><b>${save.ink}</b><span>Ink</span></div></div>${discoveryLine('in-stats')}
      <p><button class="btn" data-act="reset">Reset all progress</button> <button class="btn primary" data-act="closemodal">Close</button></p>`);
    if (ui.modal === 'menu') return `<div class="modal-bg"><div class="panel modal col" data-modal-panel="1">
      <h2>Paused</h2><button class="btn primary" data-act="closemodal">Resume</button><button class="btn" data-act="how">How to play</button><button class="btn" data-act="news">What&rsquo;s new</button><button class="btn" data-act="codex">📖 Ghost Bestiary</button>${G && G.campaign ? '<button class="btn" data-act="ledger">📒 Lease ledger</button>' : ''}<button class="btn" data-act="mute">${A.muted ? '🔇 Sound off' : '🔊 Sound on'}</button><button class="btn" data-act="title">Save &amp; quit to title</button><button class="btn danger" data-act="abandon">Abandon run</button></div></div>`;
    return '';
  }

  /* ---- game ---- */
  function sinsChip(s) { // v2.1: always visible in the lease, with a label and a tooltip
    const C = s.campaign, n = E.campSins(C, s), soul = C.soul || s.soulSold;
    return `<div class="chip sins ${n > 3 || soul ? 'bad' : n === 3 ? 'warn' : ''}" title="Sins: every cursed item you sell to a buyer who isn&rsquo;t an Occultist, a Fence or a Junk ghost (known curse or not). At 4 sins, or with a sold soul, Death comes instead of the Landlord in week 4. In week 4 you can atone.">🕯️<small> Sins ${n}/3${soul ? ' · soul sold' : ''}</small></div>`;
  }
  function hud() {
    const s = G, L = E.lastNight(s), due = E.dueFor(s, Math.min(s.night + (s.phase === 'perk' ? 1 : 0), L));
    const nights = Array.from({ length: L }, (_, i) => '<i class="' + (i + 1 < s.night ? 'done' : i + 1 === s.night ? 'now' : '') + '"></i>').join('');
    return `<div class="hud">${DEV ? '<div class="chip dev-chip" title="Test mode: a separate save slot. Your real save is untouched.">🧪<small> test</small></div>' : ''}
      ${s.campaign ? `<div class="chip lease-chip" title="The Long Lease: week ${s.campaign.week} of 4">📜<small> W${s.campaign.week}/4</small></div>` : ''}<div class="chip"><div class="nights" title="Night ${s.night} of ${L}">${nights}</div></div>
      <div class="chip" id="goldchip">🪙 ${s.gold}g</div>
      <div class="chip" title="Reputation: affects customers and prices">⭐ ${s.rep}<small>/10</small></div>
      <div class="chip" title="Focus: spent on Appraise, Séance, Read Them">⚡ ${pips(s.focus, Math.max(s.focus, E.focusMax(s)))} </div>
      <div class="chip" title="Rent due at dawn">🏚️ ${due}g<small> due</small></div>${s.campaign ? sinsChip(s) : ''}${E.nmod(s) && s.night <= L && s.phase !== 'boss' ? `<div class="chip omen" title="${esc(P.NIGHT_MODS[E.nmod(s)].name + ': ' + P.NIGHT_MODS[E.nmod(s)].desc)}">${P.NIGHT_MODS[E.nmod(s)].icon}<small> ${esc(P.NIGHT_MODS[E.nmod(s)].name)}</small></div>` : ''}${s.practice ? '<div class="chip omen">🎭<small> rehearsal</small></div>' : ''}${(() => { const L = E.legendInfo(s); return L && L.open ? `<div class="chip legend-chip" title="${esc(L.name + ': ' + (L.step || 'a legend in pieces'))}">✨<small> ${L.have.filter(Boolean).length}/2</small></div>` : ''; })()}${(s.relics || []).length ? `<div class="chip relics">${s.relics.map((id) => relicChip(id)).join('')}</div>` : ''}
      <button class="chip codex-chip" data-act="book" title="Codex: everything you have discovered">📚 ${codexNow().pct}%</button>
      <button class="btn sm menu-btn" data-act="menu" aria-label="Menu">☰</button></div>`;
  }

  function shelf() {
    const s = G, max = E.shelfMax(s), selling = s.phase === 'sell' && s.cur && !s.cur.done;
    const slots = s.inv.map((it) => {
      const mk = [];
      if (it.appraised) mk.push(it.real ? '<span class="tag good">✅ real</span>' : '<span class="tag bad">❌ fake</span>');
      if (it.seanced || (it.whispered && it.cursed)) mk.push(it.cursed ? '<span class="tag cursed" title="' + (s.campaign ? 'Passing this on is a sin unless it goes to an Occultist' : 'Cursed') + '">👻 cursed' + (it.whispered ? ' (whispers)' : '') + '</span>' + (s.campaign ? '<span class="tag sin-tag" title="Passing this on is a sin unless it goes to an Occultist">🕯️ sin, except Occultists</span>' : '') : '<span class="tag good">✨ clean</span>');
      else if (it.chill) mk.push('<span class="tag">💨 chill</span>');
      if (it.cleansed) mk.push('<span class="tag good">🕯️ cleansed</span>');
      if (it.stolenKnown) mk.push('<span class="tag bad hot" title="Stolen goods: Grimshaw confiscates them">🧤 stolen</span>');
      else if (s.campaign && stolenTell(it)) mk.push(`<span class="tag bad" title="A tell: it may be stolen. Appraise makes sure.">🧤 ${stolenTell(it)}?</span>`);
      if (it.wet) mk.push('<span class="tag wet" title="Buyers pay 15% less">💧 waterlogged</span>');
      if (s.boss && !s.boss.done && s.boss.demandId === it.id) mk.push('<span class="tag gold">🎩 he demands this</span>');
      const setN = E.setCount(s, it.from);
      const setTag = it.from && setN >= 2 ? `<div class="sub estate ${s.setsDone && s.setsDone[it.from] ? 'done' : ''}">📜 ${Math.min(3, setN)}/3 of ${esc(it.from)}&rsquo;s estate</div>` : '';
      const fragL = it.frag ? '<div class="sub frag-l">✨ Worthless alone, priceless together</div>' : it.legendary ? '<div class="sub frag-l">✨ A legend, whole again</div>' : '';
      const body = `<span class="ico">${it.icon}</span><span class="slot-body"><div class="nm">${esc(it.name)}</div>${fragL}<div class="sub">${cat(it.cat).icon} ${it.condLabel} · paid ${it.paid}g</div>${setTag}<div class="sub">~${it.est[0]}–${it.est[1]}g${it.appraised ? ' · worth ' + E.worth(it) + 'g' : ''}</div>${mk.length ? '<div class="mks">' + mk.join('') + '</div>' : ''}</span>`;
      const fc = (it.frag || it.legendary ? ' frag' : '') + (s.phase === 'inspector' && E.auditItem(s) && E.auditItem(s).id === it.id ? ' audit-now' : '') + (it.stolenKnown ? ' stolen' : '');
      if (s.phase === 'firesale') return `<button class="slot${fc} ${it.whispered ? 'whispered' : ''}" data-act="fire" data-id="${it.id}">${body}<span class="firev">Dump for ${E.fireValue(it)}g${knownCurse(it) && s.campaign ? ' · 🕯️ +1 sin' : ''}</span></button>`;
      if (s.phase === 'boss' && !s.boss.done && !E.bossTakes(s, it)) { const V = E.bossVariant(s); const why = V.goldOnly ? 'gold only' : s.boss.owned.includes(it.cat) ? 'he already owns ' + cat(it.cat).label.toLowerCase() : 'cursed items only'; return `<div class="slot unwanted">${body}<span class="nobuy">WON&rsquo;T TAKE</span><span class="firev dim">⛔ ${why}</span></div>`; }
      if (s.phase === 'boss' && !s.boss.done) { const on = ui.table.includes(it.id); return `<button class="slot ${on ? 'sel' : ''}" data-act="table" data-id="${it.id}">${body}<span class="firev">${it.appraised && !it.real ? '⚠ known fake: he’ll spot it' : (on ? '✔ on table · ' : '+ ') + (it.appraised ? bossShown(it) + 'g' : '~' + bossShown(it) + 'g?')}</span></button>`; }
      if (selling) { const blk = E.sellBlock(s, s.cur.b, it); const q = !blk && E.questFor(s, it); const sz = !blk && s.cur.sized ? sizeTxt(it) : ''; return `<button class="slot${fc} ${ui.sel === it.id ? 'sel' : ''} ${it.whispered ? 'whispered' : ''} ${blk ? 'unwanted' : ''}" data-act="selitem" data-id="${it.id}">${body}${blk ? `<span class="nobuy">WON&rsquo;T BUY</span><span class="firev dim">✖ ${esc(blk)}</span>` : sz ? `<span class="firev">🔎 ${sz}</span>` : ''}${q ? `<span class="qflag" title="Fits ${esc(q.name)}&rsquo;s open request">📜 ${esc(q.name)} · ${q.pay}g</span>` : ''}</button>`; }
      const qd = ['brief', 'midnight'].includes(s.phase) ? E.questFor(s, it) : null;
      return selling ? '' : `<div class="slot${fc} ${it.whispered ? 'whispered' : ''}">${body}${qd ? `<button class="btn sm teal slot-deliver" data-act="deliver" data-q="${qd.q.id}" data-id="${it.id}">📜 Deliver to ${esc(qd.name)} · ${qd.pay}g</button>` : ''}</div>`;
    });
    const emptyN = max - s.inv.length;
    for (let i = 0; i < emptyN; i++) slots.push('<div class="slot empty dim desktop-empty">empty shelf</div>');
    if (emptyN) slots.push('<div class="slot empty dim mobile-empty">' + emptyN + ' empty</div>');
    return `<aside class="panel shelf"><h3><span>🗄️ Your shelves</span><span class="dim">${s.inv.length}/${max}</span></h3>${curseRiskLine()}${creditLine()}<div class="inv">${slots.join('')}</div></aside>`;
  }
  function curseRiskLine() {
    const s = G; if (!s || s.phase === 'boss' || s.night >= E.lastNight(s) && s.phase !== 'buy' && s.phase !== 'sell' && s.phase !== 'brief') return '';
    if (!['brief', 'buy', 'sell', 'midnight'].includes(s.phase) || (s.phase === 'midnight' && s.mid && s.mid.lines)) return '';
    const r = E.curseRisk(s); if (!r.n) return '';
    if (r.salt) return `<div class="curse-risk ok">🧂 ${r.n} known cursed item${r.n > 1 ? 's' : ''}: your Salt Circle keeps ${r.n > 1 ? 'them' : 'it'} quiet.</div>`;
    const jar = r.jar ? ' Your Salt Jar will stop the first one.' : ' A ' + E.upgradeCost(s, 'saltjar') + 'g Salt Jar stops one.';
    return `<div class="curse-risk">👻 Unsold curses at midnight: ${r.n} known. Each may cost <b>${r.lo}&ndash;${r.hi}g</b>, destroy the item, or cost 1 Focus.${jar}${E.canCleanse(s) || (s.charId === 'odile' && !(s.used && s.used.cleanse)) ? ' Odile can cleanse one.' : ''}</div>`;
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
    else if (s.phase === 'inspector') body = inspectorPanel();
    else if (s.phase === 'rival') body = rivalPanel();
    else if (s.phase === 'finale') body = finalePanel();
    else if (s.phase === 'over' || s.phase === 'win') return `<div class="end-wrap">${s.result && s.result.campaign ? (s.result.campaign.over ? leaseEndPanel() : weekEndPanel()) : endPanel()}</div>`;
    return hud() + `<div class="layout ${['sell', 'firesale', 'boss', 'inspector'].includes(s.phase) ? 'sellmode' : ''}"><div class="stage">${body}</div>${shelf()}</div>`;
  }

  function briefPanel() {
    const s = G, due = E.dueFor(s, s.night);
    const b = s.buyers.map((x) => {
      const d = P.BUYERS[x.type];
      let want = '';
      if (x.type === 'collector' || x.type === 'noble') want = ' wants only ' + cat(x.want).icon + ' ' + cat(x.want).label + (x.type === 'noble' ? ' (Good/Mint)' : '');
      else if (x.type === 'tourist' && x.want) want = (x.regId && E.rel(s, x.regId) >= 1) ? ' prefers ' + cat(x.want).icon + ' ' + cat(x.want).label + ' (a ❤️ regular told you; pays more)' : ' has a favourite kind <span class="dim">(they&rsquo;ll say at midnight; pays more for it)</span>';
      else if (x.type === 'tourist') want = ' will buy anything spooky';
      else if (x.type === 'occultist') want = ' wants only 👻 cursed items';
      const reg = x.regId ? ` · <b>${esc(x.name)}</b> ${relBadge(x.regId)}` : '';
      return `<div class="qchip"><span class="i">${d.icon}</span><span><b>${d.label}</b>${reg}${want} ${payLine(x)}<br><span class="dim">${esc(d.desc)}</span>${x.regId ? regMemory(x.regId) : ''}</span></div>`;
    }).join('');
    const D = E.district(s), om = E.nmod(s) && P.NIGHT_MODS[E.nmod(s)];
    return `<div class="phase-title"><h2>Night ${s.night} <span class="dim">of ${E.lastNight(s)}${s.campaign ? ' · week ' + s.campaign.week + '/4' : ''}</span></h2><span class="dim">${nightTitle(s)}</span><span class="tag district-tag" title="${esc(D.quirk)}">${D.icon} ${esc(D.name)}</span></div>
      ${om ? `<div class="panel omen-banner"><span class="ico">${om.icon}</span><div><b>Tonight: ${esc(om.name)}</b><div>${esc(om.desc)}</div></div></div>` : ''}
      ${s.campaign ? tip('sins') : ''}
      ${s.night === 1 ? `<div class="hint rule">${D.icon} <b>${esc(D.name)}</b>: ${esc(D.quirk)}</div>` : ''}
      <div class="panel col">
        <div class="row" style="flex-wrap:nowrap"><span style="font-size:2rem">🏚️</span><div><b>Rent at dawn: ${g(due)}</b>${E.loanDue(s, s.night) ? ` <span class="tag gold">incl. ${E.loanDue(s, s.night)}g ${s.loan.marker ? 'marker' : 'advance'}</span>` : ''}${E.isNmod(s, 'tax') ? ' <span class="tag bad">+10% of tonight&rsquo;s sales (Tax Night; request payouts are tax-free)</span>' : ''}<div class="dim">You have ${g(s.gold)}.${s.night === E.lastNight(s) ? ' <b class="red">' + (s.campaign && s.campaign.week < 4 ? 'Last night of the week.' : 'Final night.') + '</b>' : ''}</div></div></div>
        <div><b>🔮 Tonight&rsquo;s buyers (they arrive at midnight)</b><div class="queue" style="margin-top:8px;flex-direction:column">${b}</div></div>
        <div class="hint">${s.night <= 2 ? 'Tip: buy stock these buyers want, cheap enough to leave a profit. ' : ''}${s.sellers.length} sellers will visit you at dusk. You have ${s.focus} ⚡ Focus tonight.${s.night === 4 && s.asc < 2 ? ' <b>Late nights sharpen you: +1 Focus from now on.</b>' : ''}${s.asc >= 1 ? '' : ' One seller each night is <b>Desperate</b>: cheap, but not always safe.'}</div>
        ${s.campaign ? campForeshadow(s) : foreshadow(s)}${relicNotes(s)}
      </div>
      ${legendBox()}${estatesBox()}${cleanseBox()}${atoneBox()}${questsBox()}${loanBox()}${upgradesBox()}
      <button class="btn primary big" data-act="open">Open the shop 🔔</button>`;
  }

  function relicNotes(s) {
    const bits = [];
    if (E.hasRelic(s, 'card') && s.night >= 4 && s.bossWant) bits.push(`🃏 <b>Calling Card:</b> the Collector will demand your best <b>${cat(s.bossWant).icon} ${cat(s.bossWant).label}</b>. Keep a fine real one: on his table it takes a flat discount off his price.`);
    { const pk = (s.sellers || []).find((x) => x.peeked); if (pk && s.phase === 'brief') bits.push(`🏮 <b>Ghost Lantern:</b> as foreseen, ${esc(pk.name)} comes tonight with the ${pk.item.icon} ${esc(pk.item.name)}.`); }
    return bits.map((b) => `<div class="hint relic-note">${b}</div>`).join('');
  }
  function legendBox() {
    const s = G, L = E.legendInfo(s); if (!L || !L.step) return '';
    const can = E.canAssemble(s);
    return `<div class="panel col legend-box"><b>✨ Legend: ${L.icon} ${esc(L.name)}</b><div class="dim">${esc(L.step)}</div><div class="row frags">${L.frags.map((f, i) => `<span class="tag ${L.have[i] ? 'good' : ''}">${f[1]} ${esc(f[0])} ${L.have[i] ? '✔' : '…'}</span>`).join('')}</div>${can ? `<div class="actions"><button class="btn primary" data-act="assemble" data-c="keep">✨ Assemble &amp; keep it <span class="dim">(worth ~${E.LEGEND_VALUE(s.night)}g; a legend-hunter comes)</span></button><button class="btn teal" data-act="assemble" data-c="relic">🗝️ Assemble &amp; trade it for a relic</button></div>` : ''}</div>`;
  }
  function lanternBox() {
    const s = G, pk = s.peek; if (!pk || !E.hasRelic(s, 'lantern')) return '';
    return `<div class="panel col lantern-box"><b>🏮 The Ghost Lantern flickers&hellip;</b><div>Tomorrow&rsquo;s first seller: ${pk.avatar} <b>${esc(pk.name)}</b> with a ${pk.item.icon} <b>${esc(pk.item.name)}</b> <span class="dim">(looks ~${pk.item.est[0]}&ndash;${pk.item.est[1]}g)</span>.</div></div>`;
  }
  function foreshadow(s) {
    const Ln = E.lastNight(s);
    if (s.night < Ln - 1 || !s.bossOwned) return '';
    const owned = s.bossOwned.map((c) => cat(c).icon + ' ' + cat(c).label).join(' and ');
    const V = E.collectorFor(s), base = Math.round(E.rentFor(s, Ln) * 1.15);
    const vr = `<div class="dim" style="margin-top:4px">${V.icon} <b>${esc(V.name)}</b>: ${esc(V.rules)}</div>`;
    if (s.night === Ln - 1) return `<div class="hint rule">🎩 <b>Rumour:</b> a tall man in a top hat has been asking about your shop. Tomorrow at dawn, <b>the Collector</b> comes for the Debt instead of rent: at least ${g(base)}, more the richer you look, and he&rsquo;ll claim a quarter on top. He already owns the finest ${owned} &mdash; he won&rsquo;t take those as payment.${vr}</div>`;
    return `<div class="hint rule">💀 <b>Tonight is the last night.</b> At dawn the Collector comes for the Debt: at least ${g(base)} plus 30% of everything you own above that, and his first claim is 25% higher still. He takes gold and items, but not ${owned}. Keep a fine real piece: he likes to demand one.${vr}</div>`;
  }
  function questLine(q) {
    const R = P.REGULARS[q.regId], Q = P.QUESTS[q.regId];
    const what = Q.text.replace('{cat}', q.cat ? cat(q.cat).icon + ' ' + cat(q.cat).label : '');
    const note = Q.note.replace('{catl}', q.cat ? cat(q.cat).label.toLowerCase() : '');
    return `<b>${esc(R.name)}</b> ${what} by <b>night ${q.due}</b> &mdash; pays ${Q.pay}&times; ${Q.basis === 'worth' ? 'true worth' : 'its look-value'}, at most double what you paid <span class="dim">(${note})</span>`;
  }
  function questsBox() {
    const s = G, qs = (s.quests || []);
    const open = qs.filter((q) => q.state === 'open');
    const recent = qs.filter((q) => q.state !== 'open' && (q.due >= s.night - 1)).slice(-2);
    if (!open.length && !recent.length) return '';
    const rows = open.map((q) => {
      const fits = s.inv.filter((it) => E.questFits(s, q, it));
      const btns = fits.map((it) => `<button class="btn sm teal" data-act="deliver" data-q="${q.id}" data-id="${it.id}">Deliver ${it.icon} ${esc(it.name)} <span class="dim">(${E.questPay(it, P.QUESTS[q.regId], G)}g)</span> ${sinTag(it, P.REGULARS[q.regId].type === 'occultist' ? 'occultist' : 'request')}</button>`).join('');
      return `<div class="quest"><span class="i">${P.BUYERS[P.REGULARS[q.regId].type].icon}</span><div style="flex:1;min-width:0">${questLine(q)} ${relBadge(q.regId)}<div class="dim" style="font-size:.84rem">Reward: gold, +1 ❤️, +2 ✒️ Soul Ink. Missing the deadline costs ❤️.</div>${btns ? `<div class="row" style="margin-top:6px;gap:6px">${btns}</div>` : `<div class="dim" style="font-size:.84rem;margin-top:4px">Nothing on your shelves fits yet.</div>`}</div></div>`;
    }).join('');
    const done = recent.map((q) => `<div class="l ${q.state === 'done' ? 'good' : 'bad'}">${q.state === 'done' ? '✅ ' + esc(P.REGULARS[q.regId].name) + ' paid ' + q.paid + 'g for the ' + esc(q.item) + '.' : '❌ ' + esc(P.REGULARS[q.regId].name) + '&rsquo;s request failed.'}</div>`).join('');
    return `<div class="panel col"><h3 style="margin:0">📜 Requests</h3>${open.some((q) => s.inv.some((it) => E.questFits(s, q, it))) ? tip('deliver') : ''}${rows}${done ? `<div class="report">${done}</div>` : ''}</div>`;
  }
  function upgradesBox() {
    const s = G;
    const items = Object.entries(P.UPGRADES).map(([id, U]) => {
      const owned = s.ups && s.ups[id], can = E.canUpgrade(s, id), cost = E.upgradeCost(s, id);
      const early = s.night < E.upgradeFrom(id);
      return `<button class="upg ${owned ? 'owned' : ''}" data-act="upgrade" data-id="${id}" ${!can || s.gold < cost ? 'disabled' : ''}><b>${U.icon} ${U.name}</b><span>${U.desc}</span><span class="cost">${early ? '🔒 night ' + E.upgradeFrom(id) : owned && !can ? '✔ installed' : cost + 'g'}</span></button>`;
    }).join('');
    return `<details class="panel upgrades" ${ui.upOpen ? 'open' : ''}><summary><b>🛠️ Shop upgrades</b> <span class="dim">${s.night < 3 ? 'open on night 3: spend early gold on stock' : 'spend gold to make every night better'}</span></summary><div class="upg-grid">${items}</div></details>`;
  }

  function sellerTools(c) {
    const it = c.sel.item, s = G;
    const t = (id, ico, name, desc, done) => {
      const cost = E.toolCost(s, id);
      const blocked = E.toolBlocked(s, id);
      if (blocked && !done) return `<button class="btn tool" disabled title="${esc(blocked)}"><b>${ico} ${name}</b><span>🌫️ ${esc(blocked)}</span></button>`;
      return `<button class="btn tool" data-act="tool" data-id="${id}" ${done || c.done || s.focus < cost ? 'disabled' : ''}><b>${ico} ${name}</b><span>${desc} <span class="cost">${done ? '✔ done' : cost === 0 ? (id !== 'read' && (it.appraised || it.seanced) ? 'FREE · 2nd look' : 'FREE') : cost + '⚡'}</span></span></button>`;
    };
    return `<div class="tools">${t('appraise', '🔍', 'Appraise', 'Real or fake? True value.', it.appraised)}${t('seance', '🕯️', 'Séance', 'Is it cursed?', it.seanced)}${t('read', '👁️', 'Read Them', 'Their lowest price.', c.sel.read)}</div>${!it.appraised && !it.seanced ? '<div class="dim tool-note">💡 Second look is free: after Appraise, the Séance on the same item costs nothing (and vice versa).</div>' : ''}`;
  }

  function askSignal(ask, it) {
    const mid = (it.est[0] + it.est[1]) / 2;
    if (ask >= it.est[1] * 1.1 || ask >= mid * 1.35) return '<span class="tag bad">Steep ask</span>';
    if (ask <= it.est[0] * 0.95 || ask <= mid * 0.8) return '<span class="tag good" title="Low compared with how the item looks. It can still be fake or cursed.">Low ask</span>';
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

  function holdHint(c) { // v1.8 (round 8): live, the moment you can't afford the ask
    const s = G; if (s.gold >= c.ask) return '';
    if (s.hold) return `<div class="hint iou">🧾 You have ${s.gold}g; they ask ${c.ask}g. You already have something on hold tonight, so offer within your gold.</div>`;
    if (s.gold < E.holdDeposit(s)) return `<div class="hint iou">🧾 You have ${s.gold}g; they ask ${c.ask}g. Not even the ${E.holdDeposit(s)}g hold deposit fits: offer what you can.</div>`;
    return `<div class="hint iou live">🧾 <b>You have ${s.gold}g; they ask ${c.ask}g.</b> <b>Hold it till midnight</b> for a ${E.holdDeposit(s)}g deposit and pay the rest after your sales, or offer less: their lowest price may be within reach.</div>`;
  }
  function buyPanel() {
    const s = G, c = s.cur; if (!c) return '';
    const sel = c.sel, it = sel.item, def = P.SELLERS[sel.type];
    const badges = [];
    if (it.appraised) badges.push(it.real ? `<span class="tag good">✅ Genuine · worth ${E.worth(it)}g</span>` : `<span class="tag bad">❌ FAKE · worth ~${E.worth(it)}g (looks like ${it.base}g)</span>`);
    if (it.seanced) badges.push(it.cursed ? '<span class="tag cursed">👻 CURSED</span>' : '<span class="tag good">✨ Not cursed</span>');
    if (it.hot) badges.push('<span class="tag bad hot" title="Only stolen goods carry this tag. Grimshaw confiscates them.">🧤 No papers: stolen goods</span>');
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
        ${holdHint(c)}<div id="afford" class="afford"></div>
        <div class="actions"><button class="btn teal" data-act="offerbuy">Make offer</button><button class="btn ${countered ? 'primary' : ''}" data-act="payask" ${s.gold < c.ask ? 'disabled' : ''}>${countered ? 'Accept' : 'Pay'} ${c.ask}g</button>${s.gold < c.ask && !s.hold && s.gold >= E.holdDeposit(s) ? `<button class="btn" data-act="hold" title="Pay a deposit now, the rest at midnight">🧾 Hold till midnight (${E.holdDeposit(s)}g deposit)</button>` : ''}<button class="btn danger" data-act="dismiss">Send away</button></div></div>`;
    }
    return `<div class="phase-title"><h2>🌆 Dusk <span class="dim">· seller ${s.sIdx + 1}/${s.sellers.length}</span></h2></div>${s.night === E.lastNight(s) && s.sIdx === 0 && E.weekBoss(s) === 'collector' ? '<div class="hint rule">🎩 Across the street, a top-hatted shadow watches your door. The Collector is counting.</div>' : ''}
      <div class="queue">${queue}</div>
      <div class="panel col" id="sellercard">
        <div class="person"><div class="avatar ${sel.regId ? 'regular' : ''}">${sel.avatar}</div><div style="flex:1"><b style="font-size:1.1rem">${esc(sel.name)}</b> ${sel.regId ? relBadge(sel.regId) : ''}${sel.legend ? ` <span class="tag gold">✨ legend fragment ${sel.legend}/2</span>` : ''}${sel.peeked ? ' <span class="tag">🏮 foreseen</span>' : ''} ${sel.read || knownTell(sel) ? `<span class="tag">${def.label}</span>` : ''}<span class="pat">Patience ${pips(c.patience, sel.patience, 'p')}</span>
          <div class="dim" style="font-size:.88rem">${esc(sel.demeanor)}${knownTell(sel) && !sel.read ? ' <span class="tag gold">📖 known tell</span>' : ''}</div>
          ${sel.regId ? regMemory(sel.regId) + relEffects(sel.regId, 'seller') : ''}${!sel.read && !knownTell(sel) && G.freeTell > 0 ? '<button class="btn sm ghost peek" data-act="peek">📖 Free Bestiary peek <span class="dim">(names their type · 1 per run)</span></button>' : ''}${sel.favour ? `<div class="hint favour">❤️ ${esc(sel.favour)}</div>` : ''}${knownTell(sel) ? tellStats(sel.type) : ''}${c.newTell ? `<div class="hint favour">📖 New Bestiary entry: &ldquo;${esc(sel.demeanor)}&rdquo; = ${def.label}.</div>` : ''}
          <div class="bubble ${bubbleClass(c)}">${esc(c.msg)}</div></div></div>
        ${readBox}
        <div class="item ${risky ? 'has-frost' : ''} ${it.frag ? 'frag-card' : ''}">${it.frag ? '<div class="frag-line">✨ Legend fragment: worthless alone, priceless together</div>' : ''}<div class="ico-wrap"><div class="ico">${it.icon}</div>${risky ? '<span class="frost" title="A faint cold breath">💨</span>' : ''}</div><div><h3>${esc(it.name)}</h3><div class="row" style="gap:6px;margin:4px 0">${catTag(it.cat)}<span class="tag">${it.condLabel} condition</span></div><div class="dim from-line">Once owned by ${esc(it.from)}.${(() => { const n = E.setCount(G, it.from); return G.setsDone && G.setsDone[it.from] ? ' <span class="tag good">📜 set done</span>' : n >= 2 ? ' <span class="tag gold estate-hot">📜 completes ' + esc(it.from) + '&rsquo;s set! (+2 Rep, +4 Ink)</span>' : n === 1 ? ' <span class="tag">📜 2/3 of this estate</span>' : ''; })()}</div>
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
    else wants = 'Buys anything ' + payLine(b);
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
      const block = it ? E.sellBlock(s, b, it) : null;
      const sinHint = it && !block && s.campaign && knownCurse(it) ? (E.sinTo(s, it, b.type === 'occultist' ? 'occultist' : 'buyer') ? `<div class="hint walk-warn sin-hint">🕯️ <b>Selling this is a sin:</b> +1, ${E.campSins(s.campaign, s) + 1}/3. Death comes at 4. <span class="dim">Occultists: no sin.</span></div>` : '<div class="hint favour sin-hint ok">🕯️ <b>Occultists: no sin.</b> They want curses; Death doesn&rsquo;t count this one.</div>') : '';
      const occHint = sinHint + (it && !block && b.type === 'occultist' && !it.seanced && !it.whispered ? '<div class="hint">🕯️ Unknown if this is cursed. The Occultist only pays for cursed items.</div>' : '') + (it && !block ? questHint(it) : '') + (it && !block && c.sized ? `<div class="hint sized">🔎 They&rsquo;d go <b class="gold">${sizeTxt(it)}</b> for this${c.exact ? ' (🧐 exact, thanks to the Monocle)' : ' (their true top is somewhere in that range)'}.</div>` : '');
      if (block) controls = `<div class="pricebox"><div class="row"><span class="dim">Selling</span><b>${it.icon} ${esc(it.name)}</b></div><div class="hint unwanted-why">✖ ${esc(b.name)} won&rsquo;t buy this: <b>${esc(block)}</b>. Pick another item.</div>${acceptBtn}<div class="actions"><button class="btn teal" data-act="offersell" disabled>Make offer</button><button class="btn danger" data-act="skipbuyer">Let them go</button></div></div>`;
      else controls = `<div class="pricebox">${occHint}${it ? `<div class="row"><span class="dim">Selling</span><b>${it.icon} ${esc(it.name)}</b><span class="spacer"></span><span class="dim">paid ${it.paid}g · looks ~${it.est[0]}–${it.est[1]}g${it.appraised ? ' · worth ' + E.worth(it) + 'g' : ''}</span></div>${ledger}${priceControls(1, Math.max(300, r5(it.est[1] * 3.2)))}` : '<div class="hint">👉 Pick an item from your shelves to offer.</div>'}
        ${acceptBtn}
        <div class="actions"><button class="btn teal" data-act="offersell" ${it ? '' : 'disabled'}>Make offer</button><button class="btn danger" data-act="skipbuyer">Let them go</button></div></div>`;
    }
    return `<div class="phase-title"><h2>🌙 Midnight <span class="dim">· buyer ${s.bIdx + 1}/${s.buyers.length}</span></h2></div>
      <div class="queue">${queue}</div>
      <div class="panel col">
        <div class="person"><div class="avatar buyer ${b.regId ? 'regular' : ''}">${def.icon}</div><div style="flex:1"><b style="font-size:1.1rem">${esc(b.name)}</b> <span class="tag">${def.label}</span> ${b.regId ? relBadge(b.regId) : ''}${b.regId ? regMemory(b.regId) + relEffects(b.regId, 'buyer') : ''}
          <div class="dim" style="font-size:.88rem">${esc(def.desc)}</div>
          <div class="row" style="margin-top:4px">${wants}<span class="tag" title="A rough budget tell">Dressed ${b.dress}</span>${patTell(c, b)}</div>
          ${sizeUpRow(c, b)}${c.done ? '' : reqDeliver(b)}
          <div class="bubble ${bubbleClass(c)}">${esc(c.msg)}</div></div></div>
      </div>${laterBuyers()}${curseWarn()}
      <div class="haggle-bar">${controls}</div>`;
  }
  function curseWarn() { // v1.8.1: cursed stock still on the shelves when midnight strikes
    const s = G; if (s.phase !== 'sell' || s.bIdx < s.buyers.length - 1) return '';
    const r = E.curseRisk(s); if (!r.n || r.salt || E.hasRelic(s, 'candle')) return '';
    return `<div class="hint curse-warn">⚠️ <b>${r.n} cursed item${r.n > 1 ? 's' : ''} still on your shelves.</b> When midnight strikes each may rattle your till (${r.lo}&ndash;${r.hi}g), <b>dissolve into smoke</b>, or bring nightmares. Sell ${r.n > 1 ? 'them' : 'it'}, or salt ${r.n > 1 ? 'them' : 'it'}${r.jar ? ' (your Salt Jar stops one)' : ''}.</div>`;
  }

  function midnightPanel() {
    const s = G, m = s.mid, ev = m.event;
    const lines = m.lines.length ? m.lines.map((l) => `<div class="l ${l.t}">${esc(l.txt)}</div>`).join('') : '<div class="l good">The night is quiet. The shop creaks, but nothing worse.</div>';
    let evHtml = '';
    if (ev) {
      evHtml = `<div class="panel col" style="border-color:var(--purple)"><div class="row" style="flex-wrap:nowrap"><span style="font-size:2.4rem">${ev.icon}</span><div><h3>${esc(ev.title)}</h3><div>${esc(ev.text)}</div></div></div>
        ${m.resolved ? `<div class="report"><div class="l ${/\(\+|lose|Nothing lost|adores|chase/i.test(ev.outcome) ? 'good' : ''}">${esc(ev.outcome)}</div></div>` : `<div class="actions">${ev.choices.map((c) => `<button class="btn" data-act="event" data-id="${c.id}">${esc(c.label)}</button>`).join('')}</div>`}</div>`;
    }
    const ns = s.nightStats, due = E.dueFor(s, s.night), profit = ns.profit || 0;
    const dawnWhy = (!m.resolved && ev) ? ({ estate: 'Resolve the crate first', burglar: 'Deal with the burglar first', tax: 'Deal with the tax clerk first', critic: 'Deal with the critic first', whisper: 'Answer the shop first', lucky: 'Wait for the purse first' }[ev.id] || 'Resolve the event first') : '';
    return `<div class="phase-title"><h2>🕛 The witching hour</h2></div>
      <div class="panel col"><div class="sum"><div><b>${ns.spent}g</b><span>spent</span></div><div><b>${ns.earned}g</b><span>earned</span></div><div><b class="${profit >= 0 ? 'green' : 'red'}">${profit >= 0 ? '+' : ''}${profit}g</b><span>profit on sold</span></div><div><b>${lastBoss(s) ? bossIco(s) + ' ' + (E.weekBoss(s) === 'inspector' ? due + 'g+' : due) : due}g</b><span>${lastBoss(s) ? dawnLabel(s) : 'rent at dawn'}</span></div></div>
      ${atoneBox()}${recapHtml()}<div class="report">${lines}</div>${E.nmod(s, s.night + 1) ? `<div class="hint omen-tease">🔭 Tomorrow night: <b>${P.NIGHT_MODS[E.nmod(s, s.night + 1)].icon} ${esc(P.NIGHT_MODS[E.nmod(s, s.night + 1)].name)}</b>. ${esc(P.NIGHT_MODS[E.nmod(s, s.night + 1)].desc)}</div>` : ''}</div>${evHtml}${legendBox()}${lanternBox()}${holdBox()}${cleanseBox()}${questsBox()}${loanBox()}${estatesBox()}${upgradesBox()}
      <button class="btn primary big" data-act="dawn" ${m.resolved ? '' : 'disabled'} title="${esc(dawnWhy)}">${lastBoss(s) ? 'Dawn breaks — face ' + bossName(s) + ' ' + bossIco(s) : 'Dawn breaks — pay the rent 🏚️'}</button>
      ${dawnWhy ? `<div class="hint dawn-why">${esc(dawnWhy)} — then ${lastBoss(s) ? 'you can face ' + bossName(s) : 'you can pay the rent'}.</div>` : ''}`;
  }

  function payLine(x) {
    if (x.type === 'fence') return `<span class="tag pay">takes up to ~${Math.round(x.mult * 20) * 5}% of true worth${'' /* cursed pay less */} · cursed −25%</span>`;
    if (x.type === 'junk') return `<span class="tag pay">takes anything at ~${Math.round(x.mult * 20) * 5}% of its look-value</span>`;
    return '';
  }
  function loanBox() {
    const s = G;
    if (s.loan) return `<div class="panel col loan"><b>🏦 ${s.loan.marker ? 'Marker' : 'Pawn advance'}</b><div class="dim">You owe <b class="gold">${s.loan.repay}g</b>: ${loanParts(s)}.</div></div>`;
    if (s.night > 5) return '';
    const lim = E.loanLimit(s), short = Math.max(0, E.dueFor(s, s.night) - s.gold);
    const mk = E.canMarker(s) ? `<button class="btn sm" data-act="marker">✍️ One-time ${E.markerAmt(s)}g marker (−1 Rep, no collateral)</button>` : '';
    if (lim < 10) return mk ? `<div class="panel col loan"><b>🏦 Credit</b><div class="dim">Your shelves are too bare for an advance, but the pawnbroker&rsquo;s pawnbroker will take your word once. Repay +30% with tomorrow&rsquo;s rent.</div><div class="row">${mk}</div></div>` : '';
    const need = Math.min(lim, Math.max(10, short + 2));
    const open = short > 0 || ui.loanOpen;
    return `<details class="panel loan" ${open ? 'open' : ''}><summary><b>🏦 Pawn advance</b> <span class="dim">borrow up to ${lim}g against your shelves${short > 0 ? ` · <b class="red">you&rsquo;re ${short}g short of rent</b>` : ''}</span></summary>
      <div class="dim" style="margin:6px 0">The pawnbroker&rsquo;s pawnbroker lends up to 35% of your shelves&rsquo; look-value. Repay <b>+30%</b> with tomorrow&rsquo;s rent (or face a fire sale then).</div>
      <div class="row" style="gap:6px">${short > 0 && need < lim ? `<button class="btn sm teal" data-act="loan" data-amt="${need}">Borrow ${need}g (repay ${E.loanRepay(need)}g)</button>` : ''}<button class="btn sm" data-act="loan" data-amt="${lim}">Borrow ${lim}g (repay ${E.loanRepay(lim)}g)</button>${mk}</div></details>`;
  }
  function estatesBox() {
    const s = G; if (!s.estates) return '';
    const rows = s.estates.map((e) => ({ e, n: E.setCount(s, e), done: s.setsDone && s.setsDone[e] })).filter((r) => r.n > 0 || r.done);
    if (!rows.length) return '';
    return `<div class="panel col estates"><b>📜 Estate sets <span class="dim">(hold 3 from one estate: +2 Reputation, +4 Ink)</span></b><div class="row" style="gap:6px">${rows.map((r) => `<span class="tag ${r.done ? 'good' : r.n >= 2 ? 'gold' : ''}">${r.done ? '✔ ' : ''}${esc(r.e)} ${r.done ? 'complete' : r.n + '/3' + (r.n >= 2 ? ' · one more!' : '')}</span>`).join('')}</div></div>`;
  }
  function patTell(c, b) {
    const known = c.sized || (b.regId && E.rel(G, b.regId) >= 1);
    if (known) return `<span class="pat">Patience ${pips(c.patience, b.patience, 'p')}</span>${c.patience <= 1 ? ' <span class="tag bad" title="Miss once and they name their price; miss again and they go">one shot</span>' : ''}`;
    const p = c.patience;
    return `<span class="tag pat-tell" title="Size them up to see exact patience">${p <= 1 ? '😤 tapping their foot: one shot' : p === 2 ? '🙂 browsing calmly' : '😌 in no hurry'}</span>`;
  }
  function reqDeliver(b) { // v2.1: the requester's card offers the delivery right here
    if (!b.regId) return '';
    const qs = (G.quests || []).filter((q) => q.state === 'open' && q.regId === b.regId); if (!qs.length) return '';
    const btns = [];
    for (const q of qs) for (const it of G.inv.filter((x) => E.questFits(G, q, x))) btns.push(`<button class="btn sm teal deliver-btn" data-act="deliver" data-q="${q.id}" data-id="${it.id}">📜 Deliver ${it.icon} ${esc(it.name)} <span class="dim">(${E.questPay(it, P.QUESTS[q.regId], G)}g)</span> ${sinTag(it, P.REGULARS[q.regId].type === 'occultist' ? 'occultist' : 'request')}</button>`);
    const what = qs.map((q) => q.cat ? cat(q.cat).icon + ' ' + cat(q.cat).label.toLowerCase() : 'a known cursed item').join(' or ');
    return (btns.length ? tip('deliver') : '') + `<div class="hint favour req-here">📜 <b>${esc(b.name)} asked you for ${what}.</b> ${btns.length ? 'Hand it over now:' : 'Nothing on your shelves fits yet.'}${btns.length ? `<div class="row" style="gap:6px;margin-top:4px">${btns.join('')}</div>` : ''}</div>`;
  }
  function sizeUpRow(c, b) {
    if (c.done || c.sized) {
      if (!c.sized) return '';
      const rows = G.inv.filter((it) => !E.sellBlock(G, b, it) && E.maxPay(G, b, it) > 0).sort((x, y) => E.maxPay(G, b, y) - E.maxPay(G, b, x)).slice(0, 4);
      return `<div class="sized-note">🔎 Sized up${c.exact ? ' (🧐 exact)' : ''}: ${rows.length ? rows.map((it) => `${it.icon} ${esc(it.name)} <b class="gold">${sizeTxt(it)}</b>`).join(' · ') : 'nothing on your shelves interests them'}.</div>`;
    }
    const cost = E.sizeUpCost(G), later = G.buyers.slice(G.bIdx + 1).filter((x) => !x.sized);
    const chips = later.map((x) => { const d = P.BUYERS[x.type], cc = E.sizeUpCost(G, x); return `<button class="btn sm ghost later" data-act="sizeupb" data-id="${x.id}" ${G.focus < cc ? 'disabled' : ''}>${d.icon} ${esc(x.name)}${x.want ? ' ' + cat(x.want).icon : ''} <span class="cost">${cc ? '1⚡' : 'FREE'}</span></button>`; }).join('');
    return tip('sizeup') + `<div class="sizeup-pick"><div class="dim" style="font-size:.82rem">🔎 <b>Size up</b> (${cost ? '1⚡' : G.used && G.used.sizeup ? 'free: ❤️ regular' : 'first one tonight is free'}): exact patience + a price range for each item. Pick who:</div><div class="row" style="gap:6px"><button class="btn sm ghost sizeup" data-act="sizeup" ${G.focus < cost ? 'disabled' : ''}>${P.BUYERS[b.type].icon} This buyer <span class="cost">${cost ? '1⚡' : 'FREE'}</span></button>${chips ? '<span class="dim" style="font-size:.8rem">or later:</span>' + chips : ''}</div></div>`;
  }
  function laterBuyers() { // v1.8.1 (round 9): size up any buyer still to come, so the free one isn't wasted
    const s = G; if (s.phase !== 'sell') return '';
    const later = s.buyers.slice(s.bIdx + 1); if (!later.length) return '';
    const cells = later.map((b) => {
      const def = P.BUYERS[b.type], lab = `${def.icon} ${esc(b.name)}${b.want ? ' ' + cat(b.want).icon : ''}`;
      if (b.sized) { const rows = s.inv.filter((it) => !E.sellBlock(s, b, it) && E.maxPay(s, b, it) > 0).sort((x, y) => E.maxPay(s, b, y) - E.maxPay(s, b, x)).slice(0, 3);
        return `<div class="later sized"><b>${lab}</b> <span class="dim">patience ${b.patience}</span>${b.exact ? ' <span class="tag">🧐 exact</span>' : ''}<div class="dim">${rows.length ? rows.map((it) => `${it.icon} ${esc(it.name)} <b class="gold">${(() => { const r = E.sizeUpRange(s, it, b); return r[0] === r[1] ? 'up to ' + r[1] + 'g' : r[0] + '–' + r[1] + 'g'; })()}</b>`).join(' · ') : 'wants nothing you have'}</div></div>`; }
      return `<div class="later"><b>${lab}</b> <span class="dim">not sized up</span></div>`;
    });
    return `<div class="panel col later-buyers"><b>🔮 Still to come tonight</b> <span class="dim">Each buyer buys at most one item. Size them up from the buyer card above.</span><div class="row" style="gap:6px">${cells.join('')}</div></div>`;
  }
  function sizeTxt(it) { const r = E.sizeUpRange(G, it); if (!r || !r[1]) return 'nothing'; return r[0] === r[1] ? 'up to ' + r[1] + 'g' : r[0] + '–' + r[1] + 'g'; }
  function questHint(it) {
    const q = E.questFor(G, it); if (!q) return '';
    return `<div class="hint quest-warn">📜 <b>${esc(q.name)}</b> would pay ~<b class="gold">${q.pay}g</b> for this (open request, due night ${q.q.due}).</div>`;
  }
  function loanParts(s) { return s.loan.parts ? s.loan.parts.map((p) => p[1] + 'g with the rent on night ' + p[0]).join(', ') : 'added to the rent at dawn on night ' + s.loan.dueNight; }
  function creditLine() {
    const s = G; if (!s || s.night > 5 || !['buy', 'sell'].includes(s.phase)) return '';
    const lim = E.loanLimit(s), mk = !s.markerUsed && !s.loan ? E.markerAmt(s) : 0;
    if (s.loan) return `<div class="credit-line">🏦 You owe ${s.loan.repay}g: ${loanParts(s)}.</div>`;
    return `<div class="credit-line">🏦 Credit tonight: ${lim >= 10 ? `advance up to <b>${lim}g</b> against these shelves` : 'no advance (shelves too bare)'}${mk ? ` · or a one-time <b>${mk}g</b> marker (−1 Rep, repaid in two halves)` : ''}</div>`;
  }
  function cleanseBox() {
    const s = G; if (s.charId !== 'odile') return '';
    if (s.used && s.used.cleanse) return '<div class="panel col cleanse"><div class="dim">🕯️ Odile has cleansed a curse tonight. She can do it again tomorrow.</div></div>';
    const list = E.cleansable(s);
    const btns = list.map((it) => `<button class="btn sm teal" data-act="cleanse" data-id="${it.id}">Cleanse ${it.icon} ${esc(it.name)}</button>`).join('');
    return `<div class="panel col cleanse"><b>🕯️ Odile&rsquo;s cleansing <span class="dim">(once a night)</span></b><div class="dim">Turns a known cursed item clean, +15% value, and the freed spirit tips 10g.</div>${btns ? `<div class="row" style="gap:6px">${btns}</div>` : '<div class="dim">No known cursed items on your shelves. Séance something first.</div>'}</div>`;
  }
  function recapHtml() {
    const ns = G.nightStats || {}; const bits = [];
    if (ns.bestFlip && ns.bestFlip.profit > 0) bits.push(`<div class="l good">💰 Best flip: ${ns.bestFlip.icon} ${esc(ns.bestFlip.name)}, bought ${ns.bestFlip.paid}g → sold ${ns.bestFlip.price}g (<b>${ns.bestFlip.profit >= 0 ? '+' : ''}${ns.bestFlip.profit}g</b>).</div>`);
    const m = ns.missed;
    if (m && m.kind === 'quest') bits.push(`<div class="l bad">🤦 Missed: you sold the ${esc(m.name)} ${m.diff}g under ${esc(m.who)}&rsquo;s request.</div>`);
    else if (m && m.kind === 'pass') bits.push(`<div class="l bad">🤦 Missed: you passed on the ${esc(m.name)} (lowest price ${m.cost}g). ${esc(m.who)} would have paid ~${m.pay}g, about ${m.diff}g profit.${m.short ? ` You were ${m.short}g short: a 🧾 hold deposit would have covered it.` : ''}${m.cursed ? ' (It was cursed, which that buyer didn&rsquo;t mind.)' : ''}</div>`);
    else if (m && m.kind === 'walk') bits.push(`<div class="l bad">🤦 Missed: ${esc(m.who)} walked out, and would have paid ~${m.diff}g over cost for your ${esc(m.name)}.</div>`);
    return bits.length ? `<div class="report recap"><b>📊 Tonight&rsquo;s recap</b>${bits.join('')}</div>` : '';
  }
  function holdBox() {
    const h = G.hold; if (!h) return '';
    const rest = h.price - h.deposit, full = G.inv.length >= E.shelfMax(G);
    return `<div class="panel col hold-card"><div class="row" style="flex-wrap:nowrap"><span style="font-size:2rem">🧾</span><div><b>On hold: ${h.item.icon} ${esc(h.item.name)}</b> from ${esc(h.name)}<div class="dim">Agreed ${h.price}g, deposit ${h.deposit}g paid. Pay <b class="gold">${rest}g</b> more to take it home. If you don&rsquo;t collect by dawn, the deposit is lost.</div></div></div>
      <div class="actions"><button class="btn primary" data-act="collect" ${G.gold < rest || full ? 'disabled' : ''}>Collect (${rest}g)</button><button class="btn danger" data-act="forfeit">Let it go (lose ${h.deposit}g)</button></div>${G.gold < rest ? '<div class="dim">Not enough gold yet.</div>' : full ? '<div class="dim">Your shelves are full.</div>' : ''}</div>`;
  }
  function relEffects(id, kind) {
    const r = (G && G.regs && G.regs[id]) || { rel: 0 };
    const fx = E.relFx(r.rel, kind);
    if (!fx.lines.length) return '<div class="memory dim">🤝 Neutral. Treat them fairly and they&rsquo;ll ask less and wait longer.</div>';
    return `<div class="memory relfx ${r.rel > 0 ? 'good' : 'bad'}">${r.rel > 0 ? '❤️' : '💀'} ${esc(fx.lines.join(' · '))}</div>`;
  }

  function dawnCarry(W) { // v2.2: the same numbers as the HUD: gold after the rent, the stock sale, then what you carry (the rest goes to the deposit)
    const after = W.before - W.sale;
    return 'After the rent you have ' + g(after) + '.' + (W.sale ? ' Leftover stock sells for +' + g(W.sale) + ' (' + g(W.before) + ').' : '') + ' You carry <b>' + g(W.kept) + '</b> into next week' + (W.deposit ? ', and ' + g(W.deposit) + ' goes into your lease deposit.' : '.');
  }
  function rentPanel() {
    const s = G, r = s.rentInfo;
    const fire = r.fire.length ? `<div class="report"><div class="l bad">🔥 Fire sale! You had to dump: ${r.fire.map((f) => f.icon + ' ' + esc(f.name) + ' (' + f.v + 'g)').join(', ')}</div></div>` : '';
    const win = s.phase === 'win';
    return `<div class="phase-title"><h2>☀️ Dawn</h2></div><div class="panel col">
      ${r.ok ? `<div class="row" style="flex-wrap:nowrap"><span style="font-size:2.4rem">${s.night === E.lastNight(s) ? bossIco(s) : '🏚️'}</span><div><b style="font-size:1.2rem">${bossLine(s, r)}</b><div class="dim">${s.weekEnd && win ? dawnCarry(s.weekEnd) : 'You have ' + g(s.gold) + ' left.'}${r.items && r.items.length ? ' He also took: ' + esc(r.items.join(', ')) + '.' : ''}</div></div></div>${fire}${r.lostHold ? `<div class="report"><div class="l bad">🧾 You never collected the ${esc(r.lostHold)}.</div></div>` : ''}${r.loan ? `<div class="report"><div class="l">🏦 Included ${r.loan}g to repay your ${r.marker ? 'marker' : 'pawn advance'}.</div></div>` : ''}${r.tax ? `<div class="report"><div class="l bad">🧾 Tax Night: ${r.tax}g (10% of tonight&rsquo;s sales, requests excluded) went to the Ghost Tax Office.</div></div>` : ''}${r.boss && r.saved != null && r.how !== 'soul' ? `<div class="report"><div class="l ${r.saved > 0 ? 'good' : ''}">🎩 He claimed ${r.claimed}g. You paid ${r.paid}g in ${r.rounds || 1} round${(r.rounds || 1) > 1 ? 's' : ''}${r.saved > 0 ? `: <b>${r.saved}g saved</b>, added to your score` : ''}. A normal rent would have been ${r.rent}g.</div></div>` : ''}`
        : `<div class="row" style="flex-wrap:nowrap"><span style="font-size:2.4rem">🔒</span><div><b class="red" style="font-size:1.2rem">You can&rsquo;t pay the ${r.due}g${r.loan ? ` (rent + ${r.loan}g to repay your pawn advance)` : ''}.</b><div class="dim">You only have ${s.gold}g and nothing left to sell.</div></div></div>${fire}`}
      ${achNightHtml()}
      <button class="btn primary big" data-act="afterrent">${r.ok ? (win ? 'See what happens →' : 'Continue →') : 'The lights go out →'}</button></div>`;
  }

  function achNightHtml() {
    const a = (G.achNight || []);
    return a.length ? `<div class="hint favour ach-night">🏆 Unlocked tonight: ${a.map((id) => P.ACH[id].icon + ' <b>' + esc(P.ACH[id].name) + '</b>' + (P.ACH[id].ink ? ' (+' + P.ACH[id].ink + ' ✒️)' : '')).join(', ')}</div>` : '';
  }
  function flushAch() {
    if (!G || !G.achNight || !G.achNight.length) return;
    if (!(ui.rentShown || ['over', 'win', 'perk'].includes(G.phase))) return;
    G.achToasted = G.achToasted || [];
    const fresh = G.achNight.filter((id) => !G.achToasted.includes(id));
    if (!fresh.length) return;
    fresh.forEach((id, i) => setTimeout(() => { if (G && ['buy', 'sell', 'boss'].includes(G.phase) && !ui.rentShown) return; toast('🏆 ' + P.ACH[id].name + (P.ACH[id].ink ? ' (+' + P.ACH[id].ink + ' Soul Ink)' : ''), 'ach'); if (!i) sfx('ach'); }, 250 + i * 600));
    G.achToasted = G.achToasted.concat(fresh);
  }
  function perkPanel() {
    const s = G;
    return `<div class="phase-title"><h2>🎁 Pick a perk</h2><span class="dim">Night ${s.night} survived. Choose how your shop evolves.</span></div>
      <div class="cards">${s.perkChoices.map((id) => { const p = P.PERKS[id]; return `<button class="perk" data-act="perk" data-id="${id}"><span class="ico">${p.icon}</span><b>${p.name}</b><span class="dim">${p.desc}</span></button>`; }).join('')}</div>
      <div class="row"><button class="btn sm ghost" data-act="perk" data-id="">Skip</button>${s.perks.length ? '<span class="dim">Owned: ' + s.perks.map((p) => P.PERKS[p].icon).join(' ') + '</span>' : ''}</div>`;
  }

  function endPanel() {
    const s = G, r = s.result, win = r.win;
    if (r.practice) return `<div class="panel col" style="text-align:center;align-items:center;padding:26px">
      <div style="font-size:4rem">🎭</div><h2 style="font-size:2rem">Rehearsal over: ${win ? 'you paid the Debt' : r.soul ? 'he took your soul' : 'the Collector won'}</h2>
      <p class="dim" style="max-width:460px">${win && r.saved > 0 ? 'You saved ' + r.saved + 'g off his claim.' : 'Try opening lower, or keep a fine real piece for his demand.'} Rehearsals give no Ink and don&rsquo;t count in your stats.</p>
      <div class="actions" style="width:100%;max-width:420px"><button class="btn primary big" data-act="practice" data-h="${s.asc}">🎭 Rehearse again</button><button class="btn" data-act="back">🗝️ Back Room</button><button class="btn ghost" data-act="title">Title</button></div></div>`;
    return `<div class="panel col" style="text-align:center;align-items:center;padding:26px">
      <div style="font-size:4rem">${win ? '🏆' : '💀'}</div>
      <h2 style="font-size:2rem">${win ? 'You paid the Debt!' : r.soul ? 'The Debt is paid. With you.' : 'The shop goes dark'}</h2>
      <p class="dim" style="max-width:460px">${win ? 'Seven nights, one very satisfied Collector, and a shop full of dubious antiques. You are now officially the afterlife\u2019s finest pawnbroker.' : r.soul ? 'The Collector folds your soul into his breast pocket. The shop stays open &mdash; with you behind the counter forever, a regular in your own store. Ghosts say you still haggle on moonless nights.' : 'Night ' + (s.night) + ' was one too many. The rent ghost seals the door. A new tenant moves in within the hour.'}</p>
      ${!win && r.epitaph ? `<div class="epitaph">🪦 &ldquo;${esc(r.epitaph)}&rdquo;</div>` : ''}${r.bestFlip && r.bestFlip.profit > 0 ? `<div class="hint favour">💰 Best flip: ${r.bestFlip.icon} ${esc(r.bestFlip.name)}, ${r.bestFlip.paid}g → ${r.bestFlip.price}g</div>` : ''}
      ${r.soul ? '<div class="hint">🕯️ <b>Soul sold: this run counts as a loss</b> and the score is halved. You did unlock the <b>Soulless</b> run modifier for braver runs.</div>' : ''}${r.mods && r.mods.length ? `<div class="tag gold">Modifiers: ${r.mods.map((m) => P.MODS[m].icon + ' ' + esc(P.MODS[m].name)).join(', ')}</div>` : ''}${r.quests ? `<div class="hint favour">📜 Requests completed: ${r.quests}</div>` : ''}${(s.achRun || []).length ? `<div class="hint favour">🏆 Achievements: ${s.achRun.map((id) => P.ACH[id].icon + ' ' + esc(P.ACH[id].name)).join(', ')}</div>` : ''}${r.bossBonus ? '<div class="hint favour">💀 You out-haggled the Collector: +5 Soul Ink.</div>' : ''}${r.walked ? `<div class="hint">${r.coin ? 'The coin came up tails and you couldn&rsquo;t cover his price.' : 'You ran out of offers: the Collector took his full claim.'}</div>` : ''}${r.saved ? `<div class="hint favour">🎩 Saved ${r.saved}g off the Collector&rsquo;s claim: +${r.saved} score.</div>` : ''}${r.weekly ? `<div class="tag gold">🗓️ Weekly Challenge ${esc(r.weekly)} · your best ${Math.max(save.weekly[r.weekly] || 0, r.score)}</div>` : ''}
      ${endExtras()}
      <div class="sum" style="width:100%"><div><b>${r.score}</b><span>score</span></div><div><b>${r.nights}/${E.lastNight(s)}</b><span>nights</span></div><div><b>${r.profit}g</b><span>trade profit</span></div><div><b>+${r.ink} ✒️</b><span>Soul Ink</span></div></div>
      ${s.daily ? `<div class="tag gold">Daily Haunt · best today ${save.daily[today()] || r.score}</div>` : ''}
      <div class="actions" style="width:100%;max-width:420px"><button class="btn primary big" data-act="setup">Another run</button><button class="btn" data-act="back">🗝️ Back Room</button><button class="btn teal" data-act="card">🖼️ Result card</button><button class="btn" data-act="share">📋 Copy text</button><button class="btn ghost" data-act="title">Title</button></div></div>`;
  }

  function endExtras() {
    const s = G, r = s.result, c = codexNow(), gained = Math.max(0, c.n - (s.codexStart || c.n));
    const pick = s.relicPick && save.relicPick ? `<div class="panel col relic-pick"><b>🗝️ The Collector leaves something behind. Pick one relic to keep:</b><div class="cards relic-cards">${s.relicPick.map((id) => relicCard(id, 'pickrelic', 'Pick')).join('')}</div><div class="dim">Relics change the rules. Equip them on the New Run screen (${relicSlots()} slot${relicSlots() > 1 ? 's' : ''}).</div></div>`
      : s.relicTaken ? `<div class="hint favour">🗝️ Relic kept: ${relicChip(s.relicTaken, true)}</div>` : '';
    const leg = r.legend && r.legend.stage === 3 ? `<div class="hint favour">✨ Legend assembled: ${esc(P.LEGENDS[r.legend.id].name)}${r.legend.relic ? ' (traded for the ' + esc(P.RELICS[r.legend.relic].name) + ')' : ''}</div>` : '';
    const rounds = s.boss && s.boss.rounds && !r.practice ? `<div class="tag">🎩 The Collector: ${s.boss.rounds} round${s.boss.rounds > 1 ? 's' : ''}</div>` : '';
    return `${pick ? tip('relics') : ''}${pick}${leg}${rounds}${tip('codex')}<button class="codex-line" data-act="book">📚 Codex: <b>+${gained}</b> new entr${gained === 1 ? 'y' : 'ies'} this run · ${c.n}/${c.t} (${c.pct}%) · open →</button>`;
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
  function pctN(a, b) { b = b || 0; return b < 2 ? 'not enough data (n=' + b + ')' : (b < 5 ? '~' : '') + Math.round(100 * (a || 0) / b) + '% (' + (b < 5 ? 'rough, ' : '') + 'n=' + b + ')'; }
  function pctC(a, b) { b = b || 0; return b < 2 ? '—' : (b < 5 ? '~' : '') + pct(a, b); }
  function noteC(b) { b = b || 0; return b < 2 ? 'not enough data, ' : b < 5 ? 'rough, ' : ''; }
  function tellStats(type) {
    const k = (G && G.codex && G.codex.types && G.codex.types[type]) || {};
    return `<div class="memory">📖 ${P.SELLERS[type].label}: fakes: ${pctN(k.fakes, k.appraised)} · cold breath real: ${pctN(k.chillsReal, k.chills)}</div>`;
  }
  function codexProgress() {
    const types = (save.codex && save.codex.types) || {};
    let got = 0, all = 0;
    for (const id in P.SELLERS) { all += P.SELLERS[id].demeanor.length; got += (types[id] ? types[id].demeanors.filter((d) => P.SELLERS[id].demeanor.includes(d)).length : 0); } // v2.1: only real tells count (the auction once added a stray one)
    return got + '/' + all;
  }
  function syncMemory() {
    if (!G) return;
    if (G.seen) { for (const k of ['items', 'ghosts', 'events', 'omens', 'regulars', 'legends']) Object.assign(save.seen[k] = save.seen[k] || {}, G.seen[k] || {}); }
    if (G.legend && G.legend.relic && !G.practice && !save.relics[G.legend.relic]) { save.relics[G.legend.relic] = 1; if (equipped().length < relicSlots()) save.equipped = equipped().concat(G.legend.relic); toast('🗝️ New relic: ' + P.RELICS[G.legend.relic].name + ' (yours to keep)'); }
    claimCodex();
    if (G.district) save.seen.districts[G.district] = 1;
    if (G.practice) { persist(); return; }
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
    // achievements
    save.ach = save.ach || {};
    let fakesFound = 0; for (const id in types) fakesFound += types[id].fakes || 0;
    const L = { questsDone: (save.questsLife || 0) + (G.settled ? 0 : (G.questsDone || 0)), fakesFound };
    for (const id of E.newAchievements(G, L, save.ach)) {
      save.ach[id] = 1; save.ink += P.ACH[id].ink; G.achRun = (G.achRun || []).concat(id);
      G.achNight = (G.achNight || []).concat(id); // v1.4: shown at dawn / end of run, not mid-haggle
    }
    if (G.setMsg) { toast(G.setMsg, 'estate'); sfx('quest'); setTimeout(coinShower, 60); G.setLog = (G.setLog || []).concat(G.setMsg); G.setMsg = null; }
    flushAch();
    if (G.soulSold) save.soulSold = true;
    persist();
  }
  function bookScreen() {
    const c = codexNow(), back = G && G.phase !== 'over' && G.phase !== 'win' && !G.practice ? 'continue' : (G && ['over', 'win'].includes(G.phase) ? 'endback' : 'title');
    const groups = {};
    for (const pg of c.pages) (groups[pg.group] = groups[pg.group] || []).push(pg);
    const rew = (pg) => { const R = pg.reward; if (!R) return ''; const bits = []; if (R.ink) bits.push('+' + R.ink + ' ✒️'); if (R.title) bits.push('title “' + R.title + '”'); if (R.perkText) bits.push(R.perkText); return `<span class="tag ${save.codexPages[pg.id] ? 'good' : 'gold'}">${save.codexPages[pg.id] ? '✔ ' : '🎁 '}${esc(bits.join(' · '))}</span>`; };
    const page = (pg) => `<details class="panel book-page ${pg.done ? 'done' : ''}" ${ui.bookOpen === pg.id ? 'open' : ''}><summary data-act="bookpage" data-id="${pg.id}"><b>${esc(pg.title)}</b> <span class="tag">${pg.n}/${pg.total}</span> ${rew(pg)}<span class="bar"><i style="width:${Math.round(100 * pg.n / Math.max(1, pg.total))}%"></i></span></summary>
      <div class="book-grid">${pg.entries.map((e) => e.seen ? `<div class="entry" title="${esc(e.desc || e.name)}"><span class="i">${e.icon}</span><span class="n">${esc(e.name)}</span>${e.desc ? `<span class="d">${esc(e.desc)}</span>` : ''}</div>` : `<div class="entry sil" title="Not discovered yet"><span class="i">${e.icon}</span><span class="n">???</span></div>`).join('')}</div></details>`;
    const titles = Object.keys(save.titles || {});
    return `<div class="col" style="padding-top:10px">
      <div class="row"><button class="btn sm" data-act="${back}">← Back</button><h2>📚 Codex</h2><span class="spacer"></span><span class="tag gold" style="font-size:1rem">${c.n}/${c.t} · ${c.pct}%</span></div>
      <p class="dim" style="margin:0">Everything you have met, across all runs. Undiscovered entries show as silhouettes. Completing a page pays a reward: Soul Ink, a title for your result card, or a small starting perk.</p>
      ${titles.length ? `<div class="panel row"><b>🎖️ Title</b>${titles.map((x) => `<button class="btn sm ${save.title === x ? 'primary' : ''}" data-act="settitle" data-id="${esc(x)}">${esc(x)}</button>`).join('')}${save.title ? '<button class="btn sm ghost" data-act="settitle" data-id="">none</button>' : ''}</div>` : ''}
      ${endingsGallery()}
      ${Object.entries(groups).map(([gname, pgs]) => `<h3>${esc(gname)}</h3>${pgs.map(page).join('')}`).join('')}</div>`;
  }
  const ENDING_ORDER = [['lease', 'Renewed'], ['deed', 'Landowner'], ['bargain', 'Beat Death'], ['taken', 'Lost to Death'], ['evicted', 'Evicted'], ['fell', 'Fell early']];
  function endingsGallery() { // v2.2: the six ways a lease can end, silhouettes until you've seen them
    const seen = (save.lease && save.lease.endings) || {}, n = ENDING_ORDER.filter(([k]) => seen[k]).length;
    return `<h3>📜 Lease endings <span class="dim">${n}/${ENDING_ORDER.length}</span></h3><div class="panel endings-gallery"><div class="book-grid">${ENDING_ORDER.map(([k, label]) => { const X = ENDINGS[k]; return seen[k]
      ? `<div class="entry ending" title="${esc(X.text)}"><span class="i">${X.icon}</span><span class="n">${esc(label)}: ${esc(X.title)}</span><span class="d">${seen[k]}× · ${esc(X.text)}</span></div>`
      : `<div class="entry unseen ending"><span class="i">❔</span><span class="n">${esc(label)}</span><span class="d">Not yet.</span></div>`; }).join('')}</div></div>`;
  }
  function syncCodexOnly() { claimCodex(); persist(); }
  function claimCodex() { // v1.8: page rewards
    const c = codexNow(); let any = false;
    for (const pg of c.pages) {
      if (!pg.done || save.codexPages[pg.id] || !pg.reward) continue;
      save.codexPages[pg.id] = 1; const R = pg.reward, bits = [];
      if (R.ink) { save.ink += R.ink; bits.push('+' + R.ink + ' Soul Ink'); }
      if (R.title) { save.titles[R.title] = 1; if (!save.title) save.title = R.title; bits.push('title “' + R.title + '”'); }
      if (R.perk) { save.startPerks[R.perk] = 1; bits.push(R.perkText); }
      toast('📚 Codex page complete: ' + pg.title.replace(/^\S+\s/, '') + ' (' + bits.join(', ') + ')', 'estate'); any = true;
    }
    if (any) sfx('quest');
  }
  function codexScreen() {
    const types = (save.codex && save.codex.types) || {};
    const entries = Object.entries(P.SELLERS).map(([id, d]) => {
      const k = types[id] || { met: 0, demeanors: [], appraised: 0, fakes: 0, seanced: 0, cursed: 0, chills: 0, chillsReal: 0 };
      const tells = d.demeanor.map((x) => k.demeanors.includes(x) ? `<li>&ldquo;${esc(x)}&rdquo;</li>` : '<li class="dim">??? (Read Them on this type to learn)</li>').join('');
      const done = k.demeanors.length >= d.demeanor.length;
      return `<div class="panel col codex-entry"><div class="row" style="flex-wrap:nowrap"><span style="font-size:2rem">${d.avatar[0]}</span><div style="flex:1"><b>${d.label}</b> ${done ? '<span class="tag good">complete · +5 ✒️</span>' : `<span class="tag">${k.demeanors.length}/${d.demeanor.length} tells</span>`}<div class="dim">Met ${k.met || 0} times</div></div></div>
        <ul class="tells">${tells}</ul>
        <div class="sum"><div><b>${pctC(k.fakes, k.appraised)}</b><span>fakes · ${noteC(k.appraised)}n=${k.appraised || 0} appraised</span></div><div><b>${pctC(k.cursed, k.seanced)}</b><span>cursed · ${noteC(k.seanced)}n=${k.seanced || 0} séanced</span></div><div><b>${pctC(k.chillsReal, k.chills)}</b><span>cold breath real · ${noteC(k.chills)}n=${k.chills || 0}</span></div></div></div>`;
    }).join('');
    const regs = Object.entries(P.REGULARS).map(([id, R]) => {
      const r = save.regulars[id];
      if (!r || !r.met) return `<div class="qchip past"><span class="i">❔</span><span class="dim">Not met yet</span></div>`;
      const icon = R.avatar || P.BUYERS[R.type].icon;
      return `<div class="qchip"><span class="i">${icon}</span><span><b>${esc(R.name)}</b> ${relBadge(id)}<br><span class="dim">${R.kind === 'seller' ? P.SELLERS[R.type].label + ' seller' : P.BUYERS[R.type].label + ' buyer'} · met ${r.met}×</span>${r.mem ? '<div class="memory">🧠 ' + esc(r.mem) + '</div>' : ''}</span></div>`;
    }).join('');
    return `<div class="col" style="padding-top:10px">
      <div class="row"><button class="btn sm" data-act="${G && G.phase !== 'over' && G.phase !== 'win' ? 'continue' : 'title'}">← Back</button><h2>📖 Ghost Bestiary</h2><span class="spacer"></span><span class="tag">${codexProgress()} tells</span></div>
      <p class="dim" style="margin:0">Every Read Them reveals a seller&rsquo;s tell. Learned tells name the seller type for free in future runs. Rates from 2&ndash;4 samples are marked rough (~); under 2 they show &ldquo;not enough data&rdquo;. Once per run you can take a free peek in the Bestiary on any seller. Rates are tracked across all your runs. Each completed type pays 5 Soul Ink; the full book pays 15 more.</p>
      <h3>Seller types</h3><div class="cards">${entries}</div>
      <h3>Regulars</h3><div class="queue" style="flex-direction:column">${regs}</div></div>`;
  }
  function firePanel() {
    const s = G, due = s.fire.due, short = Math.max(0, due - s.gold);
    const dumped = s.fireLog.length ? `<div class="report"><div class="l bad">Dumped so far: ${s.fireLog.map((f) => f.icon + ' ' + esc(f.name) + ' (' + f.v + 'g)').join(', ')}</div></div>` : '';
    return `<div class="phase-title"><h2>🔥 Fire sale</h2></div><div class="panel col">
      <div class="row" style="flex-wrap:nowrap"><span style="font-size:2.4rem">🕶️</span><div><b style="font-size:1.1rem">You&rsquo;re <span class="red">${short}g</span> short of the ${due}g rent.</b><div class="dim">The alley fence pays 40% of what an item is really worth. Pick what to dump from your shelves — keep your best pieces if you can.</div></div></div>
      ${dumped}${s.inv.length ? '<div class="hint">👇 Tap an item on your shelves: “Dump for Xg”. Rent is paid as soon as you have enough.</div>' : ''}
      ${E.canLoan(s) ? `<div class="actions"><button class="btn teal" data-act="loan" data-amt="${Math.min(E.loanLimit(s), Math.max(10, short + 2))}">🏦 Borrow ${Math.min(E.loanLimit(s), Math.max(10, short + 2))}g against your shelves (repay +30% tomorrow)</button></div>` : ''}
      ${E.canMarker(s) ? `<div class="actions"><button class="btn" data-act="marker">✍️ Sign a one-time ${E.markerAmt(s)}g marker (−1 Rep, repay ${E.markerParts(s, E.markerRepay(s, E.markerAmt(s))).map((p) => p[1] + 'g on night ' + p[0]).join(' + ')})</button></div>` : ''}
      ${!s.inv.length ? '<div class="actions"><button class="btn danger" data-act="giveup">Hand over the keys</button></div>' : ''}</div>`;
  }
  function bossLine(s, r) {
    if (r.finale) { const F = s.finale || {}; return r.finale === 'death' ? (r.ok ? '💀 You beat Death at his own game, ' + F.me + '–' + F.him + '. He tips his hood, and is gone.' : '💀 Death wins, ' + F.him + '–' + F.me + '.') : '🏰 The Landlord counts ' + g(r.paid) + (r.items && r.items.length ? ' and takes ' + r.items.length + ' piece' + (r.items.length > 1 ? 's' : '') + ' for his mantel' : '') + '. ' + (F.renewMsg || ''); }
    if (!r.boss && s.audit && s.audit.done && s.night === E.lastNight(s)) return '🧐 Grimshaw signs off. You paid ' + g(r.paid) + ' (rent' + (s.audit.fines ? ' + ' + s.audit.fines + 'g fines' : '') + (s.audit.rebate ? ' − ' + s.audit.rebate + 'g clean-stock rebate' : '') + ')';
    if (!r.boss) return 'Rent paid: ' + g(r.paid);
    if (r.walked) return 'Out of offers: the Collector took his full ' + g(r.paid);
    if (r.how === 'soul') return 'The Collector takes… your soul. The Debt is clear.';
    if (r.how === 'coin') return '🪙 The coin is flipped. The Collector takes ' + g(r.paid) + (r.gold != null ? ' (' + r.gold + 'g in gold)' : '');
    return 'The Collector accepts ' + g(r.paid) + ' for the Debt' + (r.gold != null ? ' (' + r.gold + 'g in gold' + (r.change ? ', and he gives you ' + r.change + 'g change' : '') + ')' : '');
  }
  function bossShown(it) { if (it.appraised || !E.bossTakes(G, it)) return E.bossValue(G, it); const V = E.bossVariant(G); return Math.round((it.est[0] + it.est[1]) / 2 * (it.cursed && it.seanced ? (V.cursedOnly ? 2 : 1.5) : 1.2)); }
  function bossTableValue() { return ui.table.reduce((a, id) => { const it = G.inv.find((x) => x.id === id); return a + (it ? bossShown(it) : 0); }, 0); }
  function updateBossTotal() {
    const el = document.getElementById('bossTotal');
    if (!el || !G || !G.boss) return;
    const B = G.boss, items = bossTableValue(), disc = ui.table.includes(B.demandId) ? B.disc : 0, tot = (ui.price || 0) + items + disc;
    const af = E.acceptFrom(G), canDeal = B.round + 1 >= af;
    const vs = canDeal ? (tot >= B.ask ? ' <b class="green">≥ his ask: a deal</b>' : ' <span class="dim">(' + (B.ask - tot) + 'g under his ask)</span>') : ' <span class="dim">(he won&rsquo;t settle before round ' + af + ')</span>';
    const known = ui.table.map((id) => G.inv.find((x) => x.id === id)).filter((it) => it && it.appraised && !it.real);
    el.innerHTML = `<div>Your offer: <b class="gold">${tot}g</b> total${vs}</div><div class="subl">🪙 ${ui.price || 0}g gold · 🧺 ${items}g items${disc ? ' · 🎩 ' + disc + 'g demand credit' : ''}${ui.table.some((id) => { const it = G.inv.find((x) => x.id === id); return it && !it.appraised; }) ? ' <span class="dim">(his appraisal may differ)</span>' : ''}</div>${known.length ? `<div class="subl red">⚠️ ${esc(known.map((x) => x.name).join(', '))}: a known fake. He will call it out (two offers, and his floor jumps).</div>` : ''}`;
    const acc = document.getElementById('acceptSub'); if (acc && canDeal) { const need = Math.max(0, B.ask - items - disc); acc.textContent = '= ' + need + 'g gold' + (items ? ' + ' + items + 'g items' : '') + (disc ? ' + ' + disc + 'g demand credit' : ''); }
    document.querySelectorAll('[data-act=table]').forEach((b) => b.classList.toggle('sel', ui.table.includes(+b.dataset.id)));
  }
  function offersMeter(B) {
    const dots = Array.from({ length: B.maxOffers }, (_, i) => `<i class="${i < B.offers ? 'on' : ''}"></i>`).join('');
    return `<div class="offers ${B.offers <= 1 ? 'last' : ''}" title="Each offer uses one; an insulting offer (under half his floor) uses two"><span class="pips p">${dots}</span><span><b>${B.offers}</b> of ${B.maxOffers} offers left</span></div>`;
  }
  function priceStrip(B) {
    const arrow = (a, b) => (b > a ? '<span class="up">▲</span>' : b < a ? '<span class="down">▼</span>' : '<span class="flat">=</span>');
    const cells = [`<div class="step start"><span class="r">Claim</span><b class="gold">${B.claimed}g</b><span class="fl">floor hidden</span></div>`];
    for (const h of B.hist) {
      if (h.askAfter == null) continue;
      const lab = h.grade === 'fake' ? '🤥 forgery (−2)' : h.grade === 'insult' ? '😤 insult (−2)' : h.grade === 'warm' ? '🔥 above floor' : h.grade === 'tepid' ? '🌡️ warm' : '🧊 cold';
      const pen = h.pen || { creep: 0, demand: 0, fake: 0 };
      const penl = [pen.creep ? `<span class="pen">+${pen.creep} every round</span>` : '', pen.demand ? `<span class="pen red">+${pen.demand} demand held back</span>` : '', pen.fake ? `<span class="pen red">+${pen.fake} forgery</span>` : ''].join('');
      const parts = h.gold != null ? `<span class="subl">${h.gold}g gold${h.items ? ' + ' + h.items + 'g items' : ''}${h.disc ? ' + ' + h.disc + 'g credit' : ''}</span>` : '';
      cells.push(`<div class="step g-${h.grade}"><span class="r">Round ${h.round}${h.cost === 2 ? ' · −2 offers' : ''}</span><span class="you">you ${h.offer}g · ${lab}</span>${parts}<b class="gold">${h.askAfter}g ${arrow(h.ask, h.askAfter)}</b><span class="fl">floor ~${r5(h.floor)}g <span class="up">▲</span></span>${penl}</div>`);
    }
    return `<div class="price-strip" title="His ask after each round, and his rising floor"><div class="strip-head">📈 His ask <span class="down">▼</span> falls as you haggle · his floor <span class="up">▲</span> rises every round · they meet at his floor</div><div class="steps">${cells.join('')}</div></div>`;
  }
  function bossPanel() {
    const s = G, B = s.boss, V = E.bossVariant(s);
    const friends = (B.friends || []).map((id) => P.REGULARS[id].name).join(', ');
    const foes = (B.foes || []).map((id) => P.REGULARS[id].name).join(', ');
    const regLine = (friends ? `<div class="memory">❤️ ${esc(friends)} may vouch for you.</div>` : '') + (foes ? `<div class="memory">💀 ${esc(foes)} ha${(B.foes.length > 1) ? 've' : 's'} been whispering about you.</div>` : '') + (!friends && !foes ? '<div class="memory dim">No regular has spoken up for you. Yet.</div>' : '');
    const counter = !!B.countered;
    const owned = (B.owned || []).map((c) => cat(c).icon + ' ' + cat(c).label).join(' and ');
    const soulless = E.hasMod(s, 'soulless');
    const nothing = s.gold <= 0 && !s.inv.some((it) => E.bossTakes(s, it));
    const hasD = E.bossHasDemand(s);
    const demand = hasD ? `<div class="hint demand">🎩 <b>He demands your ${esc(B.demandIcon + ' ' + B.demandName)}</b> (${esc(B.demandWhy)}). <b>On the table:</b> his price drops by a flat <b class="gold">${B.disc}g</b>. <b>Held back:</b> his floor rises twice as fast (+${B.creep}g extra every round)${V.demandRequired ? ', and <b>there is no deal without it</b>' : ''}.</div>` : '';
    const takes = V.goldOnly ? '<b>gold only</b>' : V.cursedOnly ? '<b>gold and cursed items</b> (cursed ×2)' : 'gold and <b>items at his appraisal</b> (real ×1.2, cursed ×1.5)';
    const owedNow = E.bossOwed(s, ui.table);
    const est = E.bossWalkEstimate(s);
    const warn = B.offers <= 2 ? `<div class="hint walk-warn ${B.offers <= 1 ? 'last' : ''}">⚠️ <b>${B.offers <= 1 ? 'Last offer.' : 'Two offers left.'}</b> If he walks he takes his full <b>${B.claimed}g</b>: your ${s.gold}g${est.fire.length ? ` + a fire sale of ${est.fire.length} item${est.fire.length > 1 ? 's' : ''} (~${est.fireTotal}g at 40% of his appraisal)` : ''} → ${est.ok ? `<b class="green">you survive with ~${est.left}g</b>` : `<b class="red">${est.short}g short: the run is lost</b>`}. Accepting his ask now costs ${B.ask}g${hasD ? ` (${Math.max(0, B.ask - B.disc)}g with the ${esc(B.demandName)})` : ''}.</div>` : '';
    const coin = B.coin ? `<div class="hint twist coin-offer">${esc(B.coinMsg)}<div class="dim">Heads (${E.hasRelic(s, 'horseshoe') ? '65' : '50'}%): pay ${Math.round(B.min * 0.5)}g${s.gold < Math.round(B.min * 0.5) ? ` <b class="red">(you have ${s.gold}g: heads may force a fire sale)</b>` : ''}. Tails: pay ${B.coinStake ? B.ask + 'g and lose your ' + esc(B.coinStake) : Math.round(B.ask * 1.25) + 'g'}.</div></div>` : '';
    return `<div class="phase-title"><h2>💀 Night ${E.lastNight(s)} · ${esc(V.name)}</h2><span class="dim">Round ${B.round + 1} · the Debt is due</span></div>
      <div class="panel col boss-card">
        <div class="person"><div class="avatar boss">${V.icon}</div><div style="flex:1;min-width:0"><b style="font-size:1.15rem">${esc(V.name)}</b> <span class="tag bad">Boss</span>${offersMeter(B)}
          <div class="dim" style="font-size:.88rem">Claims <b class="gold">${B.claimed}g</b>${counter ? ` · now asks <b class="gold">${B.ask}g</b>${B.atFloor ? ' <span class="tag gold">at his floor</span>' : ''}` : ''}. A normal rent would be ${B.rent || B.D}g.</div>
          ${priceStrip(B)}
          <div class="bubble ${bubbleClass({ grade: B.grade, msg: B.msg })}">${esc(B.msg)}</div>${regLine}</div></div>
        ${B.twist ? `<div class="hint twist"><b>Round 2 twist:</b> ${esc(B.twist)}</div>` : ''}${B.inspect ? `<div class="hint twist inspect"><b>Round ${E.inspectAt(s)} inspection:</b> ${esc(B.inspect.msg)}</div>` : ''}${coin}
        ${demand}${warn}
        <div class="hint rule">📜 <b>${esc(V.name)}:</b> ${esc(V.rules)} <b>He won&rsquo;t settle before round ${E.acceptFrom(s)}.</b> After each offer his floor rises about +${B.creep}g, while his ask drops toward your offer (further when you&rsquo;re above his floor). From round ${E.acceptFrom(s)}, any offer at or above his ask is a deal (he gives change). He takes ${takes}, but not ${owned}. A forgery counts as an insult: <b>two offers</b>, and his floor jumps. Round 2: a regular may speak up. Round ${E.inspectAt(s)}: he inspects one item. Run out of offers and he takes the full ${B.claimed}g. Every gold under his claim adds to your score.</div>
      </div>
      <div class="haggle-bar"><div class="pricebox"><div class="row"><span class="dim">Gold on the table</span><span class="spacer"></span><span id="bossTotal"></span></div>${priceControls(0, Math.max(0, s.gold))}
        <div class="actions"><button class="btn teal" data-act="bossoffer">Make offer <span class="dim">(uses 1 of ${B.offers})</span></button>${counter ? `<button class="btn primary accept-btn" data-act="bossaccept" ${B.round + 1 < E.acceptFrom(s) ? 'disabled title="He won&rsquo;t settle yet"' : ''}>${B.round + 1 < E.acceptFrom(s) ? `Accept from round ${E.acceptFrom(s)}` : `Accept his ${B.ask}g`}<span class="sub" id="acceptSub"></span></button>` : ''}${B.coin ? `<button class="btn gold coin" data-act="bosscoin">🪙 Flip his coin${B.coinStake ? ' (stake: ' + esc(B.coinStake) + ')' : ''}</button>` : ''}${soulless ? '' : '<button class="btn danger" data-act="bosssoul" title="Ends the run as a loss">Sell your soul (a loss)</button>'}${nothing ? '<button class="btn" data-act="bosswalk">Nothing to offer: let him take what he wants</button>' : ''}</div>
        <div class="dim" style="font-size:.82rem">${V.goldOnly ? 'He only takes gold.' : 'Tap items on your shelves to add them to the table.'}</div></div></div>`;
  }
  function updateAfford() {
    const el = document.getElementById('afford'); if (!el || !G || !G.cur || G.cur.kind !== 'seller') return;
    if (G.cur.lot) { el.innerHTML = ui.price > G.gold ? `⚠️ You only have ${G.gold}g.` : ui.price < E.rivalMin(G) ? `Bid at least ${E.rivalMin(G)}g.` : ''; return; }
    el.innerHTML = ui.price > G.gold ? `⚠️ You only have ${G.gold}g${!G.hold && G.gold >= E.holdDeposit(G) ? `: offer within it, or 🧾 hold the item for a ${E.holdDeposit(G)}g deposit` : ''}.` : '';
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
    n.value = ui.blank ? '' : ui.price; r.value = ui.price;
    updateBossTotal(); updateAfford();
  }
  function setDefaultPrice() {
    const s = G; if (!s || !s.cur) return;
    if (s.cur.lot) ui.price = E.rivalMin(s);
    else if (s.cur.kind === 'seller') ui.price = Math.max(1, Math.round(s.cur.ask * 0.6));
    else {
      const it = s.inv.find((x) => x.id === ui.sel);
      if (!it) { ui.price = 0; return; }
      if (E.hasRelic(s, 'hbell')) { ui.price = 1; ui.blank = true; return; } // Haggler's Bell: no suggested price
      const mid = (it.est[0] + it.est[1]) / 2;
      const val = it.appraised ? E.worth(it) : mid;
      const typ = s.cur.b.type, want = s.cur.b.want;
      let m = 0.9;
      if (typ === 'occultist') m = it.cursed && (it.seanced || it.whispered) ? 1.4 : 1.0;
      else if (typ === 'fence') m = 0.66;
      else if (typ === 'tourist') m = (want && it.cat === want) ? 0.95 : 0.85;
      else if (typ === 'collector' || typ === 'noble') m = 1.0;
      ui.price = r5(val * m);
    }
  }

  /* ---------- v2.0 The Long Lease (campaign) ---------- */
  const BOSS_NAME = { collector: 'the Collector', inspector: 'Inspector Grimshaw', rival: 'Madame Vex', landlord: 'the Landlord', death: 'Death' };
  const ENDINGS = {
    lease: { icon: '🏰', title: 'The Long Lease is yours', text: 'Four weeks, four bosses. The Landlord counts the last coin, sniffs, and slides the deed across the counter. The shop is yours, for as long as forever lasts.' },
    deed: { icon: '🏚️', title: 'The shop is yours', text: 'Four weeks, four bosses, and then the deed. The Landlord signs it over with a sour face. Nobody will ever raise your rent again.' },
    bargain: { icon: '⚖️', title: 'You beat Death at cards', text: 'Death came instead of the Landlord, with a ledger of every curse you passed on, and dealt the cards. You won. He tips his hood: “Same time next century.” The shop stays open, and very, very quiet.' },
    taken: { icon: '💀', title: 'Taken by Death', text: 'Death came instead of the Landlord, and won the game. The shop stays open. You serve behind the counter now, forever, a ghost among ghosts.' },
    evicted: { icon: '🔒', title: 'Evicted on the last night', text: 'Four weeks of haggling, and the last sum was too much. The Landlord changes the locks before the candles go out.' },
    fell: { icon: '🕯️', title: 'The lease ends early', text: 'The shop goes dark before the lease runs out.' }
  };
  function lastBoss(s) { return s.night >= E.lastNight(s) && E.weekBoss(s) !== 'rival'; }
  function bossIco(s) { const k = E.weekBoss(s); return k === 'collector' ? '💀' : P.CAMP_BOSSES[k].icon; }
  function bossName(s) { return BOSS_NAME[E.weekBoss(s)] || 'the Collector'; }
  function dawnLabel(s) { return { collector: 'the Debt (haggle!)', inspector: 'rent + his fines', landlord: 'the lease (at least)', death: 'what Death is owed (at least)' }[E.weekBoss(s)] || 'rent at dawn'; }
  function nightTitle(s) {
    const L = E.lastNight(s);
    if (s.night === L) return s.campaign ? { collector: 'The Collector comes for the Debt', inspector: 'Inspector Grimshaw\u2019s audit', rival: 'Auction night: Madame Vex', landlord: 'The lease falls due', death: 'Death keeps his appointment' }[E.weekBoss(s)] : P.NIGHT_TITLES[6];
    return P.NIGHT_TITLES[Math.min(s.night - 1, 5)];
  }
  function bossCard(k) { const B = P.CAMP_BOSSES[k]; return `<span class="boss-ico">${B.icon}</span><b>${esc(B.name)}</b>`; }
  function clauseLine(id, cls) { const c = P.CLAUSES[id]; return `<span class="${cls || ''}">${c.icon} <b>${esc(c.name)}</b>: <span class="green">✔ ${esc(c.perk)}</span> · <span class="red">✖ ${esc(c.bad)}</span></span>`; }
  function campForeshadow(s) {
    const C = s.campaign, L = E.lastNight(s), k = E.weekBoss(s), bits = [];
    if (s.night === 1) bits.push(`<div class="hint rule week-intro">📜 <b>Week ${C.week} of 4:</b> ${L} nights. On night ${L}: ${bossCard(k)}. ${esc(P.CAMP_BOSSES[k].blurb)}${C.week > 1 ? ` <span class="dim">You keep your relics, regulars, upgrades and debts; stock was sold off at the week&rsquo;s end.</span>` : ''}</div>`);
    if (C.clause) bits.push(`<div class="hint clause-note">✍️ Lease clause: ${clauseLine(C.clause)}</div>`);
    if (C.seal) bits.push('<div class="hint favour">🏅 <b>Grimshaw&rsquo;s Seal:</b> requests pay +50% this week.</div>');
    if (k === 'collector') { if (C.week === 1 && s.night >= 3 && s.night < L && s.bossWant && !E.hasRelic(s, 'card')) bits.push(`<div class="hint rule collector-tease">🎩 <b>Rumour:</b> the Collector has been asking around for <b>${cat(s.bossWant).icon} ${cat(s.bossWant).label}</b>. On night ${L} he&rsquo;ll demand your best one: a fine real piece on his table takes a flat discount off the Debt. Buy toward it.</div>`); const f = foreshadow(s); if (f) bits.push(f); return bits.join(''); }
    if (s.night < L - 1) return bits.join('');
    const tom = s.night === L - 1 ? 'Tomorrow' : 'Tonight';
    if (k === 'inspector') bits.push(`<div class="hint rule">🧐 <b>${s.night === L - 1 ? 'Tomorrow at dawn' : 'At dawn'}: Inspector Grimshaw audits every item on your shelves.</b> For each one you <b>swear it&rsquo;s clean</b> (clean: a stamp and ~12% of its value off the rent; dodgy: a 60% fine, −1 Reputation, and fakes and stolen goods are confiscated) or <b>own up</b> (fakes 10% fine, curses 15%, stolen goods confiscated; owning up to a clean item costs a small fee for wasting his time). Three clean stamps earn his Seal: requests pay +50% next week. 🧤 Stolen goods show a tell when you buy them (no bill of sale, a price too good to be true, or no provenance); Appraise makes sure. Rent at dawn: ${g(E.rentFor(s, L))} plus fines.</div>`);
    if (k === 'rival') bits.push(s.night === L - 1 ? `<div class="hint rule">🦊 <b>Tomorrow night: Madame Vex.</b> No sellers come: instead, three prize lots and a bidding war. Win at least two, or she poaches your favourite regular (anyone below 3 ❤️). Keep gold for it, and remember the rent at dawn (${g(E.rentFor(s, L))}).</div>`
      : `<div class="hint rule">🦊 <b>Tonight: the auction.</b> Three prize lots, one at a time. Bid in steps; she raises until her limit, and ties go to her. 👁️ Read Her shows roughly how high she will go; her hesitations tell you the rest. One lot is 💘 the one she wants: it counts 1.5. She never bids much on a fake. Score 2 or she poaches a regular below 3 ❤️. Two auction-goers come at midnight for the lots.</div>`);
    if (k === 'landlord' || k === 'death') {
      const base = E.rentFor(s, L), wk = k === 'death' ? (E.DEATH_WK || 0.75) : (E.LORD_WK || 0.4);
      bits.push(k === 'landlord' ? `<div class="hint rule">🏰 <b>${tom === 'Tomorrow' ? 'Tomorrow at dawn' : 'At dawn'}: the Landlord.</b> First his list of three demands drawn from your whole lease: each piece you hand over takes ~${r5(base * E.LORD.credit)}g+ off. Then you talk: three grievances, each a raise. Play a co-signer (regulars at 2+ ❤️), let it go (he calms down) or argue (better odds with more ⭐). His bill is ${Math.round(E.LORD.k * 100)}% of what you could pay him (gold + stock at fire-sale value) plus ${g(r5(base * E.LORD.c))}: tonight that would be about ${g(E.lordBill(s, base))}.</div>`
        : `<div class="hint rule bad-rule">💀 <b>Death is coming instead of the Landlord</b> (${C.soul || s.soulSold ? 'you sold your soul' : 'you have ' + E.campSins(C, s) + ' sins'}). He won&rsquo;t take gold: he plays you for the shop, best of five. Each sin is a stronger card in his hand; your regulars (by their ❤️), relics and candles are yours. Atone to bring your sins under 4 and the Landlord comes instead.</div>`);
    }
    return bits.join('');
  }

  /* --- Inspector Grimshaw --- */
  function itemBadges(it) {
    const b = [];
    if (it.appraised) b.push(it.real ? `<span class="tag good">✅ Genuine · worth ${E.worth(it)}g</span>` : '<span class="tag bad">❌ FAKE</span>');
    if (it.seanced) b.push(it.cursed ? '<span class="tag cursed">👻 CURSED</span>' : '<span class="tag good">✨ Not cursed</span>');
    if (it.stolenKnown) b.push('<span class="tag bad">🧤 stolen</span>');
    else { const st = stolenTell(it); if (st) b.push(`<span class="tag bad" title="A tell: it may be stolen. Appraise makes sure.">🧤 ${st}</span>`); }
    return b.join(' ');
  }
  function stolenTell(it) { const t = (it.tells || []).find((x) => /^(No bill of sale|Suspiciously cheap|No provenance)/.test(x)); return t ? (/^No bill/.test(t) ? 'no bill of sale' : /^Suspiciously/.test(t) ? 'suspiciously cheap' : 'no provenance') : ''; }
  function auditProj(s) { // v2.1: the bill at dawn, live, for each choice
    const P2 = E.auditProjection(s); if (!P2.vouch) return '';
    const fmt = (r) => r[0] === r[1] ? '<b>' + r[0] + 'g</b>' : '<b>' + r[0] + '–' + r[1] + 'g</b>';
    return `<div class="hint audit-proj">🧾 <b>Bill at dawn so far: ${P2.due}g.</b> Swear it&rsquo;s clean → ${fmt(P2.vouch)} · own up → ${fmt(P2.declare)}${P2.known ? '' : ' <span class="dim">(you haven&rsquo;t checked it all: a range)</span>'}</div>`;
  }
  function inspectorPanel() {
    const s = G, A = s.audit, it = E.auditItem(s), n = A.ids.length;
    const log = A.log.length ? `<div class="report audit-log">${A.log.map((l) => `<div class="l ${l.t}">${esc(l.txt)}</div>`).join('')}</div>` : '';
    const head = `<div class="phase-title"><h2>🧐 Night ${E.lastNight(s)} · Inspector Grimshaw</h2><span class="dim">${A.done ? 'Audit complete' : 'Audit · item ' + (A.idx + 1) + ' of ' + n}</span></div>`;
    const person = `<div class="person"><div class="avatar boss">🧐</div><div style="flex:1;min-width:0"><b style="font-size:1.15rem">Inspector Grimshaw</b> <span class="tag bad">Boss</span><div class="dim">“Every item, shopkeeper. Swear to it, or own up. I always find out.”</div></div></div>`;
    if (!A.done && it) {
      const v = (it.est[0] + it.est[1]) / 2, fv = E.auditFine(it, 'vouch', s), rb = E.auditRebate(it);
      return `${head}<div class="panel col boss-card audit-card">${person}
        <div class="item-card"><span class="ico big">${it.icon}</span><div><b>${esc(it.name)}</b> <span class="dim">${cat(it.cat).icon} ${it.condLabel} · looks ~${it.est[0]}–${it.est[1]}g · paid ${it.paid}g</span><div class="mks">${itemBadges(it) || '<span class="dim">Unchecked: you don&rsquo;t know if it&rsquo;s real, cursed or stolen.</span>'}</div>${it.tells.length ? `<ul class="tells">${it.tells.map((x) => '<li>' + esc(x) + '</li>').join('')}</ul>` : ''}</div></div>
        <div class="audit-opts"><div class="opt"><b>✅ Swear it&rsquo;s clean</b><span>clean → stamp, <b class="green">−${rb}g</b> off the rent</span><span>fake, cursed or stolen → <b class="red">${fv}g fine, −1 Rep</b>${!it.real || it.stolen ? '' : ''}, fakes and stolen confiscated</span></div>
          <div class="opt"><b>📝 Own up</b><span>clean → <b class="red">${E.auditWaste(it, s)}g</b> &ldquo;you wasted my time&rdquo; fee, no stamp</span><span>fake → ${E.auditFine(it, 'declare', s)}g fine + confiscated · cursed → ${r5(v * 0.15)}g fine · stolen → confiscated, no fine · <b class="green">each one: a stamp for candour</b></span></div></div>
        ${auditProj(s)}
        <div class="actions"><button class="btn primary" data-act="audit" data-how="vouch">✅ Swear it&rsquo;s clean</button><button class="btn" data-act="audit" data-how="declare">📝 Own up</button></div>
        ${log}<div class="hint rule">📜 Stamps so far: <b>${E.auditStamps(A)}</b> (${A.clean} clean, ${A.candour || 0} for candour; ${E.SEAL_N} earn his Seal: requests +50% next week). Fines so far: <b class="red">${A.fines}g</b>. Rebates: <b class="green">${A.rebate}g</b>.</div></div>`;
    }
    const due = E.dueFor(s, s.night);
    return `${head}<div class="panel col boss-card audit-card">${person}${log}
      <div class="bubble ${A.seal ? 'good' : ''}">${esc(A.msg || '')}</div>
      <div class="sum"><div><b>${A.rent}g</b><span>rent</span></div><div><b class="red">+${A.fines}g</b><span>fines</span></div><div><b class="green">−${A.rebate}g</b><span>clean rebate</span></div><div><b class="gold">${due}g</b><span>due now</span></div></div>
      ${A.conf.length ? `<div class="hint">Confiscated: ${esc(A.conf.join(', '))}.</div>` : ''}
      <div class="dim">You have ${g(s.gold)}${s.gold < due ? ' — the rest will need a fire sale' : ''}.</div>
      <button class="btn primary big" data-act="dawn">Pay ${due}g and see him out →</button></div>`;
  }

  /* --- Madame Vex: the auction --- */
  function rivalTools(c) {
    const it = c.sel.item, s = G;
    const t = (id, ico, name, desc, done) => { const cost = E.toolCost(s, id), bl = E.toolBlocked(s, id); if (bl && !done) return `<button class="btn tool" disabled><b>${ico} ${name}</b><span>🌫️ ${esc(bl)}</span></button>`; return `<button class="btn tool" data-act="tool" data-id="${id}" ${done || c.done || s.focus < cost ? 'disabled' : ''}><b>${ico} ${name}</b><span>${desc} <span class="cost">${done ? '✔ done' : cost === 0 ? 'FREE' : cost + '⚡'}</span></span></button>`; };
    return `<div class="tools">${t('appraise', '🔍', 'Appraise', 'Real or fake? True value.', it.appraised)}${t('seance', '🕯️', 'Séance', 'Is it cursed?', it.seanced)}${t('read', '👁️', 'Read Her', 'Roughly how high she will go.', c.sel.read)}</div>`;
  }
  function rivalPanel() {
    const s = G, R = s.rival, c = s.cur;
    const queue = R.lots.map((L, i) => `<div class="qchip ${i === R.idx && !R.done ? 'now' : L.state !== 'open' ? 'past' : ''} ${L.wanted ? 'wanted' : ''}" title="${L.wanted ? 'Vex wants this one: win it and it counts 1.5 against her poaching' : ''}"><span class="i">${L.state === 'won' ? '✅' : L.state === 'lost' ? '🦊' : L.wanted ? '💘' : '📦'}</span></div>`).join('');
    const vex = `<div class="person"><div class="avatar boss">🦊</div><div style="flex:1;min-width:0"><b style="font-size:1.15rem">Madame Vex</b> <span class="tag bad">Rival</span><div class="dim">Your competitor from across the street. Fan, pearls, very deep pockets.</div></div></div>`;
    if (R.done) {
      return `<div class="phase-title"><h2>🦊 Auction night</h2><span class="dim">The hammer falls</span></div><div class="panel col boss-card">${vex}
        <div class="report">${R.lots.map((L, i) => `<div class="l ${L.state === 'won' ? 'good' : 'bad'}">Lot ${i + 1}: ${L.item.icon} ${esc(L.item.name)} — ${L.state === 'won' ? 'yours for ' + L.paid + 'g' : 'Vex took it for ' + L.bid + 'g'}</div>`).join('')}</div>
        <div class="hint ${R.poached ? 'walk-warn' : 'favour'}">${esc(R.poachMsg || '')}</div>
        <div class="dim">You won ${R.wins} of 3${R.denied ? ' (including the one she wanted: it counts 1.5)' : ''}. At midnight, two auction-goers come for the lots${R.wins ? ': sell them dear' : ''}. Rent at dawn: ${g(E.dueFor(s, s.night))}.</div>
        <button class="btn primary big" data-act="rivalclose">Open for the midnight trade →</button></div>`;
    }
    const L = E.rivalLot(s), it = L.item, sel = c.sel;
    const readBox = sel.read ? `<div class="hint">👁️ <b>Read her:</b> her limit is somewhere between <b>${sel.readRange[0]}g and ${sel.readRange[1]}g</b>. Watch how she raises: a long hesitation means she&rsquo;s close to it; white knuckles mean she&rsquo;s at it.</div>` : '';
    const min = E.rivalMin(s), canBid = s.gold >= min && s.inv.length < E.shelfMax(s);
    const controls = c.done ? `<div class="actions"><button class="btn primary big" data-act="lotnext">${R.idx + 1 >= R.lots.length ? 'See how the auction went →' : 'Next lot →'}</button></div>`
      : `<div class="pricebox"><div class="row"><span class="dim">Your bid</span><span class="spacer"></span><span class="dim">Her bid</span> <span class="ask">${L.bid}g</span> <span class="dim">· step ${L.step}g</span></div>${priceControls(min, Math.max(min, s.gold))}<div id="afford" class="afford"></div>
        <div class="actions"><button class="btn teal" data-act="bid" ${canBid ? '' : 'disabled'}>Bid</button><button class="btn primary" data-act="bidmin" ${canBid ? '' : 'disabled'}>Raise to ${min}g</button><button class="btn danger" data-act="fold">Let her have it</button></div>${!canBid ? `<div class="dim">${s.inv.length >= E.shelfMax(s) ? 'Your shelves are full.' : 'You can&rsquo;t cover ' + min + 'g.'}</div>` : ''}</div>`;
    return `<div class="phase-title"><h2>🦊 Auction night <span class="dim">· lot ${R.idx + 1}/3</span></h2><span class="dim">${R.wins} won · ${R.losses} to her · poach shield ${E.rivalScore(s)}/2</span></div>
      <div class="queue">${queue}</div>
      <div class="panel col boss-card lot-card">${vex}
        ${L.wanted ? '<div class="hint walk-warn vex-wants">💘 <b>Vex wants this one.</b> She&rsquo;ll go 20% higher for it, and reading her costs 2 ⚡ here. Win it and it counts 1.5 against her poaching: you still need one more lot.</div>' : ''}<div class="item-card"><span class="ico big">${it.icon}</span><div><b>Lot ${R.idx + 1}: ${esc(it.name)}</b> <span class="dim">${cat(it.cat).icon} ${cat(it.cat).label} · ${it.condLabel} · looks ~${it.est[0]}–${it.est[1]}g</span><div class="mks">${itemBadges(it)}</div>${it.tells.length ? `<ul class="tells">${it.tells.map((x) => '<li>' + esc(x) + '</li>').join('')}</ul>` : ''}</div></div>
        <div class="bubble ${c.outcome === 'won' ? 'good' : c.outcome === 'lost' ? 'bad' : ''}">${esc(c.msg)}</div>${readBox}
        ${c.done ? '' : rivalTools(c)}${controls}
        <div class="hint rule">📜 She opened at ${r5(it.base * 0.3)}g. Each bid must beat hers by ${L.step}g; she raises until her limit, and ties go to her. You pay only if you win. Win 2 of 3 lots (the 💘 lot counts 1.5) and she leaves your regulars alone. Score so far: ${E.rivalScore(s)}/2.</div></div>`;
  }

  /* --- The Landlord / Death --- */
  function finalePanel() {
    const s = G, F = s.finale;
    return F.kind === 'death' ? deathPanel(s, F) : landlordPanel(s, F);
  }
  function finaleLog(F) { return F.log.length ? `<div class="report duel-log">${F.log.map((l) => `<div class="l ${l.t || ''}">${esc(l.txt)}</div>`).join('')}</div>` : ''; }
  function lordCardHtml(c, i, F, live) {
    const can = live && !c.used && F.cardRound !== F.round;
    return `<button class="perk lord-card ${c.used ? 'used' : ''} k-${c.kind}" data-act="fcard" data-i="${i}" ${can ? '' : 'disabled'}><span class="ico">${c.icon}</span><b>${esc(c.name)}</b><span class="dim">${esc(E.cardText(c))}</span><span class="tag ${c.used ? '' : 'good'}">${c.used ? 'played' : c.kind === 'discount' ? '−' + Math.round(c.v * 100) + '%' : c.kind === 'block' ? 'block' : '+1 round'}</span></button>`;
  }
  function landlordPanel(s, F) {
    const tot = E.finaleTotal(s), pot = s.inv.reduce((a, it) => a + E.fireValue(it), 0), short = Math.max(0, tot - s.gold);
    const head = `<div class="phase-title"><h2>🏰 Night ${E.lastNight(s)} · The Landlord</h2><span class="dim">${{ demands: 'His list', haggle: 'Round ' + Math.min(F.round + 1, E.lordRounds(F)) + ' of ' + E.lordRounds(F), pay: 'The final sum', renew: 'The deed' }[F.stage] || ''}</span></div>`;
    const person = `<div class="person"><div class="avatar boss">🏰</div><div style="flex:1;min-width:0"><b style="font-size:1.15rem">The Landlord</b> <span class="tag bad">Final boss</span><div class="dim">“Four weeks, tenant. The whole sum, and a few things for my mantel. Then we talk.”</div></div></div>`;
    const cards = F.cards.length ? `<div class="cards lord-cards">${F.cards.map((c, i) => lordCardHtml(c, i, F, F.stage === 'haggle')).join('')}</div>` : '<div class="dim">No co-signers: no regular at 2+ ❤️ will stand with you.</div>';
    const payWarn = short ? (short <= pot ? `<div class="hint walk-warn">⚠️ You have ${s.gold}g: ${short}g short. The rest comes from a fire sale of your shelves at 40% (~${pot}g available).</div>` : `<div class="hint walk-warn last">⚠️ You have ${s.gold}g and ~${pot}g in stock at fire-sale prices: <b class="red">${short - pot}g short.</b> Argue it down, or the lease ends.</div>`) : '';
    if (F.stage === 'demands') {
      const rows = F.demands.map((d, i) => {
        const fits = s.inv.filter((it) => E.finaleFits(s, d, it));
        return `<div class="panel col demand-row ${d.item ? 'met' : ''}"><div class="row"><b>${esc(d.label)}</b><span class="spacer"></span>${d.item ? `<span class="tag good">✔ −${d.credit}g</span>` : `<span class="tag bad">unmet: +${d.pen}g</span>`}</div><div class="dim">${esc(d.why)}</div>
          <div class="cards demand-items">${fits.length ? fits.map((it) => `<button class="btn sm ${d.item === it.id ? 'sel primary' : ''}" data-act="fgive" data-d="${i}" data-id="${it.id}">${it.icon} ${esc(it.name)} <span class="dim">${it.appraised ? 'worth ' + E.worth(it) + 'g' : '~' + it.est[0] + '–' + it.est[1] + 'g'}</span> ${sinTag(it, 'landlord')}</button>`).join('') : '<span class="dim">Nothing on your shelves fits.</span>'}</div></div>`;
      }).join('');
      return `${head}<div class="panel col boss-card landlord-card">${person}
        <div class="sum"><div><b>${F.base}g</b><span>the base lease</span></div><div><b>${E.lordMeans(s)}g</b><span>what you can pay (gold + stock at fire-sale value); he asks ${Math.round(E.LORD.k * 100)}% of it + ${Math.round(E.LORD.c * 100)}% of the lease</span></div><div><b class="green">−${F.demands[0].credit}g</b><span>each demand you meet</span></div><div><b class="gold">${tot}g</b><span>the bill so far</span></div></div>
        <div class="hint rule">📜 <b>First his list.</b> Each piece you hand over takes ${F.demands[0].credit}g off (${Math.round(F.demands[0].credit / F.rent * 100)}% of the bill); each unmet demand adds ${F.demands[0].pen}g. Then you talk: three grievances, three rounds. Each round, play a co-signer and let his point go (he calms down: his next raise is halved, and goodwill helps if you try to buy the shop), or argue it (win: money off; lose: 1.5× the raise and he gets angrier).</div>
        ${rows}
        <div><b>🤝 Your co-signers</b> <span class="dim">(regulars at 2+ ❤️: each is one card for the talk)</span></div>${cards}
        <button class="btn primary big" data-act="ftalk">Hand these over and start talking →</button></div>`;
    }
    if (F.stage === 'haggle') {
      const m = E.lordMove(s), raise = E.lordRaise(s), p = E.lordOdds(s), off = r5(F.bill * E.LORD.argue), fail = m.extra || F.blocked ? 0 : r5(raise * E.LORD.failK), ev = E.lordEV(s);
      const mood = F.mood < 1 ? '<span class="tag good">calmer: this raise halved</span>' : F.mood > 1 ? '<span class="tag bad">annoyed: this raise +25%</span>' : '';
      const calmTxt = m.extra ? '' : ev.nextRaise ? ` · next raise ${ev.nextRaise}g → ${ev.calmNext}g · +${Math.round(E.LORD.goodwill * 100)}% deed goodwill` : ` · +${Math.round(E.LORD.goodwill * 100)}% deed goodwill`;
      const angryTxt = fail && ev.nextRaise ? ', and his next raise grows 25%' : '';
      return `${head}<div class="panel col boss-card landlord-card">${person}
        <div class="sum"><div><b class="gold">${F.bill}g</b><span>the bill</span></div><div><b>${F.round + 1}/${E.lordRounds(F)}</b><span>round</span></div><div><b>${s.rep}</b><span>⭐ Reputation (argue odds)</span></div><div><b>${s.gold}g</b><span>your gold</span></div></div>
        <div class="bubble bad lord-move">${esc(m.txt)} ${m.extra ? '' : F.blocked ? '<b class="green">(blocked by your co-signer)</b>' : `<b class="red">+${raise}g</b>`} ${mood}</div>
        <div><b>🤝 Play a co-signer</b> <span class="dim">(one per round, each once)</span></div>${cards}
        <div class="actions lord-resp"><button class="btn ${ev.concede <= ev.argue ? 'primary' : ''}" data-act="fresp" data-how="concede">🤝 ${raise ? 'Let it go: +' + raise + 'g' : 'Let it go'}<small class="resp-sub">${calmTxt.replace(/^ · /, '')}</small></button><button class="btn ${ev.argue < ev.concede ? 'primary' : ''}" data-act="fresp" data-how="argue">⚖️ Argue: ${Math.round(p * 100)}% to win (−${off}g)<small class="resp-sub">${fail ? 'else +' + fail + 'g' + angryTxt : m.extra ? 'nothing to lose' : 'else nothing'}</small></button></div>
        <div class="dim resp-ev">On average: letting it go costs ~${Math.max(0, ev.concede)}g, arguing ~${ev.argue}g (counting his next raise).</div>
        ${finaleLog(F)}</div>`;
    }
    if (F.stage === 'pay') {
      return `${head}<div class="panel col boss-card landlord-card">${person}${finaleLog(F)}
        <div class="sum"><div><b class="gold">${tot}g</b><span>the lease, after the talk</span></div><div><b>${s.gold}g</b><span>your gold</span></div><div><b>~${pot}g</b><span>stock at fire-sale prices</span></div></div>
        ${payWarn}<button class="btn primary big" data-act="fpay">Pay the lease: ${tot}g</button></div>`;
    }
    const price = E.deedPrice(s), od = E.deedOdds(s), canBuy = E.deedCan(s), dep = s.campaign.deposit || 0, spare = F.cards.some((c) => !c.used);
    return `${head}<div class="panel col boss-card landlord-card">${person}${finaleLog(F)}
      <div class="bubble good">“Paid in full. ${F.paid}g.” He pockets the gold, then pauses. “The lease runs out tonight, tenant. Renew it… or make me an offer for the deed.”</div>
      <div class="cards renew-cards"><button class="perk" data-act="frenew" data-how="renew"><span class="ico">📜</span><b>Renew the lease</b><span class="dim">Safe. The shop stays yours to rent.</span><span class="tag good">+${P.CAMPAIGN.endBonus.lease} score</span></button>
        <button class="perk ${canBuy ? '' : 'locked'}" data-act="frenew" data-how="buy" ${canBuy ? '' : 'disabled'}><span class="ico">🏚️</span><b>Buy the shop: ${price}g</b><span class="dim">${Math.round(od * 100)}% he signs (${spare ? 'an unplayed co-signer vouches for you' : 'more with an unplayed co-signer'}${F.goodwill ? '; goodwill from ' + F.goodwill + ' grievance' + (F.goodwill > 1 ? 's' : '') + ' let go' : ''}): +${P.CAMPAIGN.endBonus.deed} + ${2 * price} score. Otherwise he pockets ${r5(price * 0.5)}g and renews you anyway. ${dep ? 'Your ' + dep + 'g lease deposit pays first, then gold.' : ''}</span><span class="tag gold">${canBuy ? 'risky' : 'you need ' + price + 'g (gold + deposit)'}</span></button></div></div>`;
  }
  function deathPanel(s, F) {
    const head = `<div class="phase-title"><h2>💀 Night ${E.lastNight(s)} · Death</h2><span class="dim">${F.stage === 'end' ? 'The game is over' : 'Hand ' + (F.round + 1) + ' · first to ' + E.DEATH.need}</span></div>`;
    const person = `<div class="person"><div class="avatar boss">💀</div><div style="flex:1;min-width:0"><b style="font-size:1.15rem">Death</b> <span class="tag bad">Final boss</span><div class="dim">“${F.soul ? 'You sold me your soul, shopkeeper. Let us play for it.' : 'You passed on ' + F.sins + ' curses. Each one is a card in my hand. Play me for the shop.'}”</div></div></div>`;
    const left = F.stage === 'duel' ? E.duelLeft(s) : [];
    const his = F.his.map((h, i) => { const played = F.order.indexOf(i) < F.round; return `<div class="dcard his ${played ? 'played' : ''} ${h.sin ? 'sin' : ''} ${h.soul ? 'soul' : ''}" title="${esc(h.name + (h.sin ? ': the ' + h.sin + ' you sold' : ''))}"><b>${h.v}</b><span>${esc(h.name)}</span>${h.sin ? `<small>🕯️ ${esc(h.sin)}</small>` : h.soul ? '<small>🕳️ your soul</small>' : h.reaper ? '<small class="reaper">☠️ ties are his</small>' : ''}</div>`; }).join('');
    const score = `<div class="sum duel-score"><div><b class="green">${F.me}</b><span>your hands</span></div><div><b class="red">${F.him}</b><span>Death&rsquo;s hands</span></div><div><b>${F.sins}${F.soul ? ' + soul' : ''}</b><span>🕯️ sins in his deck</span></div></div>`;
    if (F.stage === 'end') {
      return `${head}<div class="panel col boss-card death-card">${person}${score}<div class="dcards">${his}</div>${finaleLog(F)}
        <div class="bubble ${F.won ? 'good' : 'bad'}">${F.won ? '“Well played.” Death lays down his cards and tips his hood. “Keep your shop. I will keep the ledger.”' : '“My hand.” Death gathers the cards. The candles go out one by one.'}</div>
        <button class="btn primary big" data-act="fpay">${F.won ? 'Walk out into the dawn →' : 'Follow him →'}</button></div>`;
    }
    const cursed = s.inv.filter((it) => it.cursed && (it.seanced || it.whispered));
    const giveBox = F.round === 0 ? `<div><b>👻 Hand back your curses</b> <span class="dim">(before the first card: each known cursed item you return weakens one of his sin cards by ${E.DEATH.sinUp})</span></div><div class="cards demand-items">${cursed.length ? cursed.map((it) => `<button class="btn sm" data-act="fgive" data-d="0" data-id="${it.id}">${it.icon} ${esc(it.name)}</button>`).join('') : '<span class="dim">You hold no known cursed items.</span>'}</div>${F.returned.length ? `<div class="dim">Returned: ${esc(F.returned.join(', '))}.</div>` : ''}` : '';
    const mine = F.mine.map((c, i) => { const p = c.used ? 0 : E.duelOdds(s, c.v); return `<button class="dcard mine ${c.used ? 'played' : ''}" data-act="fplay" data-i="${i}" ${c.used ? 'disabled' : ''}><b>${c.v}</b><span>${c.icon} ${esc(c.name)}</span><small>${c.used ? 'played' : Math.round(p * 100) + '% to win this hand'}</small></button>`; }).join('');
    const cutP = E.cutOdds(s);
    return `${head}<div class="panel col boss-card death-card">${person}${score}
      <div><b>💀 His hand</b> <span class="dim">(${left.length} left: he plays one face down each round. Higher card wins; ties go to Death)</span></div><div class="dcards">${his}</div>
      ${giveBox}
      <div><b>🃏 Your hand</b> <span class="dim">(regulars by their ❤️, your relics, two candles and the ferryman&rsquo;s fare; play one per hand)</span></div><div class="dcards">${mine}</div>
      <div class="actions"><button class="btn gold" data-act="fdeck" ${F.cut ? 'disabled' : ''}>✂️ Cut the deck${F.cut ? ' (used)' : `: draw 1–${E.DEATH.cutMax}${E.hasRelic(s, 'obol') ? ' twice, keep the better' : ''} · ${Math.round(cutP * 100)}% to win this hand`}</button></div>
      ${finaleLog(F)}</div>`;
  }
  function atoneBox() { // v2.1: week 4, lower your sins before Death counts them
    const s = G, C = s.campaign; if (!C || !E.canAtone(s)) return '';
    const n = E.campSins(C, s), soul = C.soul || s.soulSold; if (!n && !soul) return '';
    const cursed = s.inv.filter((it) => it.cursed && (it.seanced || it.whispered)), cost = E.cleanseCost(s);
    const death = E.campDeath(C, s);
    return `<div class="panel col atone"><h3 style="margin:0">🕯️ Atonement <span class="dim" style="font-size:.85rem">${n} sin${n === 1 ? '' : 's'}${soul ? ' and a sold soul' : ''}: ${death ? '<b class="red">Death comes on night ' + E.lastNight(s) + '</b>' : 'the Landlord comes on night ' + E.lastNight(s)}</span></h3>
      <div class="dim">Death comes at 4 sins or a sold soul. Bring him under and the Landlord comes instead.</div>
      <div class="row" style="gap:6px;flex-wrap:wrap">${n ? cursed.map((it) => `<button class="btn sm" data-act="atone" data-how="return" data-id="${it.id}">⚰️ Bury the ${it.icon} ${esc(it.name)} <span class="dim">(−1 sin, the item is gone)</span></button>`).join('') : ''}
        ${n ? `<button class="btn sm teal" data-act="atone" data-how="cleanse" ${s.used.atone || s.gold < cost ? 'disabled' : ''}>🛐 Pay a priest to cleanse your till: ${cost}g <span class="dim">(−1 sin, once a night)</span></button>` : ''}
        ${soul ? `<button class="btn sm gold" data-act="atone" data-how="soul" ${s.gold < E.SOUL_PRICE ? 'disabled' : ''}>🕳️ Buy your soul back: ${E.SOUL_PRICE}g</button>` : ''}</div></div>`;
  }

  /* --- between weeks --- */
  function omenStrip(nm, len) { return Array.from({ length: len }, (_, i) => { const id = nm[i + 1]; return `<span class="om" title="${id ? esc(P.NIGHT_MODS[id].name + ': ' + P.NIGHT_MODS[id].desc) : 'Night ' + (i + 1) + ': no omen'}">${id ? P.NIGHT_MODS[id].icon : i + 1 === len ? '★' : '·'}</span>`; }).join(''); }
  function weekEndPanel() {
    const s = G, C = s.campaign, W = s.weekEnd, r = s.result, last = C.log[C.log.length - 1], nb = W.nextBoss;
    const sel = W.pick;
    const relics = W.relics.length ? `<div class="panel col"><b>🗝️ 1. ${esc(P.CAMP_BOSSES[last.boss].name)} leaves something behind: pick a relic</b><div class="dim">It joins your lease (week ${W.next}: ${Math.min(3, W.next)} relic slot${W.next > 1 ? 's' : ''}) and stays yours afterwards.</div><div class="cards relic-cards">${W.relics.map((id) => relicCard(id, 'wpick" data-kind="relic', sel.relic === id ? 'Picked' : 'Pick', sel.relic === id ? 'sel' : '')).join('')}</div></div>` : '';
    const dists = W.districts.map((id) => { const D = P.DISTRICTS[id], on = sel.district === id; const nm = W.nmods[id], n = Object.keys(nm).length; return `<button class="district ${on ? 'sel' : ''}" data-act="wpick" data-kind="district" data-id="${id}" aria-pressed="${on}"><span class="ico">${D.icon}</span><b>${esc(D.name)}</b><span class="dim">${esc(D.quirk)}</span><span class="omens" title="Omens for each night of week ${W.next}">${omenStrip(nm, W.nextLen)}</span><span class="dim">${n ? n + ' omen' + (n > 1 ? 's' : '') + ': ' + Object.values(nm).map((m) => P.NIGHT_MODS[m].name).join(', ') : 'no omens: a quiet week'}</span></button>`; }).join('');
    const clauses = W.clauses.map((id) => { const c = P.CLAUSES[id], on = sel.clause === id; return `<button class="perk clause ${on ? 'sel' : ''}" data-act="wpick" data-kind="clause" data-id="${id}"><span class="ico">${c.icon}</span><b>${esc(c.name)}</b><span class="green">✔ ${esc(c.perk)}</span><span class="red">✖ ${esc(c.bad)}</span>${on ? '<span class="tag good">Signed</span>' : ''}</button>`; }).join('');
    const ready = E.weekReady(s);
    return `<div class="panel col week-end" style="padding:22px">
      <div class="row"><span style="font-size:2.6rem">📜</span><div><h2 style="margin:0">Week ${C.week} survived</h2><div class="dim">${esc(P.CAMP_BOSSES[last.boss].icon + ' ' + P.CAMP_BOSSES[last.boss].name)} is behind you. ${4 - C.week} week${4 - C.week > 1 ? 's' : ''} left on the lease.</div></div></div>
      <div class="report"><div class="l">🧺 Leftover stock sold at ${Math.round((C.clause === 'consign' ? 0.85 : P.CAMPAIGN.stockSale) * 100)}%: <b class="gold">+${W.sale}g</b>${W.sold.length ? ' (' + esc(W.sold.map((x) => x.icon + ' ' + x.name + ' ' + (x.burned ? 'cursed: burned, no sin' : x.v + 'g')).join(', ')) + ')' : ' (shelves were empty)'}.</div>
        <div class="l">🪙 You carry ${g(W.kept)} into week ${W.next}${W.deposit ? ` (you had ${W.before}g: you keep ${W.cap}g + ${Math.round(W.capShare * 100)}% of the rest; <b>${W.deposit}g goes to your lease deposit</b>, which counts toward your score)` : ''}${W.kept < E.campFloor(C) ? `; the week starts with at least ${E.campFloor(C)}g` : ''}.</div>
        <div class="l good">⭐ Week score ${last.score} · lease deposit ${C.deposit}g · +${r.ink} ✒️ Ink</div></div>
      ${relics ? tip('relics') : ''}${relics}
      <div class="panel col"><b>🗺️ ${W.relics.length ? 2 : 1}. Where do you open next week?</b><div class="dim">Week ${W.next}: ${W.nextLen} nights, then ${bossCard(nb)}. Each night&rsquo;s omen is shown.</div><div class="districts two">${dists}</div></div>
      ${tip('clauses')}<div class="panel col"><b>✍️ ${W.relics.length ? 3 : 2}. Sign a lease clause</b><div class="dim">One perk, one drawback, for week ${W.next} only.</div><div class="cards">${clauses}</div></div>
      <div class="panel col letter"><b>✉️ A letter under the door</b><div class="letter-body">${esc(W.letter).replace(/\n/g, '<br>')}</div></div>
      <button class="btn primary big" data-act="nextweek" ${ready ? '' : 'disabled'}>Open week ${W.next}: ${W.nextLen} nights, then ${esc(P.CAMP_BOSSES[nb].name)} →</button>${ready ? '' : `<div class="dim">Pick ${[!sel.relic ? 'a relic' : '', !sel.district ? 'a district' : '', !sel.clause ? 'a clause' : ''].filter(Boolean).join(', ')} first.</div>`}
      <div class="row" style="justify-content:center"><button class="btn sm ghost" data-act="ledger">📒 Lease ledger</button><button class="btn sm ghost" data-act="title">Title (saved)</button></div></div>`;
  }
  function ledgerHtml(s) { // v2.1: the lease so far
    const C = s.campaign, regs = s.regs || {}, n = E.campSins(C, s), soul = C.soul || s.soulSold;
    const done = C.log.filter((w) => w.ok).length;
    const time = P.CAMPAIGN.bosses.concat([]).map((k, i) => { const w = C.log[i], kk = i === 3 && w ? w.boss : k, B = P.CAMP_BOSSES[i === 3 && !w ? (E.campDeath(C, s) ? 'death' : 'landlord') : kk]; return `<div class="tl ${w ? (w.ok ? 'ok' : 'lost') : i + 1 === C.week ? 'now' : ''}"><span class="ico">${B.icon}</span><b>W${i + 1}</b><span class="dim">${w ? (w.ok ? '✔ ' : '✖ ') + esc(P.DISTRICTS[w.district] ? P.DISTRICTS[w.district].name : '') : i + 1 === C.week ? 'now' : C.weeks[i] + ' nights'}</span>${w && w.clause && P.CLAUSES[w.clause] ? `<small>${P.CLAUSES[w.clause].icon} ${esc(P.CLAUSES[w.clause].name)}</small>` : ''}</div>`; }).join('');
    const hearts = Object.keys(regs).filter((k) => P.REGULARS[k] && regs[k].met > 0).sort((a, b) => regs[b].rel - regs[a].rel).map((k) => `<span class="tag ${(C.poached || []).includes(k) ? 'bad' : regs[k].rel >= 2 ? 'good' : ''}">${P.REGULARS[k].avatar || P.BUYERS[P.REGULARS[k].type].icon} ${esc(P.REGULARS[k].name)} ${regs[k].rel > 0 ? '❤️'.repeat(Math.min(3, regs[k].rel)) : regs[k].rel < 0 ? '💔' : '·'}${(C.poached || []).includes(k) ? ' (poached)' : ''}</span>`).join(' ') || '<span class="dim">No regulars yet.</span>';
    return `<h2>📒 Lease ledger</h2><div class="timeline">${time}</div>
      <div class="sum"><div><b>${done}/4</b><span>bosses beaten</span></div><div><b class="${n > 3 || soul ? 'red' : ''}">${n}/3</b><span>🕯️ sins${soul ? ' + soul' : ''}</span></div><div><b>${C.deposit}g</b><span>lease deposit</span></div><div><b>${C.scores.reduce((a, b) => a + b, 0)}</b><span>score so far</span></div></div>
      <div><b>❤️ Regulars</b></div><div class="row" style="gap:6px;flex-wrap:wrap">${hearts}</div>
      <div><b>🗝️ Relics</b> ${(C.relics || []).map((id) => relicChip(id, true)).join(' ') || '<span class="dim">none</span>'}</div>
      ${C.log.length ? `<table class="weeks"><thead><tr><th>Week</th><th>District</th><th>Boss</th><th>Result</th><th>Score</th></tr></thead><tbody>${C.log.map(weekRow).join('')}</tbody></table>` : ''}
      <button class="btn primary" data-act="closemodal">Close</button>`;
  }
  function weekRow(w) { const B = P.CAMP_BOSSES[w.boss]; return `<tr class="${w.ok ? 'ok' : 'lost'}"><td>W${w.week}</td><td>${P.DISTRICTS[w.district] ? P.DISTRICTS[w.district].icon + ' ' + esc(P.DISTRICTS[w.district].name) : ''}</td><td>${B.icon} ${esc(B.name)}</td><td>${w.ok ? '✅ survived' : '💀 night ' + (w.died || w.nights + 1) + '/' + w.len}</td><td>${w.score}</td></tr>`; }
  function canRetry() { const w = loadCamp(CAMP_START); return !!(G && G.campaign && !G.campaign.debug && G.asc === 0 && G.result && !G.result.win && w && w.campaign.seed === G.campaign.seed && w.campaign.week === G.campaign.week); }
  function leaseEndPanel() {
    const s = G, C = s.campaign, r = s.result, Rc = r.campaign, Ed = ENDINGS[C.ending] || ENDINGS.fell;
    const lastW = C.log[C.log.length - 1];
    const text = C.ending === 'fell' ? `Week ${C.week} was one too many${r.epitaph ? ': ' + esc(r.epitaph.toLowerCase()) : ''}. You keep your Ink and every Codex entry.` : Ed.text;
    return `<div class="panel col" style="text-align:center;align-items:center;padding:26px">
      <div style="font-size:4rem">${Ed.icon}</div><h2 style="font-size:2rem">${C.ending === 'fell' ? 'The lease ends in week ' + C.week : Ed.title}</h2>
      <p class="dim" style="max-width:500px">${text}</p>
      ${r.epitaph && C.ending !== 'lease' && C.ending !== 'bargain' ? `<div class="epitaph">🪦 &ldquo;${esc(r.epitaph)}&rdquo;</div>` : ''}
      <table class="weeks"><thead><tr><th>Week</th><th>District</th><th>Boss</th><th>Result</th><th>Score</th></tr></thead><tbody>${C.log.map(weekRow).join('')}</tbody></table>
      <div class="sum" style="width:100%"><div><b>${Rc.total}</b><span>lease score</span></div><div><b>${Rc.weeks}/4</b><span>weeks survived</span></div><div><b>${C.deposit}g</b><span>lease deposit</span></div><div><b>+${r.ink} ✒️</b><span>Soul Ink</span></div></div>
      ${P.CAMPAIGN.endBonus[C.ending] ? `<div class="hint favour">${Ed.icon} Ending bonus: +${P.CAMPAIGN.endBonus[C.ending]} score.</div>` : ''}${C.debug ? '<div class="tag">🎭 Debug jump: no stats saved</div>' : ''}
      ${endExtras()}
      <div class="actions" style="width:100%;max-width:440px">${canRetry() ? `<button class="btn primary big" data-act="retryweek">↺ Retry week ${C.week} from save <span class="dim">(Haunting 0)</span></button>` : ''}<button class="btn ${canRetry() ? '' : 'primary big'}" data-act="lease">📜 A new lease</button><button class="btn teal" data-act="card">🖼️ Result card</button><button class="btn" data-act="share">📋 Copy text</button><button class="btn ghost" data-act="title">Title</button></div></div>`;
  }
  function weeklyLeasePanel() {
    const wk = thisWeek().week, b = (save.weeklyLease || {})[wk] || {};
    const best = ENDING_ORDER.filter(([k]) => b[k] != null).map(([k, label]) => `<span class="tag ${['lease', 'deed', 'bargain'].includes(k) ? 'good' : ''}">${ENDINGS[k].icon} ${esc(label)}: ${b[k]}</span>`).join(' ');
    return `<div class="panel col weekly-lease"><div class="row"><b>📅 This week&rsquo;s lease</b><span class="tag gold">${esc(wk)}</span><span class="spacer"></span><button class="btn sm teal" data-act="leaseweekly">Play the weekly lease</button></div>
      <div class="dim">Everyone plays the same lease until Sunday: one seed, Haunting 0, Quill in Old Town, no relics or Back Room perks to start. Your best score per ending is kept on this device.</div>${best ? `<div class="row" style="gap:6px;flex-wrap:wrap">${best}</div>` : ''}</div>`;
  }
  function leaseScreen() {
    const s = ui.setup;
    const chars = Object.entries(P.CHARS).filter(([id]) => save.chars[id]).map(([id, c]) => `<button class="perk char ${s.char === id ? 'sel' : ''}" data-act="pickchar" data-id="${id}"><span class="ico">${c.avatar}</span><b>${c.name}</b><span class="dim">${c.blurb}</span></button>`).join('');
    const weeks = P.CAMPAIGN.weeks.map((n, i) => { const k = P.CAMPAIGN.bosses[i]; return `<div class="week-card"><b>Week ${i + 1}</b><span class="dim">${n} nights</span><span class="boss">${P.CAMP_BOSSES[k].icon} ${esc(P.CAMP_BOSSES[k].name)}</span><span class="dim">${esc(P.CAMP_BOSSES[k].blurb)}</span>${i === 3 ? `<span class="dim death-note">💀 …or Death, if you sold your soul or passed on more than 3 curses.</span>` : ''}</div>`; }).join('');
    const eq = equipped()[0];
    const d = districtUnlocked(s.district || 'oldtown') ? (s.district || 'oldtown') : 'oldtown';
    return `<div class="col" style="padding-top:10px">
      <div class="row"><button class="btn sm" data-act="title">← Back</button><h2>📜 The Long Lease</h2><span class="tag gold">campaign</span></div>
      <p class="dim" style="margin:0">Sign a four-week lease. Each week ends with a different boss. Your relics, regulars and their ❤️, upgrades, Codex and any marker debt carry over. Each week: about 15&ndash;20 minutes. Saved after every night: continue from the title screen.</p>
      <div class="weeks-row">${weeks}</div>
      <div class="panel col how-lease"><b>📖 How the lease works</b><ol>
        <li><b>Four weeks, four bosses.</b> 5, 6, 6 and 7 nights. Each week ends with a boss instead of the last rent: 🎩 the Collector&rsquo;s haggle, 🧐 Grimshaw&rsquo;s audit (swear each item is clean, or own up), 🦊 Madame Vex&rsquo;s auction (win 2 lots or she poaches a regular), and 🏰 the Landlord.</li>
        <li><b>Between weeks</b> your leftover stock is sold, you carry up to 150g (+25% of the rest; the surplus is your deposit, which scores), then you pick a relic, a district and a lease clause.</li>
        <li><b>Hearts carry over.</b> Regulars at 2+ ❤️ become co-signer cards against the Landlord; every regular is a card in Death&rsquo;s game.</li>
        <li><b>🕯️ Sins:</b> every cursed item you pass on, except to an Occultist, is a sin. At 4, 💀 Death comes instead of the Landlord. In week 4 you can atone.</li>
        <li><b>The Landlord</b> bills about ${Math.round(E.LORD.k * 100)}% of what you could pay him. Meet his demands, argue or let his grievances go, then renew, or try to buy the shop.</li>
        <li>Lose a week and the lease ends (you keep your Ink and Codex; at Haunting 0 you can retry the week).</li></ol></div>
      <div class="hint rule">📜 <b>Between weeks:</b> leftover stock sells at 60%; you keep up to 150g + 25% of the rest (the surplus goes to your <b>lease deposit</b>, which counts toward your score). Rent restarts each week from a higher base. Pick 1 of 3 districts (with their omens), sign a lease clause (a perk and a drawback), and read the Landlord&rsquo;s letter. After each boss: a relic, and +1 relic slot (up to 3). Lose a week and the lease ends: you keep your Ink and Codex${(ui.setup.asc || 0) === 0 ? '; at Haunting 0 you can retry the week from its save' : ''}.</div>
      <div class="cards">${chars}</div>
      ${save.maxAsc > 0 ? `<div class="panel row"><b>Haunting level</b><button class="btn sm" data-act="asc" data-d="-1">−</button><b class="gold">${s.asc}</b><button class="btn sm" data-act="asc" data-d="1">+</button><span class="dim">${s.asc ? 'Harder rent and bosses; no retries.' : 'Haunting 0: you can retry a lost week.'}</span></div>` : ''}
      ${districtsPanel()}
      ${relicsPanel()}
      <div class="dim">${eq ? `🗝️ Week 1 brings your first equipped relic: ${relicChip(eq, true)}` : '🗝️ No relic equipped: you&rsquo;ll pick one after week 1.'}</div>
      ${weeklyLeasePanel()}
      <button class="btn primary big start-btn" data-act="leasego" ${save.chars[s.char] ? '' : 'disabled'}>Sign the lease 🖋️<span class="start-sub">${esc(P.CHARS[s.char].name)} · ${P.DISTRICTS[d].icon} ${esc(P.DISTRICTS[d].name)} · Haunting ${s.asc}</span></button>
    </div>`;
  }
  function leaseWeek() { return 'L' + thisWeek().week; }
  function startWeeklyLease() { // v2.2: everyone plays the same lease this week: one seed, Haunting 0, Quill in Old Town, no relics or Back Room perks, no regulars yet
    G = E.newCampaign({ seedStr: 'weekly-lease-' + thisWeek().week, char: 'quill', asc: 0, district: 'oldtown', meta: {}, regs: {}, codex: save.codex, relics: [], ownedRelics: [] });
    G.campaign.weekly = thisWeek().week; enterWeek(); snapWeek();
  }
  function startLease() {
    const d = districtUnlocked(ui.setup.district || 'oldtown') ? (ui.setup.district || 'oldtown') : 'oldtown';
    G = E.newCampaign({ seedStr: 'lease-' + Math.floor(Math.random() * 1e9), char: ui.setup.char, asc: ui.setup.asc, district: d, meta: save.meta, regs: save.regulars, codex: save.codex, relics: equipped(), ownedRelics: Object.keys(save.relics || {}) });
    enterWeek(); snapWeek();
  }
  function enterWeek() {
    G.codexStart = codexNow().n; G.achNight = []; G.used = G.used || {};
    ui.warnOk = {}; ui.sinOk = {}; ui.pending = null; ui.table = []; ui.screen = 'game'; ui.rentShown = false; ui.sel = null; ui.lastGold = G.gold; ui.modal = null;
    persistRun(); setDefaultPrice();
  }
  function handleRival(r) {
    if (!r) return;
    if (r.outcome === 'invalid') { toast(r.msg); return; }
    if (r.outcome === 'won') { sfx('kaching'); setTimeout(coinShower, 40); return; }
    sfx('close'); ui.price = E.rivalMin(G);
  }

  /* ---------- run lifecycle ---------- */
  function startRun(opts) {
    const fixed = opts.daily || opts.weekly;
    const meta = fixed ? {} : save.meta;
    const useRelics = !fixed && !opts.practice;
    G = (opts.practice ? E.newPractice : E.newRun)({ seedStr: opts.seed, district: opts.district, char: opts.char, asc: opts.asc, meta, daily: opts.daily, weekly: opts.weekly, regs: save.regulars, codex: save.codex, mods: opts.weekly ? opts.mods : opts.daily ? [] : (opts.mods || []).filter(modUnlocked),
      relics: useRelics ? equipped() : [], ownedRelics: Object.keys(save.relics || {}), startPerks: fixed || opts.practice ? {} : save.startPerks });
    G.codexStart = codexNow().n;
    G.achNight = []; G.used = G.used || {}; ui.warnOk = {}; ui.pending = null; ui.weeklyCont = false;
    ui.table = [];
    ui.screen = 'game'; ui.rentShown = false; ui.sel = null; ui.lastGold = G.gold;
    persistRun();
  }
  function settle() {
    if (!G || G.settled || !G.result) return;
    G.settled = true; const r = G.result;
    if (G.practice) { persist(); return; } // v1.7 rehearsal: no Ink, no stats
    if (G.campaign) { // v2.0: each week pays its Ink; the lease counts once, at its end
      if (G.campaign.debug) { persist(); return; }
      save.ink += r.ink; save.totalProfit += Math.max(0, r.profit); save.questsLife = (save.questsLife || 0) + (G.questsDone || 0);
      if (r.campaign && r.campaign.over) { const L = save.lease = save.lease || { played: 0, won: 0, best: 0, bestWeeks: 0, endings: {} }; L.played++; if (['lease', 'deed', 'bargain'].includes(r.campaign.ending)) L.won++; L.best = Math.max(L.best, r.campaign.total); L.bestWeeks = Math.max(L.bestWeeks, r.campaign.weeks); L.endings[r.campaign.ending] = (L.endings[r.campaign.ending] || 0) + 1;
        if (G.campaign.weekly) { const WL = save.weeklyLease = save.weeklyLease || {}, b = WL[G.campaign.weekly] = WL[G.campaign.weekly] || {}; b[r.campaign.ending] = Math.max(b[r.campaign.ending] || 0, r.campaign.total); } }
      persist(); persistRun(); return;
    }
    save.ink += r.ink; save.runs++; if (r.win) { save.wins++; save.maxAsc = Math.max(save.maxAsc, Math.min(6, G.asc + 1)); }
    save.best = Math.max(save.best, r.score); save.bestNights = Math.max(save.bestNights, r.nights);
    save.totalProfit += Math.max(0, r.profit);
    save.questsLife = (save.questsLife || 0) + (G.questsDone || 0);
    if (G.daily) save.daily[today()] = Math.max(save.daily[today()] || 0, r.score);
    if (G.weekly) save.weekly[G.weekly] = Math.max(save.weekly[G.weekly] || 0, r.score);
    if (r.reachedBoss) { const ch = E.relicChoices(G, Object.keys(save.relics || {}), 3); G.relicPick = ch.length ? ch : null; save.relicPick = G.relicPick; } // v1.8: pick a relic after facing the Collector
    persist(); persistRun();
  }
  function afterAction() { persistRun(); render(); }

  /* ---------- actions ---------- */
  const act = {
    title() { ui.screen = 'title'; ui.modal = null; },
    continue() { if (!G || G.campaign) G = loadRun(); if (!G) { ui.screen = 'title'; return; } if (G && G.weekly && !['over', 'win'].includes(G.phase)) { ui.modal = 'weekly'; ui.weeklyCont = true; return; } ui.screen = 'game'; ui.lastGold = G.gold; setDefaultPrice(); },
    weeklycont() { ui.modal = null; ui.weeklyCont = false; ui.screen = 'game'; ui.lastGold = G.gold; setDefaultPrice(); },
    setup() { ui.screen = 'setup'; ui.setup.seed = ''; ui.setup.mods = []; // v1.5: modifiers never carry over silently
      ui.setup.asc = Math.min(ui.setup.asc, save.maxAsc); },
    daily() { startRun({ seed: 'daily-' + today(), char: 'quill', asc: 0, daily: true }); setDefaultPrice(); },
    back() { ui.screen = 'back'; ui.modal = null; },
    how() { ui.modal = 'how'; save.seenHow = true; persist(); },
    news() { ui.modal = 'news'; save.news = P.VERSION || '1.1'; persist(); },
    stats() { ui.modal = 'stats'; },
    menu() { ui.modal = 'menu'; },
    closemodal() { ui.modal = null; },
    mute() { A.muted = !A.muted; save.muted = A.muted; persist(); },
    reset() { if (confirm('Erase ALL progress?')) { save = defaults(); persist(); G = null; persistRun(); ui.modal = null; ui.screen = 'title'; } },
    abandon() { if (G && G.campaign) { if (confirm('Abandon the Long Lease? The campaign ends here (Ink already earned stays).')) { if (!G.campaign.debug) dropCamp(); G = null; ui.modal = null; ui.screen = 'title'; } return; } if (confirm('Abandon this run? You keep any Ink earned so far only if it finished.')) { G = null; persistRun(); ui.modal = null; ui.screen = 'title'; } },
    lease() { ui.screen = 'lease'; ui.modal = null; ui.setup.asc = Math.min(ui.setup.asc, save.maxAsc); },
    leasego() { if (openCamp() && !confirm('Start a new lease? Your current campaign will be lost.')) return; startLease(); },
    leaseweekly() { if (openCamp() && !confirm('Start this week\u2019s lease? Your current campaign will be lost.')) return; startWeeklyLease(); },
    leasecont() { const c = openCamp(); if (!c) return; G = c; ui.screen = 'game'; ui.lastGold = G.gold; ui.rentShown = !!G.rentInfo && ['rent', 'over', 'win'].includes(G.phase) && !G.settled; ui.table = []; setDefaultPrice(); },
    audit(el) { const r = E.auditChoose(G, el.dataset.how); if (!r) return; sfx(r.t === 'bad' ? 'nope' : r.t === 'good' ? 'coin' : 'click'); if (r.t === 'bad') ui.fx = 'shake'; },
    bid() { handleRival(E.rivalBid(G, ui.price)); },
    bidmin() { handleRival(E.rivalBid(G, E.rivalMin(G))); },
    fold() { E.rivalFold(G); sfx('nope'); },
    lotnext() { E.rivalNext(G); setDefaultPrice(); sfx(G.rival && G.rival.done && G.rival.poached ? 'spook' : 'click'); },
    rivalclose() { ui.sel = null; E.rivalClose(G); setDefaultPrice(); sfx('click'); },
    fgive(el) { if (G.finale && G.finale.kind === 'landlord' && !(G.finale.demands[+el.dataset.d] || {}).item && sinGuard(+el.dataset.id, 'fgive', 'landlord', { dataset: { d: el.dataset.d, id: el.dataset.id } })) return; const r = E.finaleGive(G, +el.dataset.d, +el.dataset.id); if (r && !r.ok) toast(r.msg); else sfx('click'); },
    fdeck() { const r = E.duelCut(G); if (r && r.ok) { toast('✂️ You draw a ' + r.drew + (r.win ? ': you take the hand.' : ': Death takes the hand.')); sfx(r.win ? 'coin' : 'spook'); } },
    fpay() { const F = G.finale; if (F && F.kind === 'landlord') { const due = E.finaleTotal(G); if (G.gold < due && !confirm('You have ' + G.gold + 'g of ' + due + 'g. The rest comes from a fire sale of your shelves at 40%. Pay?')) return; } E.finalePay(G); afterMoney(); },
    wpick(el) { const r = E.weekPick(G, el.dataset.kind, el.dataset.id); if (r && r.ok) { sfx(el.dataset.kind === 'relic' ? 'quest' : 'click'); if (el.dataset.kind === 'relic' && !G.campaign.debug && !P.RELICS[el.dataset.id].lease) { save.relics[el.dataset.id] = 1; persist(); syncCodexOnly(); } } },
    nextweek() { if (!E.weekReady(G)) { toast('Pick a relic, a district and a clause first.'); return; } G = E.nextWeek(G); enterWeek(); snapWeek(); sfx('shopbell'); },
    retryweek() { if (!canRetry()) return; if (!confirm('Retry week ' + G.campaign.week + ' from its first night? (Haunting 0 only. Ink from the lost attempt stays.)')) return; const w = loadCamp(CAMP_START); w.campaign.retries = (w.campaign.retries || 0) + 1; G = w; enterWeek(); },
    pickchar(el) { ui.setup.char = el.dataset.id; },
    pickdistrict(el) { ui.setup.district = el.dataset.id; },
    buydistrict(el) { const D = P.DISTRICTS[el.dataset.id]; if (!D || !D.unlock) return; if (save.ink < D.unlock.ink) { toast('Needs ' + D.unlock.ink + ' ✒️ Ink' + (D.unlock.win ? ' (or win any run)' : '') + '.'); return; } if (ui.armD !== el.dataset.id) { ui.armD = el.dataset.id; toast('Tap ' + D.name + ' again to unlock it for ' + D.unlock.ink + ' ✒️ Ink.'); return; } ui.armD = null; save.ink -= D.unlock.ink; save.districts[el.dataset.id] = true; ui.setup.district = el.dataset.id; persist(); sfx('bell'); },
    practice(el) { startRun({ practice: true, seed: 'rehearse-' + Math.floor(Math.random() * 1e6), char: 'quill', asc: +(el && el.dataset.h) || 0 }); ui.table = []; ui.price = Math.min(G.gold, Math.round(G.boss.claimed * 0.55)); },
    asc(el) { ui.setup.asc = Math.max(0, Math.min(save.maxAsc, ui.setup.asc + +el.dataset.d)); },
    start() {
      const seedIn = document.getElementById('seed'); const seed = (seedIn && seedIn.value.trim()) || String(Math.floor(Math.random() * 1e9));
      save.lastMods = (ui.setup.mods || []).slice(); persist();
      const d = districtUnlocked(ui.setup.district || 'oldtown') ? (ui.setup.district || 'oldtown') : 'oldtown';
      startRun({ seed, char: ui.setup.char, asc: ui.setup.asc, mods: ui.setup.mods, district: d }); setDefaultPrice();
    },
    buymeta(el) { const m = P.META.find((x) => x.id === el.dataset.id); if (m && save.ink >= m.cost && !save.meta[m.id]) { save.ink -= m.cost; save.meta[m.id] = true; persist(); sfx('bell'); } },
    buychar(el) { const c = P.CHARS[el.dataset.id]; if (c && save.ink >= c.cost && !save.chars[el.dataset.id]) { save.ink -= c.cost; save.chars[el.dataset.id] = true; persist(); sfx('bell'); } },
    open() { E.beginBuying(G); setDefaultPrice(); sfx('shopbell'); },
    tool(el) { const r = E.useTool(G, el.dataset.id); if (!r.ok) toast(r.msg); else { sfx('tool'); const it = G.cur && G.cur.sel && G.cur.sel.item; if (el.dataset.id === 'seance' && it && it.cursed) { sfx('spook'); curseShake(); } } },
    adj(el) { ui.blank = false; ui.price += +el.dataset.d; syncPrice(); updateAfford(); return 'noRender'; },
    offerbuy() { const r = E.offerBuy(G, ui.price); handleBuyResult(r); },
    payask() { handleBuyResult(E.acceptAsk(G)); },
    dismiss() { E.dismissSeller(G); sfx('click'); },
    next() { ui.sel = null; E.next(G); setDefaultPrice(); sfx(G.phase === 'buy' ? 'shopbell' : 'click'); },
    selitem(el) { ui.sel = +el.dataset.id; setDefaultPrice(); sfx('click'); },
    offersell() { if (ui.blank) { toast('Name a price first (Haggler\u2019s Bell: no suggested price).'); return 'noRender'; } if (sinGuard(ui.sel, 'offersell')) return; if (questGuard(ui.sel, ui.price, 'offersell')) return; const r = E.offerSell(G, ui.sel, ui.price); handleSellResult(r); },
    sinanyway() { const p = ui.pending; ui.modal = null; ui.pending = null; if (!p) return; ui.sinOk[p.id] = true; return act[p.act](p.el); },
    atone(el) { const r = E.atone(G, el.dataset.how, +el.dataset.id); if (!r) return; toast(r.msg); sfx(r.ok ? 'bell' : 'nope'); persistRun(); },
    ftalk() { E.finaleTalk(G); sfx('click'); },
    fcard(el) { const r = E.lordCard(G, +el.dataset.i); if (r) { if (!r.ok) toast(r.msg); else sfx('quest'); } },
    fresp(el) { const r = E.lordRespond(G, el.dataset.how); if (r) sfx(/win a point/.test(r.msg) ? 'coin' : /lose/.test(r.msg) ? 'nope' : 'click'); },
    frenew(el) { const r = E.finaleRenew(G, el.dataset.how); if (!r) return; if (!r.ok) { toast(r.msg); return; } toast(r.msg); afterMoney(); },
    fplay(el) { const r = E.duelPlay(G, +el.dataset.i); if (r && r.ok) sfx(r.win ? 'coin' : 'spook'); },
    ledger() { ui.ledgerS = G && G.campaign ? G : loadCamp(); if (ui.ledgerS) ui.modal = 'ledger'; },
    sellanyway() { const p = ui.pending; ui.modal = null; ui.pending = null; if (!p) return; ui.warnOk[p.id] = true; act[p.act](); },
    tipok(el) { save.tips = save.tips || {}; save.tips[el.dataset.id] = 1; persist(); },
    sizeup() { const r = E.sizeUp(G); if (!r.ok) toast(r.msg); else sfx('tool'); },
    sizeupb(el) { const r = E.sizeUp(G, +el.dataset.id); if (!r.ok) toast(r.msg); else { toast(r.msg); sfx('tool'); } },
    marker() { const r = E.takeMarker(G); toast(r.msg); sfx(r.ok ? 'coin' : 'nope'); afterMoney(); },
    giveup() { E.giveUp(G); afterMoney(); },
    weeklyrestart() { if (!confirm('Restart this week\u2019s challenge from night 1? Your current weekly run is lost.')) return; act.weeklygo(); },
    acceptcounter() { const id = ui.sel || (G.cur && G.cur.offeredId); if (sinGuard(id, 'acceptcounter')) return; if (questGuard(id, G.cur && G.cur.counter, 'acceptcounter')) return; handleSellResult(E.acceptCounterFor(G, id)); },
    skipbuyer() { E.skipBuyer(G); sfx('click'); },
    event(el) { E.resolveEvent(G, el.dataset.id); sfx('spook'); },
    dawn() { E.payRent(G); afterMoney(); },
    fire(el) { if (sinGuard(+el.dataset.id, 'fire', 'fire', { dataset: { id: el.dataset.id } })) return; E.fireSell(G, +el.dataset.id); sfx('nope'); afterMoney(); },
    table(el) { const id = +el.dataset.id; ui.table = ui.table.includes(id) ? ui.table.filter((x) => x !== id) : ui.table.concat(id); updateBossTotal(); },
    bossoffer() {
      const cz = ui.table.find((id) => !ui.sinOk[id] && knownCurse(G.inv.find((x) => x.id === id)) && E.sinTo(G, G.inv.find((x) => x.id === id), 'collector')); if (cz != null && sinGuard(cz, 'bossoffer', 'collector')) return;
      const known = ui.table.map((id) => G.inv.find((x) => x.id === id)).filter((it) => it && it.appraised && !it.real);
      if (known.length && !confirm('The ' + known.map((x) => x.name).join(', ') + ' is a known fake. He will call it out: two offers gone and his floor jumps. Offer it anyway?')) return 'noRender';
      const r = E.bossOffer(G, ui.price, ui.table); handleBoss(r);
    },
    bossaccept() { const cz = ui.table.find((id) => !ui.sinOk[id] && knownCurse(G.inv.find((x) => x.id === id)) && E.sinTo(G, G.inv.find((x) => x.id === id), 'collector')); if (cz != null && sinGuard(cz, 'bossaccept', 'collector')) return; const r = E.bossAccept(G, ui.table); handleBoss(r); },
    bosssoul() { if (confirm('Sell your soul? The Debt is cleared, but the run counts as a LOSS and your score is halved. (It does unlock the Soulless modifier.)')) { const r = E.bossSoul(G); handleBoss(r); } },
    codex() { ui.screen = 'codex'; ui.modal = null; },
    book() { ui.screen = 'book'; ui.modal = null; },
    bookpage(el) { ui.bookOpen = ui.bookOpen === el.dataset.id ? null : el.dataset.id; },
    endback() { ui.screen = 'game'; },
    settitle(el) { save.title = el.dataset.id || ''; persist(); },
    starter(el) { const id = el.dataset.id; if (save.starterTaken || !STARTERS.includes(id)) return; save.starterTaken = id; save.relics[id] = 1; save.equipped = [id]; persist(); syncCodexOnly(); toast('🗝️ ' + P.RELICS[id].name + ' is yours, and equipped.'); sfx('quest'); },
    equip(el) { const id = el.dataset.id; if (!save.relics[id]) return; let eq = equipped(); if (eq.includes(id)) eq = eq.filter((x) => x !== id); else if (eq.length < relicSlots()) eq = eq.concat(id); else { toast('All ' + relicSlots() + ' relic slot' + (relicSlots() > 1 ? 's are' : ' is') + ' full. Unequip one first.'); return; } save.equipped = eq; persist(); sfx('click'); },
    buyrelic(el) { const R = P.RELICS[el.dataset.id]; if (!R || save.relics[el.dataset.id]) return; if (save.ink < R.ink) { toast('Needs ' + R.ink + ' ✒️ Ink.'); return; } if (!confirm('Buy the ' + R.name + ' for ' + R.ink + ' Soul Ink?')) return; save.ink -= R.ink; save.relics[el.dataset.id] = 1; if (equipped().length < relicSlots()) save.equipped = equipped().concat(el.dataset.id); persist(); syncCodexOnly(); sfx('bell'); },
    pickrelic(el) { const id = el.dataset.id; if (!G || !G.relicPick || !G.relicPick.includes(id)) return; save.relics[id] = 1; if (equipped().length < relicSlots()) save.equipped = equipped().concat(id); save.relicPick = null; G.relicPick = null; G.relicTaken = id; persist(); persistRun(); syncCodexOnly(); toast('🗝️ ' + P.RELICS[id].name + ' is yours.'); sfx('quest'); },
    assemble(el) { const r = E.assemble(G, el.dataset.c); toast(r.msg); if (r.ok) { sfx('quest'); setTimeout(coinShower, 40); } else sfx('nope'); },
    achs() { ui.modal = 'ach'; },
    mod(el) { const id = el.dataset.id; const m = ui.setup.mods || (ui.setup.mods = []); ui.setup.mods = m.includes(id) ? m.filter((x) => x !== id) : m.concat(id); },
    deliver(el) { const q0 = (G.quests || []).find((q) => q.id === +el.dataset.q); if (q0 && sinGuard(+el.dataset.id, 'deliver', P.REGULARS[q0.regId].type === 'occultist' ? 'occultist' : 'request', { dataset: { q: el.dataset.q, id: el.dataset.id } }, P.REGULARS[q0.regId].name)) return; const r = E.deliverQuest(G, +el.dataset.q, +el.dataset.id); toast(r.msg); if (r.ok) { sfx('quest'); setTimeout(coinShower, 40); } else sfx('nope'); },
    upgrade(el) { ui.upOpen = true; const r = E.buyUpgrade(G, el.dataset.id); toast(r.msg); sfx(r.ok ? 'buy' : 'nope'); },
    peek() { const r = E.peekTell(G); if (!r.ok) toast(r.msg); else sfx('tool'); },
    hold() { const r = E.holdItem(G); if (!r.ok) toast(r.msg); else sfx('buy'); },
    collect() { const r = E.collectHold(G); toast(r.msg); sfx(r.ok ? 'buy' : 'nope'); },
    forfeit() { E.forfeitHold(G); sfx('nope'); },
    bosswalk() { const r = E.bossWalk(G); handleBoss(r); },
    bosscoin() { const B = G.boss; if (confirm('Flip the Collector\'s coin? Heads: you pay ' + Math.round(B.min * 0.5) + 'g. Tails: you pay ' + (B.coinStake ? B.ask + 'g and lose your ' + B.coinStake : Math.round(B.ask * 1.25) + 'g') + '.')) { const r = E.bossCoin(G); handleBoss(r); } },
    cleanse(el) { const r = E.cleanse(G, +el.dataset.id); toast(r.msg); sfx(r.ok ? 'quest' : 'nope'); },
    weekly() { ui.modal = 'weekly'; ui.weeklyCont = !!(G && G.weekly && !['over', 'win'].includes(G.phase)); },
    weeklygo() { const w = thisWeek(); ui.modal = null; startRun({ seed: w.seed, char: w.char, asc: 0, weekly: w.week, mods: w.mods, district: w.district }); setDefaultPrice(); },
    loan(el) { ui.loanOpen = true; const r = E.takeLoan(G, +el.dataset.amt); toast(r.msg); sfx(r.ok ? 'coin' : 'nope'); afterMoney(); },
    card() { ui.modal = 'card'; },
    carddl() { const a = document.createElement('a'); a.href = ui.cardUrl; a.download = 'midnight-pawn-' + (G.weekly || 'run') + '-' + G.result.score + '.png'; document.body.appendChild(a); a.click(); a.remove(); toast('Downloading your result card'); return 'noRender'; },
    cardcopy() {
      const c = document.getElementById('cardCanvas');
      if (!c || !navigator.clipboard || !window.ClipboardItem) { toast('Copying images isn\u2019t supported here. Use Download.'); return 'noRender'; }
      c.toBlob((blob) => navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]).then(() => toast('Image copied!'), () => toast('Copy blocked by the browser. Use Download.')));
      return 'noRender';
    },
    afterrent() { ui.rentShown = false; G.achNight = []; G.achToasted = []; E.afterRent(G); },
    perk(el) { E.pickPerk(G, el.dataset.id || null); setDefaultPrice(); sfx('bell'); },
    share() {
      if (G.campaign && G.result && G.result.campaign) { const Rc = G.result.campaign, Ed = ENDINGS[Rc.ending] || ENDINGS.fell; const t = `Midnight Pawn · The Long Lease: ${Ed.icon} ${Rc.ending === 'fell' ? 'the lease ended in week ' + Rc.week : Ed.title} — ${Rc.weeks}/4 weeks survived, score ${Rc.total}. ${location.href.split('#')[0].split('?')[0]}`; (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => toast('Copied!'), () => toast(t)); return; }
      const r = G.result, txt = `Midnight Pawn${r.weekly ? ' Weekly ' + r.weekly + ' (' + P.CHARS[G.charId].name + ', ' + G.mods.map((m) => P.MODS[m].name).join(' + ') + ')' : ''}: ${r.win ? 'Paid the Debt in 7 nights' : 'Evicted on night ' + (r.diedNight || G.night) + (r.epitaph ? ' (' + r.epitaph + ')' : '')} \u2014 score ${r.score}${r.saved ? ', saved ' + r.saved + 'g off the Collector' : ''}. ${location.href.split('#')[0]}`;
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

  /* v2.1/v2.2: passing on a known curse in the lease is a sin: ask first, on every path (a buyer, a fire sale, a request, the Collector, the Landlord) */
  const knownCurse = (it) => !!(it && it.cursed && (it.seanced || it.whispered));
  function sinTarget(it, to) { const b = G.cur && G.cur.b; return to || (b && b.type === 'occultist' ? 'occultist' : 'buyer'); }
  function sinGuard(id, actName, to, el, who) {
    if (!G || !G.campaign || ui.sinOk[id]) return false;
    const it = G.inv.find((x) => x.id === id); to = sinTarget(it, to);
    if (!knownCurse(it) || !E.sinTo(G, it, to)) return false;
    const b = G.cur && G.cur.b;
    ui.pending = { id, act: actName, it, to, el, who: who || (to === 'buyer' && b ? b.name : E.SIN_TO[to]) }; ui.modal = 'sinwarn'; return true;
  }
  function sinTag(it, to) { // the small "+1 sin" / "no sin" marker next to a known curse
    if (!G || !G.campaign || !knownCurse(it)) return '';
    return E.sinTo(G, it, to) ? '<span class="tag sin-tag bad">🕯️ +1 sin</span>' : '<span class="tag sin-tag good">🕯️ no sin</span>';
  }
  function questGuard(id, price, actName) {
    const it = G.inv.find((x) => x.id === id); if (!it || ui.warnOk[id]) return false;
    const q = E.questFor(G, it); if (!q || q.pay <= (price || 0)) return false;
    ui.pending = { id, act: actName, price, q, it }; ui.modal = 'qwarn'; return true;
  }
  function afterMoney() {
    if (G.rentInfo && ['rent', 'over', 'win'].includes(G.phase)) {
      ui.rentShown = true;
      if (G.phase === 'win' || G.phase === 'over') { settle(); sfx(G.phase === 'win' ? 'win' : 'lose'); } else sfx('bell');
    } else if (['inspector', 'finale'].includes(G.phase)) sfx('boss');
    else if (G.phase === 'boss') { ui.table = []; ui.price = Math.min(G.gold, Math.round(G.boss.claimed * 0.55)); if (E.bossVariant(G).goldOnly) ui.price = Math.min(G.gold, Math.round(G.boss.claimed * 0.6)); sfx('boss'); }
    else if (G.phase === 'firesale') sfx('nope');
  }
  function handleBoss(r) {
    if (!r) return;
    if (r.outcome === 'invalid') { toast(r.msg); return; }
    if (r.outcome === 'owned') { sfx('nope'); return; }
    if (r.outcome === 'deal' || r.outcome === 'walk') { ui.table = []; afterMoney(); if (r.outcome === 'deal' && !G.soulSold) { sfx('kaching'); setTimeout(coinShower, 40); } return; }
    if (r.outcome === 'close' || r.outcome === 'tepid') sfx('close'); else { sfx('nope'); ui.fx = 'shake'; }
    if (r.twist) setTimeout(() => sfx('spook'), 300);
    ui.table = ui.table.filter((id) => G.inv.some((x) => x.id === id && !(x.appraised && !x.real))); // v1.8.1: a called-out fake leaves the table
  }
  function handleBuyResult(r) {
    if (!r) return;
    if (r.outcome === 'deal') sfx('buy');
    else if (r.outcome === 'close' || r.outcome === 'tepid') sfx('close');
    else { sfx('nope'); if (r.outcome === 'insult' || r.outcome === 'leave') ui.fx = 'shake'; if (['full', 'broke', 'invalid'].includes(r.outcome)) toast(r.msg); }
    if (r.outcome === 'close' || r.outcome === 'insult' || r.outcome === 'tepid') ui.price = Math.max(1, Math.min(ui.price, G.cur.ask - 1));
  }
  function sinToasts() { // v2.2: every counted sin, on every path, gets a toast (the HUD chip updates with the render)
    if (!G || !G.sinFresh) return;
    const L = (G.sinLog || []).slice(-G.sinFresh); G.sinFresh = 0; const n = E.campSins(G.campaign, G);
    L.forEach((x, i) => setTimeout(() => toast('🕯️ +1 sin: ' + x.icon + ' ' + esc(x.name) + ' went to ' + esc(x.to) + (x.known ? '' : ' (it was cursed, and you didn&rsquo;t know)') + '. Sins ' + n + '/3.'), 600 + 500 * i));
  }
  function handleSellResult(r) {
    if (!r) return;
    if (r.request) setTimeout(() => toast('📜 Request filled: they asked for exactly this (+2 Soul Ink).'), 300);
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
    sinToasts();
    if (ret === 'noRender') return;
    if (G && ui.screen === 'game') { persistRun(); syncMemory(); }
    render();
  });
  $app.addEventListener('input', (e) => {
    if (e.target.id === 'priceNum' || e.target.id === 'priceRange') { ui.price = +e.target.value || 0; const n = document.getElementById('priceNum'), r = document.getElementById('priceRange'); if (e.target.id === 'priceRange') n.value = ui.price; else r.value = ui.price; }
    if (e.target.id === 'seed') ui.setup.seed = e.target.value;
    ui.blank = false; updateBossTotal(); updateAfford();
  });
  $app.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.id === 'priceNum') { const b = document.querySelector('[data-act="offerbuy"],[data-act="offersell"]'); if (b && !b.disabled) b.click(); }
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && ui.modal) { ui.modal = null; render(); } });

  function drawCard() {
    const c = document.getElementById('cardCanvas'); if (!c || !G || !G.result) return;
    const x = c.getContext('2d'), r = G.result, W = 1200, H = 630;
    const bg = x.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#1b1240'); bg.addColorStop(1, '#07060f'); x.fillStyle = bg; x.fillRect(0, 0, W, H);
    for (let i = 0; i < 70; i++) { x.fillStyle = 'rgba(255,255,255,' + (0.15 + ((i * 37) % 10) / 20) + ')'; x.fillRect((i * 173) % W, (i * 97) % H, 2, 2); }
    x.fillStyle = '#f7c948'; x.beginPath(); x.arc(1080, 110, 58, 0, Math.PI * 2); x.fill(); x.fillStyle = '#1b1240'; x.beginPath(); x.arc(1058, 92, 54, 0, Math.PI * 2); x.fill();
    x.strokeStyle = '#a07bff'; x.lineWidth = 3; x.strokeRect(24, 24, W - 48, H - 48);
    x.textBaseline = 'alphabetic'; x.fillStyle = '#4fe3c1'; x.font = '700 26px system-ui, sans-serif'; x.fillText('A HAGGLING ROGUELITE', 70, 92);
    x.fillStyle = '#ece7ff'; x.font = '900 74px Georgia, serif'; x.fillText('MIDNIGHT PAWN', 66, 170);
    { const tag = (save.title ? '🎖️ ' + save.title : '') + ((G.relics || []).length ? '  ' + G.relics.map((id) => P.RELICS[id] ? P.RELICS[id].icon : '').join(' ') : ''); // v1.8: Codex title + relics
      if (tag.trim()) { x.textAlign = 'right'; x.fillStyle = '#f7c948'; x.font = '700 26px Georgia, serif'; x.fillText(tag, W - 60, 245); x.textAlign = 'left'; } }
    x.fillStyle = r.win ? '#58e08a' : '#ff5d73'; x.font = '800 40px system-ui, sans-serif';
    const Rc = G.campaign && r.campaign, Ed = Rc ? ENDINGS[Rc.ending] || ENDINGS.fell : null;
    x.fillText(Rc ? Ed.icon + ' ' + (Rc.ending === 'fell' ? 'The Long Lease: out in week ' + Rc.week : Ed.title) : r.win ? '🏆 Paid the Debt' : r.soul ? '🕯️ Sold my soul' : '💀 Evicted on night ' + (r.diedNight || G.night), 70, 245);
    if (Rc && G.campaign.over) { // v2.1: four boss icons and the lease's epitaph
      const icons = [0, 1, 2, 3].map((i) => { const w = G.campaign.log[i]; return w ? P.CAMP_BOSSES[w.boss].icon + (w.ok ? '✔' : '✖') : '·'; }).join('   ');
      x.fillStyle = '#ece7ff'; x.font = '700 34px system-ui, sans-serif'; x.textAlign = 'right'; x.fillText(icons, W - 60, 330); x.textAlign = 'left';
      const ep = { lease: 'Renewed the lease', deed: 'Bought the shop', bargain: 'Beat Death at cards', taken: 'Lost to Death at cards', evicted: 'Evicted on the last night', fell: 'Out in week ' + Rc.week }[Rc.ending];
      x.fillStyle = '#c6a8ff'; x.font = 'italic 600 28px Georgia, serif'; x.fillText('“' + ep + '”', 70, 290);
    } else if (Rc && Rc.ending !== 'fell') { /* the ending is the headline */ } else if (!r.win && r.epitaph) { x.fillStyle = '#c6a8ff'; x.font = 'italic 600 28px Georgia, serif'; x.fillText('“' + r.epitaph + '”', 70, 290); }
    x.fillStyle = '#f7c948'; x.font = '900 110px Georgia, serif'; x.fillText(String(r.score), 66, 392); const sw = x.measureText(String(r.score)).width;
    x.fillStyle = '#9d93c9'; x.font = '600 30px system-ui, sans-serif'; x.fillText('score', 66 + sw + 18, 390);
    const C = P.CHARS[G.charId] || {}, mods = (G.mods || []).map((m) => P.MODS[m].name).join(' + ') || 'no modifiers';
    x.fillStyle = '#ece7ff'; x.font = '700 30px system-ui, sans-serif';
    const Dd = E.district(G); let meta = (C.avatar || '') + ' ' + (C.name || '') + '  ·  ' + Dd.icon + ' ' + Dd.name + '  ·  H' + (G.asc || 0) + '  ·  ' + (Rc ? '📜 ' + Rc.weeks + '/4 weeks survived' : r.nights + '/' + E.lastNight(G) + ' nights paid') + (mods !== 'no modifiers' ? '  ·  ' + mods : '');
    const maxW = W - 140; let fs = 30; while (fs > 20 && x.measureText(meta).width > maxW) { fs -= 1; x.font = '700 ' + fs + 'px system-ui, sans-serif'; }
    while (x.measureText(meta).width > maxW && meta.length > 10) meta = meta.slice(0, -2) + '…';
    x.fillText(meta, 70, 448);
    const hooks = [];
    if (Rc) { hooks.push('📜 ' + G.campaign.log.map((w) => 'W' + w.week + ' ' + P.CAMP_BOSSES[w.boss].icon + (w.ok ? '✔' : '✖')).join('  ')); if (G.campaign.deposit) hooks.push('🏦 Lease deposit ' + G.campaign.deposit + 'g'); }
    const bf = r.bestFlip; if (bf && bf.profit > 0) hooks.push('💰 Best flip: ' + bf.name + ', ' + bf.paid + 'g → ' + bf.price + 'g');
    if (r.win && r.bossPaid != null) hooks.push(r.saved > 0 ? '🎩 Paid the Collector ' + r.bossPaid + 'g (saved ' + r.saved + 'g)' : '🎩 Paid the Collector ' + r.bossPaid + 'g');
    if (r.friends) hooks.push('❤️ ' + r.friends + ' regular' + (r.friends > 1 ? 's' : '') + ' befriended');
    x.fillStyle = '#c6a8ff'; x.font = '600 26px system-ui, sans-serif';
    hooks.slice(0, 2).forEach((h, i) => x.fillText(h, 70, 494 + i * 36));
    if (G.weekly) { x.fillStyle = '#f7c948'; x.font = '800 26px system-ui, sans-serif'; x.fillText('🗓️ Weekly ' + G.weekly + '  ·  seed ' + G.seedStr, 70, H - 52); }
    const url = location.href.split('#')[0].split('?')[0].replace(/index\.html$/, '');
    x.textAlign = 'right'; x.fillStyle = '#4fe3c1'; x.font = '800 30px system-ui, sans-serif'; x.fillText('Beat my score →', W - 60, H - 88);
    x.fillStyle = '#9d93c9'; x.font = '600 24px system-ui, sans-serif'; x.fillText(url, W - 60, H - 52); x.textAlign = 'left';
    ui.cardUrl = c.toDataURL('image/png');
  }
  window.addEventListener('resize', padForBar);
  // debugging/test hook
  window.__pawn = { get G() { return G; }, ui, save: () => save, drawCard, act, render };
  // v1.7: ?boss=1 jumps straight into a Collector rehearsal (&h=N for a Haunting level)
  try { const q = new URLSearchParams(location.search), bk = q.get('boss'); // v2.0: ?boss=inspector|rival|landlord|death jumps to that campaign boss (no stats)
    if (bk && E.CAMP_DEBUG[bk]) { G = E.newCampaignAt(bk, { char: 'quill', asc: Math.max(0, Math.min(5, +q.get('h') || 0)), regs: save.regulars, codex: save.codex, relics: equipped(), ownedRelics: Object.keys(save.relics || {}) }); enterWeek(); afterMoney(); }
    const lw = q.get('lease'); // v2.1: ?lease=w2|w3|w4 starts a real, saved lease at the start of that week (plausible carried state)
    if (lw && /^w[234]$/.test(lw)) { G = E.newCampaignWeek(+lw[1], { char: 'quill', asc: Math.max(0, Math.min(5, +q.get('h') || 0)), codex: save.codex, ownedRelics: Object.keys(save.relics || {}) }); G.campaign.test = true; enterWeek(); snapWeek(); persistRun(); try { history.replaceState(null, '', location.pathname + '?dev=1'); } catch (e) {} } // v2.2: the test slot only (the URL keeps ?dev=1 so a reload stays there)
    if (q.get('boss') === '1') { act.practice({ dataset: { h: String(Math.max(0, Math.min(5, +q.get('h') || 0))) } }); } } catch (e) {}
  render();
})();
