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
Carry exponents: Keepsake 0.5, Old Dust 0.3, Echo Valley stamp 0.15. Always Landing is a law of its own (keeps all rubble) and not under the 0.7.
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
Nominal loop = 300 s x Pace: what the reference player needs at hardness m = 1 with no kit and average Habits. Nominal house time = loops of all floors x 300 s x Pace. Star 2 par = share x nominal: 0.7 where V = 100, 0.8 where V = 150, 0.9 where V = 180. Reason: the Van alone takes a third, a half, 0.6 of a nominal loop.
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
`E(law, major, posts, k)` = log10 of the push that makes the reference player (best of about 100 posture templates, 6 Sweep rules, no Habits) finish the loop with k open shelves in 300 s. `k` is the loop number j of E-1. The same rows serve both floors. Smoothed so that the shown Topple bonus never falls below about x1.5: `E(k+1) >= E(k) - 0.23`.
Shown to the player as "Topple bonus of this house: x...", `3 * 10^(E(k+1) - E(k) - 0.068)` (without the 0.068 once the nominal player holds 8 Habits). At the stairs the card shows no bonus.
- House 1 does not use the table: TB = 1 for every k, and the prices carry the balance (E-2).
- Two or three majors: `E = E(first) + 0.7 * SUM(E(other) - E(none))`. **CALIBRATE**, the Lean covers errors meanwhile. Two laws at once: the same rule with laws in place of majors. Majors that take turns (Duplex) need no pair: each loop uses the row of the major that rules it.
- Custom, bylaw, capital + major: `E = E(custom row) + E(major) - E(none)`, **CALIBRATE** the ones that are off by more than 25% in time.
- Dares, capitals, phases: one row each. Rope houses: the row of their phase contract with 3 posts.
- The table must be **regenerated from the real engine** by a build tool, with Packing on (prototype: `comp.mjs`, `mkease.mjs`, 90 s on 16 cores; `ease.json` has all laws). Missing cells of the grid (3 to 5 posts, k = 9 to 12) start with `E(major, posts, 8) + E(major, 6, k) - E(major, 6, 8)`.
- Start values, no law, all **CALIBRATE** because of Packing; Wobbly Tower has a new rule:
| major | k=3 | k=4 | k=5 | k=6 | k=7 | k=8 | k=9 | k=10 | k=11 | k=12 |
|---|---|---|---|---|---|---|---|---|---|---|
| no trait (3 posts) | -0.81 | -0.91 | -0.6 | 0.33 | 1.28 | 1.41 |  |  |  |  |
| Thick Carpet (3 posts) | -0.47 | 0.01 | 1.29 | 3.43 | 5.22 | 6.81 |  |  |  |  |
| Wet Paint (3 posts) | 0.13 | 0.74 | 1.28 | 2.2 | 3.25 | 3.05 |  |  |  |  |
| Closed Doors (3 posts) | -0.81 | -0.66 | 0.46 | 3.14 | 7.22 | 11 |  |  |  |  |
| Glass House (3 posts) | -0.85 | -0.05 | 0.18 | 1.09 | 2.53 | 3.76 |  |  |  |  |
| Heatwave (3 posts) | -0.27 | -0.02 | 0.37 | 0.99 | 1.4 | 1.67 |  |  |  |  |
| Library Below (3 posts) | -0.81 | -0.85 | -0.51 | 0.39 | 1.44 | 2.29 |  |  |  |  |
| Night Shift (3 posts) | -0.66 | -0.75 | -0.42 | 0.25 | 0.46 | 0.92 |  |  |  |  |
| Musical Shelves (3 posts) | -0.25 | 0.08 | 0.39 | 1.12 | 1.75 | 1.8 |  |  |  |  |
| Studio Flat (3 posts) | -0.43 | -0.66 | -0.89 | -0.9 | -0.85 | -0.81 |  |  |  |  |
| Wobbly Tower (3 posts) | -0.81 | -0.91 | -0.3 | 0.8 | 1.7 | 2.54 |  |  |  |  |
| Vacuum Day (3 posts) | -0.81 | -0.91 | -0.26 | 0.71 | 1.94 | 2.97 |  |  |  |  |
| Stage Fright, Reversed (3 posts) | -0.6 | -0.48 | 0.12 | 1.17 | 2.34 | 2.92 |  |  |  |  |
| no trait (4 posts) | -0.81 | -1.04 | -0.9 | -0.13 | 0.47 | 0.59 |  |  |  |  |
| Thick Carpet (4 posts) | -0.48 | -0.21 | 1.04 | 2.95 | 4.57 | 6.11 |  |  |  |  |
| Wet Paint (4 posts) | 0.11 | 0.74 | 1.28 | 2.68 | 3.25 | 3.05 |  |  |  |  |
| Closed Doors (4 posts) | -0.81 | -1.04 | -0.58 | 1.28 | 3.88 | 6.23 |  |  |  |  |
| Glass House (4 posts) | -0.85 | -0.29 | -0.11 | 0.28 | 1.63 | 3.06 |  |  |  |  |
| Heatwave (4 posts) | -0.27 | -0.5 | -0.13 | 0.56 | 0.91 | 1.25 |  |  |  |  |
| Library Below (4 posts) | -0.81 | -1 | -0.83 | -0.04 | 0.81 | 1.39 |  |  |  |  |
| Night Shift (4 posts) | -0.66 | -0.86 | -0.73 | -0.22 | 0.05 | 0.69 |  |  |  |  |
| Musical Shelves (4 posts) | -0.3 | -0.14 | 0.12 | 0.65 | 1.39 | 1.6 |  |  |  |  |
| Studio Flat (4 posts) | -0.55 | -0.78 | -1.01 | -1.24 | -1.28 | -1.3 |  |  |  |  |
| Wobbly Tower (4 posts) | -0.81 | -1.04 | -0.6 | 0.34 | 0.89 | 1.72 |  |  |  |  |
| Vacuum Day (4 posts) | -0.81 | -1.04 | -0.79 | 0.06 | 1.34 | 2.71 |  |  |  |  |
| Stage Fright, Reversed (4 posts) | -0.61 | -0.71 | -0.4 | 0.59 | 1.22 | 1.52 |  |  |  |  |
| no trait (5 posts) | -1.38 | -1.61 | -1.57 | -0.78 | -0.09 | 0 |  |  |  |  |
| Thick Carpet (5 posts) | -1.02 | -0.76 | 0.14 | 1.88 | 4.33 | 5.57 |  |  |  |  |
| Wet Paint (5 posts) | -0.42 | 0.63 | 1.28 | 2.68 | 3.25 | 3.13 |  |  |  |  |
| Closed Doors (5 posts) | -1.38 | -1.61 | -1.57 | -0.5 | 1.36 | 2.81 |  |  |  |  |
| Glass House (5 posts) | -1.42 | -0.82 | -0.81 | 0.12 | 0.97 | 2.24 |  |  |  |  |
| Heatwave (5 posts) | -0.27 | -0.5 | -0.06 | 0.37 | 0.65 | 0.82 |  |  |  |  |
| Library Below (5 posts) | -1.38 | -1.61 | -1.46 | -0.71 | 0.25 | 0.64 |  |  |  |  |
| Night Shift (5 posts) | -1.26 | -1.49 | -1.4 | -0.7 | -0.33 | -0.21 |  |  |  |  |
| Musical Shelves (5 posts) | -0.38 | -0.34 | -0.38 | 0.09 | 0.58 | 1.17 |  |  |  |  |
| Studio Flat (5 posts) | -1.16 | -1.39 | -1.62 | -1.63 | -1.56 | -1.53 |  |  |  |  |
| Wobbly Tower (5 posts) | -1.38 | -1.61 | -1.27 | -0.31 | 0.33 | 1.13 |  |  |  |  |
| Vacuum Day (5 posts) | -1.38 | -1.61 | -1.46 | -0.5 | 0.55 | 3.04 |  |  |  |  |
| Stage Fright, Reversed (5 posts) | -0.78 | -1.01 | -1.24 | -0.36 | 0.15 | 0.47 |  |  |  |  |
| no trait (6 posts) | -0.95 | -1.18 | -1.41 | -1.26 | -0.69 | -0.51 | 0.1 | 0.26 | 0.31 | 0.2 |
| Thick Carpet (6 posts) | -0.57 | -0.56 | 0.39 | 1.39 | 3.32 | 5.13 | 6.89 | 9.13 | 12.4 | 14.37 |
| Wet Paint (6 posts) | 0.05 | 0.74 | 1.28 | 2.17 | 2.8 | 3.13 | 2.91 | 3.11 | 3.23 | 3.15 |
| Closed Doors (6 posts) | -0.95 | -1.18 | -1.41 | -1.26 | -0.49 | 0.63 | 1.47 | 2.79 | 4.69 | 6.99 |
| Glass House (6 posts) | -0.95 | -0.36 | -0.59 | -0.73 | 0.62 | 1.65 | 2.56 | 3.21 | 4.02 | 4.65 |
| Heatwave (6 posts) | -0.27 | -0.5 | -0.01 | -0.24 | 0.02 | 0.17 | 0.26 | 0.19 | 0.32 | 0.4 |
| Library Below (6 posts) | -0.95 | -1.18 | -1.19 | -1.19 | -0.47 | 0.07 | 0.66 | 1 | 1.51 | 2.19 |
| Night Shift (6 posts) | -0.82 | -1.05 | -1.28 | -1.2 | -0.98 | -0.51 | -0.39 | 0.29 | 0.06 | 0.07 |
| Musical Shelves (6 posts) | -0.32 | -0.35 | -0.42 | -0.31 | 0.1 | 0.42 | 0.51 | 0.37 | 0.33 | 0.41 |
| Studio Flat (6 posts) | -0.75 | -0.98 | -1.21 | -1.44 | -1.53 | -1.52 | -1.46 | -1.33 | -1.31 | -1.26 |
| Wobbly Tower (6 posts) | -0.95 | -1.18 | -1.11 | -0.79 | -0.27 | 0.74 | 2.08 | 3.42 | 4.09 | 4.76 |
| Vacuum Day (6 posts) | -0.95 | -1.18 | -1.28 | -1 | -0.03 | 1.5 | 2.72 | 3.44 | 6.82 | 7.57 |
| Stage Fright, Reversed (6 posts) | -0.78 | -0.96 | -1.19 | -0.48 | 0.23 | 0.47 | 0.81 | 1.2 | 1.43 | 1.69 |

