/* Midnight Pawn content batch: Gaslight Row (Victorian district) */
(function () {
  const P = globalThis.PAWN;
  P.addBatch({
    id: 'victorian', name: 'Gaslight Row', icon: '🎩',
    items: {
      jewelry: [['Mourning Brooch', '🖤'], ['Hair-work Locket', '📿'], ['Jet Earrings', '💎'], ['Opera Ring', '💍']],
      weapons: [['Swordstick', '🦯'], ['Duelling Pistol', '🔫'], ['Cavalry Sabre', '⚔️']],
      books: [['Penny Dreadful', '📕'], ['Séance Ledger', '📓'], ['Botanical Folio', '📗'], ['Railway Timetable', '📜']],
      toys: [['Zoetrope', '🎞️'], ['Tin Soldier', '💂'], ['Porcelain Doll', '🎎'], ['Magic Lantern', '🏮']],
      music: [['Concertina', '🪗'], ['Gramophone', '📯'], ['Parlour Harp', '🎼']],
      relics: [['Spirit Cabinet', '🗄️'], ['Death Mask', '🎭'], ['Phrenology Head', '🗿'], ['Planchette', '🔮']],
      clocks: [['Carriage Clock', '🕰️'], ['Station Clock', '🕛'], ['Fob Chronometer', '⌚']]
    },
    adj: ['Gaslit', 'Sooty', 'Mourning', 'Bespoke', 'Crested', 'Laudanum-stained', 'Patented', 'Dickensian'],
    owners: ['Lady Ashgrove', 'the Whitechapel Tailor', 'Inspector Grimshaw', 'the Crystal Palace Choir'],
    sellers: {
      honest: [['Mrs. Hobbes the Laundress', '🧺'], ['Chimney-sweep Pip', '🧹'], ['Nanny Grieve', '👩‍🍼']],
      con: [['Professor Quackenbush', '🎩'], ['The Artful Dodger', '🧢'], ['Mr. Sly Pennyworth', '🕴️']],
      desperate: [['Debtor Dobbs', '😰'], ['Ruined Heir Rupert', '🥺'], ['Match-girl Molly', '🕯️']],
      greedy: [['Lord Fitzwilliam', '🤴'], ['Mrs. Pomfrey-Gold', '👸'], ['The Earl of Damp', '🧛']],
      mystic: [['Madame Ectoplasma', '🔮'], ['The Spiritualist Twins', '👯'], ['Doctor Mesmer', '🧙']]
    },
    buyers: {
      collector: ['Sir Arthur Doyle-ish', 'The Curiosity Club'], tourist: ['A Lost American', 'Day-trippers from Bath'],
      occultist: ['The Golden Dawn Ghost', 'Mrs. Blavatsky\u2019s Cousin'], junk: ['The Rag-and-Bone Ghost', 'Mudlark Millie'],
      fence: ['Fagin\u2019s Shade', 'Jack the Fingers'], noble: ['The Duchess of Fog', 'Viscount Velvet']
    },
    regulars: {
      hobbes: { kind: 'seller', type: 'honest', name: 'Mrs. Hobbes', avatar: '🧺', pron: 'her', voice: { up: 'Irons your shop curtains for free, unasked.', down: 'Tuts loudly whenever she passes.' } },
      quack: { kind: 'seller', type: 'con', name: 'Prof. Quackenbush', avatar: '🎩', pron: 'him', voice: { up: '“A fellow man of science!”', down: '“Philistine. You wouldn\u2019t know a genuine tonic if it cured you.”' } },
      ashgrove: { kind: 'buyer', type: 'noble', name: 'Lady Ashgrove', pron: 'her', voice: { up: 'Mentions your shop at her séance salons.', down: 'Has turned her veil to face away from your door.' },
        quest: { pay: 1.7, basis: 'worth', real: true, text: 'wants a fine piece of {cat}', note: 'genuine only, she has an eye' } },
      grimshaw: { kind: 'buyer', type: 'collector', name: 'Inspector Grimshaw', pron: 'him', voice: { up: 'Tips his hat. “Clean shop, this.”', down: 'Writes something in his notebook when he passes.' },
        quest: { pay: 1.5, basis: 'worth', real: true, text: 'needs {cat} as evidence', note: 'genuine only, for the case file' } }
    },
    events: [
      { id: 'vi_carol', title: 'Carollers at the Door', icon: '🎶', text: 'Ghostly carollers sing on your step, and their audience tips the shop.', auto: true,
        auto_fx: [['gold', 'g']], vars: { g: [25, 45] }, autoText: 'The hat comes back heavy. (+{g}g)' },
      { id: 'vi_peeler', title: 'A Peeler Knocks', icon: '👮', text: 'A ghostly constable asks about stolen goods. “Mind if I look at your shelves?”',
        choices: [{ id: 'let', label: 'Let him look (he may take a fake as evidence, +1 Reputation)', fx: [['loseItem', 'fake'], ['rep', 1]], text: 'He nods, satisfied. Honest shop. (+1 Reputation)' },
                  { id: 'bribe', label: 'Slip him {g}g to move along', fx: [['gold', '-g']], text: 'He pockets the coins and whistles off.' }],
        vars: { g: [10, 15] } },
      { id: 'vi_seance', title: 'A Parlour Séance', icon: '🕯️', text: 'Madame Ectoplasma is holding a séance upstairs. “For {g}g I can ask the spirits which of your items is cursed.”', vars: { g: [10, 15] },
        choices: [{ id: 'pay', label: 'Pay {g}g (reveal curses on all your stock)', fx: [['gold', '-g'], ['revealCurses']], text: 'The table rattles. The spirits point. (All curses on your shelves revealed.)' },
                  { id: 'no', label: 'No thank you', text: 'Muffled moaning continues upstairs all night.' }] },
      { id: 'vi_fog', title: 'Fog Rolls In', icon: '🌫️', text: 'A thick yellow fog seeps under the door. You can\u2019t see the counter, let alone your till.', auto: true,
        auto_fx: [['chance', 0.5, [['goldPct', -0.06]], [['gold', 'g']]]], vars: { g: [10, 20] }, autoText: '{out}' ,
        outs: ['Someone in the fog lifts a few coins from the till.', 'Someone in the fog drops a purse by your door.'] },
      { id: 'vi_heir', title: 'The Will Is Read', icon: '📜', text: 'A solicitor\u2019s ghost reads a will: “\u2026and to the pawnbroker, one item of their choice from the estate, for a fee of {g}g.”', vars: { g: [25, 35] },
        choices: [{ id: 'buy', label: 'Pay {g}g for a genuine, appraised item', fx: [['gold', '-g'], ['gainItem', { real: true, cursed: false, appraised: true }]], text: 'You receive a {item}.' },
                  { id: 'no', label: 'Decline', text: 'The solicitor fades, mildly offended.' }] },
      { id: 'vi_tonic', title: 'Dr. Quack\u2019s Tonic', icon: '🧪', text: '“One sip and you\u2019ll be sharp as a tack tomorrow, guaranteed!” He wants {g}g.', vars: { g: [10, 10] },
        choices: [{ id: 'buy', label: 'Buy it ({g}g, 60%: +1 ⚡ tomorrow · 40%: −1 ⚡)', fx: [['gold', '-g'], ['chance', 0.6, [['focusTomorrow', 1]], [['focusTomorrow', -1]]]], text: '{out}', outs: ['You feel marvellous! (+1 ⚡ tomorrow)', 'You feel dreadful. (−1 ⚡ tomorrow)'] },
                  { id: 'no', label: 'Decline', text: '“Your loss, sir or madam!”' }] }
    ]
  });
})();
