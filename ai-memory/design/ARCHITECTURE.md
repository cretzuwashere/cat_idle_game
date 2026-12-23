# ARCHITECTURE: Push the Moon
Date: 2026-12-23. Status: scaffold and vertical slice exist and pass (see 18). Rules come from GDD.md, numbers from ECONOMY.md; where they differ from reports/design-review.md, the review is newer. This file wins for code structure. If code and this file disagree, the types win: `src/engine/types.ts`, `src/engine/meta-types.ts`, `src/content/schema.ts`.

## 0. Principles
1. The engine is headless and deterministic: no DOM, clock, timers or `Math.random` in `src/engine` and `src/content` (test `pure.test.ts`, and `tsconfig.engine.json` compiles them without DOM or Node types).
2. **Cutting a wait never changes the result, not in the last bit.** Everything in 4 follows from this.
3. Content is data. Code never tests for a content id. A row changes numbers (`mods`), names a rule (`rules`) or changes the outer game (`meta`).
4. One decision maker (`Policy`) for Auto-Stock, the human while you are away, the Professor, bots and calibration.
5. Derived values are never saved. State is plain JSON with finite numbers.
6. No framework besides Preact + signals. No event bus, no dependency injection, no classes besides `Game`, `House`, `Session`.

Stack: TypeScript 7.1.2 strict, Vite 8.4.5, Vitest 5.1.2, Playwright 1.66.1, Preact 11.3.0, @preact/signals 2.12.0, Node 24. All pinned exactly. Node runs `sim/*.ts` directly by type stripping, therefore: imports with `.ts` extension, `import type` for types, no enums, no parameter properties, no JSON imports.

## 1. Module map
```
src/engine/            headless. Public API: index.ts. Others import from there only.
  types.ts             CORE CONTRACT: ids, Stats, CatSheet, Mods, RuleParams, Rule hooks, HouseSpec, HouseState, events, house views
  meta-types.ts        OUTER CONTRACT: GameState, Action, GameEvent, MetaViews
  sheet.ts             base values, buildSheet, scaleMods, explainStat
  rng.ts               addressed random draws
  game.ts              Game: clock, households, dispatch
  house/house.ts       one house: time, items, Sweep, Topple, drafts
  house/postures.ts    4 postures   house/rules.ts named rules   house/automation.ts nextMove   house/plans.ts candidate plans
  house/view.ts        houseView, explainIncome, previewSweep, estimateLoop, estimateHouse
  meta/spec.ts         outer state -> HouseSpec      meta/flow.ts   what happens between houses   meta/timers.ts outer timers
  meta/actions.ts      one handler per action        meta/unlocks.ts counters -> `seen`          meta/new-game.ts, meta/base.ts
src/content/           tables by id, balance.ts, runs.ts, calibration.gen.ts (generated), schema.ts, index.ts (SOURCES registry)
src/text/              content.ts (content), ui.ts (shell), ui-meta.ts (outer screens), index.ts: t(), name(), rule()
src/format.ts          numbers and times as text
src/save/              envelope, migrations, sanitize, storage (slots)
src/app/session.ts     the only place with a wall clock: ticking, absence, autosave
src/ui/                bridge.ts, App.tsx, house/, meta/, styles/       src/art/  src/sound/  src/admin/ (lazy)
sim/                   bots, simulate, run, calibrate, bench            tests/  e2e/
```
Data flow:
```
content tables ─┐
GameState ──────┴─> meta/spec.ts ─> HouseSpec (frozen) ─> House ─ events ─> meta/flow.ts ─> GameState
UI, bot, admin ── dispatch(Action) ─> meta/actions.ts ─> House / GameState
Session (clock) ── advance(dt) ─> Game        Game.view(), views ─> bridge.ts ─> signals ─> screen
```
Allowed imports: content -> engine **types** only; engine -> content; text -> content; save, app, ui, sim -> engine/index.ts. UI never writes state.

## 2. Contracts
Adding an optional field, stat, rule name, event or reason is free for the owner of the file. Renaming, removing or changing a meaning goes through the orchestrator. A package that needs an addition in a foreign contract file asks for it by name and type, and codes against it.