Measured cells of the new Wobbly Tower: 5 posts k = 6-8, 6 posts k = 8, 10, 12; the others are interpolated.

### Rows of customs (6 posts, start values, CALIBRATE)
| custom | k=5 | k=6 | k=7 | k=8 | k=9 | k=10 | k=11 | source |
|---|---|---|---|---|---|---|---|---|
| Winterland | -0.92 | -0.45 | 0.02 | 1.05 | 2.08 | 2.24 | 2.29 | measured 5, 7, 9 |
| Ferry Coast (Tide) | 2.01 | 4.04 | 6.06 | 9.8 | 9.57 | 11.94 | 11.99 | measured 5, 7, 8, 10; k = 9 measured 8.16, raised by the step rule |
| Hand Luggage | -0.95 | 5.59 | 12.13 | 21.34 | 30.54 | 30.7 | 30.75 | measured 5, 7, 9 |
| Echo Valley (Echo) | -1.12 | -1.17 | -1.22 | -1.34 | -1.46 | -1.3 | -1.25 | measured 5, 7, 9 |
| Merry-go-round | -1.41 | -1.26 | -0.69 | -0.51 | 0.1 | 0.26 | 0.31 | the no-trait row |
| The Plateau | -1.41 | -1.26 | -1.35 | -1.35 | -1.3 | -1.2 | -1.15 | estimate, like Studio Flat |
| Pilgrim Road (Step by step) | -0.7 | -0.41 | -0.12 | 0.25 | 0.93 | 1.13 | 1.29 | measured 5, 7, 8, 9, 10, 12 (1.45) |
| Old Quarter | - | - | - | - | - | - | - | no own row: two-major rule |
k = 3 and 4: the value of k = 5. Values between measured cells are interpolated, those above are `+ E(none, k) - E(none, 9)`. Side households (3 posts): `custom row + E(none, 3 posts) - E(none, 6 posts)`.
Capitals start with the row of their custom, plus: Frostburg 0.5, Port Saucer 0.5, Gate 9 6, Lower Echo 0, Carousel 0.3, Flatminster 0 (to k = 12), Long Mile 0.3, Old Old Town 0 (two-major rule).

