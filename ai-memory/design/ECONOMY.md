# ECONOMY
2026-12-23. All formulas and numbers, edited by hand; rules live in [GDD.md](GDD.md). The shipped data in `src/content` becomes the source of truth for numbers. Measured values come from the frozen prototype `proto/` and from scratch copies of it made for the design review.
"Measured" = run; "set" = chosen; "estimate" = not run. **CALIBRATE** = start value, must be replaced by the calibration tool (list: E-5.1). **TBM** = to be re-measured with the real engine: the old figure is not valid any more. Unless marked otherwise, measured values are for one loop, one floor, without Packing.

## E-0 The one idea behind the balance
The house is a product engine: small changes give huge numbers. So nothing in the outer game feeds back into the inner one without a bound:
1. each house is **weighed**: its push is set so that a reference player needs the target time (E-4 to E-6);
2. each loop has a **floor** (the Van) and a **ceiling** (the Lean);
3. player power (build, plan, souvenirs, stars...) moves the time between floor and ceiling, never outside.
Consequence for engineers: inside a house all numbers stay below about 1e135 (native doubles). Big numbers are the display weight `D(a)`, added as an exponent. Nothing needs a big-number library.

## E-1 Income
```
income = pushE * 3^tp * TB * PROD_i( v_i^(n_i*vExp) * R_i ) * PROD_c( effect(c) ) * FLAT * LEAN * TRAITGATE
pushE   = engine push of the house (E-6), divided by Pace
j       = loop number of this floor = first number of shelves + Topples on this floor
          (= open shelves, except in Studio Flat and The Plateau, where shelves stop at 4 or 6 and need goes on)
tp      = j - 2 (so a floor that starts with 5 shelves starts at tp = 3, upstairs again)
h       = Habits the nominal player holds in this loop, at most 8:
          ground floor j - 2;  upper floor (last - 1) + (j - first)
          Shared Cupboard: number of this household's house in the district;  Flea Market: 4 after the first draft
          houses without Habits: 0.  Extra drafts from the kit do not count
TB      = 10^( E(j) - 0.068*h + stairs )       Topple bonus table (E-5); stairs = 0 on the ground floor (E-5.1)
effect(c) = e(c)^(1 + sum over staring cats: x at distance 1, x*far at distance 2),  x = 0.5 + bonuses
e(Shove)= 1 + 0.04*shoveMul*(pos + shelfBonus)*min(60 + capBonus, N)
          N = n_i + 0.5*sweptItems_i [Muscle Memory] + 0.6*n_(i+1) [Weight Behind It] + flat item bonuses
e(Knead)= 1 + 0.3*kneadMul*min(step, items + flat item bonuses)      step 0..20, +1 every 10 s * Pace * bonuses
e(Stare)= e(Nap) = 1 unless a Habit says otherwise
temperament/quirk "bonus xq": e -> 1 + (e-1)*q
FLAT    = product of: (1 + sum of "per standing item" * items), (1 + sum of "per Sweep this loop" * sweeps that raised their rubble), Quartet, One Mind, Full Cast, first-minute effects
LEAN    = 2^(1 + floor((tLoop - L*Pace)/(60*Pace))) once tLoop >= L*Pace, else 1;  L = 600 s, house 1: 420 s
TRAITGATE = 0 while a rule stops pushing; 0.01 under Heatwave with too few Naps
at a Topple: R_i -> R_i^x,  x = min(0.7, sum of carry exponents);  boxed shelves: max(x, 0.5);  the new top shelf: 1
```
Carry exponents: Keepsake 0.5; Packing 0.5, or 0.65 with Old Dust (maximum, not added). The Echo Valley stamp is no carry effect: it leaves rubble one shelf up at x0.2 exponent. Always Landing is a law of its own (keeps all rubble) and not under the 0.7.
Zoomies per second = `min(1/20, (1 + SUM naps 1.5*q*stareFactor*10/(10+items)) / (150*chargeMul)) / Pace`.
Per new item (above the shelf's highest count of this loop): Busy Paws 0.02, Restless Paws 0.012, Restocking 0.006, Spare Hose 0.006; they add.
Bank = max(price of one Sweep, set value + sum of changes). At most 200 automated actions per household and moment, then a rest of at most 1 s x Pace (GDD 3.4).
Closed Doors / Wet Paint remove the whole factor `v^n * R` of the shelf, not the cat's effect. The Tide removes both.

## E-2 Shelves
Price of item n (0-based): `p_i * r_i^n / discounts`. Factor per item v. `alpha_i = ln v / ln r`.
| i | shelf | v | p | r | s | alpha_i | running alpha |
|---|---|---|---|---|---|---|---|
| 1 | Coffee Table | 1.15 | 5 | 1.84 | 0.22 | 0.229 | 0.229 |
| 2 | Side Table | 1.28 | 45 | 4.46 | 0.24 | 0.165 | 0.394 |
| 3 | Bookcase | 1.38 | 90 | 13.2 | 0.26 | 0.125 | 0.519 |
| 4 | Kitchen Counter | 1.48 | 2300 | 62 | 0.28 | 0.095 | 0.614 |
| 5 | Mantelpiece | 1.6 | 4.9e5 | 684 | 0.3 | 0.072 | 0.686 |
| 6 | Wardrobe Top | 1.75 | 5.7e10 | 26200 | 0.32 | 0.055 | 0.741 |
| 7 | Attic Beam | 1.95 | 1.1e17 | 5.56e6 | 0.34 | 0.043 | 0.784 |
| 8 | Chimney Ledge | 2.2 | 2.2e31 | 6.07e9 | 0.36 | 0.035 | 0.819 |
| 9 | Low Cloud | 2.3 | 1e41 | 1.14e12 | 0.38 | 0.030 | 0.849 |
| 10 | Weather Balloon | 2.4 | 1e52 | 1.21e14 | 0.4 | 0.027 | 0.876 |
| 11 | Old Satellite | 2.6 | 1e64 | 1.95e17 | 0.42 | 0.024 | 0.900 |
| 12 | The Moon's Shelf | 2.8 | 1e78 | 1.96e21 | 0.44 | 0.021 | 0.921 |
Prices of shelves 1-8 are solved in house 1 (active profile, 390 s per loop). Prices of shelves 9-12 are placeholders inside E(k): they are only used with a calibrated TB.
`rubble_i after Sweep = max(R_i, v_i^(n_i*vExp*S_i))`, `S_i = min(0.8, s_i*sMul + bonuses)`; Glass House uses 1.3 for all; Thick Carpet multiplies instead of max.

## E-3 Goal and Van
`need` for the top shelf: 3 (k = 2-7), 2 (k = 8-12). Studio Flat (4 shelves) and The Plateau (6 shelves): `3 + (j - 4)` and `3 + max(0, j - 6)`; so the count starts again upstairs. Waiting time after each top item: `V * Pace / (need-1)`; V = 100 s in house 1, Litter streets, Dares, Quick Calls and Rematches; 150 s in Town and Tour; 180 s in Eclipse and New Moon; 60 s in the finale; none in Stroll and Old Address. Towers use the V of the current run. Bonuses may lower V to no less than 60%.

## E-4 Loop target and Pace
Nominal loop = 300 s x Pace: what the reference player needs at hardness m = 1 with no kit and **without Habits** (that is how E-5 is measured). Whole houses with Habits, automation and the step rules, still without a kit, take less (measured 2026-12-23, `node sim/houses.ts --stairs=-1`, share of the nominal time): with one major optimizer 0.78, active 0.87, casual 1.41; with two majors 0.71, 0.91, 1.44. Nominal house time = loops of all floors x 300 s x Pace. Star 2 par = share x nominal: 0.7 where V = 100, 0.8 where V = 150, 0.9 where V = 180. Reason: the Van alone takes a third, a half, 0.6 of a nominal loop.
Pace multiplies: Zoomies charge time, Knead step time, trait/custom/law timers, Van, Lean, all "30 s" and "60 s" effects. Because push is divided by it, a house at Pace 4 plays exactly like the same house at Pace 1, four times slower (time-scaling symmetry; assert it in a test).
| Runs | Floors | Pace |
|---|---|---|
| House 1, street 1, Dares, Quick Calls, replays | 1 | 1 |
| Litters 2-6 | 1 | 1.1, 1.3, 1.5, 1.8, 2.1 |
| Districts 1-8 | 2 | 1.4, 1.6, 1.8, 2, 2, 2.2, 2.3, 2.5 |
| Countries 1-8 | 2 | 2.5, 2.5, 2.6, 2.6, 2.7, 2.7, 2.7, 2.7 |
| Eclipses 1-4 | 2 | 2.95, 2.95, 2.9, 2.9 |
| Phases | 2 | 3.15 |
| Finale | 1 | 1.2 |
Side households: 1.5 x the Pace of the current run, whatever job they do. Towers: 1 floor, 16 (12 with Night Express). From the first district two floors at half the former Pace: same nominal hours, twice the loops, half the waits. **Pace is not a tuning knob for length** (E-15).

## E-5 Topple bonus (the calibration table)
`E(world, majors, posts, k)` = log10 of the push that makes the reference player finish the loop with k open shelves in 300 s. `k` is the loop number j of E-1. The same rows serve both floors. Smoothed so that the shown Topple bonus never falls below about x1.5: `E(k+1) >= E(k) - 0.23`.
Shown to the player as "Topple bonus of this house: x...", `3 * 10^(E(k+1) - E(k) - 0.068)` (without the 0.068 once the nominal player holds 8 Habits). At the stairs the card shows no bonus.
**Measured on the real engine 2026-12-23** (`npm run calibrate -- --write`, 13 min on 14 threads; `sim/reference.ts`, `sim/ease.ts`, `sim/rows.ts`), with Packing on, the Van of the era, no Habits, no kit. 961 rows in 48 worlds, 5,677 cells, in `src/content/calibration.gen.ts` (12.7 kB gzip). The tables below are an extract.
- **Reference player**: ranks 60 plans, changes one thing at a time, compares six Sweep rules; buys at once, like Auto-Stock. A row is played along a floor, so boxes and left-over Zoomies are part of E. Time is a staircase in E (dawn, whole purchases), so E comes from a line through nine points.
- House 1 does not use the table: TB = 1 for every k, and the prices carry the balance (E-2).
- **Exact rows** exist for: every major without a world (3 to 6 posts); every law, custom, capital, phase, Dare and Quick Call; law x major, custom x major, capital x major; all pairs of majors (3, 5, 6 posts); law x pair of majors; two laws at once; Union Rules, Guest Room.
- **Rule for everything rarer** (three majors, custom with two majors): the world, plus what each major changes in it, plus what each pair of majors changes together (`sim/ease-rule.ts`, to be taken over by `meta/spec.ts`). Error over 40 triples: median 0.42 decades, 90% below 1.91. The former rule (weight 0.7 for further majors): 0.64 and 3.43, at worst 11.4.
- Majors that take turns (Duplex) need no pair: each loop uses the row of the major that rules it.
- **Stairs** (decades added to every loop upstairs, C-12), export `STAIRS`: no law -1, Things Fall Up -0.95, Nothing Breaks -0.6, Always Landing -3.2, Fresh Dough -1.1. Measured with whole houses: the upper floor then takes 0.9 to 1.1 of the ground floor. Without them it took 0.6 to 0.7.
- Rope houses: the row of their phase contract with 3 posts.

| major | k=3 | k=4 | k=5 | k=6 | k=7 | k=8 | k=9 | k=10 | k=11 | k=12 |
|---|---|---|---|---|---|---|---|---|---|---|
| no trait (3 posts) | -0.62 | -0.8 | -0.56 | 0.38 | 0.93 | 1.06 | 0.97 | 0.82 | 0.59 | 0.36 |
| Heatwave (3 posts) | -0.22 | 0.02 | 0.38 | 0.87 | 1 | 0.97 | 0.94 | 0.74 | 0.51 | 0.28 |
| Wobbly Tower (3 posts) | -0.62 | -0.73 | -0.44 | 0.62 | 1.41 | 1.45 | 2.26 | 3.83 | 4.75 | 5.15 |
| Library Below (3 posts) | -0.62 | -0.76 | -0.51 | 0.44 | 1.17 | 1.59 | 2.35 | 2.12 | 1.91 | 1.68 |
| Glass House (3 posts) | -0.62 | -0.85 | -0.93 | 0.41 | 0.18 | 0.03 | -0.2 | -0.43 | -0.48 | -0.71 |
| Musical Shelves (3 posts) | -0.22 | 0.07 | 0.4 | 0.88 | 1.06 | 1.16 | 1.35 | 1.12 | 0.89 | 0.66 |
| Closed Doors (3 posts) | -0.62 | -0.37 | 0.81 | 3.83 | 8.04 | 11.8 | 15.98 | 21.41 | 27.32 | 34.41 |
| Wet Paint (3 posts) | 0.17 | 0.75 | 1.41 | 2.37 | 2.82 | 2.76 | 2.74 | 2.58 | 2.35 | 2.12 |
| Studio Flat (3 posts) | -0.62 | -0.8 | -0.95 | -0.86 | -0.89 | -0.95 | -0.94 | -0.93 | -0.97 | -0.86 |
| Vacuum Day (3 posts) | -0.62 | -0.8 | -0.54 | 0.47 | 1.38 | 2.25 | 4.4 | 5.85 | 7.48 | 10.55 |
| Stage Fright, Reversed (3 posts) | -0.39 | -0.4 | 0.26 | 1.2 | 1.67 | 1.77 | 2.05 | 2.14 | 1.91 | 1.68 |
| Night Shift (3 posts) | -0.44 | -0.64 | -0.42 | 0.06 | 0.1 | 0.92 | 0.69 | 0.46 | 0.23 | 0 |
| Thick Carpet (3 posts) | -0.41 | 0.06 | 1.34 | 2.64 | 2.41 | 2.8 | 2.57 | 2.34 | 2.11 | 1.88 |
| no trait (4 posts) | -0.7 | -0.93 | -0.88 | -0.14 | 0.09 | -0.14 | -0.06 | -0.13 | -0.36 | -0.59 |
| Heatwave (4 posts) | -0.29 | -0.52 | -0.21 | 0.34 | 0.46 | 0.23 | 0.1 | -0.13 | -0.36 | -0.59 |
| Wobbly Tower (4 posts) | -0.7 | -0.93 | -0.79 | 0.1 | 0.68 | 0.45 | 1.34 | 2.55 | 3.42 | 4.26 |
| Library Below (4 posts) | -0.7 | -0.93 | -0.89 | -0.12 | 0.39 | 0.31 | 0.08 | 0.25 | 0.59 | 0.36 |
| Glass House (4 posts) | -0.7 | -0.93 | -1.16 | 0.08 | -0.15 | 1.71 | 1.48 | 5.26 | 5.03 | 6.69 |
| Musical Shelves (4 posts) | -0.35 | -0.29 | 0.17 | 0.56 | 0.77 | 0.85 | 0.78 | 0.6 | 0.37 | 0.14 |
| Closed Doors (4 posts) | -0.7 | -0.93 | -0.4 | 1.49 | 4.17 | 6.73 | 9.93 | 13.08 | 17.8 | 22.69 |
| Wet Paint (4 posts) | 0.1 | 0.7 | 1.38 | 2.23 | 2.76 | 2.92 | 2.69 | 2.46 | 2.23 | 2 |
| Studio Flat (4 posts) | -0.7 | -0.93 | -1.16 | -1.26 | -1.29 | -1.46 | -1.4 | -1.63 | -1.57 | -1.54 |
| Vacuum Day (4 posts) | -0.7 | -0.93 | -0.85 | -0.03 | 0.56 | 1.01 | 1.83 | 2.88 | 4.17 | 6.07 |
| Stage Fright, Reversed (4 posts) | -0.46 | -0.69 | -0.32 | 0.51 | 0.7 | 0.74 | 0.79 | 0.69 | 0.46 | 0.23 |
| Night Shift (4 posts) | -0.52 | -0.75 | -0.78 | -0.49 | -0.47 | -0.61 | -0.75 | -0.98 | -1.21 | -1.44 |
| Thick Carpet (4 posts) | -0.49 | -0.23 | 0.88 | 2.24 | 2.12 | 1.89 | 1.66 | 1.43 | 1.2 | 0.97 |
| no trait (5 posts) | -0.76 | -0.99 | -1.22 | -0.85 | -0.64 | -0.4 | -0.55 | -0.65 | -0.88 | -1.11 |
| Heatwave (5 posts) | -0.33 | -0.56 | -0.21 | 0.22 | 0.25 | 0.21 | -0.02 | -0.25 | -0.48 | -0.71 |
| Wobbly Tower (5 posts) | -0.76 | -0.99 | -1.13 | -0.44 | -0.01 | 0.04 | 1.38 | 1.96 | 3.19 | 3.89 |
| Library Below (5 posts) | -0.75 | -0.98 | -1.21 | -0.81 | -0.18 | 0.56 | 1.14 | 0.99 | 1.92 | 1.69 |
| Glass House (5 posts) | -0.93 | -1.16 | -1.39 | -1.05 | -1.28 | -1.49 | -1.72 | -1.95 | -2.18 | -2.41 |
| Musical Shelves (5 posts) | -0.4 | -0.41 | -0.35 | 0.04 | 0 | -0.03 | -0.04 | -0.17 | -0.4 | -0.63 |
| Closed Doors (5 posts) | -0.93 | -0.9 | -1.13 | 0.02 | 1.76 | 3.52 | 5.14 | 7.51 | 10.93 | 15.07 |
| Wet Paint (5 posts) | 0.01 | 0.49 | 1.27 | 2.49 | 2.94 | 2.73 | 2.5 | 2.55 | 2.32 | 2.09 |
| Studio Flat (5 posts) | -0.76 | -0.99 | -1.22 | -1.45 | -1.65 | -1.71 | -1.79 | -1.76 | -1.63 | -1.6 |
| Vacuum Day (5 posts) | -0.76 | -0.99 | -1.22 | -0.71 | -0.14 | 1 | 3.09 | 4.29 | 5.06 | 9.33 |
| Stage Fright, Reversed (5 posts) | -0.57 | -0.8 | -0.89 | 0.16 | 0.97 | 1.09 | 1.24 | 1.26 | 1.03 | 0.8 |
| Night Shift (5 posts) | -0.61 | -0.84 | -1.07 | -1.06 | -1.02 | 0.07 | -0.16 | -0.39 | -0.62 | -0.85 |
| Thick Carpet (5 posts) | -0.35 | -0.58 | 0.08 | 0.95 | 1.02 | 1.75 | 1.52 | 1.29 | 1.06 | 0.83 |
| no trait (6 posts) | -0.94 | -1.17 | -1.4 | -1.36 | -1.14 | -1 | -1.09 | -1.19 | -1.42 | -1.65 |
| Heatwave (6 posts) | -0.34 | -0.48 | -0.18 | -0.39 | -0.35 | -0.35 | -0.58 | -0.81 | -1.04 | -1.27 |
| Wobbly Tower (6 posts) | -0.94 | -1.17 | -1.4 | -0.74 | -0.17 | -0.4 | 0.12 | 1.07 | 1.43 | 2.51 |
| Library Below (6 posts) | -0.94 | -1.17 | -1.4 | -1.1 | -0.72 | -0.38 | 0.24 | 0.01 | 0.47 | 0.24 |
| Glass House (6 posts) | -0.94 | -1.17 | -1.4 | -1.63 | -1.86 | -2.09 | -2.32 | -2.55 | -2.78 | -3.01 |
| Musical Shelves (6 posts) | -0.45 | -0.36 | -0.38 | -0.34 | -0.03 | -0.07 | -0.03 | -0.26 | -0.49 | -0.72 |
| Closed Doors (6 posts) | -0.94 | -1.17 | -1.4 | -1.36 | -0.2 | 0.75 | 1.9 | 3.63 | 5.25 | 7.77 |
| Wet Paint (6 posts) | -0.38 | 0.51 | 1.28 | 2.49 | 2.93 | 2.76 | 2.53 | 2.56 | 2.34 | 2.11 |
| Studio Flat (6 posts) | -0.94 | -1.17 | -1.4 | -1.52 | -1.54 | -1.77 | -1.82 | -1.79 | -1.83 | -2.02 |
| Vacuum Day (6 posts) | -0.94 | -1.17 | -1.4 | -1.2 | -0.58 | 0.74 | 2.44 | 2.79 | 4.54 | 8.3 |
| Stage Fright, Reversed (6 posts) | -0.58 | -0.81 | -0.89 | -0.28 | -0.07 | 0.15 | 0.33 | 0.24 | 0.06 | -0.09 |
| Night Shift (6 posts) | -0.79 | -1.02 | -1.25 | -1.31 | -1.07 | -0.95 | -1.18 | -1.41 | -1.64 | -1.87 |
| Thick Carpet (6 posts) | -0.77 | -0.58 | 0.12 | 0.48 | 0.25 | 0.66 | 0.43 | 0.2 | -0.03 | -0.26 |

### Rows of laws, customs, capitals, Dares, calls, phases
| world, no trait | posts | k=5 | k=6 | k=7 | k=8 | k=9 | k=10 | k=11 | k=12 |
|---|---|---|---|---|---|---|---|---|---|
| Things Fall Up | 3 | -0.8 | -0.7 | 0.04 | 0.21 |  |  |  |  |
| Things Fall Up | 6 | -1.8 | -2.03 | -2.26 | -2.49 | -2.37 | -2.6 | -2.83 | -3.06 |
| Nothing Breaks | 3 | -0.24 | 0.88 | 2.46 | 3.96 |  |  |  |  |
| Nothing Breaks | 6 | -1.24 | -0.76 | 0.21 | 1.81 | 2.77 | 3.43 | 4.16 | 4.79 |
| Always Landing | 3 | -0.17 | 0.36 | 0.87 | 0.64 |  |  |  |  |
| Always Landing | 6 | -1.17 | -1.06 | -0.54 | 0.02 | -0.03 | -0.26 | -0.49 | -0.72 |
| Fresh Dough | 3 | -0.5 | -0.01 | 0.29 | 0.74 |  |  |  |  |
| Fresh Dough | 6 | -1.86 | -2.08 | -2.01 | -2.18 | -2.06 | -1.89 | -2.12 | -2.35 |
| Butterfingers | 4 | -0.47 | 0.45 |  |  |  |  |  |  |
| Tidy Cat | 4 | 0.06 | 2.31 |  |  |  |  |  |  |
| Paws Off | 4 | -0.68 | 0.4 |  |  |  |  |  |  |
| One Trick | 4 | -0.63 | -0.01 |  |  |  |  |  |  |
| Slow Paws | 5 | -0.3 | 1.33 |  |  |  |  |  |  |
| Early Night | 5 | -1.45 | -1.09 |  |  |  |  |  |  |
| Eyes Shut | 5 | -0.94 | -0.36 |  |  |  |  |  |  |
| Fidget | 5 | -1.6 | -0.88 |  |  |  |  |  |  |
| Travel Light | 6 | -1.5 | 1.71 |  |  |  |  |  |  |
| The Last Vase | 4 | -0.85 |  |  |  |  |  |  |  |
| Three Wishes | 4 |  | -0.16 |  |  |  |  |  |  |
| Exactly Six | 4 |  | 0 |  |  |  |  |  |  |
| One Cat Job | 1 |  |  |  |  |  |  |  |  |
| Wrong Order | 4 |  | -1.24 |  |  |  |  |  |  |
| Before Lunch | 4 |  | 0.24 |  |  |  |  |  |  |
| Mystery Box | 4 |  |  | 0.45 |  |  |  |  |  |
| First Quarter | 3 | -0.54 | -0.7 | 0.01 | 0.35 |  |  |  |  |
| First Quarter | 6 | -2.39 | -2.62 | -2.85 | -3.08 | -3.31 | -3.54 |  |  |
| Full Moon | 3 | -0.41 | 3.47 | 10.37 | 15.36 |  |  |  |  |
| Full Moon | 6 | -1.37 | 1.38 | 8.84 | 15.83 | 25.21 | 33.89 |  |  |
| Leaning Moon | 4 | -0.72 | -0.03 | 0.32 | 0.75 | 0.52 | 0.29 | 0.06 |  |
| Winterland | 3 | -0.55 | 0.32 | 1.08 | 2.08 |  |  |  |  |
| Winterland | 6 | -1.53 | -1.43 | -0.6 | -0.77 | -0.46 |  |  |  |
| Frostburg | 6 | -1.47 | -1.26 | -0.05 | 0.36 | 1.03 | 2.29 |  |  |
| Ferry Coast | 3 | 2.29 | 5.8 | 6.33 | 10.15 |  |  |  |  |
| Ferry Coast | 6 | 1.92 | 5.57 | 5.82 | 9.21 | 8.98 |  |  |  |
| Port Saucer | 6 | 1.83 | 5.35 | 5.7 | 9.38 | 9.15 | 11.01 | 10.78 |  |
| Hand Luggage | 3 | -0.33 | 3.29 | 11 | 15.82 |  |  |  |  |
| Hand Luggage | 6 | -1.34 | 1.72 | 7.94 | 13.75 | 19.9 |  |  |  |
| Gate 9 | 6 | -0.79 | 3.59 | 9.89 | 17.12 | 25.54 | 33.99 | 45.88 |  |
| Echo Valley | 3 | -0.57 | -0.23 | -0.37 | -0.42 |  |  |  |  |
| Echo Valley | 6 | -1.61 | -1.46 | -1.69 | -1.49 | -1.72 |  |  |  |
| Lower Echo | 6 | -1.58 | -1.61 | -1.73 | -1.96 | -2.19 | -2.42 | -2.65 |  |
| Merry-go-round | 3 | -0.45 | 0.39 | 0.94 | 1.13 |  |  |  |  |
| Merry-go-round | 6 | -1.44 | -1.3 | -1.08 | -1.02 | -1.07 |  |  |  |
| Carousel | 6 | -1.44 | -1.3 | -1.08 | -1.01 | -1.19 | -1.31 | -1.52 |  |
| The Plateau | 3 | -0.45 | 0.29 | 0.4 | 0.67 |  |  |  |  |
| The Plateau | 6 | -1.44 | -1.3 | -1.53 | -1.58 | -1.56 |  |  |  |
| Flatminster | 6 | -1.44 | -1.3 | -1.53 | -1.58 | -1.56 | -1.75 | -1.61 | -1.84 |
| Pilgrim Road | 3 | -0.22 | 0.37 | 1.07 | 0.86 |  |  |  |  |
| Pilgrim Road | 6 | -1.31 | -1.13 | -0.67 | -0.41 | -0.06 |  |  |  |
| Long Mile | 6 | -1.31 | -1.25 | -0.55 | -0.41 | 0.34 | 0.11 | 0.25 |  |
| Union Rules | 3 | 0.17 | 1.13 | 1.81 | 1.61 |  |  |  |  |
| Union Rules | 5 | -1.2 | -0.15 | 0.38 | 0.73 | 0.82 | 0.62 |  |  |
| Guest Room | 4 | -0.79 | -0.07 | 0.24 | 0.35 |  |  |  |  |
| Guest Room | 6 | -1.44 | -1.3 | -1.15 | -1 | -0.7 | -0.93 |  |  |
| Things Fall Up + Nothing Breaks | 6 | -1.8 | -1.66 | -0.88 | -0.19 | 0.52 | 0.92 | 1.31 | 1.68 |
| Things Fall Up + Always Landing | 6 | -1.68 | -1.75 | -1.98 | -1.97 | -2.2 | -2.43 | -2.66 | -2.89 |
| Things Fall Up + Fresh Dough | 6 | -2.39 | -2.62 | -2.85 | -3.08 | -3.29 | -3.52 | -3.75 | -3.98 |
| Nothing Breaks + Fresh Dough | 6 | -1.24 | -0.82 | 1.32 | 2.27 | 3.03 | 3.75 | 4.39 | 4.81 |
| Always Landing + Fresh Dough | 6 | -1.19 | -0.22 | -0.45 | -0.68 | -0.65 | -0.82 | -1.05 | -1.28 |

### E-5.1 All calibration rows
One list for the calibration tool. Goal unless stated: the reference player needs 300 s for the loop (E-5). Run with Packing on, V of the era.
| # | What | Rows | Status 2026-12-23 |
|---|---|---|---|
| C-1 | full grid without law | none + 12 majors x 3, 4, 5, 6 posts x k = 3-12 | done, exact rows |
| C-2 | Wobbly Tower, new rule | 4 post counts, k = 3-12 | done, passes at 5 posts from 6 shelves |
| C-3 | Night Shift, one Sweep per shelf and day | 4 post counts, k = 3-12 | done |
| C-4 | laws | 4 laws x allowed majors x 6 posts (k = 5-12) and 3 posts (k = 5-8) | done, exact rows for law x major and law x pair |
| C-5 | customs | 7 rows above x 6 posts, 3 posts | done |
| C-6 | capitals | 8 rows, k = 5-11 (Flatminster 12) | done, exact rows for capital x major |
| C-7 | bylaws | Union Rules, Flea Market, Shared Cupboard, Guest Room (bank -1), 3 and 5 posts (Guest Room 4 and 6) | Union Rules (half of the team works) and Guest Room done; Flea Market and Shared Cupboard have no rule for the loop, so no rows |
| C-8 | two and three majors at once | every compatible pair, 5 and 6 posts, k = 8 and last; triples by the rule | done: exact rows for all pairs. Whole houses with pairs: optimizer 0.71 of nominal (10%-90% 0.54-1.04), active 0.91 (0.60-1.48) |
| C-9 | two laws at once (Law Cards, First Quarter) | 5 allowed pairs x no major, 6 posts | done, exact rows for the 5 allowed pairs |
| C-10 | Dares | 14 rows, posts of GDD 8.4, k = 4-6 (Vertigo 3-10) | done |
| C-11 | phases, and their ropes with 3 posts | 8 contracts | done |
| C-12 | `stairs`, decades added to every loop upstairs | one per law and one for "no law" | done, see E-5 |
| C-13 | Packing exponent and its effect | 1 number | 0.5 kept. Open: Glass House sweeps with exponent 1.3 and boxes carry half of that, so it alternates between loops that only wait and loops that are stuck (up to 7 h in a full game). Proposal: broken glass cannot be packed |
| C-14 | spread of the majors | Musical Shelves, Studio Flat, Stage Fright, Wet Paint, Vacuum Day | majors within 0.67-1.01 (optimizer), 0.68-1.19 (active) of nominal, 10%-90% |
| C-15 | per-item Zoomies | Busy Paws, Restless Paws, Restocking, Spare Hose | inside the caps (E-8) |
| C-16 | Quick Calls | 10 setups, 4 posts (One Cat Job 1) | full games: 1.7-3.5 min, with the kit. Too short, see E-6 |
| C-17 | Old Address, Stroll | surplus in decades (E-6) | full games: 0-10 min, median below 6; one of 278 min under Union Rules with Closed Doors |
| C-18 | ALLOW, side push, number of lots | E-6, GDD 10 | **fails**, see E-6 |
| C-19 | Van per era | 100, 150, 180, 60 | **open**, after C-18 |

## E-6 Address, weight, lots, hardness
```
D(a)  = SUM_{j=2..a} lotDec(era of address j)                 display weight in decades
price shown = engine price * 10^D(a);  push shown = pushE * Pace * 10^D(a)
first lot of a new run has address = best address reached (a new house of the same weight, m 2.2); lot l has address first + l - 1
pushE * Pace = m(l) * EXTRA / ALLOW(era)                      on the frontier
Rematch:              pushE * Pace = 0.55 * EXTRA / ALLOW(era of the current run)      weighed again; house 1: 1 instead of 0.55, TB = 1
Stroll, Old Address:  pushE * Pace = EXTRA / ALLOW(era of the lot) * 10^min(30, D(best) - D(a) + lotDec(era of best))
```
Lot value 10^lotDec: x100 in Litter streets, 1e4 per lot in Town, 1e8 on Tour, 1e15 in an Eclipse, 1e40 per phase. The next house weighs the same factor more: a street feels like growth because everything below the frontier becomes trivial.
**Hardness** m inside a run of n lots: `m(l) = 2.2 * 0.25^((l-1)/(n-1))`, from 2.2 (easy) to 0.55. In a district l is the order in which the lots were started, whoever builds them. An Eclipse uses n = 6; ordinary houses after the sixth lot: 0.55. Exceptions: house 1 m = 1; street 1 lots 2-9 m = 0.55; corner house and capital 0.5; commission 1; Tower 0.5; Dare 0.8; exam 0.45; Combined Ticket lots x0.6; phase 0.4; rope house 1; Quick Call 1; finale 0.55. Old Address is not a weighed lot and does not change l or n.
Measured: time falls only as `m^-0.2` to `m^-0.35` (Van, Knead and Zoomies clocks damp it). So a factor 2 mistake in m costs about 20% time.
**EXTRA** = achievements (1 + 0.01 each) x stars of the star sheet (1 + 0.01 each, at most 60 of 144) x album (1 + 0.004 each) x Night Log (1 + 0.005 per cell) x variety (1 + 0.04 per different major on the street) x Observatory x Towers (1 + 0.004 each, at most 40) x spare Keys (1 + 0.01 each, at most 40) x Moon dust (1 + 0.05 each, at most 10). For side households also x Post Office (1 + 0.15 per level, doubled as every landmark).
**Reputation** (shown) = EXTRA without variety, Observatory and Post Office.
**ALLOW** (expected EXTRA, so permanent bonuses do not shorten the game): Street 1.3, Town 1.9, Tour 2.6, Eclipse 3.5, New Moon 4.0. In New Moon also x the average value of each tool still in use (x1.2 each).
**These numbers are wrong by many decades** (first full games, 2026-12-23). They pay for EXTRA only, but Keys, souvenirs, Instincts, landmarks, stamps, cat levels and quirks are worth another 8.6 decades late in the game (E-8). Result: from the first district on the top order is affordable at once and 98-100% of a front loop is waiting for the Van. ALLOW has to cover the whole expected kit, run by run; then the Van can go down.
**What ALLOW must be** (`node sim/tune.ts --bot active --seeds 12`, 2026-12-23): a governor moves the allowance after every front house of a whole game until houses take their nominal time. Decades of push (log10 of ALLOW x average m correction), median (10%-90% over seeds and houses); in the file now 0.1 / 0.3 / 0.4 / 0.5:
| Run | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
|---|---|---|---|---|---|---|---|---|
| New Litter | 0.3 (0-0.7) | 1.0 | 1.5 | 1.9 | 1.8 | 2.1 (1.5-2.9) | | |
| Town | 2.4 (1.8-3.0) | 2.5 | 2.9 | 3.0 | 3.3 | 3.5 | 3.2 | 3.5 (2.9-4.4) |
| Tour | 3.3 (2.5-4.1) | 3.3 | 3.6 | 4.1 | 4.4 | 4.5 | 4.2 | 4.6 (3.6-5.6) |
| Eclipse | 4.6 (3.7-5.6) | 5.7 | 7.3 | 8.3 (7.0-9.8) | | | | |
**Checked with one fixed, smooth list for everybody** (`--gain 0 --until moon --allow 0.3,1,1.4,1.7,1.9,2.1,2.4,2.6,2.8,3,3.2,3.3,3.4,3.5,3.5,3.6,3.8,4,4.2,4.4,4.5,4.6,4.8,5.9,7.2,8.2`, 5 seeds each), present Van and Pace. Hours until New Moon begins:
| Bot | with this list | file as it is | loop min, median / 90% (Town, Tour, Eclipse) | Van / loop (street, Town, Tour, Eclipse) |
|---|---|---|---|---|
| optimizer | **308 (277-321)** | 133 | 6.2 / 17, 7.2 / 30, 7.8 / 23 | 53%, 83%, 87%, 88% |
| active | **345 (313-364)** | 145 | 6.5 / 23, 8.0 / 36, 8.0 / 42 | 49%, 76%, 75%, 82% |
So the floor of 240 h is reached before New Moon with 37 h to spare in the worst seed, and the room can be spent on a shorter Van and a lower Pace. No content has to be added. The optimizer finishes its houses in 0.55-0.9 of the nominal time, the active bot in 0.7-1.2.
- Side households (3 posts, no souvenirs, weaker cats) are slower at the same allowance: x1.2 in Town, x1.3 on Tour, x2 to 3.5 in the Eclipses. They need their own `hard`.
- **New Moon cannot use the allowance of the fourth Eclipse.** All 12 games were cut there because nothing was finished in front for 24 h. Cause (3 games replayed): a rope of phase 2 (three cards, Pace x1.5, 3 posts) took a side household 11 to 13 h, and three ropes on two households keep the front waiting for a day. The allowance must fall with every tool put away, ropes need their own `hard`, and the front should be allowed to haul.
- Phase 6 has no Lean, so its time has no upper bound. Not seen to fail so far, but with kits that differ by 4 decades it is the one house where a weak kit could be stuck for good. A late Lean would be a safety.

## E-7 Keys
House 1: 3. Every lot, stop, Corner House and capital: 2, +1 at three stars, +1 at 4 or more pips, +1 for the slowest of the offers; exam/corner from cards +1 per card above 1. Dare: 1. Commissions, Towers, Quick Calls, replays, ropes, phases: 0. Leaving a house: floor(2 x finished loops / loops of all floors).
Key ring at the start of a run: `min(56, 8 + 6 x runs finished)` = 14, 20, 26, 32, 38, 44, 50, 56. Helpful Human, Reflex and Cat Flap stay bought and cost nothing in later runs (5 Keys). The tree costs 56 with one branch of each pair (trunk 29, first pair 18, second pair 9). Keys above the tree: +1% push each, at most +40%.

## E-8 Budget of every bonus source
Speed-up = time of a whole floor without the bonus / with it, best plan and Sweep rule each time (`node sim/audit.ts gain`, 2026-12-23, four sizes of household, mean of three strengths of push, Packing on). A single loop can gain more, because a bonus often shortens one loop and not the next.
| Source | whole floor at 3 / 4 / 5 / 6 posts | best single loop |
|---|---|---|
| **habit** | | |
| High Paws `hb_sh3` | 1.19 / 1.09 / 1.17 / 1.19 | 1.41 |
| Muscle Memory `hb_sh1` | 1.08 / 1.02 / 1.05 / 1.04 | 1.19 |
| Follow-Through `hb_sh5` | 1.11 / 1.04 / 1.20 / 1.29 | 1.43 |
| Floor Work `hb_sh7` | 1.15 / 1.13 / 1.16 / 1.17 | 1.48 |
| Light Touch `hb_sh8` | 1.10 / 1.05 / 1.21 / 1.27 | 1.44 |
| One Big Pile `hb_sh9` | 1.14 / 1.10 / 1.15 / 1.18 | 1.41 |
| Bulk Order `hb_mx12` | 1.17 / 1.15 / 1.07 / 1.10 | 1.31 |
| Fine Rubble `hb_sw3` | 1.17 / 1.12 / 1.10 / 1.15 | 1.31 |
| Chain Reaction `hb_sw4` | 1.11 / 1.08 / 1.08 / 1.11 | 1.29 |
| Bottom Drawer `hb_sw5` | 1.16 / 1.10 / 1.13 / 1.16 | 1.40 |
| Bigger Basket `hb_na3` | 1.11 / 1.01 / 1.01 / 1.06 | 1.22 |
| Fresh Start `hb_na5` | 1.29 / 1.15 / 1.10 / 1.12 | 1.65 |
| Unblinking `hb_st2` | 1.10 / 1.15 / 1.08 / 1.13 | 1.33 |
| Long Stare `hb_st1` | 1.00 / 1.05 / 1.05 / 1.06 | 1.25 |
| Already Warm `hb_kn3` | 1.16 / 1.08 / 1.12 / 1.12 | 1.28 |
| Quick Paws `hb_kn4` | 1.14 / 1.06 / 1.09 / 1.08 | 1.27 |
| Team Lift `hb_sh4` | 1.00 / 1.00 / 1.06 / 1.15 | 1.27 |
| Splash `hb_sw1` | 1.14 / 1.11 / 1.07 / 1.08 | 1.26 |
| Power Nap `hb_na1` | 1.22 / 1.13 / 1.15 / 1.19 | 1.61 |
| Deep Pile `hb_kn2` | 1.12 / 1.10 / 1.06 / 1.04 | 1.32 |
| Price Check `hb_st4` | 1.15 / 1.22 / 1.09 / 1.11 | 1.62 |
| High Dive `hb_sw6` | 1.15 / 1.13 / 1.13 / 1.19 | 1.39 |
| Show-off `hb_sh6` | 1.12 / 1.07 / 1.18 / 1.21 | 1.45 |
| Domino `hb_sw2` | 1.22 / 1.13 / 1.10 / 1.17 | 1.58 |
| Stubborn `hb_kn1` | 1.14 / 1.17 / 1.11 / 1.10 | 1.52 |
| Judgement `hb_st5` | 1.10 / 1.07 / 1.01 / 1.07 | 1.25 |
| Cuddle Puddle `hb_na4` | 1.06 / 1.00 / 1.00 / 1.02 | 1.19 |
| Weight Behind It `hb_sh2` | 1.10 / 1.02 / 1.08 / 1.09 | 1.25 |
| Purr Engine `hb_kn5` | 1.20 / 1.14 / 1.13 / 1.10 | 1.43 |
| Dream Pushing `hb_na2` | 1.18 / 1.35 / 1.22 / 1.28 | 1.79 |
| Supervisor `hb_st3` | 1.09 / 1.16 / 1.12 / 1.17 | 1.39 |
| Air Kneading `hb_kn6` | - / - / 1.08 / 1.12 | 1.38 |
| One Eye Open `hb_na6` | 1.00 / 1.02 / 1.05 / 1.05 | 1.17 |
| Full House `hb_mx1` | 1.13 / 1.07 / 1.07 / 1.08 | 1.25 |
| On a Roll `hb_mx2` | 1.09 / 1.06 / 1.03 / 1.05 | 1.18 |
| Full Cast `hb_mx3` | 1.00 / 1.04 / 1.09 / 1.09 | 1.24 |
| Personal Space `hb_mx4` | 1.33 / 1.14 / 1.17 / 1.11 | 1.52 |
| Clearance `hb_mx5` | 1.16 / 1.17 / 1.07 / 1.03 | 1.42 |
| Morning Rush `hb_mx7` | 1.15 / 1.13 / 1.12 / 1.09 | 1.35 |
| Old Dust `hb_mx6` | 1.07 / 1.05 / 1.05 / 1.11 | 1.27 |
| Tall Pile `hb_mx8` | 1.17 / 1.16 / 1.09 / 1.17 | 1.70 |
| Side Door `hb_mx9` | 1.04 / 1.01 / 1.09 / 1.07 | 1.29 |
| Restless Paws `hb_mx10` | 1.28 / 1.12 / 1.13 / 1.17 | 1.58 |
| Lean On Me `hb_mx11` | 1.08 / 1.06 / 1.04 / 1.03 | 1.17 |
| **souvenir** | | |
| Magnifying Glass `sv_glass` | 1.14 / 1.09 / 1.07 / 1.14 | 1.33 |
| Spare Hose `sv_vacuum` | 1.12 / 1.06 / 1.07 / 1.09 | 1.34 |
| Library Card `sv_library` | 1.13 / 1.15 / 1.08 / 1.08 | 1.41 |
| Rug `sv_studio` | 1.12 / 1.05 / 1.08 / 1.11 | 1.28 |
| Wind-up Mouse `sv_restless` | 1.08 / 1.03 / 1.05 / 1.08 | 1.20 |
| Desk Fan `sv_heatwave` | 1.12 / 1.10 / 1.05 / 1.09 | 1.42 |
| Lint Roller `sv_clingy` | 1.17 / 1.16 / 1.09 / 1.17 | 1.70 |
| Googly Eyes `sv_watched` | 1.10 / 1.15 / 1.08 / 1.13 | 1.33 |
| Moon Lamp `sv_night` | 1.10 / 1.04 / 1.00 / 1.05 | 1.24 |
| Loft Bed `sv_carpet` | 1.10 / 1.05 / 1.04 / 1.07 | 1.20 |
| Plumb Line `sv_topheavy` | 1.18 / 1.18 / 1.09 / 1.02 | 1.49 |
| Doorstop `sv_doors` | 1.13 / 1.07 / 1.07 / 1.08 | 1.25 |
| **minor** | | |
| Small Basket `mi_basket` | 1.00 / 0.98 / 0.97 / 0.98 | 1.09 |
| Dusty `mi_dusty` | 1.17 / 1.12 / 1.10 / 1.15 | 1.31 |
| High Ceilings `mi_ceiling` | 0.77 / 0.77 / 0.76 / 0.83 | 1.05 |
| Warm Radiators `mi_radiator` | 1.13 / 1.09 / 1.08 / 1.15 | 1.33 |
| Polished Floors `mi_slick` | 0.89 / 0.81 / 0.87 / 0.82 | 1.02 |
| Mirrors `mi_mirror` | 1.14 / 1.21 / 1.10 / 1.12 | 1.46 |
| Drowsy `mi_drowsy` | 0.89 / 0.84 / 0.88 / 0.89 | 0.98 |
| Rival Tom `mi_tom` | 0.86 / 0.81 / 0.85 / 0.92 | 1.10 |
| **instinct** | | |
| Copycat `in_copy` | 1.27 / 1.32 / 1.13 / 1.13 | 1.71 |
| Gravity `in_heavy` | 1.21 / 1.25 / 1.20 / 1.26 | 1.81 |
| Quartet `in_quartet` | 1.00 / 1.13 / 1.19 / 1.18 | 1.51 |
| Avalanche `in_avalanche` | 1.20 / 1.22 / 1.16 / 1.21 | 1.51 |
| Busy Paws `in_busy` | 1.45 / 1.29 / 1.24 / 1.29 | 1.80 |
| Crack of Dawn `in_dawn` | 1.41 / 1.40 / 1.32 / 1.32 | 1.87 |
| Long Drop `in_drop` | 1.15 / 1.11 / 1.08 / 1.08 | 1.33 |
| Lucid `in_dream` | 1.13 / 1.19 / 1.14 / 1.14 | 1.53 |
| Phantom Paw `in_phantom` | 1.32 / 1.40 / 1.19 / 1.27 | 1.76 |
| One Mind `in_onemind` | 1.38 / 1.22 / 1.00 / 1.06 | 1.73 |
| Only Cat `in_solo` | 1.45 / 1.19 / 1.19 / 1.16 | 1.66 |
| Keepsake `in_keepsake` | 1.01 / 1.01 / 1.01 / 1.07 | 1.20 |
| **branch** | | |
| branch `hoarder` | 1.39 / 1.58 / 1.26 / 1.40 | 1.98 |
| branch `hooligan` | 1.36 / 1.34 / 1.21 / 1.26 | 1.71 |
| branch `homebody` | 1.28 / 1.29 / 1.31 / 1.29 | 1.60 |
| branch `wanderer` | 1.31 / 1.23 / 1.31 / 1.39 | 1.81 |
| **landmark level 3 beside its favourite** | | |
| Clock Tower `lm_clock` | 1.10 / 1.05 / 1.04 / 1.04 | 1.19 |
| Bakery `lm_bakery` | 1.14 / 1.20 / 1.05 / 1.08 | 1.51 |
| Fishmonger `lm_fish` | 1.13 / 1.09 / 1.08 / 1.14 | 1.34 |
| Reading Room `lm_reading` | 1.18 / 1.27 / 1.09 / 1.15 | 1.52 |
| Fountain `lm_fountain` | 1.20 / 1.16 / 1.12 / 1.17 | 1.35 |
| Catnip Garden `lm_garden` | 1.13 / 1.05 / 1.15 / 1.15 | 1.41 |
| **stamp** | | |
| Winterland Stamp `st_frost` | 1.10 / 1.07 / 1.02 / 1.03 | 1.28 |
| Ferry Coast Stamp `st_ferry` | 1.14 / 1.11 / 1.09 / 1.09 | 1.25 |
| Hand Luggage Stamp `st_border` | 1.00 / 1.00 / 1.00 / 1.01 | 1.04 |
| Echo Valley Stamp `st_echo` | 1.04 / 1.02 / 1.05 / 1.05 | 1.16 |
| Merry-go-round Stamp `st_rotation` | 1.06 / 1.04 / 1.06 / 1.06 | 1.16 |
| Plateau Stamp `st_plateau` | 1.02 / 1.02 / 1.02 / 1.02 | 1.12 |
| **boon** | | |
| Boon of Things Fall Up `bn_up` | 1.04 / 1.01 / 1.03 / 1.00 | 1.10 |
| Boon of Nothing Breaks `bn_nobreak` | 1.00 / 1.00 / 1.00 / 1.01 | 1.10 |
| Boon of Always Landing `bn_landing` | 1.00 / 1.00 / 1.00 / 1.02 | 1.05 |
| Boon of Fresh Dough `bn_dough` | 1.03 / 1.03 / 1.02 / 1.03 | 1.13 |
| **star** | | |
| Night Shift Driver `ml_van` | 1.01 / 1.00 / 1.04 / 1.04 | 1.10 |
| Siesta Star `ml_nap` | 1.00 / 1.01 / 1.02 / 1.03 | 1.11 |
| Paw Star `ml_shove` | 1.02 / 1.01 / 1.05 / 1.04 | 1.17 |
| Eye Star `ml_stare` | 1.00 / 1.00 / 1.00 / 1.01 | 1.04 |
| Dough Star `ml_knead` | 1.03 / 1.03 / 1.02 / 1.03 | 1.13 |
| **quirk, on every cat** | | |
| Lap Cat `qk_lap` | 1.11 / 1.01 / 1.06 / 1.07 | 1.21 |
| Loud Purr `qk_loud` | 1.09 / 1.05 / 1.05 / 1.05 | 1.23 |
| Long Arms `qk_long` | 1.23 / 1.14 / 1.17 / 1.18 | 1.49 |
| Side-Eye `qk_side` | 1.00 / 1.02 / 1.06 / 1.06 | 1.27 |
| Morning Person `qk_morning` | 1.12 / 1.17 / 1.15 / 1.23 | 1.37 |
| Tidy Paws `qk_tidy` | 1.11 / 1.07 / 1.05 / 1.07 | 1.38 |
| Treat Motivated `qk_treat` | 1.14 / 1.14 / 1.06 / 1.08 | 1.32 |
| Heavy Sleeper `qk_heavy` | 1.17 / 1.16 / 1.09 / 1.17 | 1.70 |
| Best Friends `qk_friends` | 1.16 / 1.08 / 0.98 / 1.12 | 1.40 |
| Proud `qk_proud` | 1.08 / 1.06 / 1.05 / 1.08 | 1.20 |
**Verdict**: every single source keeps its limit. Nearly worthless alone: Boons of Nothing Breaks and Always Landing, Hand Luggage stamp, star `ml_stare`, Instinct Keepsake.
**Whole kits are another matter** (`node sim/kits.ts`): a legal late kit (branches, 7 souvenirs, 4 Instincts, 8 landmarks at the top beside favourites, stamps, Boons, stars, cats at level 5 with two quirks) is worth **8.6 decades of push** (median of 56 random kits, 10%-90%: 6.5-10.5; best found 13.2). Nothing runs away: largest engine number 1e66. But ALLOW gives only 0.1 to 0.6 decades, so with it every late loop only waits for the Van. See E-6.
Rule for new content: a Habit, souvenir or minor trait gives at most x1.35, at 3 posts too and over a whole house, an Instinct at most x1.55, a full branch at most x1.9, and no source may raise alpha (no bonus per item that multiplies without a cap).

### Alpha audit
| posts, shelves | static | live median / max, ordinary kit | live median / max, heaviest Shove kit |
|---|---|---|---|
| 4, 6 | 0.741 | 0.79 / 0.81 | 0.77 / 0.93 |
| 4, 8 | 0.819 | 0.82 / 0.96 | 0.85 / 1.04 |
| 6, 9 | 0.849 | 0.88 / 0.98 | 0.88 / 0.99 |
| 6, 10 | 0.876 | 0.90 / 1.01 | 0.90 / 1.02 |
| 6, 11 | 0.900 | 0.91 / 1.03 | 0.92 / 1.04 |
| 6, 12 | 0.921 | 0.93 / 1.07 | 0.94 / 1.06 |
Live alpha = sum over shelves of d ln(income) / d ln(price) for one more item, sampled during the loop, Shove growth included.
Above alpha 0.95 loops would shorten by themselves; the caps (60 items on Shove, steps capped by items) end the extra growth, and the Van bounds the rest.

## E-9 Offline
Credit = 50% + 10 (Cat Flap) + 3 per Lighthouse level (doubled next to its favourite), at most 80%. Away time counted: at most 36 h per absence, and only time later than the latest clock value ever seen. A silence of more than 600 s between two ticks is away time, also with the page open. Order: credited seconds are handed to the same `advance()` as online time.

## E-10 Targets and projection
Measured by bots that play the real game through `dispatch`, new game to finale (`npm run sim -- --bot active --seeds 6 --slow`, 3-6 min per game and thread). **The figures below are the game before any tuning** (2026-12-23): ALLOW is far too small (E-6), so they show the shortest the present content can be, not the target.

### Targets
| Target | Value | Source |
|---|---|---|
| Game time, optimizer, every seed | at least 240 h | 01-ten-days.md, hard floor |
| Game time, active | 260-360 h | aim |
| Calendar days, human | 14-28 | aim |
| House 1, casual, median | at most 60 min | aim, met (below) |
| Median loop of front houses, active, **in every era** | at most 15 min | D-012 |
| Van share of a front loop (time after the first top item), active, per era | as low as the 240 h floor permits, goal at most 45% | D-012 |
| Profile that gets stuck | none, any seed | - |

### Profiles
| Profile | Presence | Buying | Sweeping | Plans | Habits |
|---|---|---|---|---|---|
| optimizer | always on, reacts every 2 s, all Quick Calls | best payback, skips buys that delay the goal | gain rule searched per loop | about 70 templates + local search per loop | lookahead on every draft |
| active | always on, reacts every 4 s, most Quick Calls | same | gain 1.4, trait hint | 36 templates, picks one of the best 3 | short lookahead |
| human | active, but 5 sessions of 45 min a day | same | same | same | same |
| casual | 3 sessions of 25 min a day | reacts every 15 s in house 1, 1.3x active time later | gain 2 | one of the best 8 of 16 | random |
| mostly offline | 1 session of 30 min a day | as casual | as casual | as casual | random |
Payback score for item i with cost c, gain g, income I, savings C: `max(0, c-C)/I + c/(I(g-1))`, buy the smallest; skip if it makes the time to the goal longer.
Weak bots for tests: never sweep, always lowest shelf, always highest, all cats one posture, random legal plan.

### Result before tuning (2026-12-23)
Median (min-max). optimizer and active 6 seeds each, the others one seed.
| Profile | Game time h | Calendar days | Attended h | Finished |
|---|---|---|---|---|
| optimizer | **179 (171-196)** | 7.5 | 179 | 6 of 6 |
| active | **190 (181-210)** | 7.9 | 190 | 6 of 6 |
| human | 315 | 20.0 | 75 | yes |
| casual | 600 | 39.3 | 49 | yes |
| mostly offline | over 900 | over 61 | over 31 | in phase 8 when the run was cut |

Active, by stretch:
| Stretch | starts at h | lasts h | loop min, median / 90% / longest | time after the first top item (Van share) | front without a house, h | houses |
|---|---|---|---|---|---|---|
| house 1 | 0 | 0.6 | 6.0 / 6.9 / 8 | 82% | 0 | 1 |
| New Litter | 0.6 | 17.8 | 3.3 / 5.7 / 22 | 87% | 5.4 | 58 |
| Town | 18.4 | 36.7 | 5.2 / 6.8 / 58 | 99% | 2.7 | 81 |
| Tour | 55.5 | 50.3 | 6.5 / 7.7 / 145 | 100% | 0.3 | 91 |
| Eclipse | 105 | 36.0 | 5.6 / 8.7 / 181 | 100% | 0 | 57 |
| New Moon | 145 | 47.9 | 7.0 / 12.4 / 64 | 100% | **30.2** | 38 |
| finale | 189 | 1.0 | 5.3 / 9.5 / 13 | 40% | 1.6 | 1 |
Houses per game (active): 141 lots, 12 Corner Houses, 8 capitals, 8 exams, 9 phases, 104 Commissions, 24 Towers, 114 Quick Calls, 14 Dares, 25 Old Addresses.
- Median loop at most 15 min: met everywhere, because nothing but the Van is waited for.
- Van share at most 45%: **missed** everywhere outside house 1 and the finale.
- Length: **missed** by 45-70 h (optimizer).
- Nobody is stuck, but single loops of 1-6 h exist: Glass House with boxes, four cards in an exam (0.7 rule still in `spec.ts`), Closed Doors, Towers and ropes at Pace x 1.5.
- **Waiting in front**: 30 h in New Moon (only side households may haul ropes) and, in Town, whenever House Hunter's List is on (see reports/W4.md).

### House 1 (measured on the real engine, 12 seeds each, 7 shelves, Lean at 7 min)
| Bot | total min, median | first Topple min | first purchase |
|---|---|---|---|
| optimizer | 29.3 | 6.0 | 5 s |
| active | 33.4 | 6.1 | 5 s |
| casual | 51.7 | 6.6 | 5 s |
The old best is passed after 39-42% of a loop (loops 3-6). Longest time without a purchase that helps: 180 s in loop 1, 160 s in loop 2. With Side Table 25 and Bookcase 45 (now 45 and 90): 117 s and 92 s, first Topple 4.0 min, active 28.1 min. Not decided.
House 1 has no Packing, one floor and no kit, so these figures stay valid.

## E-11 Cadence limits (active profile, game time)
**What counts:** unlocks (GDD 22), choices (Habit, plot, landmark, quirk, star, card, tool, luggage) and finished goals (house, commission, Tower, district, Dare, phase). **Lines of text do not count**: favours, postcards, letters and scenes are left out. Tests assert the "limit" columns for every seed.
| Stretch | Target | New unlock: longest gap | Limit | Unlock, choice or finished goal: longest gap | Limit |
|---|---|---|---|---|---|
| first 2 h | dense | 0.8 (0.5-0.9) | 1 h | 0.3 | 1 h |
| hours 2-24 | 30 min | 1.8 (1.3-2.5) | 4 h | 0.6 | 1.5 h |
| days 2-3 | 2 h | **9.0 (8.0-9.1)** | 7 h | 0.8 | 5 h |
| day 4 to the end | 4 h | **42.9 (36-48)** | 8 h | 2.2 (1.2-2.8) | 5.5 h |
Hours, active, 6 seeds, game before tuning. Decisions and goals are dense enough everywhere. Unlocks are not:
- New Moon unlocks nothing for about 43 h, because a phase does not count as an unlock although each brings its own contract, law or rule. Either phases count (they do for the player), or each phase opens something of the table in GDD 22.
- Days 2-3: one hole of 8-9 h around hour 41 (Town 6 to 8).
Longest stretch without a decision or goal: 2.8 h.

## E-12 Peak numbers shown
Peak shown = engine peak x 10^D(a) (E-6). It follows from the address alone, not from the day: each lot adds 2 (Street), 4 (Town), 8 (Tour), 15 (Eclipse), 40 (phase) decades. Measured at the end of a game: 1e1356 (1e1328-1e1362) for the active bot, 1e1539 to 1e1710 for profiles that meet more Eclipse houses. Inside the engine a loop with 12 shelves ends near 1e100. Largest value in 18 whole games: 1e184 of the allowed 1e200 (E-14.13), in a capital with Thick Carpet that only waited for the Van with far too much push; Glass House and Library Below reach 1e120 to 1e150 in the same way. A right ALLOW takes most of that away.
Format: 1,234 / 12.3 M / 1.23e45 / from 1e1,000 as e1,234.

## E-13 Trait check
Time of the old way / best time (`node sim/audit.ts keep`, 2026-12-23, Packing on, no kit). First number: the best ordinary plan is kept, with the best Sweep rule. Second: the best plan, but Sweeping at x1.4 and buying as if the rule were not there. "Weak" = in more than half of the loops neither reaches 1.25.
| rule | posts | k=5 | k=6 | k=7 | k=8 | k=9 | k=10 | k=11 | best plan at 8 shelves |
|---|---|---|---|---|---|---|---|---|---|
| Heatwave | 3 | 2.5 / 1.1 | 2.8 / 1.0 | 2.9 / 1.0 | 2.8 / 1.0 |  |  |  | sh3 na7 na8 |
| Heatwave | 4 | 2.8 / 1.1 | 3.0 / 2.4 | 3.0 / 1.0 | 2.7 / 1.0 |  |  |  | sh2 sh3 na7 na8 |
| Heatwave | 5 | 2.2 / 1.1 | 1.8 / 2.3 | 2.1 / 1.0 | 2.0 / 1.0 |  |  |  | kn2 kn5 na6 na7 na8 |
| Heatwave | 6 | 2.2 / 1.1 | 2.6 / 1.1 | 2.6 / 1.0 | 2.4 / 1.0 | 2.0 / 1.0 | 1.6 / 1.0 | 1.5 / 1.0 | sh2 st3 kn4 na6 na7 na8 |
| Wobbly Tower | 3 | 1.0 / 1.0 | 1.0 / 1.0 | 2.5 / 1.0 | 1.4 / 1.0 |  |  |  | sh1 sh2 na8 |
| Wobbly Tower | 4 | 1.1 / 1.0 | 1.2 / 1.3 | 3.5 / 1.2 | 0.9 / 3.6 |  |  |  | sh1 st2 sh3 na8 |
| Wobbly Tower | 5 | 1.0 / 1.0 | 1.2 / 1.4 | 2.7 / 1.1 | 1.4 / 2.8 |  |  |  | kn1 kn2 st3 sh4 na7 |
| Wobbly Tower | 6 | 1.0 / 1.0 | 1.7 / 1.0 | 2.8 / 1.0 | 2.9 / 2.8 | 2.6 / 2.7 | 1.1 / 1.1 | 1.2 / 2.5 | kn1 sh2 st3 sh4 sh5 na7 |
| Library Below **weak** | 3 | 1.0 / 1.0 | 1.0 / 1.0 | 1.1 / 1.0 | 1.3 / 1.0 |  |  |  | kn2 st3 kn4 |
| Library Below | 4 | 1.0 / 1.0 | 1.1 / 1.0 | 2.2 / 1.0 | 1.9 / 1.0 |  |  |  | kn1 st2 kn3 na8 |
| Library Below | 5 | 1.0 / 1.0 | 1.0 / 1.0 | 1.8 / 1.0 | 2.2 / 1.0 |  |  |  | kn1 st2 kn3 kn4 kn5 |
| Library Below | 6 | 1.0 / 1.0 | 1.8 / 1.1 | 2.1 / 1.0 | 1.9 / 1.0 | 2.3 / 1.0 | 1.4 / 0.9 | 1.1 / 1.0 | kn1 st2 kn3 st4 kn5 st6 |
| Glass House | 3 | 1.0 / 1.8 | 1.0 / 1.0 | 1.8 / 0.8 | 1.3 / 3.0 |  |  |  | kn1 st2 kn3 |
| Glass House | 4 | 1.0 / 1.8 | 1.1 / 1.0 | 1.2 / 3.9 | 1.0 / 1.0 |  |  |  | sh1 sh2 sh3 sh4 |
| Glass House | 5 | 0.9 / 0.9 | 1.1 / 1.0 | 3.5 / 0.9 | 1.4 / 4.3 |  |  |  | kn1 st2 kn3 kn4 kn5 |
| Glass House **weak** | 6 | 1.1 / 1.0 | 1.6 / 9.8 | 1.1 / 1.0 | 1.4 / 3.1 | 1.0 / 1.0 | 1.2 / 1.0 | 2.2 / 0.7 | kn1 kn2 kn3 st4 kn5 kn6 |
| Musical Shelves | 3 | 1.7 / 1.0 | 2.1 / 1.0 | 2.1 / 1.0 | 1.4 / 1.0 |  |  |  | sh2 st3 na4 |
| Musical Shelves | 4 | 1.5 / 1.0 | 2.1 / 1.0 | 1.1 / 1.0 | 1.4 / 1.0 |  |  |  | sh1 st2 sh3 na5 |
| Musical Shelves | 5 | 2.0 / 1.0 | 2.4 / 1.2 | 1.5 / 1.0 | 1.6 / 1.0 |  |  |  | sh1 sh2 st3 sh4 na5 |
| Musical Shelves | 6 | 1.9 / 1.0 | 2.1 / 1.0 | 1.9 / 1.1 | 1.6 / 1.0 | 1.5 / 1.0 | 1.8 / 1.0 | 1.4 / 1.0 | sh1 st2 na3 sh4 sh6 sh7 |
| Closed Doors | 3 | 1.0 / 1.0 | 1.0 / 1.0 | 4.8 / 1.0 | 7.6 / 1.0 |  |  |  | kn1 st2 sh3 |
| Closed Doors | 4 | 1.0 / 1.0 | 1.1 / 1.1 | 6.6 / 1.0 | 3.4 / 1.0 |  |  |  | kn1 st2 kn3 na4 |
| Closed Doors | 5 | 1.0 / 1.0 | 1.0 / 1.0 | 5.3 / 1.0 | 8.3 / 1.0 |  |  |  | sh1 sh2 st3 sh4 na5 |
| Closed Doors | 6 | 1.0 / 1.0 | 1.0 / 1.0 | 6.3 / 1.0 | 6.7 / 1.0 | 7.4 / 1.0 | 9.6 / 1.0 | 8.4 / 1.0 | kn1 st2 kn3 st4 kn5 na6 |
| Wet Paint | 3 | 3.6 / 1.0 | 7.0 / 1.0 | 7.3 / 1.0 | 8.2 / 1.0 |  |  |  | na7 |
| Wet Paint | 4 | 4.4 / 1.0 | 8.5 / 1.0 | 7.6 / 1.0 | 12.7 / 1.0 |  |  |  | na8 |
| Wet Paint | 5 | 3.6 / 1.0 | 9.9 / 1.0 | 9.7 / 1.0 | 12.4 / 1.0 |  |  |  | na7 |
| Wet Paint | 6 | 3.4 / 0.9 | 8.4 / 1.0 | 10.4 / 1.0 | 10.7 / 1.0 | 12.7 / 1.0 | 12.9 / 1.0 | 13.4 / 1.0 | na8 |
| Studio Flat **weak** | 3 | 1.0 / 1.0 | 1.0 / 1.0 | 1.1 / 1.0 | 2.4 / 1.0 |  |  |  | kn2 st3 kn4 |
| Studio Flat | 4 | 1.0 / 1.0 | 1.1 / 1.2 | 2.6 / 1.0 | 1.9 / 1.3 |  |  |  | kn1 st2 kn3 kn4 |
| Studio Flat | 5 | 1.9 / 1.0 | 2.0 / 1.2 | 3.0 / 1.0 | 1.9 / 1.4 |  |  |  | kn1 st2 kn3 kn4 |
| Studio Flat | 6 | 2.3 / 1.0 | 1.2 / 1.0 | 4.1 / 1.0 | 3.1 / 1.2 | 2.9 / 1.3 | 2.6 / 1.0 | 2.2 / 1.0 | kn1 st2 kn3 kn4 |
| Vacuum Day | 3 | 1.0 / 1.0 | 1.0 / 3.0 | 1.0 / 3.4 | 1.0 / 3.5 |  |  |  | sh1 st2 kn3 |
| Vacuum Day | 4 | 1.0 / 1.0 | 1.0 / 1.4 | 1.1 / 4.7 | 1.0 / 5.4 |  |  |  | kn1 st2 kn3 na8 |
| Vacuum Day | 5 | 1.0 / 2.4 | 1.0 / 3.2 | 1.1 / 5.0 | 1.0 / 3.5 |  |  |  | kn1 st2 kn3 st4 kn5 |
| Vacuum Day | 6 | 1.0 / 2.8 | 1.0 / 4.3 | 1.0 / 4.3 | 1.1 / 3.4 | 1.0 / 3.9 | 1.0 / 4.2 | 1.0 / 0.8 | sh1 kn2 st3 sh4 kn5 st6 |
| Stage Fright, Reversed **weak** | 3 | 1.0 / 1.0 | 1.1 / 1.0 | 1.1 / 1.0 | 2.4 / 1.0 |  |  |  | sh6 st7 na8 |
| Stage Fright, Reversed | 4 | 2.1 / 1.0 | 2.2 / 1.4 | 2.0 / 1.0 | 2.2 / 1.0 |  |  |  | kn5 st6 st7 na8 |
| Stage Fright, Reversed | 5 | 2.1 / 1.0 | 1.6 / 1.0 | 2.5 / 1.0 | 2.2 / 1.0 |  |  |  | sh3 st4 sh5 st6 na7 |
| Stage Fright, Reversed | 6 | 2.1 / 1.0 | 2.8 / 1.0 | 2.6 / 0.9 | 2.4 / 1.0 | 2.6 / 1.0 | 2.3 / 1.0 | 2.6 / 1.0 | sh1 st2 st3 kn4 st5 na6 |
| Night Shift **weak** | 3 | 1.0 / 1.1 | 1.1 / 1.0 | 1.5 / 1.0 | 1.0 / 1.0 |  |  |  | sh1 st2 sh3 |
| Night Shift | 4 | 1.0 / 1.1 | 1.2 / 1.3 | 1.8 / 1.0 | 1.6 / 1.2 |  |  |  | sh1 kn2 st3 kn4 |
| Night Shift | 5 | 1.0 / 1.0 | 1.0 / 2.1 | 1.6 / 1.0 | 1.0 / 1.0 |  |  |  | sh2 kn3 st4 sh5 kn6 |
| Night Shift **weak** | 6 | 0.9 / 1.0 | 0.9 / 1.0 | 1.3 / 1.0 | 1.0 / 1.0 | 1.1 / 1.0 | 1.0 / 1.0 | 1.0 / 1.0 | kn1 st2 kn3 st4 kn5 st6 |
| Thick Carpet | 3 | 1.5 / 1.0 | 2.4 / 1.0 | 2.5 / 1.0 | 1.2 / 1.0 |  |  |  | na6 st7 na8 |
| Thick Carpet | 4 | 1.5 / 1.0 | 2.4 / 1.0 | 1.4 / 1.0 | 1.7 / 1.0 |  |  |  | na5 st6 na7 na8 |
| Thick Carpet | 5 | 1.8 / 1.0 | 2.7 / 1.1 | 1.2 / 1.0 | 1.0 / 1.0 |  |  |  | sh2 kn4 na6 na7 na8 |
| Thick Carpet **weak** | 6 | 1.7 / 1.0 | 1.2 / 1.0 | 1.5 / 1.0 | 1.1 / 1.0 | 1.1 / 1.0 | 1.2 / 1.0 | 1.3 / 1.0 | sh2 kn3 st4 na6 na7 na8 |
| Winterland | 3 | 1.0 / 1.0 | 1.0 / 1.0 | 0.9 / 3.1 | 2.8 / 3.1 |  |  |  | kn1 st2 kn3 |
| Winterland **weak** | 6 | 0.9 / 1.0 | 1.1 / 1.0 | 0.3 / 1.0 | 1.3 / 1.1 | 1.4 / 1.0 |  |  | kn1 kn2 kn3 kn4 kn5 kn6 |
| Ferry Coast | 3 | 1.1 / 1.0 | 2.6 / 1.0 | 1.9 / 1.2 | 1.3 / 1.0 |  |  |  | sh2 sh3 na8 |
| Ferry Coast | 6 | 1.0 / 1.0 | 1.0 / 1.0 | 2.9 / 1.3 | 3.1 / 1.0 | 1.8 / 1.0 |  |  | sh1 st2 sh3 sh6 na7 na8 |
| Hand Luggage | 3 | 1.0 / 0.8 | 1.0 / 2.9 | 0.4 / 2.9 | 0.8 / 6.2 |  |  |  | kn1 st2 kn3 |
| Hand Luggage | 6 | 1.0 / 0.8 | 1.1 / 3.3 | 0.6 / 4.7 | 0.9 / 9.2 | 0.8 / 8.0 |  |  | st1 kn2 st3 kn4 na7 na8 |
| Echo Valley | 3 | 1.0 / 1.0 | 1.3 / 1.0 | 1.5 / 1.1 | 1.3 / 1.0 |  |  |  | sh1 st2 sh3 |
| Echo Valley **weak** | 6 | 1.0 / 1.0 | 1.2 / 1.0 | 1.9 / 1.0 | 1.0 / 1.0 | 0.9 / 1.0 |  |  | sh1 kn2 st3 sh4 kn5 st6 |
| Merry-go-round | 3 | 1.0 / 1.0 | 13.2 / 1.1 | 13.3 / 1.0 | 14.0 / 1.0 |  |  |  | kn2 st3 kn4 |
| Merry-go-round | 6 | 1.0 / 1.0 | 16.2 / 1.0 | 1.0 / 1.0 | 12.9 / 1.0 | 13.0 / 1.0 |  |  | sh1 kn2 st3 sh4 kn5 na8 |
| The Plateau **weak** | 3 | 1.0 / 1.0 | 1.0 / 1.1 | 1.0 / 1.1 | 1.1 / 1.0 |  |  |  | kn1 st2 kn3 |
| The Plateau | 6 | 1.0 / 1.0 | 1.0 / 1.0 | 2.1 / 1.0 | 1.8 / 1.0 | 2.3 / 1.0 |  |  | sh1 sh2 st3 kn4 kn5 na6 |
| Pilgrim Road | 3 | 1.0 / 1.0 | 1.3 / 1.0 | 1.0 / 1.0 | 2.3 / 1.0 |  |  |  | sh1 sh2 na8 |
| Pilgrim Road **weak** | 6 | 1.0 / 1.0 | 1.5 / 1.0 | 1.4 / 1.0 | 1.1 / 1.0 | 0.7 / 1.0 |  |  | sh1 sh2 st3 sh4 kn5 na7 |
| Things Fall Up | 3 | 3.2 / 1.0 | 3.6 / 1.1 | 2.9 / 1.0 | 3.6 / 1.0 |  |  |  | sh6 st7 sh8 |
| Things Fall Up | 6 | 2.5 / 1.0 | 2.9 / 1.0 | 4.1 / 1.0 | 4.2 / 1.0 | 4.3 / 1.0 | 5.6 / 1.0 | 5.3 / 1.0 | kn3 kn4 st5 sh6 sh7 sh8 |
| Nothing Breaks | 3 | 1.0 / 1.0 | 1.0 / 1.0 | 1.4 / 1.0 | 2.5 / 1.0 |  |  |  | kn1 st2 kn3 |
| Nothing Breaks | 6 | 1.1 / 1.0 | 1.0 / 1.0 | 2.6 / 1.0 | 1.5 / 1.0 | 2.0 / 1.0 | 2.3 / 1.0 | 2.3 / 1.0 | kn1 kn2 kn3 st4 kn5 kn6 |
| Always Landing | 3 | 1.0 / 1.0 | 1.0 / 1.2 | 1.0 / 1.6 | 2.3 / 1.4 |  |  |  | kn1 st2 kn3 |
| Always Landing | 6 | 1.0 / 1.0 | 1.1 / 1.0 | 2.3 / 1.0 | 2.4 / 1.0 | 2.5 / 1.0 | 2.6 / 1.0 | 2.3 / 1.0 | kn1 kn2 st3 kn4 kn5 kn6 |
| Fresh Dough | 3 | 1.2 / 1.0 | 1.3 / 1.0 | 2.1 / 1.0 | 0.9 / 1.0 |  |  |  | kn1 sh2 na8 |
| Fresh Dough **weak** | 6 | 4.0 / 1.0 | 1.2 / 1.0 | 1.2 / 1.0 | 1.6 / 0.8 | 1.1 / 0.9 | 1.0 / 1.0 | 0.9 / 1.0 | kn1 kn2 st3 kn4 kn5 na8 |
- E-14.9 (5 posts, at least 1.25 somewhere between 5 and 8 shelves) holds for every major.
- Glass House, Vacuum Day, Hand Luggage and Winterland flip the Sweep or buying rule rather than the plan.
- Mild with 6 posts and many shelves: Night Shift, Thick Carpet, Fresh Dough, Echo Valley, Pilgrim Road at 9 shelves.
- Factors below 1 mean the search missed a better plan for that row; its push in E-5 is then a little too generous.

### Dares, customs, phases (prototype, before Packing; superseded by E-5, kept for the plans)
```
cu_border  k5 E -0.95 kn1 st2 kn3 st4 na5 keep 1.0 | k7 E 12.13 kn1 st2 kn3 st4 kn5 na7 keep 2.6 | k9 E 30.54 kn2 st3 kn4 st5 kn6 na9 keep 2.3
cu_echo    k5 E -1.12 keep 1.0 | k7 E -1.22 keep 1.5 | k9 E -1.46 keep 1.2   (Echo, new rule)
cu_ferry   k5 E 2.01 sh1 kn2 sh3 kn4 sh5 keep 1.4 | k7 E 6.06 sh1 st2 sh3 st4 sh5 na7 keep 2.5 | k8 E 9.80 keep 2.1 | k9 E 8.16 sh2 sh3 sh4 na9 na8 na7 keep 1.4 | k10 E 11.94 keep 1.3   (Tide, new rule)
cu_pilgrim k5 E -0.70 keep 1.2 | k7 E -0.12 keep 2.5 | k8 E 0.25 keep 2.9 | k9 E 0.93 keep 3.0 | k10 E 1.13 keep 3.5 | k12 E 1.45 keep 1.2   (Step by step, new rule)
cu_frost   k5 E -0.92 kn1 st2 kn3 st4 na5 keep 1.2 | k7 E 0.02 kn1 st2 kn3 st4 kn5 na7 keep 2.4 | k9 E 2.08 sh2 st3 kn4 sh5 st6 kn7 keep 2.3
da_alone   k4 E 0.00 kn1 keep 1.0 | k5 E 0.61 kn1 keep 1.0 | k6 E 1.67 kn2 keep 1.0
da_blind   k4 E -0.94 kn1 kn2 kn3 kn4 keep 0.5 | k5 E -0.76 kn1 kn2 kn3 kn4 kn5 keep 0.6 | k6 E -0.24 sh1 kn2 sh3 kn4 na6 keep 0.7
da_border  k4 E -1.02 kn1 st2 kn3 st4 keep 1.0 | k5 E -0.95 kn1 st2 kn3 st4 na5 keep 1.0 | k6 E 3.48 kn1 st2 kn3 st4 kn5 na6 keep 1.0
da_butter  k4 E -0.80 kn1 st2 kn3 st4 keep 1.1 | k5 E -0.62 kn1 st2 kn3 st4 keep 1.3 | k6 E 0.24 kn1 st2 kn3 st4 keep 1.0
da_early   k4 E -1.63 kn1 st2 kn3 st4 keep 1.0 | k5 E -1.35 kn1 st2 kn3 st4 na5 keep 1.2 | k6 E -0.76 kn1 st2 kn3 st4 kn5 keep 1.2
da_law     k4 E -0.94 kn1 kn2 kn3 kn4 keep 2.4 | k5 E -1.21 sh1 st2 sh3 st4 sh5 keep 3.6 | k6 E -1.50 sh3 sh4 st5 sh6 na2 na1 keep 4.2
da_paws    k4 E -0.97 kn1 st2 kn3 st4 keep 1.0 | k5 E -0.58 kn1 st2 kn3 st4 keep 1.5 | k6 E 0.58 kn1 st2 kn3 st4 keep 1.0
da_slow    k4 E -1.50 kn1 st2 kn3 st4 keep 0.8 | k5 E -1.08 kn1 st2 kn3 st4 na5 keep 0.7 | k6 E -0.25 kn1 st2 kn3 st4 kn5 keep 0.7
da_tall    k4 E -1.63 kn1 st2 kn3 st4 keep 1.0 | k6 E -0.78 kn1 st2 kn3 st4 kn5 keep 1.0 | k8 E 0.30 kn3 st4 kn5 st6 na7 keep 1.0 | k10 E 0.89 sh3 st4 kn5 na10 na9 keep 1.0
da_tidy    k4 E 0.24 kn1 st2 kn3 st4 keep 2.6 | k5 E 1.93 kn1 kn2 kn3 kn4 keep 4.7 | k6 E 5.21 sh1 st2 kn3 sh4 keep 7.1
da_trick   k4 E -0.73 kn1 kn2 kn3 kn4 keep 0.6 | k5 E -0.48 kn1 kn2 kn3 kn4 keep 0.8 | k6 E 0.40 kn2 kn3 kn4 kn5 keep 0.7
da_twice   k4 E -0.77 kn1 st2 kn3 st4 keep 1.0 | k5 E -0.25 kn1 st2 kn3 st4 na5 keep 5.1 | k6 E -0.16 kn1 st2 kn3 st4 kn5 keep 1.0
none4      k4 E -1.02 kn1 st2 kn3 st4 keep 1.0 | k5 E -0.90 kn1 st2 kn3 st4 keep 1.3 | k6 E -0.06 kn1 st2 kn3 st4 keep 1.0
ph_1       k6 E -1.17 kn1 st2 kn3 st4 kn5 na6 keep 1.0 | k9 E -0.26 sh2 st3 kn4 sh5 st6 na9 keep 1.0 | k12 E 0.53 sh2 st3 sh4 st5 na12 na11 keep 1.0
ph_2       k5 E -0.19 sh1 st2 sh3 st4 sh5 keep 6.1 | k7 E 2.16 sh1 kn2 sh3 kn4 sh5 kn6 keep 20.0 | k9 E 6.16 sh1 sh2 st3 sh4 sh5 st6 keep 20.0
ph_3       k6 E -1.98 sh3 sh4 st5 sh6 na2 na1 keep 3.2 | k8 E -0.63 sh3 st4 sh5 st6 sh7 na8 keep 2.6 | k10 E -0.97 sh5 st6 sh7 st8 sh9 st10 keep 3.3
ph_5       k6 E 3.99 sh1 st2 sh3 st4 sh5 st6 keep 0.7 | k8 E 21.01 kn1 kn2 kn3 kn4 kn5 kn6 keep 2.7 | k10 E 41.87 kn2 st3 kn4 st5 kn6 st7 keep 2.7
ph_7       k6 E -1.20 kn1 st2 kn3 st4 keep 1.0 | k9 E -1.28 sh1 st2 kn3 sh4 keep 2.4 | k12 E -1.22 sh1 st2 kn3 sh4 keep 2.1
ph_8       k6 E -0.89 kn1 st2 kn3 st4 kn5 na6 keep 1.0 | k9 E 2.13 kn1 st2 kn3 st4 kn5 na6 keep 20.0 | k12 E 5.74 kn1 st2 kn3 st4 kn5 na6 keep 20.0
```
Posts: customs and phases 6, Dares as in GDD 8.4. `da_twice`, `da_law`, `ph_2` and `ph_8` were measured with one example of majors. E = needed push (log10, before habit correction), then the best plan (sh Shove, st Stare, kn Knead, na Nap + shelf), then the keep factor (20 = not finished after 50 min).

## E-14 Invariants for tests
1. Static: `SUM alpha_i <= 0.93` for 12 shelves and `<= 0.82` for 8; every per-item bonus has a cap.
2. Exactness: `advance(a+b)` equals `advance(a); advance(b)`, bit for bit, also when the guard of 200 actions is active; event jumping equals 0.1 s stepping within 1e-6.
3. Pace symmetry: a house at Pace x with the same decisions gives the same log, all times x.
4. Determinism: same save + same inputs = same state; every draw comes from the stored seed.
5. House 1: first purchase under 60 s; first Topple 4-10 min; total under 60 min for active; every loop 2.5 to 10 min.
6. Any loop, any legal plan with at least one item bought: finishes within `600 + 60*ceil(log2(missing factor))` s x Pace (Leaning Moon excepted). No state with income 0 for more than 30 s x Pace.
7. Loop floor: no loop shorter than V x Pace after its first top item (Stroll and Old Address excepted).
8. Old peak is passed in at most half of the loop (median over loops 3 to 6 of house 1).
9. Trait check: for each major, the ordinary plan or ordinary Sweep rule is at least 1.25x slower than the best adapted one (at 5 posts).
10. Second-best family of plans within 1.5x of the best without trait; excluding one posture costs at most 1.4x.
11. Each branch pair within 1.35x of each other; every Habit at least 1.05 in one audit situation or over a whole house, and none above 1.35, **at 3, 4, 5 and 6 posts** (Air Kneading from 5 posts).
12. Length: optimizer at least 240 h on every seed; active 260-360 h; limits of E-11; loop and Van targets of E-10.
13. Engine numbers below 1e200; no NaN, no negative currency, no overflow offline.
14. Offline result never exceeds online result for the same time and automations.
15. A Stroll or Old Address is faster than the first run of that house; median whole house at most 15 min.
16. **No free growth**: no sequence of actions at one moment raises income by Sweeps more than once per shelf, unless each Sweep was paid from the Zoomies bank. Test with every kit that charges per item, Night Shift, Domino, Echo, Chain Reaction, Mittens and Tidy Paws.
17. No refund loop: with any legal kit, buying back a swept shelf at one moment returns 0 Zoomies up to its old item count.
18. A Sweep is always possible in principle: bank >= price of one Sweep in every legal kit, except where a rule forbids Sweeps.
19. Carry: rubble after a Topple is never larger than before it; total carry exponent at most 0.7 (Always Landing: at most 1).
20. Two floors: loops = 2 x (last - first + 1); every offer, capital and phase is finished by the weakest bot on both floors.
21. The Ladder cannot be bought before the fourth Eclipse has ended, and can always be afforded in the end.
22. Replays never change Keys, Moonlight, lots, addresses or Night Log.
23. The credited time of any sequence of clock changes is at most the real time since the first start.
24. Every id used in a table exists; every pair the generator can draw is legal (GDD 7.5).

## E-15 Tuning knobs, safest first
**If hours run short, add content: Moonlight goal, lots, Commissions. Never raise Pace** (D-012). Pace only makes everything slower, and the player sees it.
| # | Knob | Effect | Risk |
|---|---|---|---|
| 1 | Moonlight goal, number of lots and Commissions | hours, cadence | repetition; look at E-11 |
| 2 | hardness m of a lot type | time by about m^-0.3 | low |
| 3 | ALLOW | same, for one era | low |
| 4 | Topple bonus of one row (E-5), `stairs` | time of one trait, of the upper floor | low |
| 5 | V (Van) | speed of strong builds, gap between profiles, waiting | lower is nicer but shorter, see below |
| 6 | Lean start and factor | weak plans | lower = traits matter less |
| 7 | Zoomies time, bank, Packing exponent | number of Sweeps, all balance of Sweep and Nap | recalibrate E |
| 8 | posture constants | plan balance | recalibrate, re-check traits |
| 9 | prices p | first house | re-solve house 1 |
| 10 | v, r, s | alpha | last resort: everything moves |
| - | Pace | scales hours exactly, nothing else | only downwards, when the floor of 240 h has room |

**What a shorter Van costs** (measured, mean over 13 majors, time as a share of the time with the present V; one floor, no Packing):
| Situation | optimizer, V 120 / 90 | active, V 120 / 90 |
|---|---|---|
| 3 posts, V 150 now | 0.89 / 0.81 | 0.94 / 0.87 |
| 5 posts, V 150 now | 0.85 / 0.74 | 0.92 / 0.86 |
| 6 posts, V 150 now | 0.84 / 0.72 | 0.89 / 0.86 |
| 6 posts under a law, V 180 now | 0.75 / 0.63 | 0.82 / 0.75 |
So V = 120 everywhere takes about 15% of the optimizer's Town and Tour hours and 25% of its Eclipse hours. That must be paid with lots or Moonlight first. The floor of 240 h had only about 6 h of room in the old projection.
**Known pulls on the length**, all inside the measured 179-190 h: Packing, the larger key ring, hands-off exams and Town jobs shared between households make the game shorter (from the fourth district up to about a quarter of the district, by reasoning: 10 jobs over three households).
**First remedies, in this order**: Moonlight goal 20 to 22 (raise star prices with it), a seventh lot in districts 4-8, a sixth stop in countries 5-8.

## E-16 What is not proven
1. **The tuned game.** Full playthroughs exist (E-10), but with ALLOW far too small. The next step finds ALLOW with a governor (`sim/tune.ts`): it moves the allowance after every house in front until houses take their nominal time. First result over 12 whole games in E-6. It is not written into `runs.ts` yet, New Moon is not solved, and Van and Pace must be chosen after it. Until then every hour of E-10 is provisional.
2. **Fun.** Bots measure time and choices, not whether day 9 feels good. Put one house with stairs, Packing and the Tide in front of the user first: about 20 minutes of play.
3. **Now simulated in full games**: Upstairs, Duplex with turns, Worn luggage, Law Cards, hands-off bonus, key ring, shared jobs, landmarks, stamps, Boons, stars, quirks, cat levels, all bylaws. Only their sum is checked by hours, not each one by itself (single sources: E-8).
4. **Two and three majors at once**: exact rows exist for pairs, but `meta/spec.ts` still reads the 0.7 rule of the old E-5.
5. **Weak rules, measured** (E-13): with 6 posts and many shelves Night Shift (0.9-1.3), Thick Carpet (1.1-1.7) and Fresh Dough hardly ask for another plan; Echo is mild (1.0-2.6); under Nothing Breaks and Always Landing many majors lose their own character.
6. **Hand Luggage** needs up to 30 decades of extra push at 9 shelves. It works only through its own row in the table. The Tide needs up to 12.
7. **Branches** are balanced: 1.21-1.58 each, the two of a pair within 1.18 at every size of household.
8. Full kits (2-4 Instincts, everything else at once) were measured: 6.5-10.5 decades (E-8). The best and the worst kit differ by a factor of about 3 in time; the Lean bounds the slow side.
9. The first loop upstairs may be very short: boxes from a tall floor meet a small shelf count. That is meant as a run-up, `STAIRS` (C-12) corrects it once `spec.ts` reads it.
10. An expert may still be faster than the optimizer bot, which picks its kit by the audit of single sources, not by trying whole kits.
11. **Timed calls**: Before Lunch must be won in 300 s, and the ordinary row makes the reference player need 300 s. Its row now aims at 180 s. A lost call stays on the board and blocks a place there until it is won.