## 3. Game
```ts
class Game {
  readonly s: GameState;                       // the save, nothing else to store
  readonly houses: (House | null)[];           // same index as s.households
  onEvent: ((e: GameEvent) => void) | null;    // toasts, sounds, logs; must not change the game
  static create(seed: number): Game;
  static load(state: GameState): Game;         // takes ownership of a decoded save
  advance(dt, maxEvents?): boolean;            // game seconds
  advanceTo(t, maxEvents?): boolean;           // false = maxEvents used up, call again with the same t
  dispatch(a: Action): Result;                 // { ok: true } | { ok: false, why: Reason }; never throws for a bad action
  houseNow(hh): HouseTime;
  withHouse(hh, change, byPlayer = true): Result;   // for handlers: settle, change, refresh, afterHouseStep
  setRate(hh, rate); attach(hh, house); detach(hh);
  view(hh): HouseView | null;
}
```
**Loop of `advanceTo`:** find the earliest of all outer timers and all `house.next`; move the clock there; fire; repeat until `t`. Ties: outer timers first (table order), then households by index. No heap: at most a dozen candidates, a scan is faster and has nothing to save.

**Clock of a household:** `{ t, h, rate }`: house time `h` happened at game time `t`; `rate` = 1 / Pace, times 2 during a Treat. `setRate` re-anchors. The house does not know Pace, so Pace symmetry (E-14.3) holds by construction. Views convert back to game seconds.

**Outer timers** (`meta/timers.ts`): `{ next(g), fire(g) }`, `next` a pure function of state. Exists: X minutes, end of a Treat. Meta adds: call board, window lessons (cat hours are anchored at `sillAt`), weekly house.

**`touched`**: `withHouse` sets it for every accepted player action after house time 0. `houseEnd.handsOff` = not touched. That is the exam bonus.

## 4. House: time and events
- **Anchored amounts.** `cash` and `zoom` are values at `s.at`, the last moment something happened. Between events nothing is written. Read with `cashAt(t)`, `zoomAt(t)`; only `settle(t)` writes.
- **Every deadline is an event.** `leanAt, vanAt, dawnAt, earlyAt, stopAt, chainAt`, Knead `stepAt`, rule timers `st.at`, next whole Zoomies (only with Dream Pushing), next automated move. So a comparison made at `s.at` stays true until `next`.
- `next` and `move` are recomputed by `refresh()` after every change and after loading: a pure function of state. `NEVER` = `Number.MAX_SAFE_INTEGER`, finite so it survives JSON.
- When an amount *causes* the event, it is snapped to the exact target (price, whole Zoomies), otherwise rounding would produce endless tiny steps.
- Income is constant between two events. A rule that changes continuously is not allowed; make steps.

**Order at one moment (GDD 3.4), `House.step()`:** 1 settle cash and Zoomies; 2 deadlines that end now compare false from here on; 3 Knead; 4 Lean; 5 rule timers in source order; 6 automation, one move at a time: Sweep, Stock, top shelf, Topple; 7 `refresh()` after each. A player action is `settle(now)`, apply, `refresh()`; automation follows as an event at the same time.

**Cap (review F3):** at most `BALANCE.autoMoves` = 200 automated moves at one moment (`autoAt`, `autoCount` in the state). Then automation rests until the next event, at most 1 house second. The counter is state, so any way of cutting the wait gives the same moves (tested with a cap of 5).

**Two index spaces:** goods `g` (items, rubble, prices, `sh_`) and place `pos` (cats, neighbours, "above", "below", ordered Sweeps, Tide). They differ only under Things Fall Up: `goodsAt[pos]`, `placeOf[g]`. The goal shelf is always goods `k-1`.

**HouseSpec is frozen at the start of the house.** Pure function of (spec, decisions). Households influence each other only through outer events, build changes work from the next house, estimates need only a fork.

## 5. Modifiers
Every content row that does something is an `EffectDef { mods?, rules?, meta? }`. `meta/spec.ts` lists the active rows in `spec.sources: { id, power, kit, turn? }[]`; Habits are added by the house.

