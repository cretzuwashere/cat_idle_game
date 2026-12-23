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
Cards count in pieces of 8 house events; "..." stands there until then. The save waits for it. `node sim/lag.ts`, 2 h per milestone, 3 repeats, PC at 100% load:

| Era | ms |
|---|---|
| house 1, first Keys to first Dare | 7 |
| litter 1-3 | 17 |
| town 1-8 | 36 |
| tour 1-8 | 32 |
| eclipse 1-4 | 69 |
| New Moon | 17 |
| finale, after | 2 |

Repeated at 66% load, 1 h: tour-8 25, eclipse-3 25, **eclipse-4 59** (3 of 20,717 over 50). Before: tour-8 183, eclipse-2 92, eclipse-4 434. One piece cannot be shorter than one tried plan (`estimateLoop`, W1's file).

## Counts per run
Lamps = `commissions` of the Eclipse row, ropes = `commissions` of the New Moon row, Moonlight = optional `RunDef.moonlight`, else `BALANCE.moonlight.goal`. A running Eclipse keeps its number (its jobs, `run.moonlightGoal`; a save without the field gets 20). The views carry them. `BALANCE.lampsPerEclipse` and `ropesPerPhase` are gone.

## Jumps in the admin panel
Cause, by profile: a jump read the Keys of the first house of every run it passed, which forced three estimates each (69 cards, 23 s). Now 0.5 s to the first Eclipse; "every run can be reached" 13.5 s alone on the busy PC (was 273). Under 10 s on an idle PC is **unverified**.

## Tests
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
