# W2b: Part B of W2-todo.md (2026-12-23)

**B1-B4 are in the project tree and tested (2026-12-23): W4 can start.**

| | State |
|---|---|
| B1-B6, B8, honest card times, counts per run, fast jumps, `seen` countries | in the tree; the patch file is gone |
| B7 | not released, not done |

## What was built
- B1 `src/engine/meta/ease.ts`: `easeOf`, `stairsOf`. `sim/ease-rule.ts` only re-exports.
- B2 `stairsOf(laws, noPack)`: noPack, else none, else the lowest value of the laws.
- B3 `RunDef.side` (default 1), one place (`buildSpec`): everything households 1 and 2 build. Not the front house, not the house of the week.
- B4 `BALANCE.toolWeight`, one weight per tool (all 1.2). The tool of a signed contract counts as away. `BALANCE.extraMajor` is removed.
- B5, B8 `src/engine/meta/estimates.ts`: estimates seat `shiftOf(plan)` in every loop, so Union Rules count, and answer drafts at once as the game does.
- `flow.ts`, `answerDrafts`: an old bug. A draft left open settled the house at every event; a save and load there changed the last digit.
- `forceRun(g, order, stay = true)`: `goTo` passes `stay = false` for runs it only goes through.
- `whyCustom`: a country in `seen` stays open (D-029). The only other "why" with a number is `whyStar`; it counts Eclipses won, and stars are not in `seen`.

## Rule for mixes without a row (agreed with W4)
1. A measured cell is taken as it is.
2. Elsewhere: the parts (world, each major, each pair) plus what the nearest measured cell of the same row has besides them.
3. **Limit: at most 0.5 decades outside its known parts** (`BEYOND`). W4 proposed the number.
4. Two laws use their pair row; a custom, bylaw or phase adds what it changes alone. A major under two laws does what it does under the milder one.

Error in decades against houses W4's calibration measured (53, and 16 more for two laws). The former rule: median 0.68, 90% within 4.25, worst 11.32.

| Mix | median | 90% within | worst |
|---|---|---|---|
| three majors | 0.43 | 1.10 | 3.21 |
| law, three majors | 0.36 | 1.01 | 1.55 |
| two majors, low shelves | 0.10 | 0.27 | 0.58 |
| law, two majors, low shelves | 0.38 | 0.60 | 0.99 |
| law, one major, low shelves | 0.29 | 0.53 | 0.75 |
| two laws | 0.38 | 1.52 | 3.09 |

"The milder one" was chosen from 5 variants on 8 houses and checked on 16 others: better in the median (0.37 against 0.58), but the worst case is worse (4.06 against 2.74).

## Which houses are different now (for W4)
Weights and side are neutral, so `push` did not change through them (2126 houses compared before the other rows changed). `boost` changed, in decades:

| Upper floors | Change |
|---|---|
| no law | -1.00 |
| Glass House (no Packing) | -0.25 |
| law_up / law_nobreak / law_dough / law_landing | -0.95 / -0.60 / -1.10 / -2.20 |

The bonus rule, old game against now on the present table, 5 and 6 cats, shelves 2 to 12:

| Mix | loops | unchanged | 5% / median / 95% | largest changes |
|---|---|---|---|---|
| one major | 144 | 144 | 0 / 0 / 0 | |
| two majors | 792 | 15 | -1.17 / 0.12 / 2.50 | glass+studio, 12 shelves: 4.60 to -0.55; topheavy+carpet, 12: 3.48 to 19.47 |
| custom, one major | 1152 | 465 | -0.86 / 0 / 2.65 | pilgrim, doors, 12: 2.34 to 15.53 |
| bylaw, one major | 1152 | 971 | -0.21 / 0 / 0.21 | guest, doors, 12: 6.54 to 15.85 |
| law, one major | 576 | 337 | -0.86 / 0 / 0.55 | dough, doors, 12: 9.07 to 15.83 |
| law, two majors | 3168 | 42 | -2.21 / 0 / 3.44 | dough, topheavy+carpet, 12: 3.46 to 21.08 |
| law, three majors | 576 | 2 | -3.47 / 0 / 3.76 | dough, night+topheavy+doors, 12: 12.46 to 23.08 |
| two laws, one major | 864 | 1 | -2.32 / -0.07 / 1.29 | up+landing, vacuum, 12: 13.51 to 2.53 |
| two laws, two majors | 2880 | 0 | -3.66 / -0.12 / 2.57 | up+dough, topheavy+carpet, 12: -1.04 to 15.80 |
| law and custom, one major | 4608 | 337 | -0.80 / 0.01 / 5.23 | landing+border, doors, 12: 24.42 to 37.48 |

