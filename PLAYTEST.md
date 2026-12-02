# Playtest report

Method: (1) a headless **balance simulator** on the pure engine (`node tools/sim.js`, 300–400 seeded runs per row, 4 bot skill levels),
(2) a **Playwright/Chrome UI bot** (`tools/playtest.py`) that plays full runs by clicking the real buttons on desktop (1100×800) and a phone viewport (390×844), including Back-Room purchases, all 4 shopkeepers, higher haunting levels, reload-and-resume, and console/page-error capture.
About 25 full runs played through the UI, plus several thousand simulated. **No JS errors/exceptions in the final build.**

Bots: *careless* (buys everything at ~ask, no tools) · *ladder* (buys everything at 45→75% of ask) · *smart* (buys what tonight's buyers want, uses tools, haggles) · *oracle* (knows hidden values – an upper bound for the skill ceiling).

## Findings → fixes

| # | Finding | Fix |
|---|---------|-----|
| 1 | **Economy far too harsh**: first build had win rates of 0–3% even for the oracle bot; sellers' reserves ≈ item value left no margin. | Lowered seller reserves (≈0.35–0.78× ask), raised buyer multipliers, softened rent curve (20→165), start gold 120. Now Quill/asc0: careless **8%**, ladder 5%, smart **27%**, oracle 37%. Tuned so mindless buying doesn't win but good play can. |
| 2 | **Gus (200g) snowballed** (smart bot 47%) while **Odile (70g) starved** (5%). | Gus 170g and rent +25%; Odile 90g and Occultists pay +40%. Smart bot: Gus ~37%, Odile ~15% (bot can't exploit her occult niche, humans can). |
| 3 | **Mobile: whole page overflowed sideways** (the horizontal shelf strip made the grid column its min-content width, buttons unreachable – Playwright could not click). | `minmax(0,1fr)` grid, `min-width:0`, `overflow-x:hidden`. |
| 4 | Panels **re-played their fade-in on every click** (flicker). | Animation now only fires when the phase/screen changes. |
| 5 | On phones the shelf was below the fold while selling, so you had to scroll past the buyer to pick an item. | Shelf moved above the buyer card in the sell phase on narrow screens. |
| 6 | Event/rent cards: big emoji wrapped *above* the text; shelf item name collided with ✅/👻 markers. | Non-wrapping rows; padding on item names. |
| 7 | **Meta progression trivialised the game**: with every Back-Room upgrade the bot won 6 of 8 runs including haunting level 1. | Haunting levels now: rent +12%/level, sellers +5% stingier/level, −1 Focus from level 3. Full-meta smart bot: asc0 71% → asc1 55% → asc2 35% → asc3 21% → asc4 10% → asc5 5%. A real difficulty ladder. |
| 8 | Perk-pick screen showed "Rent 0g due" (night-1 rent waived / already paid). | HUD shows tomorrow's rent while choosing a perk. |
| 9 | Dead `acceptCounter` stub in the engine. | Removed. |
| 10 | Resume check: closing the tab mid-negotiation. | Verified: reload → *Continue* restores gold, shelf, seller index and seed exactly. |

## Balance notes (what the numbers say)
- A typical winning run: ~14 items bought, ~11 sold, 500–900g trade profit. Losing runs usually die on nights 3–5 when rent (45–90g) outgrows a thin shelf.
- Buying only what tonight's buyers want (the brief preview) is the single biggest edge: smart vs careless ≈ ×3 win rate.
- Appraise is worth its Focus when the ask is high; Séance matters mostly when an Occultist is queued (cursed = bonus) or to avoid a haunted till.
- Fakes: profitable only via Tourists (pay ~75% of the "looks" value) — and 35% of those leave a one-star review (−1 Reputation).
- Cursed items sold to normal buyers can haunt back (−1 Rep, 40%); Occultist/Fence outlets are safe.

## Remaining weak spots
- Not yet played by a human with feel for it: the bots always click the right buttons, so *clarity* and *fun* of the haggling still need Soccie / Ian eyes.
- Selling is guesswork around a hidden max with only "dressed shabby/smart/lavish" and the estimate range as signals – could use richer buyer tells.
- Perk balance not individually tuned (bots pick perks randomly): Extra Stool / Strong Tea / Ledger are likely strongest; Shop Banner and Polishing Cloth weakest.
- Late haunting levels (4–6) only tested by sim, not by UI.
- Emoji art varies by OS font; audio is simple synth blips and untested by ear.
- After ~5 runs, event text starts to repeat (6 events only).


## v2.2 (Soccie round 11: pre-share polish)

**Campaign sim** (`STRATS=smart node tools/sim_campaign.js 3000 0`; win = renewed, deed or beat Death):

| bot | H | campaign win | survived wk1 / wk2 / wk3 / wk4 | boss loss: Collector / Grimshaw / Vex / Landlord / Death | non-boss deaths wk1/2/3/4 | endings lease / deed / bargain / taken / evicted / fell | Death share of finales | avg score (winners) |
|---|---|---|---|---|---|---|---|---|
| smart | H0 | 30% | 66% / 55% / 48% / 30% | 23% / 9% / 6% / 26% / 41% | 15% / 6% / 3% / 7% | 26% / 1% / 3% / 2% / 9% / 59% | 11% | 2536 |

Target bands: Landlord loss 25–30% (26%), Death 35–45% (41%), lease win 25–35% (30%). At Haunting 1 the smart bot wins 12%; the careless bot never wins.

**Week-4 Landlord: gold and stock versus the bill** (`node tools/sim_w4.js 1000 0`, all smart-bot leases that reach him):

Landlord reached in 393 of 1000 smart-bot leases (H0); paid: 72%

| | average | p10 | p25 | median | p75 | p90 |
|---|---|---|---|---|---|---|
| gold at the boss | 620 | 146 | 326 | 602 | 862 | 1073 |
| stock, full worth | 99 | 0 | 0 | 55 | 150 | 290 |
| stock, fire-sale value | 40 | 0 | 0 | 22 | 60 | 116 |
| gold + fire value (what you can pay) | 660 | 171 | 350 | 634 | 914 | 1127 |
| base rent | 209 | 196 | 196 | 213 | 215 | 235 |
| opening bill | 584 | 165 | 320 | 560 | 800 | 980 |
| bill after demands | 591 | 180 | 335 | 565 | 785 | 1020 |
| final bill | 528 | 170 | 305 | 495 | 695 | 885 |

| opening bill ÷ what you can pay | leases | paid |
|---|---|---|
| 0.8–0.9 | 282 | 84% |
| 0.9–1 | 81 | 48% |
| 1–1.1 | 9 | 33% |
| 1.1–1.3 | 4 | 25% |
| 1.3–∞ | 17 | 0% |

| what you can pay (gold + fire value) | leases | paid |
|---|---|---|
| poorest quarter (4–350g) | 98 | 36% |
| second (350–634g) | 98 | 71% |
| third (634–914g) | 98 | 91% |
| richest quarter (914–2007g) | 99 | 88% |

answers: {"argue":848,"concede":358}

From the `?lease=w4` debug state (`FROM_W4=1 node tools/sim_w4.js 1000 0`): Landlord reached 935/1000, paid 87%; endings deed 640, lease 160, evicted 117, fell 48, bargain 29, taken 6. At the boss: median gold 640 (full leases: 602), so the jump is representative; it is a little kinder than an average lease because it carries no debts.

**Median week-start states** (`node tools/sim_w4start.js 1000`): week 2: 168g, Rep 6, deposit 5, 0 sins; week 3: 193g, Rep 7, deposit 167, 1 sin; week 4: 216g, Rep 9, deposit 394, 1 sin, 3 relics, 2 upgrades. These are now `E.DEBUG_WEEK`.

**Playwright** (`tools/playtest_v22.py`, desktop and 390px): a full honest week 4 from `?lease=w4` played through the UI with the smart bot's decisions (tools, offers, demands, co-signers, the highlighted answer), with no gold top-ups, to the Landlord, then Buy the shop → the deed ending. Also checked: the sin paths (ordinary buyer confirm + count, Occultist no confirm + no sin, fire-sale confirm + count), the curse tag, the onboarding tip and its persistence, the lease card, the endings gallery and the weekly lease, and that seven debug links leave the real save byte-identical. No errors, no overflow.

## v1.1 (Soccie + follow-up)

Soccie played 3 full human runs: core loop fun, difficulty fair, would replay. This patch is those 16 notes plus a little juice.

Re-tested with `tools/test_v11.js` (200 seeded Read Them deals at exact reserve; tourist prefers vs collector wants-only) and `tools/playtest_v11.py` on desktop 1100×800 and a 390×844 phone viewport. No page/console errors, no horizontal overflow on mobile (`scrollWidth === 390`). "Got it" closes How to play with a real click. Balance simulator (400 runs): first-run smart Quill ~21% win, oracle ~33%; full-meta smart 57% at haunting 0 down to 7% at 5; oracle full-meta still 84% at 0. In the same band as v1.0 — a little variance, no retune.

## v1.2 (Soccie round 2)

**How tested.** `tools/test_v12.js` (engine) and `tools/playtest_v12.py`, which plays 3 full runs in headless Chrome on desktop (1100×820) and again at 390×985 (touch, DPR 2). It covers buying, selling, regulars, the bestiary, a forced fire sale, Shop Whispers and the Collector.

- **Engine tests:**
  - Seller counters stay within about 10% above the real reserve and never rise.
  - An offer at 80% of reserve grades "Getting warmer" for every seller (184/184).
  - The fence has 2 patience pips.
  - Shop Whispers marks the cursed item.
  - Fire sale lets you choose items and settles the rent.
  - Lowballed regulars sour and remember it across 40 runs.
  - Read Them fills in the bestiary.
  - The Collector accepts his hidden minimum, is caught out by fakes, takes the full claim when he walks off, and the soul ending works.
- **UI runs:** 2 of the 3 bot runs beat the Collector (by negotiating). The first run lost on night 5 after the forced fire sale. No console errors.
  - At 390px there is no horizontal overflow, the bottom bar never covers the shelves when scrolled to the end, and badges never overlap item names.
  - The Continue label reads "Continue: Ms. Quill, Night 1".
- **Found and fixed while testing:**
  - The whisper glow was missing on the display-only shelf.
  - The boss shelf leaked whether an *unappraised* item was fake (it showed "he'll spot a fake" and counted 0g). It now shows a "~Xg?" estimate.
  - Neutral regulars showed a stray "Regular ·" badge.
  - The first counter formula could still sit 48% above reserve when the opening ask was very greedy. It is now capped at about 10%.
- **Simulator** (`node tools/sim.js 400`, `… meta`):

| bot | v1.1 | v1.2 |
|---|---|---|
| smart Quill, H0 | 21% | 23% |
| oracle Quill, H0 | 34% | 33% |
| careless Quill, H0 | 5% | 5% |
| full meta smart, H0→H5 | 57/44/30/22/13/7 | 65/51/37/26/14/11 |

  The boss itself is roughly neutral. Raising his hidden floor from 0.80–0.92 to 0.88–0.98 of the rent barely moved the numbers. The extra wins come from the fairer counters and the Fence fix. Haunting still scales steeply.
- **Screenshots:** `/workspace/grok-game-shots/v12-*.png` (desktop) and `v12-m-*.png` (390px): boss, boss-result, firesale, codex, buy-regular, buy-knowntell, sell-shelf, whisper-marked, title-continue, end-win.
- **Not done:** a leaderboard (needs a backend; skipped as agreed). The sim bots ignore regulars, so they don't measure the cross-run friendship bonus. In practice a fully befriended roster makes the game a bit easier for veterans, which is intended, and Haunting offsets it.

## v1.3 (Soccie round 3)

**How tested.** I ran `node tools/test_v13.js`, plus the v1.2 and v1.1 engine tests, which still pass. `tools/playtest_v13.py` plays 3 full runs in headless Chrome at desktop size (1100×820) and again at 390×985 (touch, DPR 2):
- **Run 0** forces Shop Whispers, a fire sale and a lay-away, and uses the free Bestiary peek.
- **Run 1** uses the Forger's Fog modifier.
- **Run 2** sells its soul to the Collector.

**Previously unchecked items, now verified on both viewports:**
- **Whisper mark:** the cursed item gets a purple glow and a "👻 cursed (whispers)" tag on the shelf.
- **Fire-sale pick:** the player dumped their *cheapest* item and kept the most valuable one.
- **Mobile badges:** badges never overlap item names; the bottom bar never covers the shelves (checked scrolled to the end); no horizontal overflow on any screenshot.

**Results:**
- Runs 0 and 1 beat the Collector. Each time he countered the first offer and the bot accepted his counter in round 2.
- Run 2 sold its soul: the run counted as a loss and Soulless unlocked.
- Requests were delivered, the hold was collected, and the Focus Lamp was bought.
- 9 achievements fired.
- No console errors.

**Engine checks (`test_v13.js`):**
- Worst counter over 2,558 counters is 10.0% above the real reserve (reserves of 20g or more), across all seller types, without Read Them.
- ❤️❤️❤️ regulars always bring a genuine, clean item with +2 patience.
- The peek works once per run.
- Collector:
  - The first offer is always countered, items-only included.
  - Kinds he owns are refused at no patience cost.
  - His minimum creeps up each round, and accepting with items plus gold works.
  - Selling your soul is a loss; Soulless blocks the soul deal.
- Estate crate averages by night are 30/40/50/60/70/80g.
- `sellBlock` greys out known-clean items for the Occultist.
- Critic choices show their Reputation consequences.
- Holds can be collected, and are forfeited at dawn.
- There's a bargain seller on 200/200 nights.
- Requests:
  - They post on 67% of night 1s.
  - Delivery pays 2× worth, +1 ❤️ and +2 Ink.
  - A fake is caught, and a missed deadline fails.
- Upgrades behave as described, and the salt jar contains a curse.
- Cramped gives 4 shelves, and Fog makes ~1.5× the fakes.
- Achievement checks pass.

**Simulator** (`node tools/sim.js 800/1000`, `… meta`). The v1.2 numbers come from its own code at commit 64d0715:

| bot | v1.2 | v1.3 |
|---|---|---|
| **smart, first run (no meta), Quill H0** | **25%** | **35%** |
| careless, first run, Quill H0 | 6% | 9% |
| oracle, first run, Quill H0 | 35% | 42% |
| smart Quill H0 (Antiques Fair) | 24% | 30% |
| smart Gus / Odile / Dottie H0 | 32 / 14 / 26% | 46 / 16 / 36% |
| ladder (lowball-only) Quill H0 | 3% | 3% |
| full meta smart H0→H5 | 65/51/37/26/14/11 | 67/58/52/38/26/17 |

**Balance notes:**
- Soccie suggested ~25%/night rent. On its own it made careless play viable: careless won 25% with soft rent, because the tighter counters (fix 1) also help sloppy offers. So the curve only softened late (165 → 155 on night 7). The extra wins come from things that reward skill instead: +1 Focus from night 4, one honest bargain seller per night, and requests you can plan purchases around.
- The v1.3 smart bot does plan for requests and buys the Focus Lamp or Shop Bell when it has a cushion. It doesn't use holds or peeks.
- An early bot that bought upgrades on night 2 regardless of cash went *down* to 19%. Upgrades are now cheaper (Lamp 45, Shelf 30, Bell 40, Salt Jar 15), but buying them too early is still a real trap for players.

**Found and fixed while testing:**
- The Collector could soft-lock a run when you had no gold and nothing he'd take; there's now a "let him take what he wants" button.
- Counter margins rounded up to 11.5% on some reserves; they now round down.
- The v1.2 tests were updated for the intended rule changes (first boss offer countered, soul = loss).

**Screenshots:** `/workspace/grok-game-shots/v13-*.png` (desktop) and `v13-m-*.png` (390px), 31 each: boss, boss-round2, brief-quest, brief-n6-foreshadow, dusk-n7-shadow, buy-regular, peek-before/after, hold-offer, hold-card, upgrades, sell-unwanted, whisper-marked, firesale, end-soul, setup-mods, setup-soulless, achievements, codex, events…

**Not done:** item sets and the rival shop (planned for v1.4); a leaderboard (needs a backend).

## v1.4 (Soccie round 4)

**How I tested.**
- `node tools/test_v14.js` (34 checks), plus the v1.3, v1.2 and v1.1 engine tests. Two v1.3 checks were updated for intended changes: the cheap seller may now be fake or cursed, and request pay is capped.
- `tools/playtest_v14.py` plays 3 full runs in headless Chrome, at 1100×820 and again at 390×985 (touch, DPR 2). The v1.3 and v1.1 UI playtests also still pass. 0 errors in all of them.
  - **Run 0** (Quill, H0). The save is pre-seeded with regulars at ❤️❤️/❤️❤️❤️. It checks:
    - the heart-tier text ("asks 21% less · +2 patience · always saves you a genuine piece") and "I saved this one for you"
    - the Requests panel (forced on night 1) with its "at most double what you paid" line
    - the forced whisper mark, a fire-sale pick (cheapest dumped, priciest kept) and a hold deposit (collected at midnight)
    - the free Bestiary peek and the curse-risk line
    - the WON'T BUY stamp (the faded slot body is at opacity ≤ 0.6)
    - that no 🏆 toast appears during any buy or sell turn
  - **Run 1** is the Weekly Challenge from the title button (2026-W49: Odile + Fog + Cramped). Odile cleanses a curse (+10g), and the weekly best is stored.
  - **Run 2** is Haunting 2, the Demanding Collector. He demanded the Hollow Cornet Mystic Mabel had saved. Refused categories were stamped WON'T TAKE, and his ask trail went 443 → 465g. At half patience Widow Marrow vouched (−45g), and the bot flipped the coin and won.
  - Runs 1–2 get a test-only +120g top-up in the brief so the bot reliably reaches night 7. It's noted in the output.

**Engine checks (`test_v14.js`):**
- **The Debt.** It's above rent (H0: 234 Debt / 293 claimed vs 155 rent). It scales with wealth (234 → 399), and his floor is above rent.
- **Rising prices.** Across 800 rounds, his ask and floor never fall after his first counter.
- **Haggling rules.** Round 1 at his floor is refused; round 2 at the risen floor is a deal, and the savings are scored.
- **The demand.** It picks the trusted regular's piece and values it at ≥ 25% of the Debt.
- **Variants.**
  - The five Collectors map to Haunting levels.
  - Demanding blocks a deal without his item.
  - The Widow refuses clean items; the Auditor refuses items and has 3 patience.
  - Ascendant creeps faster.
- **Twist and coin.** The twist and coin appear at half patience, and the coin is about 50/50.
- **Requests.** The payout cap works.
- **Haunting removals.** The Desperate seller appears only at H0, and the night-4 Focus bonus is gone at H2.
- **Curses.** The curse-risk numbers are right, and the midnight report names the Salt Jar saving.
- **Odile's cleanse.** It works once a night, Odile only.
- **Estate sets.** They pay once.
- **Weekly.** ISO week keys are right (2026-12-02 = 2026-W49; 2027-01-01 = 2026-W53). The spec is deterministic, runs are identical for everyone, and the weeks vary.

**Simulator** (`node tools/sim.js 1500`, `… 400 '' '' meta`). The v1.3 numbers come from its own code at commit 1047115:

| bot | v1.3 | v1.4 |
|---|---|---|
| **smart, first run (no meta), Quill H0** | **35%** | **27%** |
| **careless, first run, Quill H0** | **9%** | **9%** |
| oracle, first run, Quill H0 | 42% | 32% |
| smart Quill H0 (Antiques Fair) | 30% | 24% |
| careless Quill H0 (Antiques Fair) | – | 8% |
| smart Gus / Odile / Dottie H0 | 46 / 16 / 36% | 34 / 13 / 27% |
| ladder (lowball-only) Quill H0 | 3% | 1% |
| full meta smart H0→H5 | 67/58/52/38/26/17 | 59/37/30/12/6/3 |
| smart: paid to the Collector (avg) vs claimed | 150g / 191g | 265g / 306g |
| smart: request profit per run (avg / worst run) | 39g / 445g | 21g / 236g |

**Balance notes.**
- **What I tuned.** The rent curve is unchanged. The levers were the request cap, sellers opening 10% higher (careless players pay the first ask; smart players haggle it down), and the new Collector.
- **Bigger rent cuts didn't separate the bots.** With tighter rent alone, careless stayed at 11–12% while smart fell to the high 20s.
- **The wealth share of the Debt barely changes win rates.** Players who reach night 7 can usually pay; it changes *how much* they pay, which is the point.
- **Odile is still the weakest pick (13%),** though the cleanse narrowed her gap to Quill (13 vs 24%; v1.3: 16 vs 30%).
- **The sim's smart bot never flips the coin.** It's a gamble for players: EV is about 0.78× the claim against ~0.87× for a good haggle, but tails can end the run.
- **Higher Haunting is now much harder** (full-meta H3 12%, H5 3%). Each level stacks a new Collector rule on top of the rent/stinginess ramp. If that's too steep, the first knob is the Collector's creep at H1–H2.

**Found and fixed while testing:**
- Achievement toasts queued at dawn could still be on screen when a fast player reached the next haggle. They're now skipped or cleared once a haggle is on screen.
- The twist line was duplicated in the Collector's speech bubble; it now lives only in its own "Twist!" card.
- The WON'T BUY stamp covered item names in the two-column mobile shelf; it's now a centred rubber-stamp over the faded card.

## v1.5 (Soccie round 5, Haunting 1)

**First, a correction.** The v1.4 report's headline "smart first run 27%" was **Haunting 0**: Quill, no meta, no modifiers, from `node tools/sim.js`'s FIRST RUN row. I hadn't reported per-level first-run numbers. Rerun on v1.4 (`tools/sim_levels.js`, new in v1.5, 800 runs per cell):

| v1.4 (d22119d) | H0 | H1 | H2 | H3 | H4 | H5 |
|---|---|---|---|---|---|---|
| Quill first run smart | 27% | **12%** | 6% | 2% | 2% | 0% |
| Quill first run careless | 10% | 3% | 1% | 0% | 0% | 0% |
| Quill full meta smart | 61% | 37% | 25% | 13% | 6% | 3% |
| Quill full meta careless | 22% | 9% | 6% | 2% | 1% | 0% |

Soccie's "H1 feels like ~10%" matches: the bot won 12% at H1. Her exact setups on v1.4 were Quill H1 + Cramped 12% and Odile H1 5% (smart, first run).

**v1.5 per level** (`node tools/sim_levels.js 1500`; cells show win% and average nights survived):

| bot | H0 | H1 | H2 | H3 | H4 | H5 |
|---|---|---|---|---|---|---|
| quill first run smart | 37% (5.5n) | 26% (5.1n) | 18% (4.8n) | 9% (4.4n) | 5% (4.1n) | 2% (3.7n) |
| quill first run careless | 10% (3.6n) | 5% (3.0n) | 3% (2.8n) | 2% (2.7n) | 1% (2.6n) | 0% (2.3n) |
| quill full meta smart | 73% (6.5n) | 53% (6.1n) | 44% (5.9n) | 29% (5.7n) | 20% (5.4n) | 13% (5.1n) |
| quill full meta careless | 26% (4.7n) | 14% (4.2n) | 10% (4.0n) | 6% (3.8n) | 4% (3.6n) | 2% (3.4n) |

| Soccie's setups (smart / careless, first run, 1500 runs) | v1.4 | v1.5 |
|---|---|---|
| Quill, H1, Cramped Shop | 12% / 2% | 26% / 5% |
| Odile, H1 | 5% / 2% | 13% / 5% |

`node tools/sim.js 1500` FIRST RUN rows (different seeds from the per-level table): careless 13%, smart 39%, oracle 57%. Without the pawn advance (`NOLOAN=1`) smart is 37%.

**How the targets were hit:**
- **Ablation on v1.5 changes, before the rent cut** (smart first run, H0): with everything 25%; no 5th seller 24%; no Junk Ghost 31% (the replacing version lost a better payer); no night-1 affordability 25%; no advance 23%. Making the Junk Ghost an *extra* buyer took it to 29%.
- **Rent and ask sweep:** ask ×1.1 with rent ×0.9 gave H0 38% / careless 9–13%. Ask ×1.05 pushed careless to 14–17%, so the ask multiplier stays at 1.1.
- **Haunting curve:** +6/+14/+24/+36/+50% gave H3 8%; flattening H3+ to +20/+30/+42% gives 9/5/2%. The steep part beyond H2 is the Collector variants and the −1 Focus at H3, not rent.
- **Careless at H0 is 10–13%**, depending on the seed set: slightly above v1.4's <10% target. The rent cut helps everyone.

**How I tested:**
- `tools/test_v15.js` has 17 checks:
  - the rent tables
  - a Fence or Junk Ghost on 2700/2700 nights
  - 5 sellers from night 4
  - ≥2 affordable night-1 sellers over 1,600 runs × 4 shopkeepers, plus W49 specifically
  - the pawn advance: limit, repay +30%, one at a time, repaid with the next rent only, none after night 5
  - requests at 1.3–1.8×
- The v1.1–v1.4 engine tests still pass.
- `tools/playtest_v15.py` ran at 1100×820 and at 390×985 with 0 errors. The v1.3 UI playtest also still passes.
  - **Run 0 is Soccie's setup** (Quill, H1, Cramped Shop). It checks:
    - the start button lists "Haunting 1 · Cramped Shop", and the H1 text explains the *guaranteed* seller
    - Fence/Junk pay lines in the brief ("takes up to ~85% of true worth · cursed −25%")
    - a forced rent shortfall at midnight, then a pawn advance (+14g, repay 19g on night 4)
    - an estate set: two pieces seeded, then the third bought, which triggers the pulsing tag, the toast and the coin shower
    - the dawn achievement toast appears ("🏆 Friend of the Dead")
    - the Bestiary shows "rough" rates at n=3
    - the result card renders and Download saves `midnight-pawn-run-185.png`
  - **Run 1:** the weekly briefing shows all fields; W49 night 1 has 2 affordable sellers.
  - **Run 2** is the H2 Demanding Collector regression.
  - Before each run, the setup screen is checked for no carried-over modifier.
- **Found and fixed during testing:** the "can't pay" panel didn't say the total included the pawn-advance repayment.

## v1.6 (Soccie round 6, H0)

Soccie lost on night 6 by 5g (99g vs 104g). Rent paid 18/28/41/58/79, profits +54/+64/+77/+13/+29. Her play was partly scripted, so her balance read gets less weight than the sim.

**Night-of-death breakdown.** Night 6 kills more smart runs than any other night, but it isn't a rent cliff. In a 2000-run H0 smart sample, the runs that died on night 6 sold ~0.1 items that night, were 68g short on average, and only 12% were within 15g. They ran out of cash on nights 4–5, couldn't restock, and had nothing to sell. Cutting nights 5–6 rent to 74/96 only moved night-6 deaths from 25% to 23%. So the rent cut is small (75/98), and the bigger help is the marker (credit when the shelf is bare), the request warning and the recap (fewer cheap sales).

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

Per Haunting level, v1.5 → v1.6:

| bot (Quill, sim) | H0 | H1 | H2 | H3 | H4 | H5 |
|---|---|---|---|---|---|---|
| smart, first run: v1.5 → **v1.6** | 37 → **42** | 26 → **29** | 18 → **20** | 9 → **10** | 5 → **7** | 2 → **3** |
| careless, first run | 10 → **11** | 5 → **5** | 3 → **3** | 2 → **2** | 1 → **1** | 0 → **0** |
| smart, full meta | 73 → **76** | 53 → **57** | 44 → **47** | 29 → **34** | 20 → **22** | 13 → **15** |
| careless, full meta | 26 → **27** | 14 → **16** | 10 → **11** | 6 → **6** | 4 → **4** | 2 → **2** |

(% wins; v1.6 is 1500 runs per cell with `node tools/sim_levels.js 1500`, v1.5 was 800.)

Ablations at H0 smart (2000 runs): without advance + marker 40% (deaths shift earlier: n4 11%, n5 17%), without the free second look 40%.

Screens: `docs-shots/v16-request-warning.png`, `v16-card.png`, `v16-recap.png`, `v16-m-sizeup.png`, `v16-m-fire-marker.png`.

## v1.7 (variety + Soccie round 7)

**Variety.** Content went from 36 items / 43 named ghosts / 6 events to 110 / 131 / 25, plus 8 night omens and 4 districts. Before tuning, two districts fell below the band: Docks 32% and Carnival 33% (H0 smart first run). Ablations found two causes:
- **Waterlogged items looked as valuable as dry ones**, so buyers (and the bot) overvalued them. They now look 15% cheaper, matching their sale price.
- **The new batches' events were stingier than Old Town's**, whose lucky purse carries a lot. Gaslight Row and the Docks each got one kindly automatic event.

After that: 41–42% everywhere.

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

**Round 7.** Soccie (Gus, H0) lost on night 6 by 116g; 59g of that was the marker repayment. That's her third round in a row without reaching the Collector, hence the **rehearsal mode** (`?boss=1`). Her other notes:
- Missed chances now cover passed flips.
- The marker is cheaper late and split in two.
- Upgrades wait until night 3.
- The first Size up each night is free.
- Events don't repeat within 3 nights.
- The hold deposit is offered whenever you're short.

Gus's rent is +20% rather than +15% because the sim already rates him the easiest shopkeeper; the card now says to spend his extra 50g on stock.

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

**Watch:** H1 smart first run dipped to 24% (v1.6: 29%). Upgrades are locked on nights 1–2, and omens add variance. It's still inside the v1.5–v1.6 range (25–29%) give or take noise, but Soccie's H1 runs should confirm.

Screens: `docs-shots/v17-district-select.png`, `v17-omen-bloodmoon.png`, `v17-m-omen-brief.png`, `v17-rehearsal.png`, `v17-recap-pass.png`.

## v1.8 (Soccie round 8: the Collector, relics, legends, codex)

**Why the old fight was short.** Running v1.7 through the new boss sim (`tools/sim_boss.js`, 1500 runs per row, Quill, Old Town, first run) confirms Soccie's read. The smart bot finished **71% of H0 fights in round 1** (median 1 round), because his ask rose every round, so the right move was to pay at once. The careless bot paid *more* than his claim (1.07× the claim), because the demanded item counted double.

v1.7:

| bot | H | win | reach boss | boss loss (of reached) | rounds 1/2/3/4/5/6+ | median rounds | ended: deal/coin/walk-paid/lost | paid ÷ claim | legend whole |
|---|---|---|---|---|---|---|---|---|---|
| smart | H0 | 42% | 58% | 27% | 71% / 17% / 3% / 9% / 0% / 0% | 1 | 72% / 0% / 0% / 27% | 0.86 | 0% |
| smart | H1 | 25% | 39% | 36% | 62% / 20% / 4% / 14% / 0% / 0% | 1 | 64% / 0% / 0% / 36% | 0.92 | 0% |
| smart | H2 | 14% | 28% | 50% | 48% / 29% / 5% / 17% / 0% / 0% | 2 | 50% / 0% / 0% / 50% | 0.87 | 0% |
| smart | H3 | 8% | 20% | 62% | 33% / 34% / 10% / 23% / 0% / 0% | 2 | 38% / 0% / 0% / 62% | 0.83 | 0% |
| smart | H4 | 4% | 14% | 74% | 22% / 52% / 26% / 0% / 0% / 0% | 2 | 26% / 0% / 0% / 74% | 0.81 | 0% |
| smart | H5 | 2% | 7% | 74% | 25% / 48% / 27% / 0% / 0% / 0% | 2 | 26% / 0% / 0% / 74% | 0.81 | 0% |
| careless | H0 | 12% | 19% | 39% | 73% / 16% / 2% / 9% / 1% / 0% | 1 | 61% / 0% / 0% / 39% | 1.07 | 0% |
| careless | H1 | 5% | 8% | 42% | 65% / 29% / 2% / 4% / 1% / 0% | 1 | 58% / 0% / 0% / 42% | 1.06 | 0% |
| careless | H2 | 2% | 6% | 58% | 60% / 29% / 1% / 8% / 1% / 0% | 1 | 42% / 0% / 0% / 58% | 1.07 | 0% |
| careless | H3 | 1% | 4% | 73% | 19% / 49% / 7% / 22% / 1% / 0% | 2 | 27% / 0% / 0% / 73% | 1.09 | 0% |
| careless | H4 | 0% | 3% | 87% | 7% / 82% / 9% / 2% / 0% / 0% | 2 | 13% / 0% / 0% / 87% | 0.90 | 0% |
| careless | H5 | 0% | 2% | 91% | 3% / 73% / 21% / 3% / 0% / 0% | 2 | 9% / 0% / 0% / 91% | 0.92 | 0% |

**v1.8.** His ask now falls toward fair offers while his floor rises, round 1 never closes, and offers are limited and labelled. The smart bot now opens at ~65% of his claim, then offers ~92% of his ask, and accepts when his price stops moving. Its fights take **3–4 rounds in 81% of H0 runs (median 4)**. The careless bot accepts his ask in round 2 (median 2) and pays 0.83× the claim. The coin is offered only at his floor (round 3+ at H0). The smart bot never takes it; the careless bot does in 2–8% of fights.

| bot | H | win | reach boss | boss loss (of reached) | rounds 1/2/3/4/5/6+ | median rounds | ended: deal/coin/walk-paid/lost | paid ÷ claim | legend whole |
|---|---|---|---|---|---|---|---|---|---|
| smart | H0 | 42% | 58% | 28% | 0% / 5% / 15% / 66% / 14% / 0% | 4 | 72% / 0% / 0% / 28% | 0.76 | 44% |
| smart | H1 | 27% | 46% | 40% | 0% / 3% / 23% / 53% / 20% / 0% | 4 | 60% / 0% / 0% / 40% | 0.80 | 41% |
| smart | H2 | 19% | 38% | 49% | 0% / 3% / 23% / 50% / 25% / 0% | 4 | 51% / 0% / 0% / 49% | 0.79 | 38% |
| smart | H3 | 10% | 28% | 65% | 0% / 1% / 36% / 37% / 25% / 0% | 4 | 34% / 0% / 1% / 65% | 0.82 | 36% |
| smart | H4 | 5% | 21% | 76% | 0% / 39% / 26% / 35% / 0% / 0% | 3 | 24% / 0% / 0% / 76% | 0.85 | 32% |
| smart | H5 | 2% | 11% | 81% | 1% / 48% / 20% / 31% / 0% / 0% | 3 | 19% / 0% / 0% / 81% | 0.84 | 24% |
| careless | H0 | 12% | 19% | 37% | 0% / 58% / 12% / 6% / 25% / 0% | 2 | 61% / 2% / 0% / 37% | 0.83 | 16% |
| careless | H1 | 6% | 11% | 48% | 0% / 43% / 24% / 15% / 19% / 0% | 3 | 46% / 6% / 0% / 48% | 0.80 | 12% |
| careless | H2 | 4% | 8% | 49% | 0% / 42% / 18% / 11% / 29% / 0% | 3 | 49% / 3% / 0% / 49% | 0.82 | 10% |
| careless | H3 | 2% | 6% | 73% | 2% / 12% / 55% / 11% / 20% / 0% | 3 | 19% / 8% / 1% / 73% | 0.75 | 9% |
| careless | H4 | 1% | 4% | 76% | 4% / 52% / 11% / 33% / 0% / 0% | 2 | 17% / 7% / 0% / 76% | 0.75 | 9% |
| careless | H5 | 1% | 3% | 75% | 0% / 75% / 5% / 20% / 0% / 0% | 2 | 20% / 2% / 2% / 75% | 0.86 | 8% |

The boss loss rate (of runs that reach him) is 28% at H0 and rises steadily to 81% at H5, close to v1.7 (27% → 74%). The fight got longer, not harder, which was the brief. H0 smart first run: **42% overall** (35–45% band).

**Win rates vs v1.7** (Quill, Old Town; v1.7 = 1500 runs, v1.8 = 800 runs per cell, `node tools/sim_levels.js 800`):

| Quill (Old Town) | H0 | H1 | H2 | H3 | H4 | H5 |
|---|---|---|---|---|---|---|
| smart, first run: v1.7 → **v1.8** | 43 → **42** | 24 → **27** | 17 → **19** | 10 → **9** | 4 → **4** | 2 → **3** |
| careless, first run | 13 → **12** | 4 → **5** | 3 → **3** | 1 → **2** | 0 → **1** | 0 → **1** |
| smart, full meta | 79 → **82** | 66 → **72** | 55 → **56** | 40 → **40** | 24 → **29** | 15 → **17** |
| careless, full meta | 26 → **29** | 13 → **17** | 10 → **14** | 5 → **6** | 3 → **3** | 2 → **3** |

| bot | H0 | H1 | H2 | H3 | H4 | H5 |
|---|---|---|---|---|---|---|
| quill first run smart | 42% (5.7n) | 27% (5.3n) | 19% (5.0n) | 9% (4.6n) | 4% (4.3n) | 3% (4.0n) |
| quill first run careless | 12% (3.6n) | 5% (2.9n) | 3% (2.8n) | 2% (2.7n) | 1% (2.5n) | 1% (2.3n) |
| quill full meta smart | 82% (6.7n) | 72% (6.5n) | 56% (6.3n) | 40% (6.0n) | 29% (5.8n) | 17% (5.5n) |
| quill full meta careless | 29% (4.9n) | 17% (4.3n) | 14% (4.1n) | 6% (3.9n) | 3% (3.7n) | 3% (3.5n) |

Districts (H0–H2, 1000 runs, first run). Every district's H0 smart is in the 35–45% band:

| district | bot | H0 | H1 | H2 |
|---|---|---|---|---|
| Old Town | smart | 41% | 29% | 21% |
| Old Town | careless | 11% | 6% | 4% |
| Gaslight Row | smart | 40% | 26% | 17% |
| Gaslight Row | careless | 11% | 4% | 2% |
| The Docks | smart | 41% | 29% | 20% |
| The Docks | careless | 14% | 6% | 4% |
| The Carnival | smart | 39% | 23% | 14% |
| The Carnival | careless | 9% | 3% | 2% |

Night of death (Old Town, 800 runs):

| setup | win | died n1 | died n2 | died n3 | died n4 | died n5 | died n6 | lost to Collector | n5+n6 share of losses |
|---|---|---|---|---|---|---|---|---|---|
| H0 smart | 44% | 0% | 0% | 1% | 8% | 15% | 19% | 13% | 61% |
| H0 careless | 11% | 2% | 9% | 23% | 23% | 16% | 10% | 7% | 29% |
| H1 smart | 25% | 0% | 0% | 1% | 11% | 21% | 23% | 19% | 59% |
| H1 careless | 5% | 2% | 12% | 30% | 25% | 13% | 9% | 5% | 23% |

**Tuning notes.**
- **Legend value:** at 105 + 18×night it pushed H0 smart to 43–46%. At **90 + 15×night** it gives 39–42% across districts. The sim bot buys fragments, never sells them and always assembles "keep". It completes the legend in 44% of H0 runs (the other runs die first or can't afford the second fragment).
- **Focus:** the standard bot never runs out of Focus, so the "+1 Focus" question was tested with a Read-heavy bot. Base: 54% H0 / 42% H1. With +1 Focus from night 1: 56% / 43%. Adopted, since it's small and it's what Soccie felt. (A cheaper Read moved the numbers less.)
- **Fire sale:** the rent fire sale stays at 40% of true worth (inside Soccie's 35–40%). The Collector's own fire sale is 40% of *his* appraisal.

**Relics** (smart bot, first run, 800 runs, one relic equipped; no relic = H0 42% / H1 27%). Relics are side-grades. The bot can't use the information relics (Monocle, Calling Card, Glass, Horseshoe), so those show as neutral. Hourglass, Candle and Ledger cost the bot a little because it doesn't play to their upside:

- monocle  H0  win 42%  loss 28% ;  H1  win 26%  loss 43% ; 
- ledger  H0  win 39%  loss 29% ;  H1  win 24%  loss 45% ; 
- lantern  H0  win 42%  loss 27% ;  H1  win 30%  loss 39% ; 
- hbell  H0  win 44%  loss 29% ;  H1  win 26%  loss 44% ; 
- blackcat  H0  win 43%  loss 28% ;  H1  win 28%  loss 41% ; 
- card  H0  win 42%  loss 28% ;  H1  win 26%  loss 43% ; 
- horseshoe  H0  win 42%  loss 28% ;  H1  win 26%  loss 43% ; 
- glass  H0  win 42%  loss 28% ;  H1  win 26%  loss 43% ; 
- hourglass  H0  win 37%  loss 30% ;  H1  win 21%  loss 46% ; 
- brooch  H0  win 42%  loss 28% ;  H1  win 27%  loss 42% ; 
- candle  H0  win 37%  loss 32% ;  H1  win 22%  loss 50% ; 
- thumb  H0  win 45%  loss 26% ;  H1  win 28%  loss 41% ;

**UI playtest** (`tools/playtest_v18.py`, desktop + 390 px, no console or page errors). It checks:
- the round-1 offer above his claim is refused and his ask is unchanged; the meter reads "5 of 5 / 4 of 5 offers left"
- one rule line; the strip has one card per round, and every falling ask shows ▼ and never ▲
- the round-2 twist, the round-3 inspection, and the two-offers-left warning with its fire-sale estimate
- overpaying takes only his ask; Back Room shows H0–H5 buttons and `?boss=1&h=0…5` open the right Collector
- a real run → the Collector → 3 relic cards → the pick is saved and equipped → the result card shows the title and relics
- the Codex opens from the end screen (silhouettes for undiscovered); the omens page grants "Weatherwitch"
- HUD relic and codex chips; the legend box and assemble; the live hold hint and afford warning
- Size up ranges (exact with the Monocle) and the Haggler's Bell empty price box

The v1.5–v1.7 playtests still pass on both viewports.

Screens: `docs-shots/v18-boss-history.png` (price strip), `v18-relic-pick.png`, `v18-codex.png`, `v18-legend.png`, `v18-card-title.png`, `v18-m-relic-pick.png`.

## v1.8.1 (Soccie round 9)

Soccie won a full H0 run (856). Her notes became the fixes in the changelog. Sims after the changes (Quill, Old Town, first run):

| bot | H | win | reach boss | boss loss (of reached) | rounds 1/2/3/4/5/6+ | median rounds | ended: deal/coin/walk-paid/lost | paid ÷ claim | legend whole |
|---|---|---|---|---|---|---|---|---|---|
| smart | H0 | 42% | 58% | 28% | 0% / 0% / 12% / 73% / 15% / 0% | 4 | 72% / 0% / 0% / 28% | 0.76 | 54% |
| smart | H1 | 27% | 47% | 41% | 0% / 2% / 24% / 52% / 22% / 0% | 4 | 58% / 0% / 0% / 41% | 0.79 | 48% |
| smart | H2 | 19% | 36% | 45% | 0% / 2% / 24% / 52% / 22% / 0% | 4 | 55% / 0% / 0% / 45% | 0.78 | 43% |
| smart | H3 | 11% | 29% | 63% | 0% / 0% / 36% / 36% / 28% / 0% | 4 | 35% / 0% / 1% / 63% | 0.82 | 42% |
| smart | H4 | 6% | 20% | 72% | 0% / 37% / 29% / 33% / 0% / 0% | 3 | 28% / 0% / 0% / 72% | 0.84 | 35% |
| smart | H5 | 2% | 10% | 77% | 0% / 38% / 27% / 35% / 0% / 0% | 3 | 23% / 0% / 0% / 77% | 0.83 | 25% |
| careless | H0 | 10% | 21% | 49% | 1% / 0% / 34% / 45% / 20% / 0% | 4 | 43% / 3% / 6% / 49% | 0.80 | 34% |
| careless | H1 | 3% | 6% | 54% | 1% / 32% / 43% / 5% / 18% / 0% | 3 | 40% / 5% / 0% / 54% | 0.81 | 21% |
| careless | H2 | 1% | 5% | 73% | 1% / 20% / 48% / 9% / 23% / 0% | 3 | 24% / 3% / 1% / 73% | 0.82 | 18% |
| careless | H3 | 1% | 4% | 78% | 0% / 11% / 65% / 5% / 19% / 0% | 3 | 19% / 3% / 0% / 78% | 0.80 | 16% |
| careless | H4 | 0% | 2% | 81% | 0% / 68% / 3% / 29% / 0% / 0% | 2 | 16% / 3% / 0% / 81% | 0.83 | 14% |
| careless | H5 | 0% | 2% | 96% | 0% / 57% / 9% / 35% / 0% / 0% | 2 | 0% / 4% / 0% / 96% | 0.48 | 12% |

- **H0 boss tuning.** With settle-from-round-4 and the round-2 inspection, H0 smart boss loss is **28%** (target 25–30%) and fights still last 3–5 rounds (median 4). With the v1.8 rule (round 2) it was also 28%. The extra rounds cost the bot little because his floor creeps slowly at H0.
- **One-shot buyers.** At first the change made the sim *harder* (H1 27% → 18%): the bot took every last-chance counter, even a Fence's lowball for a good piece. A human can say no, so the bot now takes a last-chance counter only if it's ≥80% of what it hoped for. That puts it back at 42% / 27%. This is a bot-policy fix, not a balance change.
- **Ledger** with +5% rent was a −4 point trap in the sim. With the bigger credit line and +2% rent it's neutral for the bot (41% / 27%) and better for players who borrow.

| Quill (Old Town) | H0 | H1 | H2 | H3 | H4 | H5 |
|---|---|---|---|---|---|---|
| smart, first run: v1.8 → **v1.8.1** | 42 → **42** | 27 → **27** | 19 → **18** | 9 → **11** | 4 → **5** | 3 → **3** |
| careless, first run | 12 → **10** | 5 → **3** | 3 → **3** | 2 → **1** | 1 → **0** | 1 → **0** |
| smart, full meta | 82 → **84** | 72 → **68** | 56 → **58** | 40 → **40** | 29 → **29** | 17 → **20** |

Districts at H0 smart: Old Town 42%, Gaslight Row 40%, Docks 41%, Carnival 41%.

UI: `tools/playtest_v181.py` (desktop + 390 px) checks:
- a forgery costs two offers, the strip has the forgery and every-round lines, and the fake leaves the table
- the known-fake confirmation, and the one total
- the coin fire-sale warning
- the starter relic (offered once, then equipped)
- the HUD legend chip, the gold fragment frame and line, and the live hold hint
- sizing up a later buyer, the one-shot tell, the curse warning on the last buyer, and Codex district names

The v1.5–v1.8 playtests still pass.

Screens: `docs-shots/v181-boss-forgery.png`, `v181-later-buyers.png`, `v181-fragment.png`, `v181-starter-relic.png`.



## v2.0 (The Long Lease)

**Sim:** `node tools/sim_campaign.js 1000 0,1`, 1,000 seeded leases per row. Output is in `grok-game-notes/v20_campaign.md`. Bots play every boss: the Inspector bot vouches only for appraised, séanced, clean, non-stolen items; the Rival bot reads her, then bids to its value; the finale bot fills demands and pays.

| bot | H | lease won | survived wk1 / 2 / 3 / 4 | boss loss: Collector / Grimshaw / Vex / Landlord / Death | non-boss deaths wk1/2/3/4 | Death share of finales |
|---|---|---|---|---|---|---|
| smart | 0 | **29%** | 65% / 52% / 45% / 29% | 22% / 10% / 7% / 26% / 31% | 17% / 7% / 3% / 5% | 25% |
| smart | 1 | 11% | 56% / 39% / 27% / 11% | 32% / 17% / 16% / 39% / 46% | 18% / 9% / 7% / 8% | 22% |
| careless | 0 | 0% | 32% / 11% / 4% / 0% | 41% / 35% / 28% / 100% / 75% | 46% / 16% / 6% / 3% | 73% |
| careless | 1 | 0% | 15% / 3% / 0% / 0% | 55% / 39% / 60% / – / – | 67% / 11% / 2% / 0% | – |

Tuning history:
1. In the first build about 30% of runs died early in week 2: players came out of the Collector broke. Fix: each week starts with at least your starting gold × 1.4, and rent restarts each week from an additive base.
2. The Landlord and Death were trivial, because week-4 survivors held 500–1,500g. Fix: the finale sum now grows with your wealth, like the Collector's Debt (40% of the surplus for the Landlord, 75% for Death).
3. Gold floor sweep: ×1.25 gives 26%, ×1.4 gives 29% (chosen), ×1.5 gives 32%.

Normal runs are unchanged (sim_boss: smart H0 42%, H1 29%).

**UI (Playwright, `tools/playtest_v20.py`, desktop 1100×820 and 390×900):** no page or console errors and no horizontal overflow on either viewport. The bot:
- signs the lease
- plays week 1 (5 nights) by clicking the buttons and beats the Collector
- checks that the week-end interlude locks "Open week 2" until a relic, a district (with omen strip) and a clause are picked
- starts week 2 (W2/4, 6 nights), reloads, and Continues from the title
- then runs the 4 debug bosses: audits every item (vouch/own up), pays Grimshaw, reads Vex, bids, folds and wins 2 of 3, closes the auction into the midnight trade, gives the Landlord a demand and pays (ending + result card), and shuffles Death's deck and fails (Taken by Death)

The older playtests (v15–v18, v1.8.1) and all engine tests (v1.1–v2.0) still pass.

Known limits: weeks 2–4 have been played end to end only by the sim. Through the UI, only the debug jumps have been tested.

## v2.1 (Soccie round 10, the Long Lease over several evenings)

**What she said:** the finales were accounting screens: the Landlord was a bill with ticks, Death a bill with a shuffle. Sins were invisible until Death turned up, and request deliveries hid in the brief. Bugs: Pemberton refused the toys he'd asked for, Size up hit the wrong buyer, Bestiary 16/15, the Docks lock with 453 Ink, "night 6/7" on an eviction, dawn hiding the pre-cap gold, and returned curses still on the shelf.

**Fixes:** see the v2.1 changelog. All of the above are fixed. The Landlord is a demands → three-round haggle (argue or concede, co-signer cards) → pay → renew-or-buy fight, and Death is a best-of-five card duel with odds on every card, plus atonement in week 4.

**Tests:** `node tools/test_v21.js` (engine: sins, requests, size-up, Landlord cards/argue/deed/eviction, the duel, atonement, relic choices, stolen tells, Vex's wanted lot, `newCampaignWeek`) and `tools/playtest_v21.py` (desktop and 390px, no page errors, no overflow). All earlier tests and playtests pass (v17 now taps the Docks twice).

### Campaign sim (smart bot, H0, 3,000 leases)
| lease won | survived wk1 / 2 / 3 / 4 | boss loss: Collector / Grimshaw / Vex / Landlord / Death | endings lease / deed / bargain / taken / evicted / fell |
|---|---|---|---|---|
| 30% | 66% / 55% / 48% / 30% | 23% / 9% / 7% / 26% / 43% | 26% / 2% / 2% / 1% / 10% / 59% |

Without atonement (1,000 leases), Death shows up in 26% of finales and wins 35% of them; the lease win rate is unchanged (31%). The bot atones whenever it can, so Death is rare in the default row (7% of finales). Full tables: `v21_campaign*.md` in the notes folder.

**Still to watch:** buying the shop is rare for the bot (2%) because it needs the price in gold after paying the lease; a human who plans for it will see it more. Death's odds depend a lot on regulars' hearts, so a lonely lease is much harder against him.