**Numbers:** `value = min(max((base + adds) * muls, ...max), ...min)`. The order of sources never matters. `power` scales: add x p, mul 1 + (m-1) p, max x p. Three sheets: `Stats` (house), `CatSheet` (one cat), `MetaStats` (outer game).
After building: `vanSec >= 60% of base`, `zoomBank >= sweepCost`, `keepRubble <= keepMax` (0.7; Always Landing raises `keepMax`).

**Rules:** a name in `RuleParams` with typed numbers, implemented once in `house/rules.ts`. Hooks:
| Changes state | Pure questions |
|---|---|
| onLoopStart, fire (timer `st.at`), onBuy, onSweep(how: player, auto, chain), onDash, onTopple, onPlace | push (0 = stopped), shelfCounts, catWorks, effect, priceCut, itemCap, rubbleExp, charge, cashCap, blockBuy, blockSweep, blockPlace, blockTopple, sweepIsFree, mark |

Contract of a rule: state only in `st` (saved); `fire` must move `st.at` on; `onLoopStart` must be safe to call twice; a new Habit in the middle of a loop gets `onLoopStart` at once. A missing implementation throws when a house uses it. Reference rules: `afterSweepShove` (deadline), `music` (periodic timer), `tide` (shelves out of play), `echo` (delayed free Sweeps), `sweepOrder` (turns, counted rounds), `rations` (no charge from any source).

**What plugs in where**
| Piece | How |
|---|---|
| Habit | row in HABITS; `posture` = only offered when that posture is open |
| Major, minor, bylaw, custom, law, capital, Dare, Quick Call, phase | `sources` entry, `kit: false`; shape (shelves, posts, floors, drafts, reversed) read by the spec builder from the row |
| Key, souvenir, Instinct, landmark, stamp, boon, star | `sources` entry, `kit: true`; landmark power = level, x2 beside its favourite; half minors = power 0.5; `meta` part goes into MetaStats |
| Temperament, level, quirk | CatSheet: `buildSheet(BASE_CAT, [temper x 1.06^level, quirks x quirkPower])` |
| Tool put away | spec builder drops sources whose id starts with a prefix in TOOLS |
| Duplex | two majors with `turn: { of: 2, is: 0 or 1 }`; the house recompiles at every Topple |
| Two laws, laws as cards | `laws: LawId[]`; cards are `CardId = TraitId | LawId`; `excludes` checked both ways |
| EXTRA | `spec.extra`, separate from `spec.push` = m / ALLOW |

**Without your kit:** `withoutKit(spec)` drops `kit: true` sources, sets `extra` to 1 and uses plain cats. `estimateHouse` on it gives the strength line.

## 6. Shapes of houses
A house is a list of `LoopSpec { floor, shelves, need, posts, boost }`. The engine only walks the list, so none of these is a branch in code:
| Shape | List |
|---|---|
| Ordinary | start..end shelves, `boost = 3^(k-2) x 10^(E(k) - 0.068 x Habits)` |
| Two floors (`floors: 2` in runs.ts) | the same rows again with `floor: 1`; cats above the new top move to the highest free shelf; Habits stay; correction goes on counting |
| Studio Flat, The Plateau | shelves stop growing, `need` grows; restarts per floor |
| Vertigo, phases, Dares, Calls | their own lists |
`loopList()` builds the ordinary ones. E comes from `EASE[world][major][posts][k]`, world = law, custom or bylaw id.

**Packing:** `house.packing` is true from the first top item, not in the last loop. A Sweep then sets `packed[g]`. Topple: `rubble^max(keepRubble, packed ? 0.5 : 0)`. The same moment opens the draft of the next loop (`draftOpen`).
**Habits:** drafts are a queue and never stop the house. At `keepAtMost` a pick needs `drop`, `skipDraft` is allowed.
**Zoomies from purchases** count only items above `highest[g]`. **A Sweep counts** (records, per-Sweep effects) only if it raised the rubble.
**Outside the normal course:** `HOUSE_MODES` = `{ hard, pace, van, pays }` for rematch, stroll, oldAddress. `HouseOrder { kind: 'again', mode, lot }` rebuilds a lot from `GameState.history`. `van: 0` = no Van. Keys, Moonlight and lots are never paid.

