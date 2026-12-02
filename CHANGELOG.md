# Changelog

## v2.2 — 2 December 2026: pre-share polish (Soccie round 11)

Soccie's round-11 verdict on v2.1: Death is a real fight now, but she lost the Landlord twice from `?lease=w4` without ever seeing renew, buy or the deed; Grimshaw and Vex each had one dominant line; sins weren't trustworthy; and debug links could overwrite a real save. This round fixes all of it.

### 🏰 The Landlord: winnable, with real choices
- **The bill follows what you can pay.** Opening bill = max(50% of the lease, 0.85 × (gold + fire-sale value of your stock) + 10% of the lease). Before, a poor week 4 was doomed (2% paid when the bill was 1.3× what you had). The screen shows your means and the formula.
- **His mood.** Letting a grievance go **calms** him (next raise halved) and earns **goodwill** (+5% that he sells you the deed). Losing an argument **annoys** him (next raise +25%). Each button shows what follows, the on-average cost of each answer is shown, and the better one is highlighted. At low Reputation letting go is the better line, at high Reputation arguing is.
- **The deed is reachable.** Your lease deposit pays toward the deed first, then gold (before: 1% of leases could afford it; now 17% of smart-bot leases end with the deed).
- **Ash's card** now says what it does: "keeps him talking: adds a last round with no raise, where a lost argument costs you nothing".
- **`?lease=w4` is the median week-4 state** (215g, Rep 9, 400g deposit, 1 sin, 3 relics, 2 upgrades, the commonest regulars). The smart bot beats the Landlord from it 87% of the time.

### 🕯️ One sin rule, everywhere
- **The rule:** every cursed item that leaves your shop for money is a sin, **unless an Occultist takes it** (Brother Ash counts as one; so does the Widow Collector). Ordinary buyers, Fences, Junk ghosts, fire sales, requests, the Collector and the Landlord all count, known or not. The exceptions are the Landlord's own "something cursed" demand, curses burned at the week's end, Grimshaw's confiscations and curses you hand back to Death.
- One engine function (`E.sinTo`/`E.addSin`) on every sale path, with engine tests for each path.
- Known curses carry a **"🕯️ sin, except Occultists"** tag (whispered curses too), the sell box says "Occultists: no sin", fire-sale buttons say "+1 sin", and every path (sell, accept counter, fire sale, deliver, Collector, Landlord demand) asks first. Every counted sin gets a toast.

### Dominant lines removed
- **Grimshaw:** owning up to a clean item costs a 40–50g fee (the Loupe waives it). Owning up to a dirty item earns a **candour stamp**, so three honest confessions also win his Seal. Stolen goods always carry a 🧤 tag, and nothing else does.
- **Madame Vex:** her 💘 lot is lot 2 or 3. She pays 20% more for it, and it counts 1.5. Read Her now gives a range around her limit and costs 2 Focus on that lot, so her wording tells still matter (a new "hesitates a long time" tier).
- **Death:** his last card is **the Reaper**, a 7 that sins don't raise. Ties go to Death, so a 7 is no longer a sure win.

### Debug links never touch a real save
- `?lease=w2..w4`, `?boss=…` and `?dev=1` play in a separate **🧪 test slot** (`midnightpawn.dev.*`): a banner on the title, a chip on the HUD, and a "Leave test mode" link. `?lease=` jumps switch the URL to `?dev=1` so a reload continues the test run. Your real save, run and lease are byte-identical afterwards (checked in Playwright).
- The ledger no longer mixes districts from different jumps.

### Onboarding
- One-time, dismissable tips the first time you meet sins, Deliver, Size up, relics, lease clauses and the Codex (one at a time).
- A "📖 How the lease works" card on the lease setup screen.
- Dawn's gold now matches the HUD (after Grimshaw it said 50g with 77g on the HUD).

### Extras
- **📜 Lease endings gallery** in the Codex: six silhouettes that fill in as you see each ending.
- **📅 Weekly lease:** one seed per ISO week (Quill, Old Town, Haunting 0, no relics or perks), with your best score per ending kept on this device.

## v2.1 — 2 December 2026: real finales (Soccie round 10)

Soccie came back to the Long Lease over several evenings. Her verdict: the Landlord and Death felt like accounting screens, sins and request deliveries were hidden, and a handful of bugs got in the way. This round fixes all of that.

### Hidden systems and bugs
- **🕯️ Sins chip.** The HUD shows "Sins n/3" all lease long, turning amber at 3 and red past it, with a tooltip explaining what counts. Selling a **known** curse to a buyer who isn't an Occultist, Fence or Junk ghost now asks first ("+1 sin, 4/3: Death comes instead of the Landlord"). The price box warns too, and a toast confirms each sin.
- **📜 Deliver at midnight.** A regular with an open request gets a **Deliver** button on their buyer card, and the matching shelf item gets a "Deliver to …" button in the brief and at the witching hour.
- **Requesters buy what they asked for.** Pemberton asked for toys and then said WON'T BUY. Fixed: a requester always takes the requested item, for at least the request price, and selling it to them fills the request.
- **Size up** asks who: "This buyer", or a chip for each later buyer. It used to hit the buyer in front of you.
- **Ghost Bestiary** could show 16/15: auction reads were being stored as demeanors. Fixed, and the count ignores old stray entries.
- **The Docks** still said "Unlock for 25 Ink" with 453 Ink. It now says "tap to unlock (you have 453)" and unlocks on a second tap; no browser dialog.
- **Eviction** said "night 6/7"; it now says the night you actually fell (7/7).
- **Dawn** shows your full gold before the week-end cap trims it.
- **Death's curses** you hand back leave your shelf immediately.

