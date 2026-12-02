/* Midnight Pawn content batch: the Sunken Ship (The Docks district) */
(function () {
  const P = globalThis.PAWN;
  P.addBatch({
    id: 'sunken', name: 'The Sunken Ship', icon: '⚓',
    items: {
      jewelry: [['Mermaid\u2019s Comb', '🪮'], ['Doubloon Pendant', '🪙'], ['Pearl Earring', '🦪'], ['Coral Ring', '💍']],
      weapons: [['Cutlass', '🗡️'], ['Harpoon', '🔱'], ['Boarding Axe', '🪓'], ['Flintlock', '🔫']],
      books: [['Captain\u2019s Log', '📓'], ['Sea Chart', '🗺️'], ['Sailor\u2019s Almanac', '📘']],
      toys: [['Ship in a Bottle', '🍾'], ['Scrimshaw Whale', '🐋'], ['Wind-up Crab', '🦀']],
      music: [['Shanty Accordion', '🪗'], ['Bosun\u2019s Whistle', '📯'], ['Conch Horn', '🐚']],
      relics: [['Figurehead', '🧜'], ['Diving Helmet', '🤿'], ['Ship\u2019s Bell', '🔔'], ['Kraken Idol', '🐙']],
      clocks: [['Ship\u2019s Chronometer', '⏱️'], ['Brass Sextant', '🧭'], ['Barometer', '🌡️']]
    },
    adj: ['Barnacled', 'Salt-crusted', 'Drowned', 'Tarred', 'Sea-green', 'Shipwrecked', 'Kelp-wrapped', 'Brine-soaked'],
    owners: ['Captain Blackwater', 'the drowned Bosun', 'the Siren of Reef Point', 'the Customs House'],
    sellers: {
      honest: [['Old Salt Sam', '👴'], ['The Lighthouse Keeper', '🧓'], ['Net-mender Nell', '👵']],
      con: [['Smuggler Silas', '🏴‍☠️'], ['One-eyed Jack', '🦹'], ['Wrecker Wally', '🕴️']],
      desperate: [['Shipwrecked Shaun', '😰'], ['A Soaked Cabin Boy', '🥺'], ['Mutineer Mo', '🧎']],
      greedy: [['Commodore Coinpurse', '🤴'], ['Admiral Avarice', '🧛'], ['The Harbour Mistress', '👸']],
      mystic: [['The Sea Witch', '🧜‍♀️'], ['Fortune-in-a-Bottle', '🍾'], ['Old Mother Tide', '🔮']]
    },
    buyers: {
      collector: ['The Maritime Museum', 'Admiral Stamp'], tourist: ['A Cruise Party', 'Seasick Sightseers'],
      occultist: ['The Cult of the Deep', 'Brother Barnacle'], junk: ['Beachcomber Bess', 'The Tide'],
      fence: ['Long John Fence', 'The Harbour Rat'], noble: ['The Governor\u2019s Ghost', 'Lady Starboard']
    },
    regulars: {
      sam: { kind: 'seller', type: 'honest', name: 'Old Salt Sam', avatar: '👴', pron: 'him', voice: { up: 'Sings shanties about your fair prices.', down: '“Ye’d skin a sardine for its scales, ye would.”' } },
      silas: { kind: 'seller', type: 'con', name: 'Smuggler Silas', avatar: '🏴‍☠️', pron: 'him', voice: { up: 'Winks: “Got somethin’ special in the hold for ye.”', down: 'Mutters about walking planks.' } },
      blackwater: { kind: 'buyer', type: 'collector', name: 'Captain Blackwater', pron: 'him', voice: { up: 'Calls you “a fine first mate”.', down: 'Has marked your shop with a black spot.' },
        quest: { pay: 1.6, basis: 'worth', real: true, text: 'wants genuine {cat} for his cabin', note: 'genuine only, he was a smuggler himself' } },
      deep: { kind: 'buyer', type: 'occultist', name: 'The Cult of the Deep', pron: 'them', voice: { up: 'Leaves wet footprints of approval.', down: 'Leaves wet footprints of disapproval.' },
        quest: { pay: 1.9, basis: 'base', real: false, cursed: true, text: 'craves a cursed item for the depths', note: 'must be a known 👻 cursed item' } }
    },
    events: [
      { id: 'su_salvage', title: 'Salvage Rights', icon: '⚓', text: 'The Harbour Board pays shops to clear wreckage from their doorsteps.', auto: true,
        auto_fx: [['gold', 'g']], vars: { g: [15, 30] }, autoText: 'You haul some planks away and pocket the fee. (+{g}g)' },
      { id: 'su_wash', title: 'Washed Ashore', icon: '🌊', text: 'The tide drags a sea chest up to your door. It\u2019s sealed and dripping.',
        choices: [{ id: 'open', label: 'Drag it in (free; often waterlogged, may be cursed)', fx: [['gainItem', { wet: true, curseBoost: 0.15 }]], text: 'Inside: a {item}.' },
                  { id: 'leave', label: 'Let the sea have it', text: 'The next wave takes it back.' }] },
      { id: 'su_customs', title: 'The Customs Man', icon: '⚓', text: 'A soggy customs officer wants duty on “imported” goods: {g}g, or he confiscates something.', vars: { g: [12, 20] },
        choices: [{ id: 'pay', label: 'Pay duty ({g}g)', fx: [['gold', '-g']], text: 'He stamps a form that dissolves in the rain.' },
                  { id: 'refuse', label: 'Refuse (he takes your cheapest item)', fx: [['loseItem', 'cheap']], text: 'He confiscates your {lost}.' }] },
      { id: 'su_siren', title: 'The Siren Sings', icon: '🧜‍♀️', text: 'A beautiful voice drifts from the harbour. It\u2019s very hard to concentrate on anything else.', auto: true,
        auto_fx: [['focusTomorrow', -1], ['gold', 'g']], vars: { g: [10, 20] }, autoText: 'You lose a night\u2019s sleep (−1 ⚡ tomorrow), but tips from the crowd she draws add up. (+{g}g)' },
      { id: 'su_dry', title: 'A Dry Day', icon: '☀️', text: 'A rare sunny night. You could lay your waterlogged stock out to dry.', auto: true,
        auto_fx: [['dryAll']], autoText: '{out}' },
      { id: 'su_map', title: 'Half a Treasure Map', icon: '🗺️', text: 'A drowned sailor offers half a treasure map for {g}g. “The other half’s in the harbour somewhere.”', vars: { g: [15, 25] },
        choices: [{ id: 'buy', label: 'Buy it ({g}g; 35%: it leads to {h}g of treasure)', fx: [['gold', '-g'], ['chance', 0.35, [['gold', 'h']], []]], text: '{out}', outs: ['X marks the spot! (+{h}g)', 'It leads to an old boot.'] },
                  { id: 'no', label: 'No thanks', text: 'He shrugs and drips away.' }], vars: { g: [15, 25], h: [70, 90] } }
    ]
  });
})();