## 7. Randomness
No generator state. `rng(seed, 'draft', no, reroll)` hashes its address, integer maths only. House draws use `spec.seed` = `hash(saveSeed, 'house', run.no, lot, ...)`; offers `(saveSeed, 'offer', run.no, lot, reroll, card)`; Instincts, quirks, calls likewise. Nothing that happens in one household can shift a draw elsewhere, and loading never changes a draw. Offers are drawn once per lot and stored in `run.offers`, so leaving a house does not change them.

## 8. Runs and households (meta package)
`Run` = one litter, district, country, Eclipse... `runs.ts` holds one row per run (lots, Pace, Van, hardness, shelves, floors, posts, commissions). `HouseOrder` = what a household builds, `RunOrder` = what the next run is; both can be queued. Any household may take any job. `afterHouseStep` in `flow.ts` runs after every event and action and must be cheap when nothing happened. End of a house: rewards, stars per major **and era** (`MajorProgress.stars[era]`), `history`, counters (`bump`) -> `seen`, then the next order. Offers store their estimate, the slowest pays +1 Key.
Unlocks: `from: 'H:3'` in content; `bump(g, 'H', 3)` is the only way things appear. Nothing polls.
Moonlight, Key ring, Quiet Plots, exam payouts: numbers in `BALANCE`.

## 9. Automation
`nextMove(house): Move | null` with a time `at`, a pure function of state. Stock: smallest `max(0, c-C)/I + c/(I(g-1))`, never what delays the goal. Sweep: `rubble gain / Knead effect lost` above `sweepGain` (definition is ours, see 17). Packing: once the rest of the order is paid for, sweep every shelf above `packGain`. Conditions of Auto-Sweep are fields of `Policy`. `stockEvery` = reaction time; it makes bots human.
Owned automations plus presence give the effective policy (`policyOf`); while `away`, the human stocks and Topples, drafts take the Taste List, then the first card. Standing Orders and House Rules change plan, kit and policy at loop starts, in `flow.ts`, with `byPlayer = false`.

## 10. Time, absence, saves
`Session.tick()` ten times a second: `gap = now - latest`, where `latest` is **the latest clock value ever seen**, stored in the envelope as `at`. Clock back = nothing until it passes `latest`. Gap up to 10 min: played in full. Longer, page open or not: absence, `min(gap, 36 h) x credit`, in 8 ms pieces with progress; nothing is saved until it is complete.
Envelope `{ v, at, sum, data }`, FNV checksum. Slots `cat_idle_game:save` and `cat_idle_game:admin:save`, each with `.bak` and `.corrupt`. A newer version is never overwritten. NaN or Infinity refuses to save. The origin is shared with other games: only our own keys, never `clear()`.
Autosave every 10 s, on hide and pagehide. `sanitize` fills new top-level fields from a fresh game; `MIGRATIONS[n]` only for changes that need code; one fixture per released version in `tests/fixtures/saves/`. An import sets `at` to now, so it earns no absence.
Still to build (W9): Web Lock for a second tab, export and import UI hooks, deep sanitising, absence report.

## 11. Numbers on screen
Engine values stay below 1e200 (`EngineError` at 1e250). A house carries `decades`; `fmt(value, decades)` adds them in log space: 1,234 / 12.3 M / 1.23e45 / e1,234. Only `format.ts` knows this. Never compare shown numbers.

## 12. UI bridge
`frame` ticks 10 times a second. `house = computed(game.view(shown))` is read once per frame. Components select from it with `useComputed`; a selector that returns the same value stops there, so nothing renders. Fast numbers go into JSX as `{signal}`. Lists select their length or a joined string of ids, rows select themselves. Changes only through `act(action)`; a refused action sets `refused` (`why.<reason>`). Expensive reads (Sweep preview, breakdown, estimates) only while visible; plan estimates at most 2-3 per frame.
The breakdown shows four groups: House (push, loop, shelf, rubble, lean), Cats (cat), Habits (bonus, rule), You (extra); the product is the income (tested).
Animation: transform and opacity only, driven by events from `onEvent`, never by reading state per frame. Respect `prefers-reduced-motion`.