The large ones sit at 12 shelves. W4: please look at those, above all doors and topheavy+carpet.

## Card times
A card says what somebody gets who seats his cats well after every Topple: 8 plans tried in the first loop, later 4 and the seats before. If the saved plan takes more than 1.5 times as long, one line says so, with a button that builds with suggested seats; where no fixed plan helps, the line says to seat again after every Topple. The Key for the slowest card uses the same number.

Against real houses of the active bot (goal: median error under 20%, 90% within a factor of 1.5):

| Measured | houses | median error | within 1.5 |
|---|---|---|---|
| cards before (recorded houses) | 85 | 37% | 62% |
| final version (recorded houses) | 89 | 7% | 95.5% |
| `sim/estimates.ts`, 18 milestones, all eras, 8 plans in every loop | 90 | 8% | 93% |

Weak spots of the last row, 5 houses each: eclipse-3 and eclipse-4 33% too long, first-exam 28%; town-1 only 60% within 1.5. Not explained.

## B6: longest single event
Cards count in pieces of one house event (this table: 8); "..." stands there until then. The save waits for it. `node sim/lag.ts`, 2 h per milestone, 3 repeats, PC at 100% load:

| Era | ms |
|---|---|
| house 1, first Keys to first Dare | 7 |
| litter 1-3 | 17 |
| town 1-8 | 36 |
| tour 1-8 | 32 |
| eclipse 1-4 | 69 |
| New Moon | 17 |
| finale, after | 2 |

Repeated at 66% load, 1 h: tour-8 25, eclipse-3 25, **eclipse-4 59** (3 of 20,717 over 50). Before: tour-8 183, eclipse-2 92, eclipse-4 434. Now shorter, see the next section.