### E-5.1 All calibration rows
One list for the calibration tool. Goal unless stated: the reference player needs 300 s for the loop (E-5). Run with Packing on, V of the era, both floors.
| # | What | Rows | Start value | Goal, note |
|---|---|---|---|---|
| C-1 | full grid without law | none + 12 majors x 3, 4, 5, 6 posts x k = 3-12 | table above | 3 posts to k = 12 are needed: side households build lots and Towers (k = 5-10) |
| C-2 | Wobbly Tower, new rule | 4 post counts, k = 3-12 | table above | keep factor at least 1.25 at 5 posts |
| C-3 | Night Shift, one Sweep per shelf and day | 4 post counts, k = 3-12 | old row | - |
| C-4 | laws | 4 laws x allowed majors x 6 posts (k = 5-12) and 3 posts (k = 5-8) | `ease.json` of the prototype; 3 posts: + E(none, 3) - E(none, 6) | - |
| C-5 | customs | 7 rows above x 6 posts, 3 posts | table above | keep factor at least 1.25 for Tide and Step by step |
| C-6 | capitals | 8 rows, k = 5-11 (Flatminster 12) | custom row + the number above | two floors |
| C-7 | bylaws | Union Rules, Flea Market, Shared Cupboard, Guest Room (bank -1), 3 and 5 posts (Guest Room 4 and 6) | row of the major; Union Rules +0.3 | Tall Order, Terraced Row, Uniform Street, Duplex: no own rows |
| C-8 | two and three majors at once | every compatible pair, 5 and 6 posts, k = 8 and last; triples by the rule | weight 0.7 | time within 0.75-1.35 of nominal |
| C-9 | two laws at once (Law Cards, First Quarter) | 5 allowed pairs x no major, 6 posts | weight 0.7; First Quarter -1.98 / -0.63 / -0.97 at k = 6 / 8 / 10 | as C-8 |
| C-10 | Dares | 14 rows, posts of GDD 8.4, k = 4-6 (Vertigo 3-10) | E-13; Fidget: no trait, 5 posts; Old Dog: `none4` | m = 0.8 |
| C-11 | phases, and their ropes with 3 posts | 8 contracts | E-13; Fat Crescent: no trait, 3 posts; Leaning Moon: row of the card, 4 posts | median time x0.9-1.1 of nominal, without the tools put away |
| C-12 | `stairs`, decades added to every loop upstairs | one per law and one for "no law" | 0; Always Landing -1 | whole house: the upper floor takes 0.85-1.05 of the ground floor |
| C-13 | Packing exponent and its effect | 1 number | 0.5 (measured over whole houses: active x1.05-1.08, optimizer x0.99-1.19) | worth a Sweep in every era; the median Sweep of the Van window packs |
| C-14 | spread of the majors | Musical Shelves, Studio Flat, Stage Fright, Wet Paint, Vacuum Day | active medians 0.67, TBM, TBM, 1.79, 1.51 | active median of every major within 0.75-1.25 of nominal |
| C-15 | per-item Zoomies | Busy Paws, Restless Paws, Restocking, Spare Hose | 0.02, 0.012, 0.006, 0.006 | caps of E-8; the last two not measured |
| C-16 | Quick Calls | 10 setups, 4 posts (One Cat Job 1) | row of the setup without Habits, m = 1 | 3-8 min by hand |
| C-17 | Old Address, Stroll | surplus in decades (E-6) | one lot value, at most 30 | whole house 1-13 min (measured: litter 6-13, Town 3-11, Tour 2-9, Eclipse 1.5-9; Vacuum Day is the slow one) |
| C-18 | ALLOW, side push, number of lots | E-6, GDD 10 | E-6 | E-10 targets, first of all the 240 h floor |
| C-19 | Van per era | 100, 150, 180, 60 | E-3 | as low as the 240 h floor permits (E-15) |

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