## 13. Admin
Lazy chunk `src/admin/`, PBKDF2 gate (tech.md 7), own slot. Hooks that exist: `session.speed`; `game.advance(dt)` to skip; `game.s` + `Game.load(structuredClone(s))` to set state; `startHouse(game, hh, spec, order)` for any house by seed; saves as checkpoints. The meta package exports `forceRun(game, RunOrder)` for any prestige. No admin code in the engine.

## 14. Simulator and budget
`Bot { id, decide(game) -> next look }` uses only `dispatch`, views and forks. `simulate(bot, { seed, maxHours, stop, from })` returns loops, houses, unlock times, events. `npm run sim`, `npm run calibrate [-- --write]`, `npm run bench`.
| Budget | Limit | Measured on this PC (Node 24, 3 households, automation on) |
|---|---|---|
| 300 game hours, 3 households | 30 s | 4.0-7.7 s in 3 runs, 435,000 steps, 1,816 loops |
| 36 h absence | 2 s | 0.5-1.0 s in Node; **not** measured in a browser with 3 households |
| one plan estimate | 2 ms | 0.3-1.1 ms |
| script, gzip | 150 kB | 28 kB (slice) |
Calibration is a reference implementation. It agrees with the sample row for 3 to 5 shelves within 0.13 and is off by 1.1-1.4 decades at 7 and 8; probably because the reference player does not search its Sweep threshold yet (**unverified**). **Do not run it with `--write` before W4 has rebuilt the reference player.**

## 15. Errors
Bad input is a `Result`, never an exception. A broken promise of the engine (unknown source, missing rule, illegal automated move, timer that stands still, income out of range) throws `EngineError`: the session stops ticking and saving, shows the message, offers the backup (W5, W9). Storage errors set `session.problem` and show a visible notice.

## 16. Tests
| What | Where | Owner |
|---|---|---|
| Exactness, bit for bit: 6 houses x 5,000 cuts, frames, chunks, reloads; Pace symmetry; determinism (E-14.2-4) | engine/exact.test.ts: **every new rule adds a house here** | W1 |
| Rules, Packing, floors, cap, breakdown = income | engine/house.test.ts | W1 |
| Purity, pending rules | engine/pure.test.ts | W1 |
| Treat, touched, refusals, kit | engine/game.test.ts | W2 |
| Ids unique, texts complete, sentences find their numbers | content/ | W3 |
| House 1 times, trait check, ladder (E-14.5-12) | sim/ | W4 |
| Save round trip, backup, newer, slots, clock tricks (E-14.14) | save/ | W9 |
| Real page: play, reload, no console errors, no sideways scrolling | e2e/ | W5, W6 |
Long simulations are npm scripts, not part of `npm test` (under 10 s).

## 17. Open points and contradictions in the spec
1. **When does an early draft work?** The review opens it during the Van. Built: a pick works at once, in the running loop too.
2. **Sweep gain** is not defined in the GDD. Built: rubble gain / Knead effect lost.
3. Packing at splash: only shelves that were swept (Domino included) count as packed.
4. "Above/below": GDD 6 says order of goods, the prototype used places and all numbers were measured with it. Built: places.
5. `stareFar` from several sources: built as maximum.
6. Zoomies in house 1: the GDD timeline starts charging at the first Topple, the prototype at once. Built: first Topple.
7. "New Moon" names both a layer and the first phase; GDD 14 calls phases runs, E-6 lots. Rename one.
8. E has no rows for 3 posts with 10 shelves (Towers), 5 posts with 10 and 12 shelves, the new customs and Wobbly Tower.
9. Local Habits of the replaced customs (Clearance, Old Dust, Restless Paws) and their stamps were designed for the old rules; check that they still fit.
10. `cat_dumpling` text ends in "this sen": read as the joke, kept.
11. Habit correction beyond 8 Habits (second floor): built as continuing; with a cap of 8 it probably has to stop there.
12. House 1 with the slice bots: optimizer 36, active 41, casual 45 min. The review measured 25, 36, 56. Slice bots only know three Habits and simple plans; not a statement about balance.

