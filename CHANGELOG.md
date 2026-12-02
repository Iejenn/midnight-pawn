# Changelog

## v1.2 — 2 December 2026

From Soccie's round-2 playtest (Odile, checked at 390×985 in DevTools).

### New
- **Regulars with memory.** Eight named ghosts (Old Marrow, Fast Eddie, Madame Mabel, Baron Von Grasp, Prof. Pemberton, Chad, Knuckles, Ash) keep coming back, across nights *and* runs. Each one has a ❤️/💀 standing and a one-line memory ("Remembers you lowballed her."). Friends bring genuine items, ask less, pay more and wait longer. Insulted regulars ask more, lose patience faster, and a sour one may try to slip you a fake.
- **Ghost Bestiary (tells codex).** Every Read Them teaches you a seller type's tell. Learned tells name the seller type for free in future runs. The bestiary tracks fake rate, curse rate and how often the cold breath was real, across all runs. Open it from the title or the menu. Completing a type gives +5 Soul Ink; the full book gives +15 more.
- **Night 7: the Collector.** The last rent is a boss haggle. He lies about his minimum, accepts items as payment (real ×1.2, cursed ×1.5), and gets furious at fakes. Your regulars vouch for you or whisper against you, and your reputation moves his real floor. Run out his patience and he takes the full claimed Debt. Or offer your soul: you win, at half score. Settling well below the rent earns +5 Soul Ink.

### Fixes
- Seller counters land near their real lowest price plus a small margin (at most about 10%) and keep dropping each round, instead of bouncing back toward the opening ask.
- "So close / Getting warmer / Not even close" is now graded only by distance to the seller's real reserve, so it means the same thing for every seller.
- Selling to the Fence starts at about 55% of the estimate, and he has 2 patience pips (was 1).
- Mobile: the sticky bottom bar no longer covers the last shelf row (dynamic bottom padding). Shelf badges sit on their own line, and long item names wrap instead of hiding under badges.
- The Shop Whispers event names the item it cursed and marks it 👻 (whispers) with a purple glow on your shelf.
- Fire sale: when you're short on rent you **pick** which items to dump (40% of real worth each) instead of losing your best piece automatically.
- Continue on the title screen shows the shopkeeper and night, e.g. "Continue: Ms. Quill, Night 3".
- During the Collector haggle, unappraised items show an estimate, not their real value.

### Balance
- Simulator (400 runs per row): smart-bot Quill wins 23% at Haunting 0 (v1.1: 21%). With the full meta, smart-bot wins drop steadily by Haunting level: 65 / 51 / 37 / 26 / 14 / 11% (v1.1: 57 / 44 / 30 / 22 / 13 / 7). Haunting still scales; v1.2 is slightly kinder, mostly because of the fairer counters and the Fence's extra patience.

## v1.1 — 2 December 2026

Thanks to Soccie's playtest (3 full runs: core loop fun, difficulty fair, would replay).

### Bugs
- **How to play:** the Got it button did nothing (only Escape closed the modal). All in-game modal buttons had the same issue; they work now.
- **Read Them** could report a range *below* the seller's real reserve, so a "safe" offer might insult them into leaving. It now shows the exact lowest price they will take.
- **Tourist wants** looked like a hard filter (e.g. "wants Jewelry") but tourists would still buy a dagger. The preview and buyer card now say they *prefer* a category (they pay more for it) and still buy other things. Collectors and Nobles remain "wants only".
- **Accept a counter:** audited. Seller counters now promote the button to **Accept Xg**. Buyer counters always show **Accept their Xg** for the item they countered on, even if the shelf selection was lost.

### Clarity
- Graded haggle reactions for sellers and buyers: **Not even close**, **Getting warmer**, **So close**, plus a visible patience meter on every seller (not only after Read Them).
- Risky-looking items (curse-like clues, or a mystic seller) show a faint **cold breath** and a nudge that a Séance could confirm it. This can be a false chill; it is not a free reveal.
- Default sell price starts closer to what that buyer type is likely to pay.
- The witching-hour ledger shows **Spent / Earned / Profit on sold / Rent at dawn**, instead of a cash-flow "net tonight" that ignored unsold stock.
- The Dawn button explains why it's locked (e.g. "Resolve the crate first").
- Estate crates say that prices climb each night, and which night the lot is from.
- The end screen no longer shows the rent HUD or the shelf.
- How to Play covers Haunting levels.
- Asks are tagged **Steep**, **Fair-looking**, or **Bargain** compared to how the item looks.

### Mobile
- Haggle controls sit in a **sticky bottom bar**, and the seller card is more compact, so you don't have to scroll every turn.
- Shelves wrap in a two-column grid instead of a sideways-scrolling strip that clipped the third item.
- The HUD stays sticky at the top (overflow no longer breaks it).

### Juice
- Ka-ching on a sale, a small coin shower on a big profit (40g+), and a light screen shake when a curse acts up. All of this honours `prefers-reduced-motion`.

## v1.0 — 2 December 2026
First public release: 7-night haggling roguelite, four shopkeepers, Back Room meta, Daily Haunt, GitHub Pages.
