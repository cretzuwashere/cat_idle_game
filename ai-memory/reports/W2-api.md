# W2 API: actions, events and views of the outer game (2026-12-23)
Status: TYPES FIXED (`src/engine/meta-types.ts` wins over this text). Implementation in progress; until a handler exists `dispatch` answers `notImplemented`.
For W4 (bots), W6 (screens), W9 (saves, report), W10 (admin). All imports from `src/engine/index.ts`.

```ts
const v = metaViews(game);          // read models, computed on call: read while visible, not in every frame
v.whyBuild(hh, order)               // null = allowed. Same check as dispatch({ type: 'build' })
act({ type: 'build', hh: 0, order: { kind: 'lot', offer } })   // offer = one of v.offers()
```

## Flow
house 1 -> street 1 starts by itself (8 more lots) -> player chooses the next run with `startRun` when `v.run().complete`.
The order of runs is fixed: litters 1-6, districts 1-8, countries 1-8, Eclipses 1-4, moon, finale, endless. `v.run().next.options` lists what may start now, with cards to choose from.
A household without a house is idle (`idle` event). It continues by itself if `queue` has orders, if House Hunter's List or Auto-Move is owned, or if a run was planned (`planRuns`).
Every run with an Old Address begins by building it at once in the front household; `build` with another order or `leave` skips it (no Treat).

## Actions besides the plain house actions
| Action | Meaning |
|---|---|
| `build { hh, order, plan? }` | starts now. lot, corner, exam, phase, finale: the household must be idle (Old Address and an unfinished replay give way). dare, call: front only, the house waits. again: front (house waits) or an idle side household |
| `queue { hh, orders }` | replaces the whole queue; each lot order reserves its slot, then `offers()` shows the cards of the next lot |
| `leave { hh }` | lot: after the first Topple, pays its share of Keys once. Dare, call, replay, phase, finale: any time, pays nothing. The waiting house returns |
| `plan { hh, plan }` | saved as a whole and applied at every loop start as far as the loop allows; `place` and `unplace` change the saved plan too |
| `startRun { order }`, `planRuns { orders }` | instincts: exactly up to `slots`, from the `cards` of the option. Too few cards given = the first ones are taken |
| `goHome` | leaves a country, stops stay. Choosing the same customs again goes on where it was, with a new kit |
| `kit { kit }` | tree + souvenirs in one go. On tour: the free repack (from stop 3), cats and instincts too |
| `contract { id, cards, tool, law?, instincts? }` | New Moon: sign the next phase. Then 3 ropes (`{ kind: 'commission', job }`, side households), then `{ kind: 'phase' }` in the front household |
| `sill { cats }` | sends cats to the window, out of plans and crews. Every cat without work goes there by itself; giving it a post brings it back |
| `lighten { souvenir }` | one per full postcard page |
| `raise { plot }`, `relight { id }`, `landmark { plot, id }`, `quirk { cat, quirk }` | answer a waiting choice; `v.pending()` lists them |
| `auto { patch }` | sliders and switches of owned automations. `policy` is for bots and tests: it plays without owning anything |
| `pushMoon` | after the finale house is done: once per cat (`moonPush`), then once more (`moonFalls`) |

## Queue and lots
`run.slots[i]` = lot i with its cards, drawn once. `state`: open, queued, building, done. `no` = order of starting (address, weight). `run.total` null = open end (Eclipse).
`run.jobs[j]` = Commissions, lamps, ropes. Any household in Town; side households on tour and for ropes.
Finished lots live in `history` (ids are stable); replays name them by id.

## Events for toasts, sounds, reports
`houseEnd` carries order, kind, address, stars, keys, par, moonlight, treats, handsOff, left. `gain` for every reward, `choice` when something waits for the player, `level`, `achievement`, `runStart`, `runEnd`, `moonPush`, `moonFalls`.

## Saves (W9)
New since the scaffold: run.slots/jobs/total/complete/lamps/oldAddress instead of lots/offers/commissions, household.cupboard/since/sweepGain, weights, nextLotId, trips, runsDone,
recentMajors, recentInstincts, permanentKeys, town.raises, moon.contract, calls.arrived, instinctsUsed, lastPush. All finite numbers and plain JSON. `households` has 1 to 4 entries, index = id.
Offline credit: `metaViews(game).offlineCredit()`.

## Admin (W10)
`forceRun(game, order)` starts any run whatever is missing (earlier layers are filled in with default choices). `finishRunNow(game)` completes the running run through the ordinary reward path. `defaultRun(game)` = a legal order for the next run.