## E-7 Keys
House 1: 3. Every lot, stop, Corner House and capital: 2, +1 at three stars, +1 at 4 or more pips, +1 for the slowest of the offers; exam/corner from cards +1 per card above 1. Dare: 1. Commissions, Towers, Quick Calls, replays, ropes, phases: 0. Leaving a house: floor(2 x finished loops / loops of all floors).
Key ring at the start of a run: `min(56, 8 + 6 x runs finished)` = 14, 20, 26, 32, 38, 44, 50, 56. Helpful Human, Reflex and Cat Flap stay bought and cost nothing in later runs (5 Keys). The tree costs 56 with one branch of each pair (trunk 29, first pair 18, second pair 9). Keys above the tree: +1% push each, at most +40%.

## E-8 Budget of every bonus source
Speed-up = time of the best ordinary plan / time with the bonus, one loop, best plan each time. Measured with the prototype (4 posts and 8 shelves / 6 posts and 10 shelves) unless marked. Rows with "new" carry the values after the design review, measured at 3 to 6 posts.
| Source | measured speed-up | note |
|---|---|---|
| one Habit, Shove | 1.00-1.26 | hb_sh1 1.05, hb_sh2 1.07, hb_sh3 1.26, hb_sh4 1.04, hb_sh5 1.16, hb_sh6 1.19 |
| one Habit, Knead | 1.00-1.29 | hb_kn1 1.07 at 5 posts (opens at H:17), hb_kn2 new 1.21-1.24, hb_kn3 1.09, hb_kn4 1.07, hb_kn5 1.20, hb_kn6 at most 1.29 from 5 posts on (not offered below) |
| one Habit, Stare | 1.00-1.28 | hb_st1 1.07, hb_st2 new 1.28, hb_st3 new 1.23-1.26, hb_st4 1.28, hb_st5 1.12 |
| one Habit, Nap | 1.00-1.16 | hb_na1 1.16, hb_na2 1.05, hb_na3 1.14, hb_na4 1.12, hb_na5 1.07 |
| one Habit, Sweep | 1.00-1.35 | hb_sw1 1.26, hb_sw2 1.35, hb_sw3 1.22, hb_sw4 1.16, hb_sw5 1.14, hb_sw6 1.20 |
| one Habit, mixed and local | 1.00-1.29 | whole house, hb_mx6 1.04 / 1.07 / 1.10; hb_mx1 1.14, hb_mx2 1.12, hb_mx3 1.09, hb_mx4 1.14, hb_mx5 1.24, hb_mx6 1.00, hb_mx7 1.07, hb_mx8 1.18, hb_mx9 1.09, hb_mx10 new: 1.12-1.41 at 0.015, therefore 0.012 (TBM), hb_mx11 1.28 |
| Instinct in_drop | 1.03-1.18 | new |
| Instinct in_phantom | 1.21-1.24 |  |
| Instinct in_copy | 1.21-1.24 |  |
| Instinct in_dream | 1.13-1.14 |  |
| Instinct in_quartet | 1.12-1.22 |  |
| Instinct in_onemind | 1.07-1.43 | new |
| Instinct in_dawn | 1.12-1.17 |  |
| Instinct in_avalanche | 1.14-1.15 |  |
| Instinct in_heavy | 1.14-1.19 |  |
| Instinct in_keepsake | 1.00-1.00 | works across Topples; whole house: 1.08 / 1.11 / 1.17 |
| Instinct in_solo | 1.21-1.27 |  |
| Instinct in_busy | 1.14-1.48 | new, only new items charge |
| full branch hoarder | 1.53-1.54 |  |
| full branch hooligan | 1.53-1.71 |  |
| full branch homebody | 1.10-1.22 | new |
| full branch wanderer | 1.07-1.29 | with the old Restocking 0.004; TBM at 0.006 |
| one souvenir | 0.94-1.20 | sv_glass 1.20, sv_vacuum TBM (new rule), sv_library 1.07, sv_studio 1.11, sv_restless 1.13, sv_heatwave 1.12, sv_clingy 1.16, sv_watched 1.16, sv_night 1.07, sv_carpet 1.12, sv_topheavy 1.02, sv_doors 1.11 |
| one minor trait | 0.81-1.24 | mi_basket 0.98/0.95, mi_dusty 1.19/1.18, mi_ceiling 0.85/0.87, mi_radiator 1.11/1.14, mi_slick 0.81/0.83, mi_mirror 1.00/1.24, mi_drowsy 0.90/0.87, mi_tom 0.87/0.87 |
| Packing | 1.05-1.08 active, 0.99-1.19 optimizer | whole houses, part of the rules and therefore of E-5 |
| landmarks, level 3, all 8 | estimate up to 1.4 | not measured |
| stamps, all 8 | estimate up to 1.4 | not measured |
| cat levels and quirks | estimate up to 1.3 | not measured |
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
The old projection (`ladder.mjs`) knew neither Upstairs, Packing, the key ring, jobs shared in Town, nor the new rules. **All its hour figures are withdrawn: TBM.** Its replacement is a bot that plays the real rules from start to finale.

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