### The Landlord: a real fight
1. **Demands:** each one you meet takes ~15% off his bill (20% with the Old Deed); each you miss adds ~5%.
2. **The talk:** three rounds. Each round he raises the bill with a grievance. Let it go, or **⚖️ argue** (odds from your Reputation, shown on the button): win and he knocks some off; lose and he adds 1.5× the raise.
3. **Co-signers are cards:** regulars at 2+ ❤️ (up to 3) each play once: a **discount** (−10%, −15% at 3 ❤️), a **block** (cancels this round's raise) or an **extra round**.
4. **Pay**, then the last choice: **📜 renew** (safe, +300) or **🏚️ buy the shop** (90% with an unplayed co-signer, else 70%; +300 + 2× the price; if he refuses he pockets half and renews you). Buying it is the new **Landowner** ending.

### Death: a card duel
- Best of five, first to three, ties go to Death. **Your sins are his cards**: each one named after the curse you sold, stronger per sin. A sold soul is an 11.
- **Your hand:** regulars (1 + 2 per ❤️), your relics (5; the Obol is an 8, the Rosary a 7), two candles and the ferryman's fare (your gold, capped at 8). Winnable when you're poor.
- Every card shows its **% to win this hand**. **✂️ Cut the deck** once (draw 1–10) with its odds on the button.
- Before the first card, hand back known curses: each weakens one sin card and leaves your shelf.
- **Atonement in week 4** (brief and witching hour): bury a known curse, pay a priest to cleanse your till (once a night), or buy your soul back. Each takes a sin off.

### Relics and clauses
- Interlude relics now suit the weeks ahead: never a relic for a boss you've already beaten, one aimed at next week's boss, one at a later boss, one general. Each card says "vs 🧐 Inspector Grimshaw" and so on.
- **7 lease-only relics:** 🔎 Forger's Loupe (Grimshaw), 🦊 Rival's Calling Card and 🪧 Auction Paddle (Vex), 🔏 Co-signer's Seal and 📃 Old Deed (Landlord), 📿 Pilgrim's Rosary and 🪙 Ferryman's Obol (Death). They don't appear in single runs.
- **3 lease clauses** to choose from each interlude (was 2).

### Grimshaw
- Stolen goods always show a tell when the seller offers them: "No bill of sale…", "Suspiciously cheap for what it is" or "No provenance: nobody's estate claims it". **Appraise** confirms it.
- Owning up on a clean item now costs a small fee and earns no stamp.
- A live line shows the **bill at dawn** so far, and what swearing or owning up would make it.

### Foreshadowing and Vex
- Week 1, night 3: a hint at what the Collector will want.
- Week 2: Madame Vex drops in once as a buyer to look over your regulars.
- One lot at her auction is **💘 Vex wants it**: she bids higher for it, but winning it counts as two wins against her poaching.

### Lease extras
- **📒 Lease ledger:** a timeline of the four bosses plus each week's district, clause, relics and score. Open it from the interlude, the title screen (next to Continue) or the pause menu.
- The finished-lease **share card** shows the four boss icons and an epitaph.
- New achievements: The Long Lease, Landowner, Card Sharp, Good Standing, Outbid.

### Debug saves
- `?lease=w2`, `?lease=w3`, `?lease=w4` start a real, saved lease on night 1 of that week with plausible carried state (gold, deposit, Reputation, regulars, upgrades, relics, sins). It asks before replacing a lease in progress. `?boss=inspector|rival|landlord|death` still jump straight to a boss (not saved).

### Balance (3,000 simulated smart-bot leases at H0)
| bot | H | lease won | survived wk1 / 2 / 3 / 4 | boss loss: Collector / Grimshaw / Vex / Landlord / Death | Death share of finales |
|---|---|---|---|---|---|
| smart | 0 | **30%** | 66% / 55% / 48% / 30% | 23% / 9% / 7% / **26%** / **43%** | 7% (the bot atones) |
| smart, no atonement | 0 | 31% | 65% / 56% / 50% / 31% | 22% / 8% / 6% / 27% / 35% | 26% |
| smart | 1 | 11% | 56% / 39% / 28% / 11% | 31% / 17% / 18% / 37% / 67% | 3% |
| careless | 0 | 0% | 33% / 12% / 4% / 0% | 40% / 34% / 31% / 100% / 83% | 86% |

(The rows other than the first are 1,000 leases each. Targets were Landlord ~25%, Death 35–45% and a 25–35% H0 win.)

### Tech
- Tests: `tools/test_v21.js` (engine), `tools/playtest_v21.py` (desktop and 390px: sins confirm, Deliver, size-up, Docks, Bestiary, `?lease`, ledger, Grimshaw, Vex, a Landlord fight to the deed and an eviction, a Death duel to the end). All earlier tests and playtests pass.

## v2.0 — 2 December 2026: The Long Lease

A four-week campaign alongside normal runs, the Daily, the Weekly and the Collector rehearsal. Start it from the title screen (📜 The Long Lease). It is saved after every night, and **Continue The Long Lease** picks it up again.

### Structure
- **Four weeks of 5 / 6 / 6 / 7 nights.** Each week ends with a different boss:
  1. 🎩 **The Collector**: the night-7 haggle you know, on night 5.
  2. 🧐 **Inspector Grimshaw** audits your shelves item by item. For each one, *swear it's clean* (clean: a stamp and −25g off the rent; fake, cursed or stolen: a large fine, −1 Rep, and the item is confiscated) or *own up* (smaller fixed fines, stolen goods confiscated without a fine). Three clean stamps earn his **Seal**, so requests pay +50% next week.
  3. 🦊 **Madame Vex, the Rival**: an auction for 3 lots in one night. She opens, you raise by her step, ties go to her, and you pay only for what you win. **Read Her** (1 ⚡) shows how high she will go. If she wins 2 of 3, she poaches one of your regulars for the rest of the lease. A regular at 3 ❤️ won't go.
  4. 🏰 **The Landlord**: the whole lease in one sum (it grows with your wealth), plus 3 demands drawn from the whole campaign: a category you sold, a piece from a district you worked, a condition, and so on. Each demand you meet takes 12% off; each one you miss adds 7%. Regulars at 2+ ❤️ co-sign for −4% each.
  - 💀 **Death comes instead** if you sold your soul or made more than 3 cursed sales during the lease. He asks the lease plus 20g per sin, and more for a sold soul. Hand back cursed items (worth 1.5×) or shuffle the deck (±30%). Paying him is the *bargain* ending.
- **Endings:** the Long Lease is yours (+300) · a bargain with Death (+150) · taken by Death · evicted · fell in week N.
- **Stolen goods:** in the campaign, cons and desperate sellers sometimes bring stolen items ("No bill of sale…", asked about 15% lower). Grimshaw fines them.

### Between weeks
- **Leftover stock sells at 60%.** You carry at most 150g + 25% of the surplus. The rest goes into a **lease deposit** that counts toward your score. Each new week starts with at least your shopkeeper's starting gold × 1.4.
- **Rent restarts each week** from a higher base: +10g, +15g and then +20g on top of the normal curve, which climbs a little less steeply.
- **Choose 3 things:** a **relic** left by the boss, the **district** for next week (2 choices, each showing its omen mix), and a **lease clause** (2 of 9; each has one perk and one drawback for that week). Then read the Landlord's letter.
- **Carried between weeks:** relics (1 slot in week 1, then 2, then 3), regulars and their hearts, shop upgrades, Reputation, the Codex, marker debt and your sins.
- **Lease clauses:** Late Hours, Bay Window, Ghost Insurance, House Appraiser, Rent Holiday, Regulars' Lounge, Consignment Deal, Night Owl, Signing Bonus.
- **Losing a week** ends the lease, but you keep your Ink and Codex. At Haunting 0 you can **retry the week** from its save.
- The **result card** and share text show the weeks survived, the ending and the lease total. Endless, Daily and Weekly are unchanged.

### Debug jumps (not saved)
- `?boss=inspector`, `?boss=rival`, `?boss=landlord`, `?boss=death` (add `&h=1`…`&h=5` for a Haunting level).

### Balance (1,000 simulated leases per row)
| bot | H | lease won | survived wk1 / 2 / 3 / 4 | boss loss: Collector / Grimshaw / Vex / Landlord / Death |
|---|---|---|---|---|
| smart | 0 | **29%** | 65% / 52% / 45% / 29% | 22% / 10% / 7% / 26% / 31% |
| smart | 1 | 11% | 56% / 39% / 27% / 11% | 32% / 17% / 16% / 39% / 46% |
| careless | 0 | 0% | 32% / 11% / 4% / 0% | 41% / 35% / 28% / 100% / 75% |

Normal runs are unchanged: smart H0 42%, H1 29%.

### Tech
- New `js/campaign.js` (rules and state). `E.lastNight(s)` replaces every hard-coded night 7. New tests are in `tools/test_v20.js`, and the campaign sim is `tools/sim_campaign.js`. The Playwright run is `tools/playtest_v20.py` (desktop and 390px): it plays week 1 through the Collector, does the interlude, starts week 2, reloads and Continues, then tests the 4 debug bosses.

## v1.8.1 — 2 December 2026: round 9 polish

Soccie round 9: "the best version so far". She won a full H0 run (score 856), the Collector read clearly, and no bug blocked play. These are her fixes.

### The Collector
- **A forgery counts as an insult and costs two offers.** It used to cost one, which wasn't written anywhere. The rules line now says so.
- **Floor rises are itemised.** Each strip card lists them on separate lines: "+9 every round", "+9 demand held back", "+9 forgery". A +55 jump now explains itself.
- **A called-out fake leaves the table.** Putting a known fake back on and offering it asks for confirmation first.
- **One total.** "Your offer", his "you Xg" in the strip and the Accept button all use the same total (gold + items at his appraisal + the demanded item's credit), with the parts on a line underneath. Accept reads "Accept his 351g", with "= 280g gold + 36g items + 35g demand credit" below.
- **The coin warns** when even heads would force a fire sale ("you have 5g: heads may force a fire sale").
- **H0 shows the new systems.** At Haunting 0 he settles only from round 4 (round 2 above H0) and inspects an item in round 2 (round 3 above). The Accept button says "Accept from round 4" until then. H0 smart boss loss: **28%** (target 25–30%).

### Legends
- The rumour now says "tomorrow night", since the seller comes the next night.
- Fragments have a gold ✨ frame and the line "Worthless alone, priceless together" on the seller card and on your shelf.
- A passed fragment comes back **once**, about 30% dearer. This applies to both pieces.
- A ✨ HUD chip (0/2, 1/2, 2/2) tracks an open trail.

### Relics
- **Debtor's Ledger** now also gives +1 credit tier: advances up to 50% of your shelves (was 35%) and a 50% larger marker, both interest-free. The rent penalty drops from +5% to +2%.
- **A free starting relic:** the New Run screen offers one of Pawnbroker's Glass, Haggler's Bell or Ghost Lantern, once, so single runs can use relics before the campaign.

### Midnight
- **Size up any buyer.** A "Still to come tonight" panel has a 🔎 button for every later buyer, so the free Size up goes where it's useful. A sized buyer's ranges show right away.
- **One shot.** A buyer with one patience left no longer walks on your first miss. They name their price once ("take it or leave it"), and a second miss sends them away. Their tell says "one shot".
- "Each buyer buys at most one item" is stated. On the last buyer, a warning lists the cursed stock still on your shelves and what midnight may do to it.

### Naming
- The Codex uses district names (🏚️ Old Town, 🎩 Gaslight Row, ⚓ The Docks, 🎪 The Carnival).

### Self-checks
`tools/test_v181.js` delivers a real request on Tax Night and checks that only the other sales are taxed. It also checks that the hold deposit fits when you're short. `tools/playtest_v181.py` checks the live hold hint in the browser. Both pass.

## v1.8 — 2 December 2026: the Collector rebuilt, relics, legends, codex

Soccie round 8 (first human test of the Collector): at Haunting 0 the fight wasn't a climax (over in 1–2 rounds, and the coin won it). At H1 it was tense but unreadable (four unlabelled pips, and you never saw his price rise). v1.8 rebuilds the fight and adds the roadmap's relics, legendary items and collection book.

### The Collector
- **Bugs fixed:** a round-1 offer above his claim was accepted without change. Now round 1 is never accepted, and from round 2 he takes exactly his ask and you keep the rest. The ▲ arrow showed when his price had fallen. The rule line appeared twice. The Back Room's `&h=` help didn't match its buttons. It now says `?boss=1` is H0 and `?boss=1&h=1` … `&h=5` pick that level, with a button for each of H0–H5.
- **Labelled offers:** "3 of 5 offers left" (the Auditor allows 4). An insult (under half his floor) costs two.
- **Price strip:** his claim, then one card per round showing your offer and how he graded it, his new ask (▼ when it falls) and his floor (~X ▲). His **ask falls toward your offer** (faster when you're above his floor) while his **floor rises every round**. They meet at his floor, usually in round 3–4.
- **Demanded item:** usually the kind he came for. On the table it takes a flat ~12% of the Debt off his price. Held back, his floor rises twice as fast (the strip marks it). He no longer values it ×2.
- **Phases:** round 2, a regular's twist (vouch −8% / whisper +8% floor). Round 3, an **inspection**: he holds up one of your unchecked items and calls it fake, cursed or genuine.
- **Coin only at his floor** (from round 3 at H0, round 2 from H1). It now carries a real stake: heads you pay half his floor, tails you pay his price **and** he keeps the demanded item (or your best piece).
- **Walking away:** at two offers left, a warning shows what he'd take: your gold plus a fire sale at 40% of his appraisal, and whether you'd survive. The rent fire sale was already 40% of true worth. The "~20%" feeling came from the demanded item's ×2 valuation, which is gone.

### 🗝️ Relics (12)
Cracked Monocle, Debtor's Ledger, Ghost Lantern, Haggler's Bell, Black Cat Statue, Collector's Calling Card, Lucky Horseshoe, Pawnbroker's Glass, Borrowed Hourglass, Friendship Brooch, Saint's Candle, Fence's Thumb. Each one bends a rule, usually with a cost. You get them by picking 1 of 3 after facing the Collector (win or lose), by trading a legend, or by buying with Ink (25–40) in the Back Room. You can equip 1 (2 after your first win, 3 after three). They are off in the Daily, the Weekly and the rehearsal. Equipped relics show in the HUD and on the result card.

### ✨ Legends (6)
One per run, told over three nights. A seller brings fragment 1 (night 2–4). The next night the legend's regular brings fragment 2 and asks about it. Assemble it in the brief or at the witching hour: **keep it** (a mint legendary item worth ~90 + 15×night, and a legend-hunter comes to buy) or **trade it** for a relic you don't own (equipped now, kept forever). Fragments are worth ≤15g to anyone else and the Collector won't take them.

### 📚 Codex
13 pages, 298 entries: items and ghosts for each of the 4 districts, regulars, events, omens, relics, legends. Undiscovered entries are silhouettes. A completed page pays Soul Ink, a **title** (shown on the title screen and the result card) or a **starting perk** (+1 Reputation / +20g). It's on the title screen, in the HUD (📚 %) and on the end screen ("+N new entries this run").

### Round 8 fixes
- Tax Night no longer taxes request payouts (and says so).
- Events come only from the district's own set (70%) and Old Town (30%). Old Town gets only Old Town.
- Size up shows a price range that contains the buyer's true top (exact with the Monocle), and lists the top 4 prices on the buyer card.
- The hold hint appears the moment you can't afford a seller. Typing a price above your gold warns you.
- +1 Focus from night 1 (was night 4) at Haunting 0–1. A Read-heavy bot ran out of Focus. It gained +2 points at H0 and +1 at H1. The standard bot didn't change.

### Under the hood (ready for v2.0 "The Long Lease")
`P.STATE_V = 3` and `E.migrate` v2 → v3 add `relics`, `relicsOwned`, `legend`, `len` (run length; `E.lastNight`), `campaign` and `seen.regulars/legends`. An in-progress v1.7 Collector fight restarts under the new rules. Relics are plain ids checked with `E.hasRelic`, so a campaign can carry them between weeks.

### Tests
`tools/test_v18.js` (46 checks) covers the boss rules, every relic hook, the legend flow, codex pages and rewards, and the v2 → v3 migration. Boss assertions in `test_v12`/`test_v14`/`test_v17` were updated for the new rules. `tools/sim_boss.js` reports boss stats. `tools/playtest_v18.py` covers desktop and 390 px. The v1.5–v1.7 playtests still pass.

## v1.7 — 2 December 2026: variety

Ian's concern (via Soccie): after 2–3 runs you've seen it all. v1.7 is the variety pass on the agreed roadmap (v1.8 relics + legendary items + collection book, v2.0 "The Long Lease" campaign).

### Content ×3, in themed batches
Content now lives in `js/content/*.js` batches, registered with `P.addBatch()`: 🏚️ **Old Town** (the original set), 🎩 **Gaslight Row** (Victorian), ⚓ **The Sunken Ship** and 🎪 **The Dead Carnival**. Each new batch has items in all 7 categories, its own sellers and buyers, 4 regulars with their own voice lines (2 post requests), estates, adjectives and 5–6 events.

| content | v1.6 | v1.7 |
|---|---|---|
| item types | 36 | **110** |
| named ghosts (sellers, buyers, regulars) | 43 | **131** |
| regulars (with their own voice lines) | 8 | **20** |
| requests | 4 | **10** |
| witching-hour events | 6 | **25** |
| night omens | 0 | **8** |
| districts | 1 | **4** |
| adjectives / estates | 16 / 10 | 40 / 22 |

New events use a small declarative effect language (`E.applyFx`: gold, % gold, Reputation, Focus tomorrow, gain/lose/curse/reveal items, extra shelf, chance branches), so v1.8 relics can reuse it.

### Districts
Pick one per run on the New Run screen (the Weekly fixes one for everyone). About 60% of a district's ghosts, items and events come from its own batch. Each district has its own buyer/seller mix, category weights and one rule quirk:
- 🏚️ **Old Town:** regulars drop by more often. *Open.*
- 🎩 **Gaslight Row:** Noble Patrons from night 2; Greedy sellers more common; jewellery, clocks and books. *Open.*
- ⚓ **The Docks:** about 3 in 10 items are 💧 waterlogged (sellers take 30% less, buyers pay 15% less, and they look 15% less valuable); more Fences. *25 Ink.*
- 🎪 **The Carnival:** tourists twice as common and pay 5% more; fakes 25% more common. *Win any run, or 40 Ink.*

### Night omens
On about 1 night in 3 (nights 2–6, never twice in a row), an omen changes that night's rules. It's teased at the previous witching hour (🔭), then shown as a banner in the brief and a HUD chip:
- 🩸 Blood Moon: curses +60%, an Occultist always visits, Occultists pay 1.3×.
- 🌫️ Pea-Souper Fog: no Appraise; first Read Them free.
- 🏮 Festival of Lanterns: an extra Tourist, and tourists 3× as common.
- 🧺 Market Day: +1 seller.
- 🧾 Tax Night: 10% of tonight's sales is added to the rent.
- 🌕 Full Moon: buyers +1 patience.
- 🤫 Still Night: no event, +1 Focus, and an extra buyer.
- 🌧️ Downpour: asks −10%, sellers −1 patience.

One omen every night 2–6 (Old Town, H0 smart; base 39% in that test) would give: Blood Moon 60%, Festival 51%, Market 42%, Downpour 42%, Full Moon 41%, Still 30%, Fog 28%, Tax 27%. These were measured before the final tuning; Blood Moon has since gone from 1.5× to 1.3× and Still Night gained an extra buyer. Mixed at the real rate they roughly cancel out (Old Town 39% with or without them).

### Discovery and serialisation
The title and Stats screens show "📚 Discovered: Items x/110 · Ghosts x/131 · Events x/25 · Omens x/8 · Districts x/4" (`save.seen`, groundwork for the v1.8 collection book). Run state is versioned (`P.STATE_V = 2`, `E.serialize` / `E.deserialize` / `E.migrate`): v1 saves migrate to Old Town without omens, and unknown or garbled saves are rejected.

### Soccie round 7 (Gus, H0, lost night 6: 66g vs 182g = 123 rent + 59 marker)
1. **🎭 Rehearse the Collector:** a Back Room entry, or **`?boss=1`** (`&h=N` for a Haunting level). It starts at night-7 dawn with typical gold (sim medians when the Collector arrives: H0 ~165g, H1 ~140g…) and 4 items. No Ink, no stats, and it doesn't overwrite a saved run. "Rehearse again" is on its end screen.
2. **Missed chances fire for passed flips.** Dismissing a seller, or letting them walk, records the flip if tonight's best buyer (or an open request) would have paid ≥30g over their lowest price and it was roughly affordable (≤125% of your gold). The recap says "You passed on the X (lowest price 82g). The Fence would have paid ~150g…", and adds a hold-deposit hint if you were short.
3. **Gus:** rent +25% → **+20%**, and his card says to spend the extra 50g on stock. The sim finds Gus the *easiest* shopkeeper (smart H0 55% at +25%, 68% at +15%), so I didn't go all the way to +15%.
4. **Upgrades open on night 3** (the Salt Jar any time); the panel says why. Sim: full-meta smart win rates went up (H1 57 → 66), so early gold is better spent on stock.
5. **Focus:** the first Size up each night is free.
6. **Marker:** 15% interest from night 4 (30% before), repaid in two halves over the next two dawns (one payment if the second would fall on night 7). Her 45g night-5 marker would now cost 52g on night 6, not 59g.
7. **No event repeats within 3 nights** (the tax man came on 4 of 5 nights).
8. **Short of a clear flip?** A "Hold it till midnight" hint with the deposit appears whenever you can't afford the ask.

### Balance
H0 smart first run per district (target 35–45%):

| district | bot | H0 | H1 | H2 | H3 | H4 | H5 |
|---|---|---|---|---|---|---|---|
| Old Town | smart | 42% | 27% | 18% | 8% | 4% | 2% |
| Old Town | careless | 11% | 4% | 3% | 1% | 1% | 0% |
| Gaslight Row | smart | 41% | 26% | 17% | 8% | 5% | 2% |
| Gaslight Row | careless | 10% | 3% | 2% | 1% | 0% | 0% |
| The Docks | smart | 42% | 26% | 17% | 8% | 6% | 2% |
| The Docks | careless | 15% | 5% | 4% | 2% | 1% | 0% |
| The Carnival | smart | 41% | 24% | 14% | 6% | 2% | 1% |
| The Carnival | careless | 8% | 2% | 1% | 1% | 0% | 0% |

(2000 runs per cell, `node tools/sim_districts.js 2000`.)

| Quill (Old Town) | H0 | H1 | H2 | H3 | H4 | H5 |
|---|---|---|---|---|---|---|
| smart, first run: v1.6 → **v1.7** | 42 → **43** | 29 → **24** | 20 → **17** | 10 → **10** | 7 → **4** | 3 → **2** |
| careless, first run | 11 → **13** | 5 → **4** | 3 → **3** | 2 → **1** | 1 → **0** | 0 → **0** |
| smart, full meta | 76 → **79** | 57 → **66** | 47 → **55** | 34 → **40** | 22 → **24** | 15 → **15** |
| careless, full meta | 27 → **26** | 16 → **13** | 11 → **10** | 6 → **5** | 4 → **3** | 2 → **2** |

(% wins, 1500 runs per cell, `node tools/sim_levels.js 1500`.) Gus first run smart H0: 55% (v1.6, +25% rent) → 64% (v1.7, +20%); careless 16% → 15%.

Night of death (Old Town):

| setup (Old Town, 2000 runs) | win | n1 | n2 | n3 | n4 | n5 | n6 | lost to Collector |
|---|---|---|---|---|---|---|---|---|
| H0 smart | 42% | 0 | 0 | 0 | 5 | 14 | 25 | 13 |
| H0 careless | 13% | 1 | 10 | 21 | 21 | 17 | 10 | 7 |
| H1 smart | 26% | 0 | 0 | 0 | 7 | 22 | 28 | 17 |
| H1 careless | 4% | 3 | 13 | 25 | 26 | 16 | 9 | 4 |

### Result card
The card now shows the district. The longer meta line shrinks to fit (it overflowed in the first live retake). The README card was retaken from the live site.

### Tests
`tools/test_v17.js` (39 checks: content volume, district mixes, omen schedule and every omen's effect, every content event builds and resolves with clean text, the event cooldown, discovery, serialisation/migration, rehearsal, passed flips, Gus, upgrades, Size up, the marker). v11–v16 engine tests pass; three old assertions were updated for intended v1.7 changes (upgrades open on night 3, Market Day adds a seller, the marker is split into two payments). `tools/playtest_v17.py`: 0 errors at 1100px and 390px; the v1.5 and v1.6 playtests also pass on both.

## v1.6 — 2 December 2026

Soccie round 6 (Quill, H0, no modifiers: lost on night 6 by 5g, 99g vs 104g).

### A) Fixes
- **Request warning.** Offering (or accepting a counter for) an item that fits an open request, for less than the request pays, now asks first: "Prof. Pemberton would pay ~80g for your Relic… Keep it / Sell anyway." Request items get a 📜 flag with the pay on your shelf, and the sell panel shows a hint.
- **The marker.** A once-per-run unsecured loan: 20g + 5g per night (nights 1–5), −1 Reputation, repaid +30% with the next rent. It works with empty shelves and inside a fire sale (it settles rent at once if it covers it). An empty shelf with the marker unused now opens the fire sale instead of evicting you, with a "Hand over the keys" button. While you trade at dusk, your shelves show tonight's credit ("advance up to 40g · or a one-time 35g marker"). The pawn advance also works inside a fire sale now.
- **Late rent.** Nights 5–6 rent 79/104 → **75/98** (H0). The sim says night 6 is mostly a broke-shop spiral, not the rent step: dying bots sell ~0.1 items on their last night and are 68g short on average; only 12% die within 15g like Soccie. So the cut is small, keeping H0 smart first run at 42% (target 35–45%).
- **Focus.** A second look is free: Appraise then Séance (or the reverse) on the same item costs 1⚡ total. The tool button says "FREE · 2nd look". Sim: +2 points at H0.
- **Card vs end screen.** The card said "Evicted on night 5" (nights paid) while the end screen said night 6. Both now use the night you died.
- **Weekly continue.** Continue on a weekly run opens the briefing with **▶ Continue (night N)** and **↺ Restart**; it flags a run from an older week.

### B) Share card
- Losses get an epitaph by cause: "Evicted over 5 measly gold", "Haunted by a cursed Music Box", "Owed the pawnbroker's pawnbroker", "Spent it all on the first ghost they met", "Collected by the Collector"…
- Up to two hooks: best flip (bought X → sold Y), what you paid the Collector, regulars befriended (❤️❤️+). Weekly runs show the week and seed.
- "Beat my score →" above the URL. The copied text also carries the epitaph.

### C) Teaching
- **Night recap** at the witching hour: tonight's best flip and one missed chance ("you sold the Relic 70g under Prof. Pemberton's request", or "a buyer walked out who'd have paid ~40g over cost").
- The dusk "reveal one buyer" idea: the brief already lists every buyer, so this folds into D.

### D) Buyer tells (v1)
- Still visible: buyer type, what Collectors/Nobles want, how they're dressed.
- Hidden: exact patience (shown as a mood: "tapping their foot" / "browsing calmly" / "in no hurry"), the Tourist's favourite kind until midnight (a ❤️ regular tells you in the brief), and what they'd pay.
- **🔎 Size them up** (1⚡, free with a ❤️ regular): exact patience, and "up to ~Xg" on every shelf item.

### Balance (sim)
| bot (Quill, sim) | H0 | H1 | H2 | H3 | H4 | H5 |
|---|---|---|---|---|---|---|
| smart, first run: v1.5 → **v1.6** | 37 → **42** | 26 → **29** | 18 → **20** | 9 → **10** | 5 → **7** | 2 → **3** |
| careless, first run | 10 → **11** | 5 → **5** | 3 → **3** | 2 → **2** | 1 → **1** | 0 → **0** |
| smart, full meta | 73 → **76** | 53 → **57** | 44 → **47** | 29 → **34** | 20 → **22** | 13 → **15** |
| careless, full meta | 26 → **27** | 14 → **16** | 10 → **11** | 6 → **6** | 4 → **4** | 2 → **2** |

(% wins; v1.6 is 1500 runs per cell with `node tools/sim_levels.js 1500`, v1.5 was 800.)

Death nights:

| setup (first run, 2000 runs) | win | died n1 | n2 | n3 | n4 | n5 | n6 | lost to Collector | n5+n6 share of losses |
|---|---|---|---|---|---|---|---|---|---|
| H0 smart, v1.5 | 40% | 0 | 0 | 1 | 9 | 16 | 21 | 13 | 61% |
| **H0 smart, v1.6** | **43%** | 0 | 0 | 0 | 6 | 13 | 24 | 14 | 64% |
| H0 careless, v1.5 | 12% | 2 | 9 | 20 | 22 | 17 | 11 | 6 | 32% |
| **H0 careless, v1.6** | **13%** | 2 | 9 | 20 | 22 | 16 | 11 | 7 | 31% |
| H1 smart, v1.5 | 25% | 0 | 0 | 2 | 15 | 20 | 21 | 15 | 56% |
| **H1 smart, v1.6** | **28%** | 0 | 0 | 1 | 8 | 20 | 27 | 16 | 65% |
| H1 careless, v1.5 | 5% | 3 | 13 | 26 | 25 | 17 | 9 | 4 | 27% |
| **H1 careless, v1.6** | **5%** | 3 | 13 | 26 | 25 | 16 | 9 | 4 | 27% |

(`node tools/sim_deaths.js 2000 0,1`; cells are % of all runs.)

### Tests
`tools/test_v16.js` (22 checks) and v11–v15 pass. `tools/playtest_v16.py` covers the request warning, Size up, dusk credit line, recap, empty-shelf fire sale + marker, night-6 card/end screen, weekly Continue/Restart and What's new: 0 errors at 1100px and 390px. `tools/playtest_v15.py` still passes on both.

## v1.5 — 2 December 2026

From Soccie's round-5 playtest of v1.4 at Haunting 1: two early deaths (Quill + Cramped Shop on night 3; Odile on night 4) and no Collector.

**Honest correction.** v1.4's "27% smart first-run win rate" was **Haunting 0** (Quill, no meta, no modifiers). The same bot won only **12% at H1** in v1.4, so Soccie's "~10%" was right. The H1 rent step was already +12% (22/35/52/72). The pain came from that stacking with stingier sellers, no guaranteed cheap seller, only 4 sellers and no safe outlet for bad buys.

### A) Haunting 1–2 balance
- **Rent −10%** (18/28/41/58/79/104/140). Haunting rent is now a table: +6% H1, +14% H2, +20% H3, +30% H4, +42% H5 (was +12% per level). H1 nights 1–4: 19/30/43/61 (was 22/35/52/72).
- **Someone always buys.** Every night includes a Fence or a new 🧺 **Junk Ghost** (an extra buyer) who takes anything, fakes and curses included, at ~45–60% of look-value.
- **🏦 Pawn advance.** In the brief or at the witching hour on nights 1–5, borrow up to 35% of your shelves' look-value. It's repaid +30% with the next dawn's rent, one at a time. It's shown in the HUD due, the brief, the midnight summary and the dawn report.
- **A 5th seller from night 4**, so the late-night Focus has somewhere to go. H1 keeps the night-4 Focus bonus; it's lost from H2.
- **Night 1 always has at least 2 sellers you can afford** (lowest price ≤ 60% of your gold).
- Sim, smart first run: **H0 37%, H1 26%, H2 18%**, then 9/5/2%. Full meta: 73/53/44/29/20/13%.

### B) Fixes
- **Desperate sellers at H1.** The code was right and the text was wrong: H1 removes only the *guaranteed* cheap Desperate seller, and random Desperate ghosts still visit. The setup, How to play and What's new now say so.
- **Run modifiers** are no longer pre-selected between runs. The start button now lists shopkeeper, Haunting and modifiers ("Ms. Quill · Haunting 1 · 📦 Cramped Shop").
- **Requests** pay 1.3–1.8× (Knuckles 1.3, Chad 1.4, Pemberton 1.6, Ash 1.8), still capped at max(2× paid, paid + 30g).
- **Fence and Junk Ghost cards** show their threshold: "takes up to ~70% of true worth · cursed −25%" / "takes anything at ~55% of its look-value".
- **Bestiary** rates from 2–4 samples now show as rough (~67%, rough, n=3); under 2 is "not enough data".
- **Estate sets are visible.**
  - The brief and witching hour list estate progress ("a drowned sailor 2/3 · one more!").
  - The buy screen flags a set-completing item with a pulsing "📜 completes X's set!" tag.
  - Completion gets a gold toast and a coin shower.
- **Dawn achievement toasts** are verified in the playtest: they appear about 0.25–0.9s after the dawn panel opens.

### C) Weekly Challenge
- A **briefing card** before it starts: shopkeeper, modifiers, starting gold, night-1 rent and the full rent schedule, week number, seed and your best.
- Night-1 affordability (above) covers the weekly too. On W49 night 1 (90g), the sellers' lowest prices were 111/64/60/44g in v1.4; in v1.5 they're 111/64/44/44g, so 2 are within reach (the Greedy seller's item is rescaled).

### D) Shareable result image
- **🖼️ Result card** on the end screen of any run: a canvas-drawn 1200×630 PNG with result, score, shopkeeper, Haunting, nights, modifiers, Collector savings, weekly week and the game URL. It has **Download PNG** and **Copy image** buttons; Copy falls back to a toast where the browser blocks image clipboard. "Copy text" remains.

### Not done
- **E) Buyer tells.** Not built. The evening brief already shows every buyer's type and wants before you shop, so a tell system first needs a design call on what to *hide*. See PLAYTEST.md.

## v1.4 — 2 December 2026

From Soccie's round-4 playtest of v1.3: one full win (Quill + Cramped Shop, score 510, profit 725g, 3 requests delivered). The verdict was "complete, polished", but the final two minutes lacked a climax and the economy was too generous.

### The Collector, rebuilt (fix 1 + feature A)
- **The Debt is a climax.** It's rent₇ × 1.15 plus 30% of your wealth (gold + real stock) above that. He claims 1.25× the Debt. His hidden floor is 86–94% of the Debt, adjusted by friends, foes and Reputation. In the sim the smart bot now pays about 265g at H0 (normal rent 155g); in v1.3 it paid 150g.
- **His floor *and* his asking price rise every round.** Once he names a price, it only goes up: v1.3's 182 → 149 → 134 slide is gone. The boss panel shows the trail (📈 443g → 465g ▲).
- **A special demand.** He names one item: a piece from a regular at ❤️❤️+ if you hold one, otherwise your finest takeable piece. It counts double on his table (at least 25% of the Debt).
- **A twist at half patience.** A ❤️ regular storms in and knocks 10% of the Debt off, or a 💀 regular whispers and adds 8%. Then he offers a **double-or-nothing coin**: heads, you pay half his floor; tails, he takes 120% of his claim (with a fire sale).
- **Savings pay.** Every gold under his claim adds to your score (coin wins count half), plus up to +15 Soul Ink. Haggler Supreme now means paying ≤ 70% of his claim.
- **Five Collectors**, one per Haunting level:
  - H0 Classic.
  - H1 Ascendant (creeps twice as fast).
  - H2 Demanding (no deal without his item).
  - H3 the Widow (gold and cursed items only, cursed ×2).
  - H4+ the Auditor (gold only, 3 patience).

### Economy (fix 2)
- Requests pay 1.1–1.8× (were 1.3–2.2×) and **never more than max(2× what you paid, paid + 30g)**. Delivery buttons show the exact payout. Deadlines and the ❤️ loss on failure are unchanged.
- Sellers open 10% higher, so paying the first ask costs more.
- Haunting 1+ removes the nightly Desperate seller; Haunting 2+ removes the night-4 Focus bonus.
- Sim, first run with no meta: smart 35% → 27%, careless 9% → 9% (8% Quill with the Antiques Fair). Request profit per run: 39g → 21g, and the worst single run fell from 445g to 236g.

### Fixes
3. Items a buyer won't take are struck through, greyed, outlined in dashed red, and stamped **WON'T BUY** (WON'T TAKE at the Collector).
4. Achievement pop-ups are queued to dawn, the end of the run or the perk screen. The dawn panel lists that night's unlocks.
5. The guaranteed cheap seller is now honestly a **Desperate** seller: cheap, not safe (normal fake and curse odds). "Bargain ask" is now "Low ask", with a tooltip saying it can still be fake or cursed.
6. **Curse preview.** With known cursed stock on the shelves, the shelf panel shows the possible midnight cost (e.g. 12–29g, item lost, or −1 Focus) and the Salt Jar or Odile options. The midnight report adds "A 15g Salt Jar would have saved 27g."

### New
- **🗓️ Weekly Challenge (feature B).** Each ISO week has a fixed seed, shopkeeper and two modifiers (this week, 2026-W49: Sister Odile + Forger's Fog + Cramped Shop). Your best score is kept locally, and Copy result includes the week, setup and Collector savings. No server.
- **Sister Odile cleanses (feature C)** one known curse a night, in the brief or at the witching hour. The item turns clean, gains 15% value, and the freed spirit tips 10g.
- **Estate sets (feature D).** Each run, all items come from four ghosts' estates. Holding three pieces from one estate at once gives +2 Reputation and +4 Ink (once per estate), and shelf cards show "📜 2/3 of Mrs. X's estate". It pays no gold, so the economy stays tight.
- 2 new achievements: Estate Sale and Weekly Regular (14 in total).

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
