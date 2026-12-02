/* Midnight Pawn content batch: the Dead Carnival */
(function () {
  const P = globalThis.PAWN;
  P.addBatch({
    id: 'carnival', name: 'The Dead Carnival', icon: '🎪',
    items: {
      jewelry: [['Fortune Ring', '💍'], ['Ringmaster\u2019s Medal', '🏅'], ['Paste Tiara', '👑']],
      weapons: [['Knife-thrower\u2019s Set', '🔪'], ['Strongman\u2019s Dumbbell', '🏋️'], ['Sword-swallower\u2019s Blade', '🗡️']],
      books: [['Freak-show Poster', '📜'], ['Fortune Cards', '🃏'], ['Ringmaster\u2019s Ledger', '📒']],
      toys: [['Jack-in-the-box', '🎁'], ['Wooden Puppet', '🪆'], ['Clown Mask', '🤡'], ['Prize Bear', '🧸'], ['Carousel Bird', '🦜']],
      music: [['Calliope Pipes', '🎶'], ['Organ Grinder', '🪗'], ['Tambourine', '🪘'], ['Barker\u2019s Megaphone', '📣']],
      relics: [['Fortune-teller Machine', '🔮'], ['Fiji Mermaid', '🧜‍♀️'], ['Two-headed Skull', '💀'], ['Tarot Deck', '🎴']],
      clocks: [['Ferris Wheel Clock', '🎡'], ['Ticket Punch', '⏲️'], ['Monkey Clock', '🐒']]
    },
    adj: ['Sequinned', 'Painted', 'Glitter-flecked', 'Rickety', 'Candy-striped', 'Mirrored', 'Haunted-house', 'Prize-winning'],
    owners: ['the Great Zoltan', 'Madame Bearded Beatrice', 'the Tattooed Lady', 'the Ringmaster'],
    sellers: {
      honest: [['A Retired Clown', '🤡'], ['The Candy-floss Lady', '🍭'], ['Stilt-walker Stan', '🧍']],
      con: [['The Barker', '📣'], ['Three-Card Monte', '🃏'], ['Snake-oil Sal', '🐍']],
      desperate: [['A Runaway Acrobat', '🤸'], ['The Sad Juggler', '🥺'], ['A Fired Strongman', '😰']],
      greedy: [['The Ringmaster', '🎩'], ['The Carnival Owner', '🤑'], ['Madame Marquee', '👸']],
      mystic: [['The Great Zoltan', '🔮'], ['Palm-reader Pearl', '✋'], ['The Bearded Oracle', '🧔']]
    },
    buyers: {
      collector: ['The Sideshow Archivist', 'Circus Fanatic Fran'], tourist: ['A School Trip', 'Honeymooners', 'Candy-floss Kids'],
      occultist: ['The Midnight Magician', 'The Hall of Mirrors'], junk: ['The Clean-up Crew', 'Peanut-shell Pete'],
      fence: ['The Shell-game Man', 'Pickpocket Polly'], noble: ['Baron von Bigtop', 'The Lion Tamer\u2019s Widow']
    },
    regulars: {
      zoltan: { kind: 'seller', type: 'mystic', name: 'The Great Zoltan', avatar: '🔮', pron: 'him', voice: { up: '“Zoltan foresees… a beautiful friendship!”', down: '“Zoltan foresees… you stubbing your toe.”' } },
      barker: { kind: 'seller', type: 'con', name: 'The Barker', avatar: '📣', pron: 'him', voice: { up: '“Step right up, it’s my favourite customer!”', down: 'Shouts your prices at passers-by. Unflatteringly.' } },
      honeymoon: { kind: 'buyer', type: 'tourist', name: 'The Honeymooners', pron: 'them', voice: { up: 'Sent you a postcard: “Wish you were dead!”', down: 'Hold hands and glare at you.' },
        quest: { pay: 1.5, basis: 'base', real: false, text: 'want a keepsake: {cat}', note: 'any {catl}, love is blind' } },
      bigtop: { kind: 'buyer', type: 'noble', name: 'Baron von Bigtop', pron: 'him', voice: { up: 'Gives you a lifetime pass to the big top.', down: 'Has banned you from the big top.' },
        quest: { pay: 1.7, basis: 'worth', real: true, text: 'wants star-quality {cat}', note: 'genuine only' } }
    },
    events: [
      { id: 'ca_shell', title: 'The Shell Game', icon: '🥜', text: 'A grinning ghost shuffles three shells. “Double your {g}g. Easy!”', vars: { g: [20, 30] },
        choices: [{ id: 'play', label: 'Play ({g}g; 40% to win double)', fx: [['gold', '-g'], ['chance', 0.4, [['gold', 'gg']], []]], text: '{out}', outs: ['You found the pea! (+{gg}g)', 'The pea was never there.'] },
                  { id: 'no', label: 'Walk away', text: '“Suit yourself, pal.”' }] },
      { id: 'ca_parade', title: 'The Midnight Parade', icon: '🎺', text: 'The carnival parade passes your window. Crowds everywhere.', auto: true,
        auto_fx: [['rep', 1], ['gold', 'g']], vars: { g: [10, 20] }, autoText: 'A few stragglers wander in and buy trinkets. (+{g}g, +1 Reputation)' },
      { id: 'ca_mirror', title: 'The Hall of Mirrors', icon: '🪞', text: 'A mirror from the funhouse offers to “double” one of your items. It will look twice as nice. It won\u2019t be.',
        choices: [{ id: 'yes', label: 'Do it (a random item looks 40% better but becomes fake)', fx: [['mirrorItem']], text: '{out}' },
                  { id: 'no', label: 'Cover the mirror', text: 'It pouts. Mirrors can pout.' }] },
      { id: 'ca_strongman', title: 'The Strongman Shifts Your Shelves', icon: '🏋️', text: 'The Strongman offers to build you a sturdier shelf for {g}g.', vars: { g: [20, 25] },
        choices: [{ id: 'yes', label: 'Pay {g}g (+1 shelf space for this run)', fx: [['gold', '-g'], ['shelf', 1]], text: 'He bends a girder into a shelf. (+1 shelf)' },
                  { id: 'no', label: 'No thanks', text: 'He flexes, disappointed.' }] },
      { id: 'ca_zoltan', title: 'Zoltan Tells Your Fortune', icon: '🔮', text: '“For {g}g, Zoltan will tell you who comes tomorrow!”', vars: { g: [5, 10] },
        choices: [{ id: 'yes', label: 'Pay {g}g (+1 ⚡ tomorrow: you sleep easy knowing)', fx: [['gold', '-g'], ['focusTomorrow', 1]], text: '“Zoltan sees… customers!” Reassuring, somehow. (+1 ⚡ tomorrow)' },
                  { id: 'no', label: 'No thanks', text: '“Zoltan foresaw that.”' }] }
    ]
  });
})();
