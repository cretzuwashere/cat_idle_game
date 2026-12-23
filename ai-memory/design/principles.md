# Design principles (synthesis of research, 2026-12-23)
Sources: ../research/*.md. Items marked (I) are inferences to be verified by the simulator.

## The feeling to recreate
1. Loop length stays roughly constant while the exponent jump per loop grows.
2. After a reset the old peak returns in at most half the time.
3. EVERY reset gives a new object or rule, never only a multiplier.
4. Price steps differ strongly between tiers, so a goal seconds away and one minutes away are both visible.
5. The next requirement AND its reward are visible early.
6. Growth is seen as a place that changes, not just a number.
7. Outer layers delete inner chores: automate a reset after 3-5 manual ones, then give conditions.
8. Challenges flip the habit the player has automated.

## Where we must beat the references
9. Real decisions from the first 10 minutes, not only Buy Max.
10. Levels change the best STRATEGY: 1 major rule trait + 0-2 minor, difficulty budget, incompatibility list, reward scaled to difficulty, each trait has a counter, bot-checked solvable and non-trivial.

## Hard targets
- LENGTH: see 01-ten-days.md (>=240 h). First buy <1 min. First prestige <=1 h (earlier is better).
- Something new at most every 20 min (I); a choice/challenge/automation at most every 60 min (I); a new system at most every ~3 h (I). First 2 h much denser.
- Second-best build within 1.5x of the best; any sensible build within 3x; free respec (I).
- Peak numbers below 1e280 (native doubles).
- Income/sec, multiplier breakdown and ETA always visible.
- No clicking marathon needed; random lumps never above ~20% of income.
- No deadlock after a reset. Starting capital never counts toward prestige gain.

## Economy shape
alpha (sum of ln value/ln cost) < 1. G = tiers/(1-alpha). a = qG in 1.3-1.5; L = a*b in 0.60-0.80; G_next = a/(1-L). Prefer finite shops/softcapped bonuses over unbounded linear per-point bonuses.

## Scope guard
Headless deterministic engine, native doubles, Preact UI, procedural SVG/canvas art, no external assets. About 10-12 large, 45-60 medium, 120+ small unlocks. A mechanic must be explainable in one sentence and simulatable by a bot.
Must not resemble Purrpetuity (14 linear generators + upgrades + 2 layers).