### Result
Fill from the full playthrough: median (min-max) of at least 9 seeds.
| Profile | Game time h | Calendar days | Attended h | Median loop min per era | Van share per era | Front houses | Commissions | Towers | Quick Calls | Replays |
|---|---|---|---|---|---|---|---|---|---|---|
| optimizer | TBM | TBM | TBM | TBM | TBM | TBM | TBM | TBM | TBM | TBM |
| active | TBM | TBM | TBM | TBM | TBM | TBM | TBM | TBM | TBM | TBM |
| human | TBM | TBM | TBM | TBM | TBM | TBM | TBM | TBM | TBM | TBM |
| casual | TBM | TBM | TBM | TBM | TBM | TBM | TBM | TBM | TBM | TBM |
| mostly offline | TBM | TBM | TBM | TBM | TBM | TBM | TBM | TBM | TBM | TBM |

### Milestones by profile (game hours, median)
| Profile | house 1 done | New Litter | Town | Tour | Eclipse | New Moon | end |
|---|---|---|---|---|---|---|---|
| optimizer | 0.4 | TBM | TBM | TBM | TBM | TBM | TBM |
| active | 0.6 | TBM | TBM | TBM | TBM | TBM | TBM |
| human | TBM | TBM | TBM | TBM | TBM | TBM | TBM |
| casual | TBM | TBM | TBM | TBM | TBM | TBM | TBM |
| mostly offline | TBM | TBM | TBM | TBM | TBM | TBM | TBM |

