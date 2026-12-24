# AI memory index — Cat Idle
Read STATUS.md first, then DECISIONS.md and CONTRACTS.md, then the notes for your topic.
Only the orchestrator edits INDEX, STATUS, DECISIONS, CONTRACTS. Everyone else writes in research/, design/ or reports/.
This repo is PUBLIC: no passwords, tokens or personal data.
- research/twisty-infinity.md — layers, pacing, feel of the main reference (played ~35 min)
- research/level-structure.md — Deforest a Planet planets + trait taxonomy + fairness rules
- research/incremental-math.md — formulas, tuning recipe, simulator requirements, traps
- research/engagement.md — cadence, challenges, why players quit, 15 cat behaviours as mechanics
- research/tech.md — stack, versions, saves, offline, Pages, admin password, sound
- design/principles.md — synthesis; the brief every design must satisfy
- design/00-direction.md — chosen concept and engine (binding)
- design/01-ten-days.md — length target >10 days (binding, overrides older hour figures)
- design/concept-a,b,c.md — the three source concepts
- design/GDD.md — all rules and content (wins for rules)
- design/ECONOMY.md — all formulas and numbers (wins for numbers), invariants, knobs, what is unproven
- reports/design-review.md — independent critique with measured evidence and patch list (accepted)
- design/ARCHITECTURE.md — code structure, API, work packages and file ownership
- CONTRACTS.md — rules for every worker
- reports/T2-feel.md — first 30 minutes as a player: diary, top 10 improvements, what to keep
- reports/T1-edge.md — attack on saves, clock, tabs, input: 5 major, 4 minor, long list of what held up
- reports/W2-todo.md — open items of the meta layers after the first agent hung (parts A and B)
- reports/W2.md — meta layers: final state shape, queues, calls, crews, open points
- reports/W2b.md — house specs: bonus rule and its limits, side crews, tool weights, card times (accuracy, pieces, lag, one budget for all counting: src/app/spare.ts), weights per loop, counts per run, CPU time of every test file and what each shortened test proves

## All reports
- `reports/W1.md`, `W1-rules.md` house engine; `W2.md`, `W2b.md`, `W2-api.md` outer layers and time estimates; `W3.md` content and texts; `W4.md` balance, bots, hours, known misses.
- `reports/W5.md` house screen; `W6.md` outer screens; `W7.md` art; `W8.md` sound; `W9.md` saves; `W10.md` admin panel.
- `reports/T1-edge.md` edge cases; `T2-feel.md` first 30 minutes; `T3-stages.md` every stage in the browser; `P1-perf.md` performance.
- `reports/R6-R7-notes.md` the steps after a house, Keys, doors, Street (0.4.0): how they work, what is hidden until when, traps.
- `reports/R4-notes.md` cards, names and shadows of new cats (0.7.0): state, traps in tests, what is open.
- `reports/F1-feedback.md` **the owner's first real play**: every point checked, release list R1-R10, order in which systems appear.
