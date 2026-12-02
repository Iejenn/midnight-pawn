# Changelog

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