### House 1 (measured, 9 seeds each, 7 shelves, Lean at 7 min)
| Bot | total min, median | max |
|---|---|---|
| optimizer | 25.3 | TBM |
| active | 35.7 | TBM |
| casual | 55.5 | 61.0 |
House 1 has no Packing, one floor and no kit, so these figures stay valid.

## E-11 Cadence limits (active profile, game time)
**What counts:** unlocks (GDD 22), choices (Habit, plot, landmark, quirk, star, card, tool, luggage) and finished goals (house, commission, Tower, district, Dare, phase). **Lines of text do not count**: favours, postcards, letters and scenes are left out. Tests assert the "limit" columns for every seed.
| Stretch | Target | New unlock: longest gap | Limit | Unlock, choice or finished goal: longest gap | Limit |
|---|---|---|---|---|---|
| first 2 h | dense | TBM | 1 h | TBM | 1 h |
| hours 2-24 | 30 min | TBM | 4 h | TBM | 1.5 h |
| days 2-3 | 2 h | TBM | 7 h | TBM | 5 h |
| day 4 to the end | 4 h | TBM | 8 h | TBM | 5.5 h |
Known risk: the last model run with the moved unlocks had one unlock gap above the 8 h limit in one seed of nine, in the third Eclipse. Law Cards open there now. If the limit still fails, add content in that stretch.
Longest stretch without a decision: TBM, limit 5.5 h.

