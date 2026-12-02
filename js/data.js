/* Midnight Pawn — static data */
(function () {
  const P = (globalThis.PAWN = globalThis.PAWN || {});
  P.VERSION = '2.1';

  P.CATS = {
    jewelry: { label: 'Jewelry', icon: '💍', range: [60, 170], items: [['Locket', '📿'], ['Signet Ring', '💍'], ['Cameo Brooch', '🧿'], ['Pearl Strand', '📿'], ['Tiara', '👑'], ['Gem Pendant', '💎']] },
    weapons: { label: 'Weapons', icon: '🗡️', range: [50, 160], items: [['Dagger', '🗡️'], ['Longbow', '🏹'], ['Battle Axe', '🪓'], ['Rapier', '⚔️'], ['Tower Shield', '🛡️']] },
    books: { label: 'Books', icon: '📖', range: [30, 120], items: [['Grimoire', '📕'], ['Diary', '📓'], ['Atlas', '📖'], ['Scroll', '📜'], ['Almanac', '📚']] },
    toys: { label: 'Toys', icon: '🧸', range: [20, 80], items: [['Teddy Bear', '🧸'], ['Nesting Doll', '🪆'], ['Spinning Top', '🪀'], ['Carousel Horse', '🎠'], ['Paper Doll', '🎎']] },
    music: { label: 'Music', icon: '🎻', range: [40, 140], items: [['Violin', '🎻'], ['Cornet', '🎺'], ['Banjo', '🪕'], ['Music Box', '🎹'], ['War Drum', '🥁']] },
    relics: { label: 'Relics', icon: '🏺', range: [80, 210], items: [['Funerary Urn', '⚱️'], ['Idol', '🗿'], ['Amphora', '🏺'], ['Crystal Ball', '🔮'], ['Evil Eye', '🪬']] },
    clocks: { label: 'Clocks', icon: '🕰️', range: [35, 110], items: [['Mantel Clock', '🕰️'], ['Hourglass', '⏳'], ['Pocket Watch', '⌚'], ['Alarm Clock', '⏰'], ['Sundial', '🧭']] }
  };

  P.ADJ = ['Gilded', 'Tarnished', 'Victorian', 'Hand-carved', 'Weathered', 'Velvet-lined', 'Ornate', 'Pre-war', 'Silver', 'Brass', 'Gothic', 'Painted', 'Engraved', 'Antique', 'Hollow', 'Lacquered'];
  P.OWNERS = ['the Marsh Duchess', 'a drowned sailor', 'Old Man Pettigrew', 'the Hollow Choir', 'a vanished bride', 'the Lantern Society', 'a plague doctor', 'Captain Vane', 'the Tin Baron', 'a forgotten twin'];

  P.COND = [
    { id: 'poor', label: 'Poor', mult: 0.6, w: 20 },
    { id: 'fair', label: 'Fair', mult: 0.85, w: 35 },
    { id: 'good', label: 'Good', mult: 1.0, w: 30 },
    { id: 'mint', label: 'Mint', mult: 1.3, w: 15 }
  ];

  P.FAKE_TELLS = [
    'The maker\u2019s mark is spelled wrong.', 'Suspiciously shiny for its age.', 'Smells faintly of fresh glue.',
    'The patina rubs off on your thumb.', 'The \u201Cantique\u201D screws are modern.', 'There is a sticker residue on the base.',
    'Stamped \u201CMade in Hell, Est. last Tuesday\u201D.'
  ];
  P.CURSE_TELLS = [
    'Cold to the touch, even by the stove.', 'Faint whispering when you hold it.', 'The candles gutter whenever it\u2019s near.',
    'Your reflection blinks a beat late.', 'The shop cat refuses to enter the room.', 'It hums a lullaby, slightly off-key.',
    'Every clock in the shop ticks backwards.'
  ];
  P.REAL_TELLS = ['Heavy, honest craftsmanship.', 'Worn smooth by many hands.', 'A faded provenance tag is still attached.', 'Maker\u2019s mark checks out.'];

  /* Sellers (ghosts who bring you stuff) */
  P.SELLERS = {
    honest:    { label: 'Honest Soul',  avatar: ['👵', '🧓', '👨‍🌾'], names: ['Old Tobias', 'Granny Wren', 'Farmer Elm'], ask: [0.85, 1.05], reserve: [0.5, 0.65], patience: 3, fake: 0.05, curse: 0.08, demeanor: ['Wrings her hands nervously.', 'Smiles shyly and clutches a handkerchief.', 'Looks you straight in the eye.'], line: ['I need this gone. It was my husband\u2019s.', 'A fair price is all I ask.', 'It has been in the family for ages.'] },
    con:       { label: 'Con Artist',   avatar: ['🕴️', '🤡', '🦹'], names: ['Honest Abe (no relation)', 'Fingers Finnegan', 'Duke Dupe'], ask: [1.1, 1.5], reserve: [0.35, 0.5], patience: 3, fake: 0.55, curse: 0.1, demeanor: ['Smiles a little too much.', 'Keeps polishing a very new-looking ring.', 'Winks. Twice.'], line: ['Friend! Have I got a deal for you.', 'Museum quality. Absolutely genuine. Cross my heart.', 'Between you and me, I shouldn\u2019t even be selling this.'] },
    desperate: { label: 'Desperate',    avatar: ['😰', '🥺', '🧎'], names: ['Dale Pennywhistle', 'Poor Penny', 'Nervous Nate', 'Hollow-Eyed Hal'], ask: [0.5, 0.75], reserve: [0.6, 0.78], patience: 2, fake: 0.15, curse: 0.22, demeanor: ['Keeps glancing at the door.', 'Sweating, even though ghosts shouldn\u2019t.', 'Won\u2019t say where it came from.'], line: ['I need money. Tonight. Please.', 'Just take it. Take it away from me.', 'No questions, yeah?'] },
    greedy:    { label: 'Greedy Noble', avatar: ['🤴', '👸', '🧛'], names: ['Lady Coffer', 'Count Cashmere', 'Duchess Dearly'], ask: [1.4, 2.0], reserve: [0.38, 0.5], patience: 3, fake: 0.1, curse: 0.08, demeanor: ['Looks down their nose at your shop.', 'Wears three monocles.', 'Sniffs at the smell of the place.'], line: ['This is worth a fortune, naturally.', 'I do not haggle. I merely\u2026 consider.', 'You should be honoured I came.'] },
    mystic:    { label: 'Mystic',       avatar: ['🧙‍♀️', '🔮', '🧝'], names: ['Madame Murk', 'Seer Solstice', 'Hex-Hannah'], ask: [0.7, 1.0], reserve: [0.5, 0.65], patience: 3, fake: 0.08, curse: 0.42, demeanor: ['Eyes rolled back, humming softly.', 'Wears a shawl of moths.', 'Speaks in riddles.'], line: ['The spirits say you will want this.', 'It has... opinions.', 'Do not look at the back of it.'] }
  };

  /* Buyers (ghosts who come to buy at midnight) */
  P.BUYERS = {
    collector: { label: 'Collector',  icon: '🧐', names: ['Dr. Vellum', 'Ms. Archibald', 'Curator Crowe'], desc: 'Wants one kind of thing. Pays well. Spots fakes.', patience: 2, mult: [1.3, 1.8] },
    tourist:   { label: 'Tourist',    icon: '📸', names: ['Brenda & Phil', 'Lost Tourist', 'Selfie Steve'], desc: 'Likes shiny things. Can\u2019t spot fakes.', patience: 2, mult: [1.0, 1.4] },
    occultist: { label: 'Occultist',  icon: '🕯️', names: ['Sister Sable', 'The Hooded One', 'Cultist Carl'], desc: 'Only buys cursed items. Pays a fortune.', patience: 3, mult: [1.7, 2.5] },
    junk:      { label: 'Junk Ghost', icon: '🧺', names: ['Rattlebag Rosie', 'Old Tin Tom', 'Magpie Meg'], desc: 'Takes anything at all, fakes and curses included. Pays by the look of it, and not much.', patience: 2, mult: [0.45, 0.6] },
    fence:     { label: 'Fence',      icon: '🕶️', names: ['Nod the Fence', 'Silent Sid', 'Mags'], desc: 'Takes anything, even fakes and curses. Pays low.', patience: 2, mult: [0.6, 0.85] },
    noble:     { label: 'Noble Patron', icon: '🎩', names: ['Lord Aldous', 'Lady Veridian', 'Sir Reginald', 'Madame Orchid'], desc: 'Only Good or Mint real items in the category they want. Pays big.', patience: 2, mult: [1.5, 2.0] }
  };

  /* Run perks (found during a run) */
  P.PERKS = {
    loupe:    { name: 'Brass Loupe',       icon: '🔍', desc: 'Your first Appraisal each night is free.' },
    candle:   { name: 'Séance Candle',     icon: '🕯️', desc: 'Your first Séance each night is free.' },
    smooth:   { name: 'Silver Tongue',     icon: '👅', desc: 'Sellers are +1 patient.' },
    charm:    { name: 'Lucky Cat',         icon: '🐈', desc: 'Buyers pay +8% more.' },
    stool:    { name: 'Extra Stool',       icon: '🪑', desc: '+1 seller each night (more stock to pick from).' },
    window:   { name: 'Bigger Window',     icon: '🪟', desc: '+1 buyer each night.' },
    salt:     { name: 'Salt Circle',       icon: '🧂', desc: 'Cursed items can\u2019t act up while you hold them.' },
    tea:      { name: 'Strong Tea',        icon: '🍵', desc: '+1 Focus each night.' },
    cashbox:  { name: 'Hidden Cash Box',   icon: '🧰', desc: 'Rent is 10% lower.' },
    shelf:    { name: 'Extra Shelf',       icon: '🗄️', desc: '+2 shelf space.' },
    banner:   { name: 'Shop Banner',       icon: '🚩', desc: '+2 Reputation now.' },
    cloth:    { name: 'Polishing Cloth',   icon: '🧽', desc: 'Everything you own is worth 10% more to buyers.' },
    dog:      { name: 'Guard Dog',         icon: '🐕', desc: 'Burglars never succeed.', locked: 'fair' },
    spectacles:{ name: 'Seer\u2019s Spectacles', icon: '👓', desc: 'Your first Read Them each night is free.', locked: 'fair' },
    ledger:   { name: 'Ledger of Debts',   icon: '📒', desc: 'Pick an item for a buyer and see roughly what they\u2019d pay (±12%).', locked: 'fair' },
    inkwell:  { name: 'Ghost Inkwell',     icon: '🖋️', desc: '+30% Soul Ink earned this run.', locked: 'fair' }
  };

  /* Shopkeepers */
  P.CHARS = {
    quill:  { name: 'Ms. Quill',        avatar: '🧑‍💼', blurb: 'A careful appraiser. Starts with the Brass Loupe.', perks: ['loupe'], gold: 120, focus: 4, rentMult: 1, cost: 0 },
    gus:    { name: 'Gus the Gambler',  avatar: '🎲',   blurb: 'Starts with 170g and the Lucky Cat. Rent is +20%. Spend that extra 50g on stock early: it has to grow faster than his rent.', perks: ['charm'], gold: 170, focus: 4, rentMult: 1.2, cost: 30 },
    odile:  { name: 'Sister Odile',     avatar: '🕯️',   blurb: 'Séance Candle + Salt Circle, only 90g. Occultists pay +40%. Once a night she can cleanse a known curse: the item turns clean, gains 15% value, and the freed spirit tips 10g.', perks: ['candle', 'salt'], gold: 90, focus: 4, rentMult: 1, occ: 1.4, cost: 45 },
    dottie: { name: 'Dottie Dealmaker', avatar: '🧵',   blurb: 'Silver Tongue from the start. Everyone haggles longer, but you get 1 less Focus.', perks: ['smooth'], gold: 120, focus: 3, rentMult: 1, patBuyer: 1, cost: 60 }
  };

  /* Back Room (meta) shop */
  P.META = [
    { id: 'gold1', name: 'Seed Money I',     icon: '💰', desc: 'Start every run with +25g.', cost: 15 },
    { id: 'gold2', name: 'Seed Money II',    icon: '💰', desc: 'Another +25g at the start.', cost: 35, req: 'gold1' },
    { id: 'focus', name: 'Night Owl',        icon: '🦉', desc: '+1 Focus every night, every run.', cost: 40 },
    { id: 'rep',   name: 'Good Word',        icon: '🗣️', desc: 'Start every run with +1 Reputation.', cost: 20 },
    { id: 'fair',  name: 'Antiques Fair',    icon: '🎪', desc: 'Adds 4 new perks to the pool: Guard Dog, Seer\u2019s Spectacles, Ledger of Debts, Ghost Inkwell.', cost: 30 },
    { id: 'gift',  name: 'Parting Gift',     icon: '🎁', desc: 'Start each run with a random perk.', cost: 45 },
    { id: 'rent',  name: 'Landlady\u2019s Soft Spot', icon: '🏚️', desc: 'Night 1 rent is waived.', cost: 25 }
  ];

  /* Regular ghosts: recur across nights and runs, and remember how you treated them */
  P.REGULARS = {
    marrow:    { kind: 'seller', type: 'honest', name: 'Widow Marrow',    avatar: '👵', pron: 'her' },
    eddie:     { kind: 'seller', type: 'con',    name: 'Slick Eddie',     avatar: '🕴️', pron: 'him' },
    mabel:     { kind: 'seller', type: 'mystic', name: 'Mystic Mabel',    avatar: '🧙‍♀️', pron: 'her' },
    baron:     { kind: 'seller', type: 'greedy', name: 'Baron Von Grasp', avatar: '🧛', pron: 'him' },
    pemberton: { kind: 'buyer', type: 'collector', name: 'Prof. Pemberton', pron: 'him' },
    chad:      { kind: 'buyer', type: 'tourist',   name: 'Chad from Ohio',  pron: 'him' },
    knuckles:  { kind: 'buyer', type: 'fence',     name: 'Knuckles',        pron: 'him' },
    ash:       { kind: 'buyer', type: 'occultist', name: 'Brother Ash',     pron: 'him' }
  };

  /* v1.4: the Collector changes with the Haunting level */
  /* v1.8 boss overhaul: 'offers' replaces patience; his ask falls as you haggle while his floor rises (creep per round);
     coinFrom = first round he offers the coin (only once his ask has reached his floor). rules = variant-specific only. */
  P.COLLECTORS = [
    { id: 'classic',   name: 'The Collector',            icon: '🎩', offers: 5, creep: 0.035, coinFrom: 3, rules: 'The original. Takes gold and items.' },
    { id: 'rising',    name: 'The Collector, Ascendant', icon: '🎩', offers: 5, creep: 0.06, coinFrom: 2, rules: 'Haunting 1: his floor climbs almost twice as fast.' },
    { id: 'demanding', name: 'The Demanding Collector',  icon: '🎩', offers: 5, creep: 0.045, coinFrom: 2, demandRequired: true, rules: 'Haunting 2: no deal without the item he demands.' },
    { id: 'widow',     name: 'The Widow Collector',      icon: '🕸️', offers: 5, creep: 0.045, coinFrom: 2, cursedOnly: true, rules: 'Haunting 3: takes gold and cursed items only (cursed count ×2).' },
    { id: 'auditor',   name: 'The Auditor',              icon: '📜', offers: 4, creep: 0.05, coinFrom: 2, goldOnly: true, rules: 'Haunting 4+: gold only, and just 4 offers.' }
  ];

  P.HAUNT_RENT = [1, 1.06, 1.14, 1.2, 1.3, 1.42, 1.55]; // v1.5: gentler first steps (was +12% per level)
  P.LOAN = { share: 0.35, fee: 0.3 }; // pawn advance: up to 35% of your shelves' look-value, repay +30% at the next dawn
  P.ASK_MULT = 1.1; // v1.4: sellers open 10% higher, so paying the first ask hurts more
  P.RENT = [18, 28, 41, 58, 75, 98, 140]; // v1.6: nights 5-6 softened (v1.5: 79, 104)

  /* v1.3: in-run shop upgrades (bought in the evening brief or at the witching hour) */
  P.UPGRADES = {
    lamp:    { name: 'Focus Lamp',  icon: '🪔', desc: '+1 Focus every night (starting now).', cost: 45, once: true },
    shelf:   { name: 'Extra Shelf', icon: '🗄️', desc: '+2 shelf space.', cost: 30, once: true },
    bell:    { name: 'Shop Bell',   icon: '🔔', desc: '+1 buyer every night (usually a Tourist).', cost: 40, once: true },
    saltjar: { name: 'Salt Jar',    icon: '🧂', desc: 'Contains the next curse that acts up. One use; you can rebuy it.', cost: 15, once: false }
  };

  /* v1.3: run modifiers (New Run screen). Harder runs pay more Soul Ink and score. */
  P.MODS = {
    fog:      { name: 'Forger\u2019s Fog',      icon: '🌫️', desc: 'Fakes are 50% more common.', ink: 0.2 },
    cramped:  { name: 'Cramped Shop',          icon: '📦', desc: 'Only 4 shelf spaces to start.', ink: 0.15 },
    stingy:   { name: 'Penny-Pinching Dead',   icon: '🪙', desc: 'Sellers\u2019 lowest prices are 10% higher.', ink: 0.2, unlock: { asc: 1, label: 'Win a run (unlock Haunting 1)' } },
    restless: { name: 'Restless Spirits',      icon: '👻', desc: 'Curses 50% more common; something happens every night.', ink: 0.2, unlock: { asc: 2, label: 'Win at Haunting 1' } },
    soulless: { name: 'Soulless',              icon: '🕳️', desc: 'No soul deals. The Collector claims 10% more.', ink: 0.25, unlock: { soul: true, label: 'Sell your soul to the Collector once' } }
  };

  /* v1.3: achievements (one-time Soul Ink) */
  P.ACH = {
    night3:   { name: 'Open for Business',      icon: '🔔', desc: 'Survive 3 nights.', ink: 3 },
    debt:     { name: 'Debt Paid',              icon: '🏆', desc: 'Beat the Collector.', ink: 10 },
    haggler:  { name: 'Haggler Supreme',        icon: '💀', desc: 'Haggle the Collector down to 70% of what he claims, or less.', ink: 5 },
    friend:   { name: 'Friend of the Dead',     icon: '❤️', desc: 'Reach ❤️❤️❤️ with a regular.', ink: 5 },
    errands:  { name: 'Errand Ghost',           icon: '📜', desc: 'Complete 3 regulars\u2019 requests (over all runs).', ink: 5 },
    spotter:  { name: 'Fake Spotter',           icon: '🔍', desc: 'Catch 10 fakes with Appraise (over all runs).', ink: 5 },
    bigsale:  { name: 'Big Score',              icon: '💰', desc: 'Make 120g profit on a single sale.', ink: 5 },
    renovate: { name: 'Renovator',              icon: '🛠️', desc: 'Buy 3 shop upgrades in one run.', ink: 3 },
    credit:   { name: 'On Credit',              icon: '🧾', desc: 'Collect a held item at midnight.', ink: 3 },
    modded:   { name: 'Glutton for Punishment', icon: '🌫️', desc: 'Win with a run modifier on.', ink: 10 },
    haunted:  { name: 'Haunted House',          icon: '🏚️', desc: 'Win at Haunting 2 or higher.', ink: 15 },
    estate:   { name: 'Estate Sale',            icon: '📜', desc: 'Hold three pieces from the same ghost\u2019s estate.', ink: 3 },
    weekly:   { name: 'Weekly Regular',         icon: '🗓️', desc: 'Finish a Weekly Challenge run.', ink: 3 },
    soul:     { name: 'Soul for Sale',          icon: '🕯️', desc: 'Sell your soul to the Collector. (Unlocks the Soulless modifier.)', ink: 0 },
    leasewon: { name: 'The Long Lease',         icon: '📜', desc: 'Survive all four weeks of the Long Lease.', ink: 20 },
    deed:     { name: 'Landowner',              icon: '🏚️', desc: 'Buy the shop from the Landlord at the end of the lease.', ink: 15 },
    cardsharp: { name: 'Card Sharp',            icon: '🃏', desc: 'Beat Death at his own game.', ink: 15 },
    goodstanding: { name: 'Good Standing',      icon: '🏅', desc: 'Earn Inspector Grimshaw\u2019s Seal.', ink: 5 },
    outbid:   { name: 'Outbid',                 icon: '🦊', desc: 'Keep Madame Vex from poaching anyone at the auction.', ink: 5 }
  };

  /* v1.3: regular buyers post requests */
  P.QUESTS = {
    pemberton: { pay: 1.6, basis: 'worth', real: true,  text: 'wants genuine {cat}', note: 'genuine only — he spots fakes' },
    chad:      { pay: 1.4, basis: 'base',  real: false, text: 'wants a souvenir: {cat}', note: 'any {catl}, he can\u2019t tell fakes' },
    knuckles:  { pay: 1.3, basis: 'base',  real: false, text: 'needs {cat}, no questions asked', note: 'takes fakes and curses' },
    ash:       { pay: 1.8, basis: 'base',  real: false, cursed: true, text: 'craves a cursed item', note: 'must be a known 👻 cursed item' }
  };

  /* ===== v1.7 content registry =====
     Content lives in themed batches (js/content/*.js). Each batch adds items per category, seller/buyer ghosts,
     regulars (with their own voice lines and request), and witching-hour events written in a small effect language
     (see E.applyFx in engine.js). Districts pick a primary batch, a buyer/seller mix, item weights and one rule quirk.
     Night omens change one night's rules. Everything is plain data so relics (v1.8) and the campaign (v2.0) can reuse it. */
  P.BATCHES = {};
  P.EVENTS = {};
  P.addBatch = function (b) {
    P.BATCHES[b.id] = b;
    for (const [id, R] of Object.entries(b.regulars || {})) { P.REGULARS[id] = Object.assign({ batch: b.id }, R); if (R.quest) P.QUESTS[id] = R.quest; }
    for (const ev of b.events || []) P.EVENTS[ev.id] = Object.assign({ batch: b.id }, ev);
  };

  /* Districts: one per run (the Weekly fixes it). w = weights merged over the base mix. */
  P.DISTRICTS = {
    oldtown:   { name: 'Old Town', icon: '🏚️', batch: 'oldtown', blurb: 'Crooked lanes and familiar faces. The shop you know.',
                 quirk: 'Familiar faces: regulars drop by more often.', regChance: 0.45, unlock: null },
    victorian: { name: 'Gaslight Row', icon: '🎩', batch: 'victorian', blurb: 'Fog, gas lamps and old money. Mourning jewellery and carriage clocks.',
                 quirk: 'Old money: Noble Patrons visit from night 2, but Greedy sellers are more common.',
                 sellerW: { greedy: 2.2 }, buyerW: { collector: 4, fence: 1.3 }, nobleFrom: 2, catW: { jewelry: 1.4, clocks: 1.5, books: 1.4 }, unlock: null },
    docks:     { name: 'The Docks', icon: '⚓', batch: 'sunken', blurb: 'A drowned ship ran aground. Everything smells of brine.',
                 quirk: 'Waterlogged: about 3 in 10 items are 💧 waterlogged. Sellers take 30% less for them, buyers pay 15% less. Fences are common.',
                 buyerW: { fence: 2.1 }, wet: 0.3, catW: { weapons: 1.5, relics: 1.3, clocks: 1.3 }, unlock: { ink: 25, label: 'Unlock for 25 ✒️ Ink' } },
    carnival:  { name: 'The Carnival', icon: '🎪', batch: 'carnival', blurb: 'The dead carnival rolls into town. Bright lights, loose morals.',
                 quirk: 'Roll up! Tourists come twice as often and pay 5% more, but fakes are 25% more common.',
                 buyerW: { tourist: 6 }, fakeMult: 1.25, touristPay: 1.05, catW: { toys: 1.8, music: 1.4 }, unlock: { ink: 40, win: true, label: 'Win any run, or unlock for 40 ✒️ Ink' } }
  };

  /* Night omens: about 1 night in 3 (never night 1 or 7), announced the midnight before and in the brief. */
  P.NIGHT_MODS = {
    bloodmoon: { name: 'Blood Moon', icon: '🩸', desc: 'Curses are 60% more common tonight, an Occultist always visits, and Occultists pay 1.3×.' },
    fog:       { name: 'Pea-Souper Fog', icon: '🌫️', desc: 'Too foggy to Appraise tonight. Your first Read Them is free.' },
    festival:  { name: 'Festival of Lanterns', icon: '🏮', desc: 'Tourists everywhere: an extra Tourist visits, and most other buyers are Tourists too.' },
    market:    { name: 'Market Day', icon: '🧺', desc: 'An extra seller brings stock tonight.' },
    tax:       { name: 'Tax Night', icon: '🧾', desc: 'At dawn the Ghost Tax Office takes 10% of tonight\u2019s sales, added to the rent. Request payouts are tax-free.' },
    fullmoon:  { name: 'Full Moon', icon: '🌕', desc: 'Buyers are calm: +1 patience for every buyer tonight.' },
    still:     { name: 'Still Night', icon: '🤫', desc: 'Nothing stirs at the witching hour (no event). You get +1 ⚡ Focus, and a night-walker drops by as an extra buyer.' },
    downpour:  { name: 'Downpour', icon: '🌧️', desc: 'Soaked sellers want to get home: asks 10% lower, but sellers have 1 less patience.' }
  };
  P.STATE_V = 3; // run-state version (v3: relics, legend, new boss) (see E.migrate)
  P.NIGHT_TITLES = ['Landlady Grimsby wants her rent', 'The rent ghost knocks', 'Rent night', 'The rent keeps climbing', 'Rent night, again', 'Almost there', 'The Collector comes for the Debt'];
  // Node (tests, sim): load the content batches. The browser loads them with <script> tags.
  if (typeof module !== 'undefined' && typeof require === 'function') for (const f of ['oldtown', 'victorian', 'sunken', 'carnival', 'relics']) require('./content/' + f + '.js');
})();