Learned while building:
- `max` instead of the prototype's `set` makes sources independent of order. Do not bring `set` back.
- A chained Sweep must not start new echoes in both directions, or two shelves bounce forever. An echo keeps its direction.
- Two echoes can land at one moment, so "a timer must increase" is a wrong check. The guard counts repeats instead.
- Playwright wants its own Chromium build. Locally the config uses the installed Chrome (`channel: 'chrome'`); CI downloads the matching one.

## 18. Work packages and file ownership
A file has one owner. Two packages never edit the same file. Everybody runs `npm run check` before handing over.

| # | Package | Files | Input | Done when | Needs |
|---|---|---|---|---|---|
| W1 | House engine | src/engine/types.ts, sheet.ts, rng.ts, house/*, tests/engine/{exact,house,pure}.test.ts, tests/helpers.ts | GDD 3, 5, 6, 7, 10-14 (rules), review F2, F3, F5, M5 | PENDING in pure.test.ts is empty; Dash action hook, Ditto, Boo; each rule in exact.test.ts; bench within budget | - |
| W2 | Meta layers | src/engine/meta-types.ts, game.ts, index.ts, meta/*, tests/engine/game.test.ts, tests/meta/* | GDD 4, 8-18, 20; ECONOMY E-4 to E-9 | every Action has a handler; MetaViews complete; a scripted bot reaches the finale without `force` | types; W3 rows as they come |
| W3 | Content data | src/content/* except calibration.gen.ts, src/text/content.ts, tests/content/* | GDD tables, patched | all ids of the GDD in tables with text; tests for exclusions and unlock conditions | - |
| W4 | Simulator, bots, calibration | sim/*, src/content/calibration.gen.ts, tests/sim/* | ECONOMY E-5, E-10 to E-15, incremental-math.md | reference player rebuilt, EASE complete, all profiles play to the end, E-14 as tests, parallel seeds | W1 rules; full ladder: W2 |
| W5 | UI shell and house screen | src/main.tsx, src/ui/{App.tsx,bridge.ts,house/*,styles/*}, src/format.ts, src/text/{index,ui}.ts, e2e/house* | GDD 19, 22 | playable house 1 on a phone, breakdown, previews, toasts, settings, accessibility | - (W7 for looks) |
| W6 | UI meta screens | src/ui/meta/*, src/text/ui-meta.ts, e2e/meta* | GDD 8-18, 22 | every outer action reachable; offers, Keys, cats, town, tour, sky | meta-types; real data: W2 |
| W7 | Art, scenes, animation | src/art/* | GDD 23, 26 | seeded SVG cats, goods, 4 postures, scenes; `<CatArt>`, `<ShelfArt>`, `<Scene>` take plain props | - |
| W8 | Sound | src/sound/* | tech.md 8 | `play(event)` on GameEvent, volume, mute, voice limit | - |
| W9 | Save and offline | src/save/*, src/app/*, tests/save/* | tech.md 4, 5; 10 above | lock, import and export, deep sanitise, report, damaged state path | - (report: W2) |
| W10 | Admin | src/admin/* | 13 above, tech.md 7 | time, skip, state, checkpoints, house by seed, force any run; own slot | W2, W9 |
| W11 | CI, deploy, README | package.json, lock, tsconfig*, vite and playwright config, index.html, .github/*, README.md | tech.md 6 | push runs tests, then deploys | - |

**Order.** Wave 1, parallel: W1, W3, W5, W7, W9 (+ W8, W11, small). Wave 2: W2 can start with wave 1 on the types and needs W1 and W3 to finish; W6 follows W2's views; W4 rebuilds the reference player as soon as W1's rules exist. Wave 3: W10, full ladder in W4, balance.
Critical path: W1 -> W4 calibration -> W2 finale -> W4 ladder (240 h floor). First milestone for the user: one Town house with two floors, Packing and Tide on a phone (W1 + W5), as the review asks.

State on 2026-12-23: `npm run check` passes (60 tests), `npm run e2e` passes (phone, desktop), `sim`, `calibrate`, `bench`, `dev` run. Built: house 1 with all four postures, 3 Habits, 6 rules, saves, absence, bare page. Not built: everything marked `notImplemented`.
