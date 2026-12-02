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
