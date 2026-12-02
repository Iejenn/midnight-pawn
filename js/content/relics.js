/* Midnight Pawn v1.8: relics (rule changers), legendary items (3-night stories) and codex rewards. Plain data. */
(function () {
  const P = globalThis.PAWN;

  /* Relics: 1 slot at first, a 2nd after your first win, a 3rd after 3 wins. One is picked after facing the
     Collector (win or lose), or bought in the Back Room with Soul Ink. Off in the Daily and the Weekly. */
  P.RELICS = {
    monocle:   { name: 'Cracked Monocle', icon: '🧐', ink: 30, desc: 'Your first Size up each night shows exact top prices (normally a range).' },
    ledger:    { name: 'Debtor\u2019s Ledger', icon: '📒', ink: 30, desc: 'A bigger credit line: advances up to 50% of your shelves (not 35%) and a 50% larger marker, all with no interest. Rent is 2% higher.' },
    lantern:   { name: 'Ghost Lantern', icon: '🏮', ink: 35, desc: 'At the witching hour, see one of tomorrow\u2019s sellers and what they carry.' },
    hbell:     { name: 'Haggler\u2019s Bell', icon: '🔔', ink: 30, desc: 'Buyers have +1 patience, but your price box starts empty (no suggested price).' },
    blackcat:  { name: 'Black Cat Statue', icon: '🐈\u200d⬛', ink: 35, desc: 'Cursed items sell for 30% more to every buyer. Curses strike twice at midnight.' },
    card:      { name: 'Collector\u2019s Calling Card', icon: '🃏', ink: 25, desc: 'From night 4 you know which kind of item the Collector will demand.' , boss: 'collector' },
    horseshoe: { name: 'Lucky Horseshoe', icon: '🧲', ink: 30, desc: 'The Collector offers his coin one round sooner, and it lands heads 65% of the time.' , boss: 'collector' },
    glass:     { name: 'Pawnbroker\u2019s Glass', icon: '🔍', ink: 40, desc: 'Your first Appraise each night is free.' },
    hourglass: { name: 'Hourglass of Ash', icon: '⏳', ink: 35, desc: '+1 ⚡ Focus every night, but sellers have 1 less patience.' },
    brooch:    { name: 'Mourning Brooch', icon: '🖤', ink: 25, desc: 'Each befriended regular takes 6% off the Collector\u2019s floor (normally 3%).' , boss: 'collector' },
    candle:    { name: 'Saint\u2019s Candle', icon: '🕯️', ink: 30, desc: 'Curses on your shelves never strike, but Occultists pay 30% less.' },
    thumb:     { name: 'Fence\u2019s Thumb', icon: '👍', ink: 25, desc: 'Fences and Junk Ghosts pay 20% more.' },
    /* v2.1: The Long Lease only (offered between weeks, aimed at the bosses still ahead; not kept between leases) */
    loupe:     { name: 'Forger\u2019s Loupe', icon: '🔎', ink: 0, lease: true, boss: 'inspector', desc: 'Stolen goods are marked the moment a seller shows them. Grimshaw\u2019s fines are 25% lower.' },
    vexcard:   { name: 'Rival\u2019s Calling Card', icon: '🦊', ink: 0, lease: true, boss: 'rival', desc: 'Read Her costs nothing at the auction: see Madame Vex\u2019s limit on every lot.' },
    paddle:    { name: 'Auction Paddle', icon: '🪧', ink: 0, lease: true, boss: 'rival', desc: 'At the auction, ties go to you, not to Madame Vex.' },
    seal:      { name: 'Co-signer\u2019s Seal', icon: '🔏', ink: 0, lease: true, boss: 'landlord', desc: 'An extra co-signer card against the Landlord: −12% off his bill.' },
    deed:      { name: 'Old Deed', icon: '📃', ink: 0, lease: true, boss: 'landlord', desc: 'Each of the Landlord\u2019s demands you meet takes 20% off his bill (not 15%).' },
    rosary:    { name: 'Pilgrim\u2019s Rosary', icon: '📿', ink: 0, lease: true, boss: 'death', desc: 'Cancels one sin. In Death\u2019s game it is a 7.' },
    obol:      { name: 'Ferryman\u2019s Obol', icon: '🪙', ink: 0, lease: true, boss: 'death', desc: 'In Death\u2019s game it is an 8, and when you cut the deck you draw twice and keep the better card.' }
  };
  P.RELIC_SLOTS = (wins) => 1 + (wins >= 1 ? 1 : 0) + (wins >= 3 ? 1 : 0);

  /* Legendary items: one story per run. Night N a seller brings the first fragment; night N+1 a regular brings
     the second; from night N+2 you can assemble it at the witching hour (or in the evening brief), then sell the
     legend for a fortune or trade it to the regular for a relic. */
  P.LEGENDS = {
    crown:   { batch: 'oldtown', name: 'Crown of the Marsh Duchess', icon: '👑', cat: 'jewelry', reg: 'Old Bartholomew',
               frags: [['Crownless Circlet', '⭕'], ['Bog-Pearl Setting', '🦪']],
               intro: 'A muddy ghost is said to be selling a circlet tonight. The Marsh Duchess lost her crown in two pieces.',
               ask: 'Old Bartholomew sniffs the circlet. “The pearl setting? I know the eel who has it. I\u2019ll bring it tonight, if you pay my finder\u2019s fee.”',
               done: 'The bog-pearl clicks home. The Crown of the Marsh Duchess drips with old water and older money.' },
    swordstick: { batch: 'victorian', name: 'The Ripper\u2019s Swordstick', icon: '🦯', cat: 'weapons', reg: 'Inspector Grimshaw\u2019s ghost',
               frags: [['Silver-Topped Cane', '🦯'], ['Hidden Blade', '🗡️']],
               intro: 'Word on Gaslight Row: a cane with a hollow shaft is changing hands tonight.',
               ask: 'A detective\u2019s ghost taps the cane. “I confiscated the blade in \u201988. You may have it, for a price.”',
               done: 'The blade slides home with a click that silences the street. Every collector in the city wants it.' },
    figurehead: { batch: 'sunken', name: 'Figurehead of the Mary Celeste', icon: '🧜', cat: 'relics', reg: 'the Bosun',
               frags: [['Barnacled Torso', '🪵'], ['Carved Mermaid Head', '🧜\u200d♀️']],
               intro: 'Salvagers pulled half a figurehead from the wreck. Someone will try to sell it tonight.',
               ask: 'The Bosun weeps salt water. “Her head\u2026 I kept her head. Take it, and make her whole.”',
               done: 'Whole again, the figurehead turns her painted eyes toward the sea. Collectors will pay for a ship\u2019s soul.' },
    calliope: { batch: 'carnival', name: 'The Last Calliope', icon: '🎠', cat: 'music', reg: 'the Ringmaster',
               frags: [['Brass Pipe Rank', '🎺'], ['Steam Whistle Crown', '📯']],
               intro: 'A carny swears he has the pipes of the carnival\u2019s last calliope. Tonight only.',
               ask: 'The Ringmaster twirls his moustache. “The whistle crown? Mine. Bring the pipes and we\u2019ll make her sing.”',
               done: 'The calliope wheezes, then plays the carnival\u2019s closing waltz. Ghosts weep in the street.' },
    hourglass: { batch: 'oldtown', name: 'The Undertaker\u2019s Hourglass', icon: '⌛', cat: 'clocks', reg: 'Madame Vex',
               frags: [['Empty Glass Bulb', '🫙'], ['Grave-Sand Pouch', '👝']],
               intro: 'Someone is selling an empty hourglass bulb. It hums when nobody is looking.',
               ask: 'Madame Vex holds out a pouch of grey sand. “Every grain is a minute someone didn\u2019t get. Fill the glass.”',
               done: 'The sand pours upward. The Undertaker\u2019s Hourglass counts something, and it isn\u2019t time.' },
    grimoire: { batch: 'victorian', name: 'The Unbound Grimoire', icon: '📕', cat: 'books', reg: 'the Spiritualist Twins',
               frags: [['Iron Book-Clasp', '🔒'], ['Loose Vellum Pages', '📜']],
               intro: 'A book-clasp with no book is for sale tonight. It is warm to the touch.',
               ask: 'The Spiritualist Twins finish each other\u2019s sentences: “We have the pages\u2026” “\u2026you have the clasp.”',
               done: 'Bound again, the grimoire flips to a page nobody wrote. It is worth a fortune to the right ghost.' }
  };

  /* Codex pages: rewards for completing a page (Ink, a title, or a small starting perk). */
  P.CODEX_REWARDS = {
    'items:oldtown':   { ink: 15 }, 'items:victorian': { ink: 15 }, 'items:sunken': { ink: 15 }, 'items:carnival': { ink: 15 },
    'ghosts:oldtown':  { ink: 10 }, 'ghosts:victorian': { ink: 10 }, 'ghosts:sunken': { ink: 10 }, 'ghosts:carnival': { ink: 10 },
    regulars: { title: 'Pillar of the Community', perk: 'rep', perkText: 'Start every run with +1 Reputation' },
    omens:    { title: 'Weatherwitch', ink: 10 },
    events:   { ink: 15 },
    relics:   { title: 'Curator of Curios' },
    legends:  { title: 'Keeper of Legends', perk: 'gold', perkText: 'Start every run with +20g' }
  };
})();
