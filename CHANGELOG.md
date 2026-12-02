# Changelog

## v1.3 — 2 December 2026

From Soccie's round-3 playtest of v1.2 (3 runs, Collector reached twice).

### New
- **Requests (regular quests).** Regular buyers post requests with a deadline, shown in the evening brief: "Prof. Pemberton wants genuine Books by night 5, pays 2× true worth." Chad, Knuckles and Brother Ash post their own kinds. Deliver from your shelves in the brief or at the witching hour for gold, +1 ❤️ and +2 Soul Ink. A missed deadline costs a heart, and a fake offered to Pemberton costs two.
- **Shop upgrades**, bought with gold in the brief or at the witching hour:
  - Focus Lamp (+1 Focus a night)
  - Extra Shelf (+2 shelf space)
  - Shop Bell (+1 buyer a night, usually a Tourist)
  - Salt Jar (contains the next curse; can be rebought)
- **Hold until midnight (lay-away).** If you can't afford an ask, a 20% deposit keeps the item until midnight. Collect it after your sales or lose the deposit at dawn.
- **Run modifiers** on the New Run screen, each paying +15–25% Soul Ink and +10% score:
  - Forger's Fog and Cramped Shop are available from the start.
  - Penny-Pinching Dead unlocks at Haunting 1, and Restless Spirits at Haunting 2.
  - Soulless unlocks once you've sold your soul.
- **12 achievements** that pay Soul Ink once, viewable from the title screen.
- **Sound:** a shop-bell sting for each seller, plus Collector, request and achievement stings.

### Fixes
1. **Seller counters** now always land within 10% of what the ghost will really accept (for reserves of 20g or more), for every seller type, with or without Read Them. The "Getting warmer" counter used to stay 25–30% high.
2. **Fence** prefill is now about 66% of the estimate (was 55%), so his 2 patience pips matter.
3. **❤️ Hearts now do visible things**, and the regular's card lists them:
   - Each heart lowers the first ask by 7% and the real minimum by 6%.
   - +1 patience from ❤️, +2 at ❤️❤️❤️.
   - At ❤️❤️ there's a 50% chance (100% at ❤️❤️❤️) they "saved this for you": a genuine, clean item in Good condition.
   - Buyer regulars pay 6% more per heart and get +1 patience.
   - Skulls work the other way.
4. **Bestiary:**
   - Every rate shows its sample size and reads "not enough data" under 5 samples.
   - One **free Bestiary peek** per run names a seller's type and teaches their tell.
5. **The Collector** is now a multi-round haggle:
   - (a) He never takes a first offer, item-only offers included; he counters instead. His secret minimum creeps up every round. He refuses two categories he already owns. Accepting his counter can use the items on the table plus gold.
   - (b) Selling your soul now ends the run as a **loss** at half score, with an epilogue. It unlocks the Soulless modifier.
   - (c) He's foreshadowed in the night-6 brief (what he already owns), the night-7 brief and at dusk on night 7.
   - If you have nothing he'll take, you can let him take what he wants instead of getting stuck.
6. **Estate crates** really do cost about 10g more each night (≈30/40/50/60/70/80g), and the text says so truthfully.
7. **Selling:** items a buyer certainly won't take are greyed out with the reason, and the offer button is disabled. Unknown-curse items no longer get an inflated Occultist prefill.
8. **How to Play** explains that ask tags judge how an item *looks*, not its true worth.
9. **Event choices** state their consequences up front, e.g. "Ignore her (50%: a snide column, −1 Reputation)".

### Balance
- +1 Focus from night 4.
- One honest bargain seller every night: genuine, clean, and willing to go to about 55% of real worth.
- Late rent is a little softer: 20/31/46/64/88/116/155 (was …/90/120/165).
- Simulator results:
  - Smart-bot first run (no Back Room upgrades) wins **35%** (v1.2: 25%).
  - A careless bot that buys everything near the ask wins **9%** (v1.2: 6%).
  - A bot that only lowballs wins **3%**.
  - Haunting still scales: 67/58/52/38/26/17% with every Back Room upgrade.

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