## E-12 Peak numbers shown
Peak shown = engine peak x 10^D(a) (E-6). It follows from the address alone, not from the day: each lot adds 2 (Street), 4 (Town), 8 (Tour), 15 (Eclipse), 40 (phase) decades. Peak per day: TBM.
Format: 1,234 / 12.3 M / 1.23e45 / from 1e1,000 as e1,234.

## E-13 Trait check
"Keep" = time factor when the best ordinary plan is kept in a house with this trait (1 = no effect). Measured with the Lean active, so 3-5 means "stuck until the house gives in". Shelves in brackets. Measured before Packing; repeat with C-1.
| Major | 4 posts [6/7/8] | 5 posts [6/7/8] | 6 posts [8/10/12] | best adapted plan, 5 posts, 8 shelves |
|---|---|---|---|---|
| Heatwave | 2.8 / 3.1 / 2.5 | 2.3 / 2.4 / 2.5 | 2.8 / 2.4 / 1.6 | sh2 sh3 na8 na7 na6 |
| Wobbly Tower (new rule) | TBM | 1.2 / 3.0 / 3.8 | 3.2 / 2.9 / 1.4 | sh3 st4 sh5 st6 na8 |
| Library Below | 1.5 / 2.2 / 1.4 | 1.0 / 2.9 / 1.6 | 2.6 / 2.1 / 1.5 | kn3 st4 kn5 st6 na7 |
| Glass House | 10.0 / 10.0 / 10.0 | 9.6 / 10.0 / 10.0 | 10.0 / 10.0 / 10.0 | kn1 st2 sh3 st4 kn5 |
| Musical Shelves | 1.8 / 1.1 / 1.4 | 2.4 / 1.3 / 1.5 | 1.4 / 1.3 / 1.6 | sh2 st3 sh4 st5 na6 |
| Closed Doors | 1.0 / 6.5 / 8.3 | 1.2 / 2.5 / 8.3 | 7.6 / 10.0 / 10.0 | st1 sh2 st3 sh4 na5 |
| Wet Paint | 7.4 / 7.9 / 10.0 | 7.7 / 10.0 / 10.0 | 10.0 / 10.0 / 10.0 | st8 na7 |
| Studio Flat | 1.1 / 2.9 / 2.7 | 1.0 / 2.1 / 2.9 | 2.9 / 3.1 / 2.1 | kn1 st2 kn3 kn4 |
| Vacuum Day | 2.8 / 3.7 / 3.6 | 3.0 / 4.0 / 3.2 | 3.8 / 1.3 / 0.6 | kn2 st3 kn4 st5 na8 |
| Stage Fright, Reversed | 3.0 / 3.0 / 3.1 | 3.7 / 3.8 / 3.7 | 3.7 / 3.6 / 3.4 | sh2 st3 st4 sh5 na6 |
| Night Shift | 1.1 / 2.2 / 1.3 | 1.0 / 1.2 / 1.4 | 1.3 / 1.3 / 1.3 | sh1 st2 kn3 kn4 st5 |
| Thick Carpet | 2.3 / 1.5 / 1.4 | 2.5 / 1.4 / 1.4 | 1.1 / 1.1 / 1.1 | kn4 kn5 na8 st7 na6 |
The Van and Lean squeeze these factors: before the Lean, stuck plans never finished.
- Strong: Wobbly Tower with its new rule (from 7 shelves), Wet Paint, Closed Doors (when there are more shelves than posts), Heatwave, Stage Fright, Reversed, Studio Flat, Library Below. Glass House flips mainly the Sweep rule (ordinary Sweeps: 10 = stuck; the plan alone 2.4-2.8).
- Vacuum Day flips the **buying rule** (batches), not the plan: ordinary buying is 3-4x slower.
- Mild: Musical Shelves 1.1-2.4, Night Shift 1.0-2.2, Thick Carpet 1.1-2.5. Night Shift: TBM with one Sweep per shelf and day.
- Factors below 1 mean the search missed a better plan for that row; its push in E-5 is then a little too generous.

