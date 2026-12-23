# W2 to-do (2026-12-23 13:10, written by the orchestrator)
The first W2 agent hung at 08:02 in a tool call; none of the later requests reached it. All of them are collected here. Decisions: D-017 to D-024.

## Part A: flow, lots, actions, unlocks, tests (src/engine/meta except spec.ts)
A1. The front household may haul ropes (`job()` in `whyBuild`, run kind `moon`); it idled 24-31 h in New Moon.
A2. `refillQueues` / `defaultOrder` / automatic queues: a household with legal work never idles when its automation or the queue could choose it. A side household never takes the LAST open lot of a district automatically (by hand it stays allowed). No deadlock: when only the last lot is open, the front takes it if its settings allow.
A3. Union Rules (D-018): automation and saved plans seat at most half of a household's available crew (rounded up) per loop; rested/tired visible in the view.
A4. A lost Quick Call can be retried or sent away (action + view flag); it must not block its place on the board.
A5. DECIDED: the engine already gives 3 queue places from house 2 on (GDD 8.1, BALANCE.queue L:1 = Street 1). Only the UI hid them (Street.tsx, W6 fixes). W2 adds a test only.
A6. `tests/meta/road.test.ts`: its setup exceeds the 10 s hook limit on a busy or slow machine. Split into independent parts/files, make the play cheaper, generous explicit timeout for the rest (CI is ~4x slower). No check may be dropped. Goal: no file above ~6 s here when idle.
A7. Finding of the first agent, unfinished: a house nobody ever sat down in needs a legal plan; `makesRoom` in house/automation.ts and `phantom` estimates (its trial line: `if (h.st.phantom) return 1;`). Judge it, tell the orchestrator if W1 must change something.
A8. Write reports/W2.md: final state shape, all new fields, open points. New state fields: a line in src/save/sanitize.ts and tests/save/rich.ts.

## Part B: spec.ts, schema.ts, balance.ts, estimates
Trial patch of W4 to start from: scratchpad/w4/w2.patch (passes no tests yet; judge it, own the result).
B1. Move `easeOf` from sim/ease-rule.ts (current version: two laws in either order) into src/engine/meta; the engine must not import from sim/. sim/ then imports it from the engine.
B2. STAIRS table instead of STAIRS_LANDING: rule flag `noPack` -> STAIRS.noPack whatever the laws; else no law -> STAIRS.none; else the lowest value of its laws.
B3. `RunDef.side?: number` (default 1): push = hard * (isSide(hh) ? side : 1) / allow, for everything household 1 or 2 builds. Frozen in the HouseSpec, included in the estimate shown.
B4. `BALANCE.toolWeight: Record<ToolId, number>`; New Moon and finale: allow = row.allow * product of weights of tools still in use; a signed contract's tool counts as away; independent of order.
B5. Estimate: `rankPlans(house, 0, 12)[0]` instead of the first candidate; export `rankPlans` from src/engine/index.ts.
B6. `estimateHouse` blocks the page 0.6 s at the end of a house in Eclipse 2. No single event above 50 ms on this PC in any era: lazy, cached by spec, or split per offer. Results must not depend on when they are asked (determinism, any time cut).
B7. NOT YET: `LoopSpec.weight` (loop weight by shelves). Wait for the release.