## Long tasks in the browser (CPU 4x slower)
Found by profile: `houseTime` in src/ui/times.ts played the whole rest of a new house in one go (630 ms of a 786 ms task). The cards were not the cause; the function P1 named (`estimateOffer`) is no longer in the source.
- `houseTime` counts beside the page, in pieces (`houseInPieces`); the old rest stays until the new one is there, a half-counted one is forgotten when key or loop changes. `houseEta` = number, 'wait' or null; `etaText` shows "...".
- `searchPlans` (house/plans.ts) is the planner with pauses, `candidatePlans` runs it to the end: 1108 houses, 3324 searches, 0 different; cost +1.7%.
- Every estimate pauses after each house event: 178 estimates compared with the former code, 0 different.
- Who counts when: see "One budget for all counting"; the tick itself counts nothing.
- The line about the saved plan and "Without your kit" keep their place while they are counted.
- `loopTime` never waits longer than a tenth of what it shows (W6's finding); its test is red without the change.
- Longest single event of an estimate, best of 5: town-4 0.6, tour-3 1.0, eclipse-2 6.5, **eclipse-4 24 ms** (97 at a quarter of the speed). To cut that, `House.step` would have to pause inside a burst of purchases (house.ts, W1).
- What else is left is not estimates: one Layout when the end page opens (226 of 265 ms, P1) and the engine tick that ends a house and starts the next (up to 287 ms in eclipse-2). `src/ui/house/Households.tsx` still shows nothing instead of "...".

## One budget for all counting (`src/app/spare.ts`)
- `spare(work, rank, hurry?)`: house clock, "Without your kit", card times and advice about seats share one timer. 7 ms in one go, then a rest: at most 15% of the time while the player is busy, up to 50% otherwise. A piece that runs over lengthens the rest.
- Busy = a finger down, 1.5 s after the last touch, key or scroll, the first 10 s after loading, or a running animation that ends (`document.getAnimations()`, asked at most every 250 ms). Canvas particles and counted-up numbers use requestAnimationFrame and are not seen by that.
- Cards on the screen first (`session.first`, IntersectionObserver in build.tsx). `OfferView.timed` = this card's time is there; `ready` = the whole lot is, which Keys and "slowest" need. The order changes no number.
- A save has to hold plain numbers, so it waits for the cards: after 10 s they are counted as on an idle page, after 50 s it is written anyway.
- Measured in Chrome with a house that ends 3 s after loading, all timers of the page in ms per second, windows of 2 s, first 10 s: full speed at most 146; 4x slower 83 to 91 on average, at most 161 (before: peaks of 315 to 507). Later, idle, 4x slower: up to 244. The end page shows the times of its three cards as soon as it opens; all counting is over after 9 s, at 4x after 12 to 20 s. The PC was busy: rough values.

## Weights of W4 (`LoopSpec.weight`, `PhaseDef.hard`)
- `Frame.allow` instead of 1/ALLOW in `push`; `buildSpec` divides. All numbers were neutral when this went in: 3282 houses of all milestones compared, 0 with another push or another field. The ropes of Leaning Moon lost its late Lean.
- `sanitize.ts` keeps `weight`; a house saved without it stays without.
- `tests/sim/traits.test.ts` is red for 7 traits because of the new Lean (W1), not because of the weights: four of them tried with the old Lean values pass. The same cause (each checked with the old Lean values) in Playwright: `meta.spec.ts:417` litter-3 (the milestone finishes its litter) and `:526` (house 2 now ends after 0.9 h instead of 2.2 h, the test expects it to last 2 h).
- Last full Playwright run of meta, admin, house: 186 passed, 4 skipped, 4 failed (those two on phone and desktop). Unit: tests/meta, save and ui 364 of 364.

## Counts per run
Lamps = `commissions` of the Eclipse row, ropes = `commissions` of the New Moon row, Moonlight = optional `RunDef.moonlight`, else `BALANCE.moonlight.goal`. A running Eclipse keeps its number (its jobs, `run.moonlightGoal`; a save without the field gets 20). The views carry them. `BALANCE.lampsPerEclipse` and `ropesPerPhase` are gone.

## Jumps in the admin panel
Cause, by profile: a jump read the Keys of the first house of every run it passed, which forced three estimates each (69 cards, 23 s). Now 0.5 s to the first Eclipse; "every run can be reached" 13.5 s alone on the busy PC (was 273). Under 10 s on an idle PC is **unverified**.

## The time with the player's own seats (2026-12-23)
- `views.misfit(offer)` now always has the time with the saved plan when there is one: `{ sec, fits, suggested }`; `null` only without a plan. `fits` = at most 1.5 times good seats. The card shows it as "With your seats", always.
- A second time ("With the suggested seats") only when it is faster by a tenth or more (was: only beyond 1.5, and by a fifth). 55 cards of all milestones: 38 with two times, 17 with one; at most 31 had two before.
- **Checked against the real house**, `tests/meta/spec-own.test.ts`: 39 houses of 13 milestones, played in the game with the player's plan and the purchases the estimate assumes (`WHOLE_HOUSE`); 55 of 18 in the long run. Shown time / real time, 55 houses: median 1.000, 5% to 95% 0.993 to 1.002, extremes 0.89 (first-trait, card 2; the cause is not known) and 1.008.
- With the weaker standard purchases (`LOOKAHEAD`, stocks up every three seconds or so) the median is 1.006, but eclipse-2 card 1 takes twice as long as shown (3590 against 7268 s) and tour-1 card 2 is a quarter faster. So "always true" holds for the seats, not for a player who buys worse.
- Order: a card on the screen gets its second number before cards that are not (`RANK.shown`); `spare` takes a rank that may change while the work waits. Budget unchanged. All 55 answers together 8.4 s of CPU, the longest 0.64 s, in pieces.

## Slow tests (2026-12-23)
CPU seconds of the process, one worker, PC at 99 to 100% load both times (reference loop 0.7 to 0.9 s both times), Ryzen 7 7800X3D. The four folders together: 391 before, about 249 after, with 18 tests more.

| File | Before | After | Largest single test before | after |
|---|---|---|---|---|
| meta/spec-later | 79.2 | 9.4 + 13.4 (spec-later-runs) | 35.2 | 4.7 |
| admin/driver | 37.2 | 3.4 + 15.1 (autoplay) | 7.9 | 4.6 |
| admin/slices | 36.4 | 13.6 + 10.8 (go) | | under 5 |
| meta/seats | 32.6 | 6.1 | 10.3 | under 5 |
| admin/tools | 21.9 | 12.2 + 15.7 (jumps) | 12.9 | under 5 |
| meta/spec-estimates | 17.7 | 10.3 + 15.7 (spec-cards) + 9.5 (spec-own, new) | | under 6 |
| save/crash | 13.0 | 2.2 | 12.1 | under 2 |
| meta/catchup | 12.7 | 5.2 | 10.2 | under 5 |
| meta/stuck, stuck-plain | 11.6, 10.4 | 4.4, 4.2 | 11.4 | 4.4 |
| meta/generator | 9.2 | 3.2 | 9.0 | 3.2 |
| meta/determinism | 8.6 | 3.3 | 8.4 | 3.3 |
| ui/times (unchanged) | 20.1 | 22.8 | | |

What they still prove, and the fault each was seen red with (in a copy of the code):

| Test | Still proves | Fault, red tests |
|---|---|---|
| spec-later (1.5 h of litter-3 instead of a day), spec-later-runs (5 to 10 min of town, tour, Eclipse) | the same game whoever counts the card times, in any pieces, also across a save | estimate depends on when it is asked: 5 of 7. A half-counted one differs: 1 of 7 (only spec-later; the short runs do not see it) |
| autoplay (0.5 h) | in all 8 kinds of run autoplay topples; in litter, moon and endless it also chose and built the house | chooses no house: 3 of 8, those three |
| go, jumps | every run ahead is reached, earlier ones refused | stops one run early: 26 of 41 |
| crash | at every write of import, reset, restore one game opens and the old one exists; the game is now prepared once | new game written before the old one is safe: 1 |
| seats | whole game: no cat sits twice | a cat stays in her old team: 3 |
| determinism | cut waits and saves change nothing | house clock set anew at every cut: 1 |
| stuck, stuck-plain | the end stays reachable | an abandoned lot stays taken: 2 |
| generator, catchup | legal cards in every street; a save is not changed by loading | forbidden pairs drawn: 1; loading moves a clock: 1 |
| spec-own, spec-cards | the time with your seats | uses good seats instead: 15 of 21 |

- 72% of a whole game was card times. `play()` in tests/meta/player.ts leaves them out (`g.hurry`); `road.test.ts` plays one whole game with them.
- `at()` in tests/meta/common.ts copies one game per file; `fresh()` makes a new one, needed where a second creation is the point.
- A loop over jumps from one game was four times SLOWER than fresh copies until the cards' times were set to 0 between jumps: each jump asks for the Keys of the street it starts in, and that counts three cards.
- `npm run check:long` (`LONG` in tests/long.ts): the long hours and 55 houses instead of 39. Run once, in a copy: 944 passed, 6 failed (all `tests/sim/traits.test.ts`, the known Lean matter), under a minute with all cores.
- `sim/traits` is not in these four folders and was not measured or touched.
- The limits hold on this PC. How long the suite takes on GitHub's runner is **unverified**.

## Tests
- 2026-12-23, after the two sections above: whole unit suite 940 passed, 6 failed (`tests/sim/traits.test.ts`, 6 traits); Playwright meta, admin, house 231 passed, 5 skipped, 4 failed (`meta.spec.ts:417` and `:526` on phone and desktop, known). Both type checks clean. The lines below are older.
- Unit, whole suite, new milestones: 764 passed, 2 failed of 766. Both type checks clean.
  - `tests/meta/exploits.test.ts:232` expects 6 + 8 finished runs; with ten districts it is 16. Should read `RUNS.district!.length`.
  - `tests/ui/meta-switches.test.ts:114` House Hunter: its `game()` switches au_house off, so `pickCard` returns the first card. It passed only while the first card fitted. Not a fault of the game.
- Playwright meta + admin + house (build from before the `seen` change): 116 passed, 1 skipped, 1 failed: house.spec.ts:227 desktop, two tags jump by 1 px (913/914). Repeated 8 times: 2 failed, 6 passed. Page of P1.

## Open
- The three failing tests above belong to others and were not touched.
- `sim/bots.ts:266, 297` compare with `BALANCE.moonlight.goal` instead of `run.moonlightGoal` (W4).
- ECONOMY E-5 still describes the old rule (W4).
- `estimateHouse` in house/view.ts is unused in src; only tests/helpers.ts exports it (W1).
- Taking the suggested seats overwrites the saved plan, like any seating.

## Dead ends
- Making the estimate faster instead of cutting it: a whole house stays a whole house.
- The saved plan or one fixed plan as the measure: right within 1.5 for 73 to 75% only.
- 6 plans in every second loop: 87%, misses the goal.