### Laws
| Law (no major, 6 posts) | keep factor [6/8/10/12] | best plan, 10 shelves |
|---|---|---|
| Things Fall Up | 3.2 / 4.3 / 3.6 / 4.9 | na5 st6 st7 sh8 sh9 sh10 |
| Nothing Breaks | 1.0 / 2.1 / 3.4 / 3.8 | kn1 st2 sh3 kn4 st5 kn6 |
| Always Landing | 1.2 / 3.0 / 4.1 / 4.5 | kn1 st2 sh3 kn4 st5 kn6 |
| Fresh Dough | 4.2 / 1.4 / 1.4 / 1.2 | kn1 st2 kn3 kn4 na10 na9 |

### Dares, customs, phases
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
**Known pulls on the length**, all TBM: Packing, the larger key ring, hands-off exams and Town jobs shared between households make the game shorter (from the fourth district up to about a quarter of the district, by reasoning: 10 jobs over three households).
**First remedies, in this order**: Moonlight goal 20 to 22 (raise star prices with it), a seventh lot in districts 4-8, a sixth stop in countries 5-8.

## E-16 What is not proven
1. **No full playthrough.** A bot that plays the real rules from start to finale is the first job for the build. Until then every hour, gap and day is TBM.
2. **Fun.** Bots measure time and choices, not whether day 9 feels good. Put one house with stairs, Packing and the Tide in front of the user first: about 20 minutes of play.
3. **Upstairs, Duplex with turns, Worn luggage, Law Cards, the hands-off bonus, the key ring and shared jobs** were never simulated. Packing only over single-floor houses.
4. **Two and three majors at once** use the 0.7 rule of E-5. Corner Houses, some capitals, commissions with two cards, exams, Old Quarter and four phases depend on it (C-8).
5. **Not simulated at all:** bylaws, landmarks and their neighbours, stamps, Boons, Moonlight stars, quirks, cat levels, the cats Captain, Mittens, Boo and Ditto, Dash as a Boon.
6. **Weak rules, measured:** Echo is mild (1.0-1.5); Butterfingers 1.0-1.3; under Nothing Breaks and Always Landing many majors lose their own character (keep factor about 1.0).
7. **Hand Luggage** needs up to 30 decades of extra push at 9 shelves. It works only through its own row in the table. The Tide needs up to 12.
8. **Homebody** is still the weakest branch at 4 posts (1.10).
9. **Instincts together** (2-4 at once) were not measured, nor full kits in the last Eclipse. The Van bounds the damage.
10. The first loop upstairs may be very short: boxes from a tall floor meet a small shelf count. That is meant as a run-up, `stairs` (C-12) corrects it.
11. Sampled houses used Keys nodes, souvenirs, Instincts and minors at random, not an optimised kit; an expert may be faster than the optimizer bot.
