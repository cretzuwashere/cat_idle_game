# W2 API: actions, events and views of the outer game (2026-12-23)
Status: IMPLEMENTED, every action has a handler. `src/engine/meta-types.ts` wins over this text. State shape, decisions and open points: `W2.md`.
For W4 (bots), W6 (screens), W9 (saves, report), W10 (admin). All imports from `src/engine/index.ts`.

```ts
const v = metaViews(game);          // read models, computed on call: read while visible, not in every frame
v.whyBuild(hh, order)               // null = allowed. Same check as dispatch({ type: 'build' })
act({ type: 'build', hh: 0, order: { kind: 'lot', offer } })   // offer = one of v.offers()
```

## Flow
house 1 -> street 1 starts by itself (8 more lots) -> player chooses the next run with `startRun` when `v.run().complete`.
The order of runs is fixed: litters 1-6, districts 1-8, countries 1-8, Eclipses 1-4, moon, finale, endless. `v.run().next.options` lists what may start now, with cards to choose from.
A household without a house is idle (`idle` event). It continues by itself if `queue` has orders (no automation needed, also while away), if House Hunter's List or Auto-Move is owned, or if a run was planned (`planRuns`).
With an automation the next work is chosen at the moment the household becomes free: lots and jobs first, a repeated Tower only when there is nothing else. `queue` holds only what the player put there; it is never filled automatically.
The last open lot of a street is never given to a side household by itself (by hand it is allowed); it waits for the front.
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
| `contract { id, cards, tool, law?, instincts? }` | New Moon: sign the next phase. Then 3 ropes (`{ kind: 'commission', job }`, any household, the front too), then `{ kind: 'phase' }` in the front household |
| `sill { cats }` | sends cats to the window, out of plans and crews. Every cat without work goes there by itself; giving it a post brings it back |
| `lighten { souvenir }` | one per full postcard page |
| `raise { plot }`, `relight { id }`, `landmark { plot, id }`, `quirk { cat, quirk }` | answer a waiting choice; `v.pending()` lists them |
| `auto { patch }` | sliders and switches of owned automations. `policy` is for bots and tests: it plays without owning anything |
| `dismissCall { id }` | sends a lost Quick Call away. `cardGone`: it is not a lost one. `notNow`: it is being tried right now |
| `pushMoon` | after the finale house is done: once per cat (`moonPush`), then once more (`moonFalls`) |

## Queue and lots
`run.slots[i]` = lot i with its cards, drawn once. `state`: open, queued, building, done. `no` = order of starting (address, weight). `run.total` null = open end (Eclipse).
`run.jobs[j]` = Commissions, lamps, ropes. Any household in Town, in an Eclipse and for ropes; on tour only the side households (postcards come from home).
Finished lots live in `history` (ids are stable); replays name them by id.

## Lost Quick Calls (D-018)
Only a call with a time limit can be lost ("Before Lunch"). It pays nothing and moves from `calls().stored` to `calls().lost`: beside the board, no place taken, each id at most once, the clock for the next call runs.
Try again: `build { hh: 0, order: { kind: 'call', id } }`, the same as from the board; won = one Treat and it is gone. Send away: `dismissCall`. `calls().why` holds for stored and lost ones. `houseEnd` has `lost: true`.

## Union Rules (D-018)
`households()[hh].rest = { tired, rested, most }`, only in a house where the rule holds. `most` = half of the cats who may work there, rounded up: so many a saved plan, the automations and the Professor seat in one loop, rested ones first.
`plan` and `place` by hand are applied as pressed, up to every post; the saved wish is kept whole and cut to `most` from the next loop on.

## Events for toasts, sounds, reports
`houseEnd` carries order, kind, address, stars, keys, par, moonlight, treats, handsOff, left, lost. `gain` for every reward, `choice` when something waits for the player, `level`, `achievement`, `runStart`, `runEnd`, `moonPush`, `moonFalls`.

## Saves (W9)
New since the scaffold: run.slots/jobs/total/complete/lamps/oldAddress instead of lots/offers/commissions, household.cupboard/clock/sweepGain, weights, nextLotId, trips, runsDone,
recentMajors, recentInstincts, permanentKeys, town.raises, moon.contract, calls.arrived, calls.lost (a save without it gets an empty list), instinctsUsed, lastPush. All finite numbers and plain JSON. `households` has 1 to 4 entries, index = id.
`Game.load` grants what an update has put behind the player, without events; `game.caughtUp` lists the ids (not saved, empty for a save of this version).
Offline credit: `metaViews(game).offlineCredit()`.

## Admin (W10)
`forceRun(game, order)` starts any run whatever is missing (earlier layers are filled in with default choices). `finishRunNow(game)` completes the running run through the ordinary reward path, `finishHouseNow(game, hh)` one house. `defaultRun(game)` = a legal order for the next run.
`moon().instincts` = `{ cards, slots }` for the next contract; only there during New Moon.
