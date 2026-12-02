# Midnight Pawn — design notes

## Concept
You run the only pawn shop in the afterlife. Ghosts bring you things to sell at dusk; other ghosts come to buy at midnight.
Every item might be a **fake** or **cursed**, every ghost is lying a little, and the rent is due at dawn — for seven nights.
It's a roguelite about **reading people and imperfect information**: haggling + deduction + push-your-luck, ~10 minutes per run.

Written for a dev who likes browser games with a lot of systems under a text-and-menus skin (text survival, career RPG, crime/economy sims):
it's a pure UI game, no art needed, everything is stats, choices and consequences.

## Core loop (one night)
1. **Brief** — see tonight's rent and the **buyer preview** (type + the category they want). Plan your shopping.
2. **Dusk (buy)** — 4–5 sellers bring one item each. Look at the item's *estimate range* and free *clues* (italic notes, which can lie), then
   spend limited ⚡ **Focus** on tools:
   - 🔍 **Appraise**: real/fake + true value
   - 🕯️ **Séance**: cursed or not
   - 👁️ **Read Them**: how low the seller will really go
   Then haggle. Offer ≥ their hidden *reserve* and it's a deal; close and they drop the ask; insulting and they lose patience and leave.
3. **Midnight (sell)** — buyers arrive. Pick an item from your shelf and name a price against a hidden maximum.
   Slightly over → counter-offer; way over → they walk. Buyer types change what you can sell:
   Collector (category, spots fakes), Tourist (can't spot fakes), Occultist (only cursed, pays a fortune), Fence (anything, low), Noble (Good/Mint real only, pays big).
4. **Witching hour** — unsold cursed items haunt you (steal gold, vanish, nightmares); fake sales can bring one-star reviews; a random event with a choice (burglar, tax clerk, estate crate, critic, a whispering shop deal).
5. **Dawn** — pay rent (auto fire-sale of stock at 40% if short). Fail = run over.
6. **Perk draft** — pick 1 of 3 perks (16 total) that bend the rules.

Win = pay the Collector's debt on night 7. Score = gold + half stock value + reputation + bonuses.

## Meta / replayability
- **Soul Ink** earned every run (even losing) → the **Back Room**: starting gold, +Focus, +Rep, a random starting perk, an "Antiques Fair" pack of 4 more perks, free night-1 rent.
- **4 shopkeepers** with trade-offs (Gus: rich but expensive rent; Odile: occult specialist; Dottie: patient haggler, less Focus).
- **Haunting levels** (ascension): each win unlocks +10% rent.
- **Daily Haunt**: seeded date run, no meta bonuses, best score tracked.
- Custom seeds: same seed = same ghosts and items (shareable).
- Everything saved in `localStorage` (run is also auto-saved after every action, so closing the tab is safe).

## Tech
Static files only: `index.html`, `css/style.css`, `js/{data,engine,audio,ui}.js`. No build step, relative paths, GitHub-Pages ready.
The engine (`js/engine.js`) is pure and DOM-free so it can be simulated headless (`node tools/sim.js`) for balance checks.
UI test drivers: `tools/playtest.py` (Playwright, plays full runs by clicking real buttons).

## v1.2 systems
- **Regulars** (`P.REGULARS`, `save.regulars`): standing −3..+3 plus a memory string, persisted across runs.
  - As sellers: reserve ×(1 − 0.06·standing) and patience ±1. At ≥2 they bring a guaranteed genuine item; at ≤−2 there's a 50% chance of a fake.
  - As buyers: pay ×(1 + 0.05·standing).
  - Standing goes up when you pay fair or sell them good stuff, and down when you insult them, get caught selling fakes, or sell them curses.
- **Ghost Bestiary** (`save.codex`): tells learned per seller type plus lifetime rates (fake %, curse %, how often the cold breath was real). Learned tells identify the seller type on sight. Ink rewards: +5 per type, +15 for the whole book.
- **The Collector** (night 7 replaces the last rent).
  - Hidden floor = rent × U(0.88, 0.98), shifted ∓3% per friend/foe and by reputation.
  - Claims 1.3× the rent and has 4 patience.
  - Takes items at his appraisal (real ×1.2, cursed ×1.5); a fake costs patience.
  - If patience runs out he takes the full claim. The soul option wins at half score.
  - Paying ≤85% of the rent gives +5 Ink.
- **Fire sale** is now a phase. You choose the items (40% of worth each) as long as your shelf can cover the shortfall. If it can't, everything goes and you lose.

## v1.3 systems
- **Counters:**
  - "So close" counters at reserve + 4%; "Getting warmer" counters at reserve + 10% (rounded down).
  - Each counter only replaces the ask if it's lower, so asks never go back up.
  - Both counters are the same for every seller type, with or without Read Them.
- **Regular effects** (`E.relFx`):
  - Sellers: ask ×(1 − 0.07·standing) and reserve ×(1 − 0.06·standing). Patience +1 from ❤️ and +2 at ❤️❤️❤️; −1 at 💀💀.
  - "Saved for you" items: 50% chance at ❤️❤️, 100% at ❤️❤️❤️.
  - Buyers pay ×(1 + 0.06·standing) and get +1 patience from ❤️.
- **Requests** (`P.QUESTS`): at most 2 open at once, posted on nights 1–5, each with a 2–3 night deadline.

| Regular | Asks for | Pays |
|---|---|---|
| Pemberton | genuine items of one category | 2× worth |
| Chad | any item of one category | 1.5× look-value |
| Knuckles | any item of one category, fakes and curses fine | 1.3× look-value |
| Ash | a known-cursed item | 2.2× look-value |

- **Upgrades** (`P.UPGRADES`): Lamp, Shelf and Bell are one-off; the Salt Jar is one use and can be rebought. Prices are +10% per Haunting level.
- **Lay-away:** a 20% deposit at the current ask. Collect it at midnight; it's forfeited at dawn.
- **Bargain seller:** each night one non-regular seller is honest or desperate, with a genuine clean item and a reserve of at most 55% of its real worth.
- **The Collector:**
  - Hidden floor = rent × U(0.80, 0.90) × friends/foes/reputation factor; it creeps up by about 4% of the rent each round.
  - He claims 1.3× the rent, never accepts a first offer, and refuses two pre-rolled owned categories.
  - The soul deal counts as a loss; the Soulless modifier removes it and makes him 10% greedier.
- **Modifiers** (`P.MODS`) and **achievements** (`P.ACH`, checked by `E.newAchievements`) feed Soul Ink and tie into Haunting unlocks.

## v1.4 systems
- **The Collector** (`E.beginBoss` / `bossOffer` / `bossCoin`):
  - D = 1.15·rent₇ + 0.3·max(0, wealth − 1.15·rent₇); claimed = 1.25·D (×1.1 Soulless); floor = D·U(0.86, 0.94)·friends/foes/Reputation factor.
  - Each round the floor rises by creep (4–8% of D, per variant). His counter = floor + 4/10/16% of D (warm/tepid/cold). After his first counter, the ask = min(claimed, max(ask + creep, counter)), so it never falls.
  - At patience ≤ max/2 comes a one-off twist: a friend gives −10% D or a foe +8% D, then the coin.
  - Savings (claimed − paid, halved for coin wins) are added to the score; Ink += 15·saved/claimed.
- **Variants** (`P.COLLECTORS[min(asc, 4)]`): classic, rising, demanding (`demandRequired`), widow (`cursedOnly`, cursed ×2), auditor (`goldOnly`, patience 3).
- **Requests** pay `min(round(basis·pay), max(2·paid, paid + 30))`, with pay of 1.5× worth / 1.3× / 1.1× / 1.8× look-value.
- **Sellers** open at ×`P.ASK_MULT` (1.1). The Desperate deal seller appears only at H0, with reserve ≤ 55% of base and normal fake and curse odds.
- **Estates:** `s.estates` (4 owners) feed `item.from`. `E.checkSets` gives +2 Reputation and +4 Ink once per estate when 3 of its pieces are held.
- **Weekly:** `E.isoWeek` + `E.weeklySpec`, an FNV hash of the week picking the character and 2 of fog/cramped/stingy/restless. The seed is `weekly-YYYY-Www`, with no meta, at H0.
- **Odile:** `E.cleanse` (once a night, a known curse only).

## v1.5 systems
- **Rent:** `P.RENT` = 18/28/41/58/79/104/140; ×`P.HAUNT_RENT[asc]` = 1/1.06/1.14/1.2/1.3/1.42/1.55.
- **Buyers:** if a night has no Fence, a Junk Ghost is *added* (pays base × 0.45–0.6, fakes ×0.85). Replacing a buyer instead cut the smart bot's win rate, because it removed a better payer.
- **Sellers:** +1 from night 4. On night 1, sellers are rescaled until at least 2 have reserve ≤ 60% of gold.
- **Pawn advance:** `E.loanLimit` = 35% of Σ look-mid; `E.takeLoan` adds `repay` = ceil(1.3·amt) to `E.dueFor(next night)`. Nights 1–5, one at a time.
- **Weekly briefing** builds a preview run from `E.weeklySpec` (pure, nothing saved). The result card is drawn on a `<canvas>` (1200×630) and exported with `toDataURL`/`toBlob`.

## What I'd improve next
- **Buyer tells** (asked for in v1.5, not built): hide part of the brief's buyer preview and reveal it through tells. Show reaction "tells" for buyers (eyebrow/sweat) to turn max-price guessing into a real read instead of numbers only.
- **More events with consequences across nights** (a rival pawn shop, a recurring ghost who remembers how you treated them).
- **A rival pawn shop** (v1.5): outbids you on sellers, poaches buyers, and can be sabotaged at midnight.
- A **night-4 mini-boss** (the Inspector) so the midgame has a spike too.
- Art pass: replace emoji with a small set of hand-drawn ghost portraits, and a proper music loop.
- Achievements / run modifiers ("No tools", "Everything cursed") for long-term goals.
- Accessibility: keyboard shortcuts for offering, colour-blind-safe tags.

## v1.6 systems
- **Rent** H0: 18/28/41/58/75/98, then the Collector.
- **Marker:** once per run, nights 1–5, `20 + 5·night` gold, −1 Rep, repay `ceil(1.3×)` with the next rent. Not while an advance is open. Works in a fire sale; `payRent` opens a fire sale when stock + advance + marker could cover the rent. `E.giveUp` ends one.
- **Free second look:** `toolCost` is 0 for Appraise after Séance and vice versa (same item).
- **Request guard:** `E.questFor(s, item)` returns the best open request. The UI warns when an offer or counter is below its pay. `nightStats.missed` records the biggest shortfall (or a buyer who walked away from ≥25g margin), and `nightStats.bestFlip` records the best sale.
- **Buyer tells:** patience shown as a mood unless sized up or a ❤️ regular. `E.sizeUp` costs 1⚡ (0 for a regular at ❤️+) and reveals pips and `sizeUpPrice` (max pay rounded to 5g). The Tourist's favourite kind is hidden in the brief unless a ❤️ regular.
- **Result:** `diedNight`, `epitaph` (soul > night 7 > a curse at the last midnight > short ≤10g > loan due > night ≤2 > default), `bestFlip`, `friends` (rel ≥2), `bossPaid`.

## v1.7 systems (variety, ready for relics and the campaign)
- **Batches** (`js/content/*.js`, `P.addBatch`): `items[cat]`, `adj`, `owners`, `sellers[type] = [name, avatar]`, `buyers[type] = names`, `regulars` (with `voice.up/down` and an optional `quest`), `events` (declarative), `coded` (the original engine-coded events). In Node, `data.js` requires the batches; in the browser they're `<script>` tags.
- **Districts** (`P.DISTRICTS`): `batch`, `sellerW`, `buyerW`, `catW`, `nobleFrom`, `regChance`, `wet`, `fakeMult`, `touristPay`, `unlock {ink, win}`. `E.batchW` gives 60% primary / 25% Old Town / the rest shared (Old Town district: 70/10/10/10). Regulars and requests only come from Old Town plus the district's batch.
- **Night omens** (`P.NIGHT_MODS`, `s.nmods[night]`): rolled at `newRun` for nights 2–6 (36% each, never repeated back to back). Read with `E.nmod(s, night)`, so the UI can tell you a night ahead.
- **Event effects** (`E.applyFx`): `gold`, `goldPct`, `rep`, `focusTomorrow`, `shelf`, `chance p [hit] [miss]`, `gainItem {cat, wet, real, cursed, appraised, maxBase, curseBoost}`, `loseItem cheap|best|random|fake`, `revealCurses`, `dryAll`, `mirrorItem`. Vars `{g}` scale with the night; `{gg}` = 2×g. A relic in v1.8 can be "an effect list on a trigger".
- **Event cooldown:** `s.evLast[id]`; an event can't come back within 3 nights.
- **Discovery:** `s.seen.{items, ghosts, events, omens}`, merged into `save.seen`; `E.contentTotals()` gives the denominators.
- **Run state:** `P.STATE_V = 2`, `E.serialize`, `E.deserialize`, `E.migrate` (v1 → v2). The campaign can store one of these per week/night.
- **Rehearsal:** `E.newPractice({asc})` builds night 7 with `E.PRACTICE` gold/items and calls `payRent` to reach the Collector. `s.practice` means no Ink, no stats, not persisted.
- **Round 7:**
  - `E.notePass` (passed flip ≥30g within ~125% of gold)
  - `E.upgradeFrom` (3; Salt Jar 1)
  - the first `sizeUp` each night is free
  - marker: `E.markerRepay` (15% from night 4), `E.markerParts` (two halves); `s.loan.parts` and `E.loanDue`
  - Gus `rentMult` 1.2

## v1.8 systems (Collector rebuilt, relics, legends, codex)
- **Collector state** (`s.boss`): `D`, `claimed`, `ask`, `min` (hidden floor), `min0`, `creep`, `offers`/`maxOffers`, `round`, `hist[{round, offer, ask, askAfter, floor, grade, extra}]`, `disc` (flat discount for the demanded item), `demandId`, `atFloor`, `coin`/`coinUsed`/`coinStakeId`, `twist`, `inspect`. Variants in `P.COLLECTORS` set `offers`, `creep`, `coinFrom` and `demandRequired`/`cursedOnly`/`goldOnly`.
- **One round** (`E.bossOffer`):
  - From round 2, an offer whose value (gold + his appraisal + `disc`) is at or above his ask is a deal. He takes exactly his ask (`bossDeal` gives change).
  - Otherwise he grades the offer against his floor: warm ≥1, tepid ≥.8, cold ≥.5, insult (costs 2 offers).
  - His floor rises by `creep`, or 2× while the demanded item is held back.
  - His ask moves toward your offer by k = .55 / .3 / .12 and never drops below his floor. Within ~1% of D it snaps to the floor (`atFloor`).
  - Round 2 brings `bossTwist`, round 3 `bossInspect`, and `coinCheck` runs at his floor once the round reaches `E.coinFrom`.
- **Walking away** (`E.bossWalk`, `E.bossWalkEstimate`): he takes `claimed`, gold first, then items at `E.bossFireValue` (40% of his appraisal).
- **Tuning hooks:** `E.BOSS_FLOOR_K`, `E.BOSS_CREEP_K`, `E.BOSS_DISC`, `E.WEALTH_K`.
- **Relics** (`js/content/relics.js`, `P.RELICS`, `P.RELIC_SLOTS`): ids in `s.relics` (max 3), checked with `E.hasRelic`. Hooks in `focusMax`, `startNight` (patience, Lantern peek), `maxPay`, midnight curses, `toolCost`, `sizeUp`, `loanRepay`/`markerRepay`/rent, `beginBoss` (Brooch), `coinFrom`/`bossCoin` (Horseshoe). `E.relicChoices` picks 3 unowned relics after the boss.
- **Legends** (`P.LEGENDS`): `s.legend = {id, night, stage}`; stage 0 → 1 (fragment 1 seller) → 2 (the regular brings fragment 2) → 3 (assembled), or −1 if the trail goes cold. `E.assemble(s, 'keep'|'relic')`, `E.LEGEND_VALUE(night) = 90 + 15n`.
- **Codex** (`E.codexPages(seen, relics)`, `E.codexPct`, `P.CODEX_REWARDS`): pages from `save.seen.{items, ghosts, regulars, events, omens, legends}` plus owned relics. Rewards are claimed once (`save.codexPages`) and grant Ink, `save.titles`/`save.title` and `save.startPerks` (passed to `newRun` as `startPerks`).
- **Save v3** (`P.STATE_V = 3`): `relics`, `relicsOwned`, `legend`, `len`, `campaign`, `peek`, `seen.regulars/legends`. Meta save: `relics`, `equipped`, `codexPages`, `titles`, `title`, `startPerks`, `relicPick`.
- **v2.0 "The Long Lease" hooks:**
  - `s.len` / `E.lastNight(s)`: a 5-night week 1 is `newRun({len: 5})`.
  - `s.campaign` (null for now) will hold week, lease clauses, carried debt and regulars.
  - Relics are already carried as ids, and the serialized state round-trips.
- **v1.8.1:**
  - `E.acceptFrom(s)` (H0: 4, else 2; override `E.ACCEPT_FROM`) and `E.inspectAt(s)` (H0: 2, else 3).
  - `hist[].pen {creep, demand, fake}`, `hist[].cost`, `hist[].gold/items/disc`; `B.coinHeads`/`B.coinFire`.
  - `E.sizeUp(s, buyerId)` sets `b.sized`/`b.exact` on any later buyer.
  - `c.lastChance`: a buyer's one counter at patience 1.
  - `legend.back1`/`back2`/`f2night`: each fragment returns once.
  - Ledger: `loanLimit` share +0.15, `markerAmt` ×1.5, rent ×1.02.
  - `save.starterTaken`.



## v2.0 systems (The Long Lease)
- `js/campaign.js` loads after engine.js (browser script tag; in Node, engine.js requires it). Constants: `P.CAMPAIGN` (weeks 5/6/6/7, bosses, rentK/rentAdd, floorK 1.4, bossK, goldCap 150, capShare 0.25, stockSale 0.6, endBonus), `P.CAMP_BOSSES`, `P.CLAUSES` (9), `P.LETTERS`.
- State: `s.campaign` = {week, seed, char, asc, clause, deposit, scores, cursedSales, soul, seal, poached, log, sold, districts, ending, total, …}. `s.len` = the week's nights; `E.lastNight(s)` replaces every hard-coded 7.
- Flow: `E.newCampaign(o)` → nights (`E.campNight` adds stolen goods and applies clauses) → boss (`E.weekBoss`: collector | inspector | rival | landlord | death) → `E.campFinish` (in `finish`) → `E.closeWeek` (stock sale, gold cap, deposit, offers) → `E.weekPick` ×3 → `E.nextWeek` (carries regs, upgrades, rep, relics, marker parts; gold floor).
- Inspector: `beginInspector`, `auditChoose(s, 'vouch'|'declare')`, `finishAudit`. Fines and rebates go into `dueFor`. The Seal makes `questPay` ×1.5.
- Rival: on night 6 of week 3, `setupRival` puts 3 lots (base ×1.35) on the night, plus 2 lot-hunter buyers. `rivalBid`/`rivalMin`/`rivalFold`/`rivalNext`/`rivalClose`. Poaching happens when you win < 2 lots; regulars at 3 ❤️ are safe.
- Finale: `beginFinale(s, kind)`: rent = base + k × (wealth − base), with k 0.4 for the Landlord and 0.75 for Death. 3 demands (`campDemands`): each one met gives credit rent×0.12, each one missed adds rent×0.07. Co-signers −4%. Death adds 20g/sin + 25% of rent for a soul. `finaleGive`/`finaleDeck`/`finalePay`.
- Death triggers when `campSins > 3` or a soul was sold (`E.campDeath`).
- Saves: `midnightpawn.lease.v1` (the live lease) and `midnightpawn.lease.week.v1` (the week-start snapshot, for "Retry week" at H0). Debug: `?boss=inspector|rival|landlord|death[&h=N]` → `E.newCampaignAt(kind)`, not saved.

## v2.1 systems (real finales)

- **Sins** (`E.campSins`): cursed sales this lease − atoned − 1 with the Rosary. 4+ (or a sold soul) means Death in week 4. Shown as a HUD chip; a known curse asks before it's sold.
- **Landlord** (`E.LORD`): bill = base + 0.75 × (wealth − base). Demands: met −15% (Old Deed 20%), unmet +5%. Haggle: 3 rounds; each raises the bill by a grievance (12–20%). Argue odds = clamp(0.3 + 0.05 × Rep, 0.15, 0.9); win −6%, lose +1.5× the raise. Co-signer cards from regulars at 2+ ❤️ (top 3): discount 10% (15% at 3 ❤️), block, extra round (arguing can't backfire). Then renew (+300) or buy at 1.2 × base rent (90% with an unplayed card, else 70%; refused: he keeps half).
- **Death** (`E.DEATH`): his five cards are 2,3,4,5,6; each sin raises one (+1) and is named after the curse sold; a sold soul is an 11. Your cards: regulars at 1+ ❤️ (top 4, 1 + 2 × hearts), relics (5; Obol 8, Rosary 7), candles 4 and 3, and the fare (3 + gold/120, max 8). He plays in a hidden order; ties to him; first to 3. Cut the deck once: a 1–10 draw (Obol: best of two).
- **Atonement** (week 4): bury a known curse, pay a priest 40 + 20 × sins (once a night), or buy the soul back (160g).
- **Relic choices** (`E.campRelicChoices`): none for beaten bosses; one for next week's boss, one for a later boss, one general. Lease-only relics are excluded from single runs and the Back Room.
- **Grimshaw:** stolen items carry a tell; Appraise and the Loupe reveal them. Owning up on a clean item costs max(5, 6% of its value). `E.auditProjection` drives the live bill.
- **Vex:** one lot is wanted (her limit ×1.15); winning it counts double against poaching. Paddle: ties to you.
- **Debug saves:** `E.newCampaignWeek(w)` builds week w by running `E.nextWeek` from a plausible carried state (`E.DEBUG_WEEK`); the UI saves it like a real lease.

## v2.2 systems (pre-share polish)
- **Landlord bill:** `E.lordBill = max(0.5·base, 0.85·means + 0.1·base)`, means = gold + Σ fire value (`E.LORD`). Mood: concede → ×0.5 next raise, +1 goodwill; lost argue → ×1.25. `E.lordEV` gives the expected cost of each answer (the UI highlights the lower). `deedOdds = min(.95, (.85 with an unplayed co-signer, else .65) + .05·goodwill)`; the deposit pays first (`E.deedPay`).
- **Sins:** `E.SIN_FREE = ['occultist']`; `E.sinTo(s, it, to)` decides, `E.addSin` counts and logs (`sinLog`, `sinFresh` → toast). Paths: finishSell, deliverQuest, fireOne, the boss fire sale, bossDeal, finaleTalk (except the 'cursed' demand) and finalePay's fire sale. The UI's `sinGuard` confirms every known case.
- **Grimshaw:** `E.auditWaste` = clamp(30% of mid, 40, 50) (0 with the Loupe); `E.auditStamps = clean + candour`, Seal at `E.SEAL_N = 3`.
- **Vex:** wanted lot index 1–2, herMax ×1.2, `E.RIVAL_WANTED = 0.5` bonus, `L.read` range; Read costs 2 on that lot.
- **Death:** `DEATH.base [2,3,4,5,7]`, the last is the Reaper (not raised by sins).
- **Saves:** `NS = DEV ? 'midnightpawn.dev.' : 'midnightpawn.'`; DEV when `?dev`, `?lease` or `?boss` is present. In DEV, the meta save starts as a copy of the real one.
- **Onboarding:** `TIPS` + `tip(id)` (one per render), persisted in `save.tips`.
- **Weekly lease:** seed `weekly-lease-<ISO week>`; `save.weeklyLease[week][ending]` keeps the best total.
