/* Midnight Pawn content batch: Old Town (the original set). Items and ghost names stay in P.CATS / P.SELLERS / P.BUYERS. */
(function () {
  const P = globalThis.PAWN;
  // voices for the original regulars (memory lines when you treat them well or badly)
  const V = {
    marrow: { up: 'Tells the whole street you\u2019re a decent sort.', down: 'Clutches her handbag tighter when she sees you.' },
    eddie: { up: '“You and me, partner. Partners!”', down: '“No hard feelings. Mostly.”' },
    mabel: { up: 'The cards say you\u2019re a friend.', down: 'The cards have opinions about you.' },
    baron: { up: 'Calls you “tolerable”, high praise from him.', down: 'Has instructed his butler not to speak your name.' },
    pemberton: { up: 'Cites your shop in a footnote.', down: 'Has written a stern letter to the Antiquarian Gazette.' },
    chad: { up: 'Posted 14 photos of your shop. Five stars!', down: 'Left a review in ALL CAPS.' },
    knuckles: { up: 'Cracks his knuckles at you in a friendly way.', down: 'Cracks his knuckles at you in the other way.' },
    ash: { up: 'Has added you to the Brotherhood\u2019s prayers.', down: 'Has added you to the Brotherhood\u2019s other list.' }
  };
  for (const [id, v] of Object.entries(V)) if (P.REGULARS[id]) Object.assign(P.REGULARS[id], { voice: v, batch: 'oldtown' });
  P.addBatch({
    id: 'oldtown', name: 'Old Town', icon: '🏚️',
    items: null, // uses P.CATS items
    adj: null, // uses P.ADJ
    coded: ['burglar', 'tax', 'lucky', 'estate', 'critic', 'whisper'], // the six original witching-hour events (engine code)
    regulars: {},
    events: [
      { id: 'ot_lamplighter', title: 'The Lamplighter', icon: '🪔', text: 'The old lamplighter stops by, coughing. “Spare {g}g for oil? I\u2019ll light your window all week.”', vars: { g: [10, 15] },
        choices: [{ id: 'pay', label: 'Pay {g}g (+1 Reputation)', fx: [['gold', '-g'], ['rep', 1]], text: 'Your window glows. Passing ghosts nod at it. (+1 Reputation)' },
                  { id: 'no', label: 'Send him away', text: 'He shuffles off into the dark.' }] },
      { id: 'ot_cat', title: 'The Shop Cat Brings a Gift', icon: '🐈‍⬛', text: 'The shop cat drops something at your feet and looks very pleased with itself.', auto: true,
        auto_fx: [['gainItem', { maxBase: 60 }]], autoText: 'It\u2019s a {item}! Free stock. (Might not be genuine.)' }
    ]
  });
})();
