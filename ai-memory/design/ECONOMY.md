# ECONOMY
2026-12-23. All formulas and numbers, edited by hand; rules live in [GDD.md](GDD.md). The shipped data in `src/content` becomes the source of truth for numbers. Measured values come from the frozen prototype `proto/` and from scratch copies of it made for the design review.
"Measured" = run on the real engine; "set" = chosen; "estimate" = not run. Numbers that the game reads live in `src/content`; where this file and the code differ, the code is right.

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
TB      = 10^( E(j) - 0.068*h + stairs + weight )   Topple bonus table (E-5); stairs = 0 on the ground floor (E-5.1); weight of the loop (E-6)
effect(c) = e(c)^(1 + sum over staring cats: x at distance 1, x*far at distance 2),  x = 0.5 + bonuses
e(Shove)= 1 + 0.04*shoveMul*(pos + shelfBonus)*min(60 + capBonus, N)
          N = n_i + 0.5*sweptItems_i [Muscle Memory] + 0.6*n_(i+1) [Weight Behind It] + flat item bonuses
e(Knead)= 1 + 0.3*kneadMul*min(step, items + flat item bonuses)      step 0..20, +1 every 10 s * Pace * bonuses
e(Stare)= e(Nap) = 1 unless a Habit says otherwise
temperament/quirk "bonus xq": e -> 1 + (e-1)*q
FLAT    = product of: (1 + sum of "per standing item" * items), (1 + sum of "per Sweep this loop" * sweeps that raised their rubble), Quartet, One Mind, Full Cast, first-minute effects
LEAN    = 2^doublings, first after 420 s x Pace, faster and faster from 720 s on (E-1.1)
TRAITGATE = 0 while a rule stops pushing; 0.01 under Heatwave with too few Naps
at a Topple: R_i -> R_i^x,  x = min(0.7, sum of carry exponents);  boxed shelves: max(x, 0.5);  the new top shelf: 1
```
Carry exponents: Keepsake 0.5; Packing 0.5, or 0.65 with Old Dust (maximum, not added). The Echo Valley stamp is no carry effect: it leaves rubble one shelf up at x0.2 exponent. Always Landing is a law of its own (keeps all rubble) and not under the 0.7.
Zoomies per second = `min(1/20, (1 + SUM naps 1.5*q*stareFactor*10/(10+items)) / (150*chargeMul)) / Pace`.
Per new item (above the shelf's highest count of this loop): Busy Paws 0.02, Restless Paws 0.012, Restocking 0.006, Spare Hose 0.006; they add.
Bank = max(price of one Sweep, set value + sum of changes). At most 200 automated actions per household and moment, then a rest of at most 1 s x Pace (GDD 3.4).
Closed Doors / Wet Paint remove the whole factor `v^n * R` of the shelf, not the cat's effect. The Tide removes both.

### E-1.1 The Lean
```
LEAN = 2^d,  d = doublings so far in this loop
first doubling at leanAfter = 420 s of the loop; after the n-th doubling the next one comes min(1, n/40) x 60 s later (1.5 s, 3 s, 4.5 s ...)
from leanFalls = 720 s on the tower falls: a doubling every leanFast = 2 s.   All times x Pace.
```
Up to minute 12 the Lean gives about 20 doublings (6 decades), after that 9 decades a minute. So a weak choice costs minutes, not hours, and no loop is hopeless. Phase 6 starts it at 600 s and lets the tower fall at 1200 s; Lean On Me starts it at 330 s. **House 1 starts it at 540 s** (`FIRST_HOUSE_LEAN`, D-038): with 420 s a casual player ended his loops 3, 5 and 6 only by waiting for it (83 of 144 loops, an active one 16), so a good or a bad Sweep changed the time to the Topple by a few seconds at most. With 540 s it is 68 of 144 and none (24 seeds each).
Why this shape (D-026, D-032): a Lean that doubles every minute bounds nothing when a kit is a few decades short; one that falls steeply from 5 min on makes every kit equal, so nobody feels stronger. A start at 5 min let seven of twelve traits be ignored for 8-24% more time (E-13).
How the time of a loop answers to push in real houses with real kits (192 loops of saved games, 19 pushes each, `sim/curve.ts`): decades to spare against a loop of 300 s -> seconds.
| -6 | -4 | -3 | -2 | -1 | -0.5 | 0 | 0.5 | 1 | 2 | 3 | 4 | 6 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 800 | 672 | 609 | 549 | 485 | 442 | 300 | 213 | 174 | 120 | 99 | 82 | 63 |

## E-2 Shelves
Price of item n (0-based): `p_i * r_i^n / discounts`. Factor per item v. `alpha_i = ln v / ln r`.
| i | shelf | v | p | r | s | alpha_i | running alpha |
|---|---|---|---|---|---|---|---|
| 1 | Coffee Table | 1.11 | 4 | 1.58 | 0.22 | 0.228 | 0.228 |
| 2 | Side Table | 1.12 | 28 | 1.99 | 0.24 | 0.165 | 0.393 |
| 3 | Bookcase | 1.26 | 65 | 6.35 | 0.26 | 0.125 | 0.518 |
| 4 | Kitchen Counter | 1.48 | 2300 | 62 | 0.28 | 0.095 | 0.614 |
| 5 | Mantelpiece | 1.6 | 4.9e5 | 684 | 0.3 | 0.072 | 0.686 |
| 6 | Wardrobe Top | 1.75 | 5.7e10 | 26200 | 0.32 | 0.055 | 0.741 |
| 7 | Attic Beam | 1.95 | 1.1e17 | 5.56e6 | 0.34 | 0.043 | 0.784 |
| 8 | Chimney Ledge | 2.2 | 2.2e31 | 6.07e9 | 0.36 | 0.035 | 0.819 |
| 9 | Low Cloud | 2.3 | 1e41 | 1.14e12 | 0.38 | 0.030 | 0.849 |
| 10 | Weather Balloon | 2.4 | 1e52 | 1.21e14 | 0.4 | 0.027 | 0.876 |
| 11 | Old Satellite | 2.6 | 1e64 | 1.95e17 | 0.42 | 0.024 | 0.900 |
| 12 | The Moon's Shelf | 2.8 | 1e78 | 1.96e21 | 0.44 | 0.021 | 0.921 |
Prices of shelves 1-8 are solved in house 1 (active profile, 390 s per loop). The first three have weak items at low prices: many small purchases instead of waits of two minutes in the first loops, with the same alpha (2026-12-23). Prices of shelves 9-12 are placeholders inside E(k): they are only used with a calibrated TB.
`rubble_i after Sweep = max(R_i, v_i^(n_i*vExp*S_i))`, `S_i = min(0.8, s_i*sMul + bonuses)`; Glass House uses 1.3 for all; Thick Carpet multiplies instead of max.

## E-3 Goal and Van
`need` for the top shelf: 5 (k = 2), 3 (k = 3-7), 2 (k = 8-12); house 1 has its own list 5, 3, 4, 3, 4, 3 (`FIRST_HOUSE_NEED`, D-038). The first house is written with names, so no order there may cost 1e33 or more, and every loop has to end with larger orders than the one before (tests/ui/house.test.ts): that allows no more than 5 in loop 5 and 3 in loop 6. More items would also only mean waiting for the Lean. Studio Flat (4 shelves) and The Plateau (6 shelves): `3 + (j - 4)` and `3 + max(0, j - 6)`; so the count starts again upstairs. Waiting time after each top item: `V * Pace / (need-1)`; **V = 60 s everywhere**, none in Stroll and Old Address. Bonuses may lower V to no less than 60%.

## E-4 Loop target and Pace
Nominal loop = 300 s x Pace: what the reference player needs at hardness m = 1 with no kit and **without Habits** (that is how E-5 is measured). Nominal house time = loops of all floors x 300 s x Pace. Star 2 par = 0.7 x nominal. In whole games of the active player 35% / 52% / 13% of the front houses end with one / two / three stars.
Pace multiplies: Zoomies charge time, Knead step time, trait/custom/law timers, Van, Lean, all "30 s" and "60 s" effects. Because push is divided by it, a house at Pace 4 plays exactly like the same house at Pace 1, four times slower (time-scaling symmetry; asserted in a test).
| Runs | Floors | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| New Litter | 1 | 1 | 1.1 | 1.2 | 1.3 | 1.4 | 1.5 |  |  |  |  |
| Town | 2 | 1.4 | 1.6 | 1.8 | 1.8 | 1.8 | 1.8 | 1.8 | 1.8 | 1.8 | 1.8 |
| Tour | 2 | 1.8 | 1.8 | 1.8 | 1.8 | 1.8 | 1.8 | 1.8 | 1.8 |  |  |
| Eclipse | 2 | 1.8 | 1.8 | 1.8 | 1.8 |  |  |  |  |  |  |
| New Moon / finale / Endless | 2 / 1 / 2 | 1.8 / 1.2 / 1.8 |
House 1, street 1, Dares, Quick Calls and replays: 1. Side households: 1.5 x the Pace of the current run, whatever job they do. Towers: 1 floor, 16 (12 with Night Express). Every number is lower than in the first plan (2.9 to 3.15 late in the game): the hours come from more houses (D-027), and with 1.8 the longest loops stay below 25 real minutes (E-1.1). **Pace is not a tuning knob for length** (E-15).

## E-5 Topple bonus (the calibration table)
`E(world, majors, posts, k)` = log10 of the push that makes the reference player finish the loop with k open shelves in 300 s, corrected for the kit and the Habits of whole games (E-5.2). `k` is the loop number j of E-1. The same rows serve both floors. The rows are not smoothed: where a loop with one shelf more needs less push, the table says so.
**What the player sees (D-033).** The true step of a Topple is `T = 3 * 10^(E(k+1) - E(k) - 0.068 + change of the loop's weight)` (without the 0.068 once the nominal player holds 8 Habits). **Shown bonus = max(1.5, T); the rest, T / bonus, makes the house heavier** (`LoopSpec.weight`), and the card says so: "push x1.5, taller house: 5x heavier". Never lighter, and the first loop of a floor promises nothing. In whole games the shown bonus is x2.0 to x3.3 in the median. At 34 to 43% of the Topples T is below 1.5; the house then gets 2 to 7 times heavier in the median.
Until then the bonus could not fall by more than 0.23 decades a shelf and what a row asked beyond that was thrown away: 1055 of 5769 cells were too easy, by 0.45 decades in the median and 24 at worst, mostly under Thick Carpet.
**Measured on the real engine 2026-12-23** (`npm run calibrate -- --write`, about 15 min on 14 threads; `sim/reference.ts`, `sim/ease.ts`, `sim/rows.ts`), with Packing on, no Habits, no kit. 969 rows in 51 worlds, 5,729 cells, in `src/content/calibration.gen.ts` (14.1 kB gzip). The tables below are an extract, as the file has them, so with the corrections of E-5.2.
- **Reference player**: ranks 60 plans, changes one thing at a time, compares six Sweep rules; buys at once, like Auto-Stock. A row is played along a floor, so boxes and left-over Zoomies are part of E. Time is a staircase in E (dawn, whole purchases), so E comes from a line through nine points.
- House 1 does not use the table: TB = 1 for every k, and the prices carry the balance (E-2).
- **Exact rows** exist for: every major without a world (3 to 6 posts); every law, custom, capital, Dare and Quick Call, and the phases with rules of their own; law x major, custom x major, capital x major; all pairs of majors (3, 5, 6 posts); law x pair of majors; two laws at once; Union Rules, Guest Room.
- **Rule for everything rarer** (`meta/ease.ts`; three majors, custom with two majors): the world, plus what each major changes in it, plus what each pair of majors changes together, at most 0.5 decades outside of its known parts. Error over 40 triples: median 0.42 decades, 90% below 1.91.
- Majors that take turns (Duplex) need no pair: each loop uses the row of the major that rules it.
- **Stairs** (decades added to every loop upstairs, C-12), export `STAIRS`: no law -0.55, without boxes -0.1, Things Fall Up -0.9, Nothing Breaks -0.8, Always Landing -6.25, Fresh Dough -0.9. With two laws the lower number counts.
- Rope houses: the row of their phase contract with 3 posts, if there is one.

| trait | posts | k=3 | k=4 | k=5 | k=6 | k=7 | k=8 | k=9 | k=10 | k=11 | k=12 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| no trait | 5 | -1.13 | -1.78 | -1.62 | -1.04 | -0.81 | -0.99 | -1.07 | -1.23 | -1.34 | -1.52 |
| Heatwave | 5 | -0.62 | -0.53 | -0.11 | 0.43 | 0.65 | 0.56 | 0.39 | 0.33 | 0.34 | -0.06 |
| Wobbly Tower | 5 | -1.28 | -1.68 | -1.55 | -0.53 | 0.14 | 0.01 | 1.05 | 2.57 | 3.54 | 4.64 |
| Library Below | 5 | -1.45 | -1.88 | -1.8 | -0.57 | 0.84 | 2.12 | 2.47 | 2.85 | 2.87 | 3.73 |
| Glass House | 5 | -0.65 | -1.08 | -0.79 | 0.04 | 1.55 | 2.66 | 3.81 | 4.87 | 5.68 | 6.27 |
| Musical Shelves | 5 | -0.98 | -0.74 | -0.8 | -0.31 | -0.41 | -0.63 | -0.92 | -1.27 | -1.57 | -2.32 |
| Closed Doors | 5 | -1.15 | -0.59 | -1.31 | -0.33 | 0.53 | 1.65 | 3.12 | 4.81 | 7.05 | 9.99 |
| Wet Paint | 5 | -0.56 | 1.13 | 1.86 | 3.05 | 3.94 | 4.26 | 4.55 | 4.36 | 4.06 | 3.01 |
| Studio Flat | 5 | -1.73 | -2.38 | -2.49 | -2.48 | -2.31 | -2.4 | -2.27 | -2.45 | -2.33 | -2.52 |
| Vacuum Day | 5 | -1 | -1.63 | -1.45 | -0.19 | 0.86 | 1.69 | 3.14 | 4.35 | 6.18 | 7.54 |
| Stage Fright, Reversed | 5 | -0.56 | -0.89 | -0.33 | 0.63 | 1.01 | 0.73 | 0.48 | 0.31 | -0.11 | -0.03 |
| Night Shift | 5 | -0.43 | -1.09 | -0.9 | 0.24 | 0.87 | 1.19 | 1.68 | 1.81 | 1.61 | 4.32 |
| Thick Carpet | 5 | -3.06 | -3.17 | -2.65 | -2.18 | -2.97 | -5.78 | -8.83 | -12.32 | -15.48 | -19.61 |
| no trait | 6 | -1.7 | -1.43 | -1.83 | -1.43 | -1.35 | -1.46 | -1.5 | -1.73 | -1.72 | -2.28 |
| Heatwave | 6 | -0.62 | -0.53 | -0.11 | -0.19 | -0.05 | -0.16 | -0.29 | -0.59 | -0.63 | -0.87 |
| Wobbly Tower | 6 | -1.85 | -1.49 | -1.87 | -0.78 | -0.38 | -0.52 | 0.89 | 1.8 | 2.91 | 4.41 |
| Library Below | 6 | -2.02 | -1.7 | -2.12 | -0.94 | 0.38 | 1.32 | 1.24 | 1.87 | 2.34 | 2.97 |
| Glass House | 6 | -1.21 | -0.89 | -1.03 | -0.35 | 0.97 | 2.22 | 3.19 | 3.93 | 4.82 | 5.41 |
| Musical Shelves | 6 | -0.92 | -0.69 | -0.85 | -0.76 | -0.64 | -0.8 | -0.91 | -1.89 | -2.74 | -3.06 |
| Closed Doors | 6 | -1.15 | -1.07 | -1.28 | -1.45 | -1.01 | -0.64 | -0.22 | 0.61 | 1.79 | 3.57 |
| Wet Paint | 6 | -0.57 | 1.07 | 1.86 | 3.05 | 3.95 | 4.22 | 4.53 | 4.39 | 4.3 | 2.99 |
| Studio Flat | 6 | -2.3 | -2.03 | -2.27 | -2.3 | -2.41 | -2.37 | -2.22 | -2.55 | -2.44 | -2.56 |
| Vacuum Day | 6 | -1.57 | -1.29 | -1.65 | -0.67 | 0.41 | 1.21 | 2.51 | 3.86 | 5.39 | 7.67 |
| Stage Fright, Reversed | 6 | -0.56 | -0.89 | -0.33 | 0.24 | -0.18 | -0.11 | -0.16 | -0.2 | -0.01 | -0.34 |
| Night Shift | 6 | -1.01 | -0.72 | -1.06 | -0.26 | 0.41 | 1.03 | 1.19 | 1.17 | 3.23 | 5.04 |
| Thick Carpet | 6 | -3.67 | -2.91 | -2.43 | -3.01 | -4.52 | -7.42 | -9.98 | -12.59 | -15.93 | -20.03 |

### Rows of laws, customs, capitals, phases
| world, no trait | posts | k=5 | k=6 | k=7 | k=8 | k=9 | k=10 | k=11 | k=12 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Things Fall Up | 6 | -0.7 | -1.22 | -1.72 | -1.95 | -2.29 | -2.98 | -2.88 | -3.13 |
| Nothing Breaks | 6 | -1.24 | -0.21 | 1.33 | 3.12 | 4.31 | 5.44 | 6.78 | 7.84 |
| Always Landing | 6 | -2.13 | -2.42 | -2.99 | -3.26 | -4.31 | -5.47 | -6.72 | -8.69 |
| Fresh Dough | 6 | -2.98 | -2.93 | -2.56 | -2.08 | -2.07 | -1.38 | -1.41 | -1.19 |
| Winterland | 6 | -1.61 | -1.12 | -0.59 | -0.55 | 0.98 |  |  |  |
| Frostburg | 6 | -1.55 | -0.98 | 0.46 | 0.75 | 1.44 | 3.46 |  |  |
| Ferry Coast | 6 | 2.61 | 5.91 | 5.73 | 9.1 | 6.34 |  |  |  |
| Port Saucer | 6 | 2.64 | 5.96 | 5.77 | 8.66 | 6.14 | 8.74 | 5.14 |  |
| Hand Luggage | 6 | -1.37 | 2.98 | 9.63 | 14.54 | 22.79 |  |  |  |
| Gate 9 | 6 | -0.51 | 3.93 | 10.89 | 17.22 | 25.13 | 32.61 | 43.79 |  |
| Echo Valley | 6 | -1.98 | -1.55 | -1.71 | -1.9 | -2.36 |  |  |  |
| Lower Echo | 6 | -1.89 | -1.51 | -1.88 | -2.1 | -1.62 | -2.71 | -2.87 |  |
| Merry-go-round | 6 | -2.18 | -1.82 | -1.68 | -1.64 | -1.58 |  |  |  |
| Carousel | 6 | -2.19 | -1.83 | -1.56 | -1.57 | -1.4 | -1.83 | -1.79 |  |
| The Plateau | 6 | -2.32 | -2.03 | -2.16 | -2.38 | -2.36 |  |  |  |
| Flatminster | 6 | -2.32 | -2.03 | -2.16 | -2.38 | -2.36 | -2.43 | -2.72 | -2.76 |
| Pilgrim Road | 6 | -0.99 | -0.55 | -0.23 | -0.38 | 0.02 |  |  |  |
| Long Mile | 6 | -0.99 | -0.7 | -0.1 | -0.04 | 0.09 | 1.05 | 0.8 |  |
| First Quarter | 6 | -4.22 | -4.07 | -2.65 | -3.06 | -3.27 | -3.32 |  |  |
| Full Moon | 6 | -1.61 | -0.57 | 0.92 | 3.13 | 3.22 | 13.03 |  |  |
| Leaning Moon | 4 | -0.44 | 0.43 | 0.91 | 0.42 | -0.04 | -0.36 | -0.77 |  |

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
| C-7 | bylaws | Union Rules, Flea Market, Shared Cupboard, Guest Room (bank -1), 3 and 5 posts (Guest Room 4 and 6) | Union Rules (half of the team works) and Guest Room done; Flea Market, Shared Cupboard, Duplex and the others through `FIT` (E-5.2) |
| C-8 | two and three majors at once | every compatible pair, 5 and 6 posts, k = 8 and last; triples by the rule | done: exact rows for all pairs. Whole houses with pairs: optimizer 0.71 of nominal (10%-90% 0.54-1.04), active 0.91 (0.60-1.48) |
| C-9 | two laws at once (Law Cards, First Quarter) | 5 allowed pairs x no major, 6 posts | done, exact rows for the 5 allowed pairs |
| C-10 | Dares | 14 rows, posts of GDD 8.4, k = 4-6 (Vertigo 3-10) | done |
| C-11 | phases, and their ropes with 3 posts | 8 contracts | done |
| C-12 | `stairs`, decades added to every loop upstairs | one per law and one for "no law" | done, measured in whole games (E-5.2) |
| C-13 | Packing exponent and its effect | 1 number | 0.5 kept; nothing is packed in Glass House (D-017) |
| C-14 | spread of the majors | Musical Shelves, Studio Flat, Stage Fright, Wet Paint, Vacuum Day | majors within 0.67-1.01 (optimizer), 0.68-1.19 (active) of nominal, 10%-90% |
| C-15 | per-item Zoomies | Busy Paws, Restless Paws, Restocking, Spare Hose | inside the caps (E-8) |
| C-16 | Quick Calls | 10 setups, 4 posts (One Cat Job 1) | own hardness and share of the kit (E-6); times in E-10 |
| C-17 | Old Address, Stroll | surplus in decades (E-6) | done: whole games, 5 min in the median (10%-90%: 0 to 15) |
| C-18 | ALLOW, side push, number of lots | E-6, GDD 10 | done: E-6, E-10 |
| C-19 | Van per era | 100, 150, 180, 60 | done: 60 s everywhere |

### E-5.2 The table corrected for the player of whole games
The reference player has no Habits and no kit. A player of the real game has eight Habits, Keys, souvenirs and Instincts, and they suit some rules more than others: they make Thick Carpet easy and Glass House hard. With the raw table one front house in twelve had a loop of more than 25 minutes. So every row is written as `E - FIT`: the decades that whole games found to spare (+) or missing (-), at 8 shelves, and for two shelves more (below 5 shelves, which only the first streets have, as at 5). Method: `node sim/fit.ts <saved games>`; every front loop tells by its time how many decades it had to spare (E-1.1), least squares share them out among traits, laws, customs, bylaws, first loops and floors. Three rounds of games (14 games in the last one, 28,138 loops). `FIT` in `sim/table.ts`:
- Traits: Thick Carpet 2.8 (+0.4), Wet Paint -1.4 (-0.55), Closed Doors 1.1 (+1.1), Glass House -0.5, Heatwave -0.75 (-0.45), Library Below -1.55 (-1.25), Night Shift -2.95 (-1.6), Musical Shelves 0.45 (+0.2), Studio Flat 0.6, Wobbly Tower -0.45 (-0.4), Vacuum Day -1.55 (-0.95), Stage Fright, Reversed -0.1 (+0.25).
- Laws: Fresh Dough -0.05 (-0.5), Always Landing 3.15 (+1.75), Nothing Breaks -1.5 (-0.75), Things Fall Up -1.6 (-0.05).
- Customs and their capitals: Hand Luggage 0.8, Echo Valley -0.45 (-0.4), Ferry Coast 0.45 (+0.8), Winterland -0.45 (-0.2), Pilgrim Road -0.85 (-0.15), The Plateau 0.6, Old Quarter -0.35, Merry-go-round 0.25 (-0.15).
- Bylaws: Shared Cupboard -0.7 (-0.05), Duplex -0.1 (+0.2), Flea Market -0.25 (-0.1), Tall Order 0.2 (+0.35), Terraced Row -0.55 (+0.25), Uniform Street 0.3 (+0.4), Union Rules -0.85 (+0.05).
A few pairs of rules are far harder (-) or easier (+) together than both alone; they have a number of their own (`PAIR_FIT`): Ferry Coast with Thick Carpet 2.95, Library Below with Studio Flat 2.9, Wet Paint with Musical Shelves -1.3, Always Landing with Studio Flat -5.4, Always Landing with Wet Paint -2.45. Studio Flat under Always Landing had taken 12 to 13 minutes in nearly every loop.
`STAIRS` (decades for every loop upstairs, by law): no law -0.55, without boxes -0.1, Things Fall Up -0.9, Nothing Breaks -0.8, Always Landing -6.25, Fresh Dough -0.9.
Phases of New Moon are played once each, by everybody with nearly the same kit. Their loops are solved one by one on saved games (`node sim/phases.ts --from <states>`): `PHASE_FIT` in `sim/table.ts` and `hard` in PHASES.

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
**Hardness** m inside a run of n lots goes from the first to the last lot in equal steps: `m(l) = 2.2 * 0.25^((l-1)/(n-1))`, from 2.2 (easy) to 0.55. Street 1 after house 1: 1.5 to 0.2. In a district l is the order in which the lots were started, whoever builds them. An Eclipse uses n = 6; ordinary houses after the sixth lot: 0.55. Exceptions: house 1 m = 1; Corner House and capital 0.5; commission 1; Tower 0.5; exam 0.45; Combined Ticket lots x0.6; finale 0.55; phases and their ropes: `hard` of the phase (below). **Dares and Quick Calls** have few cats and dealt Habits, so only 85% and 75% of the decades of the kit count there (`JobDef.kit`), with m = 2. Each of them has a correction of its own in the table (`FIT`, measured with `node sim/calls.ts`). Before Lunch is another decade lighter: whoever needs more than its five minutes loses it, and a kit can hold Instincts that are no help there. Old Address is not a weighed lot and does not change l or n.
**EXTRA** = achievements (1 + 0.1 each) x stars of the star sheet (1 + 0.1 each, at most 60 of 144) x album (1 + 0.004 each) x Night Log (1 + 0.05 per cell) x variety (1 + 0.04 per different major on the street) x Observatory x Towers (1 + 0.04 each, at most 40) x spare Keys (1 + 0.01 each, at most 40) x Moon dust (1 + 0.2 each, at most 14). For side households also x Post Office (1 + 0.15 per level, doubled as every landmark). Ten times the first values: +1% cannot be felt, +10% can. The houses are weighed with them (below), so they make the player stronger than his houses, not the game shorter.
**Reputation** (shown) = EXTRA without variety, Observatory and Post Office.
**ALLOW = what the kit is worth** when a run is played: Keys, souvenirs, Instincts, landmarks, stamps, cat levels, quirks, Habits and EXTRA together, in decades of push, one number per run (`RunDef.allow`, `runs.ts`). Found with a governor over whole games (`node sim/tune.ts --gain 0.35 --target 0.8,0.95,0.88,0.7`): after every front house it moves the number until houses take the wanted share of their nominal time; seven active and seven optimizer games. Then one smooth list for everybody:
| Run | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| New Litter | 2.95 | 3.4 | 4 | 4.5 | 4.7 | 5.1 |  |  |  |  |
| Town | 5.4 | 5.7 | 5.9 | 6.1 | 6.3 | 6.6 | 6.8 | 7 | 7.3 | 7.5 |
| Tour | 7.1 | 7.3 | 7.6 | 7.8 | 8.1 | 8.3 | 8.5 | 8.8 |  |  |
| Eclipse | 8.5 | 11.4 | 13 | 13.5 |  |  |  |  |  |  |
**Weight of a loop** (`meta/spec.ts`, decades of push added to E):
```
weight = 0.25 * sqrt(log10 ALLOW) * (8 - shelves) + first loops + mixed
first loops: a new house has no boxes yet.  One floor: 1 / 0.7.  Two floors: ground floor 1.1 / 0.6, upstairs -0.7 / 0.35
mixed: 2 / 3 / 4 big traits -0.45 / 1 / 1.1
```
A kit is worth more with more shelves; without this slope the first loops of a house took 45 min and the last ones 3.
**Side households** carry RunDef.side less weight (x4 in Town and on Tour, x6 in the Eclipses): 3 posts, no souvenirs, weaker cats.
**New Moon and finale**: ALLOW = 4 decades x what each tool still in use is worth (`toolWeight`, decades): Keys 2.2, Souvenirs 1.7, Instincts 1.9, Landmarks 1.6, Stamps 0.5, Quirks 0.2, Moonlight stars 0.6, Conditions 0. Every phase has its own `hard`: Thread Moon 0.6, Thin Crescent 2.5, First Quarter 4000, Fat Crescent 50, Full Moon 1, Leaning Moon 0.8, Last Quarter 1, Dark Moon 0.04.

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
| Lean On Me `hb_mx11` (330 s) | 1.00 in loops of the nominal time, 1.14-1.22 where a loop takes 460 to 540 s | 1.22 |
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
**Whole kits are another matter** (`node sim/kits.ts`): a legal late kit (branches, 7 souvenirs, 4 Instincts, 8 landmarks at the top beside favourites, stamps, Boons, stars, cats at level 5 with two quirks) is worth **8.6 decades of push** (median of 56 random kits, 10%-90%: 6.5-10.5; best found 13.2). Nothing runs away: the largest number inside the engine in whole games is 1e173. ALLOW (E-6) stands for what a kit is worth when its run is played.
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
Measured by bots that play the real game through `dispatch`, new game to finale (`npm run sim`, about 20 min a game and thread).

### Targets
| Target | Value | Source |
|---|---|---|
| Game time, optimizer, every seed | at least 240 h | 01-ten-days.md, hard floor |
| Game time, median | optimizer 260-280 h, active 280-330 h | aim |
| Calendar days, human | 14-28 | aim |
| House 1, casual, median | at most 60 min | aim, met (below) |
| Median loop of front houses, active, **in every era** | at most 15 min | D-012 |
| Loops over 25 real minutes, active | at most about 2 a game, none over 30 | D-023 |
| Even front houses, active, in every era | at least 95% with no loop over 3x the median, or none over 10 min of house time | D-023 |
| Strength line in the Eclipses, active, median | at least 2.7 | D-026 |
| Without optional achievements | at most 10% slower | D-032 |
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

### Result (2026-12-23, 7 optimizer, 7 active games)
The last games of the fitting, seeds 1-7, played before Library Below and Thick Carpet excluded each other (D-036): no proof for the merged state. The confirmation with new seeds is under way (reports/W4.md). `npm run sim`, judged by `node sim/check.ts --load ...`.
| Profile | games | game time h | calendar days | attended h | finished |
| --- | --- | --- | --- | --- | --- |
| active | 7 | 322 (295-339) | 13.4 (12.3-14.1) | 322 (295-339) | 7 of 7 |
| optimizer | 7 | 279 (256-286) | 11.6 (10.7-11.9) | 279 (256-286) | 7 of 7 |

**Active player, by stretch**

| Stretch | starts at h | lasts h | loop min, median / 90% / longest | Van share | over 25 min a game | houses even % | strength line | decisions an hour | longest without one, min (median game) | front idle h | houses in front |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| house 1 | 0 | 0.5 (0.5-0.5) | 4.4 / 9.2 / 10 | 23% | 0.0 | 100.0 | - | 19.4 (17.4-20.0) | 9 | 0.0 | 1 |
| New Litter | 0.5 | 17.0 (15.4-19.2) | 4.9 / 9.4 / 20 | 26% | 0.0 | 99.6 | 1.9 (1.2-2.9) | 20.5 (18.7-22.4) | 14 | 0.0 | 58 |
| Town | 17.6 | 115.3 (90.0-126.6) | 8.8 / 16.4 / 26 | 20% | 0.6 | 98.9 | 1.9 (1.4-3.2) | 16.9 (16.0-19.4) | 35 | 0.9 | 176 |
| Tour | 132.7 | 97.5 (90.6-104.4) | 7.1 / 15.8 / 29 | 25% | 1.4 | 96.8 | 2.2 (1.4-4.4) | 18.6 (18.1-19.7) | 22 | 0.1 | 144 |
| Eclipses | 223.2 | 57.6 (50.9-63.5) | 6.9 / 17.6 / 29 | 20% | 1.6 | 93.2 | 2.5 (1.6-4.8) | 18.2 (17.4-20.2) | 31 | 0.0 | 84 |
| New Moon | 286.7 | 34.3 (30.2-43.1) | 10.1 / 16.2 / 42 | 17% | 0.9 | 98.8 | 2.2 (1.1-3.7) | 17.1 (14.3-18.5) | 27 | 4.8 | 47 |
| finale | 320.2 | 1.4 (1.0-1.5) | 8.7 / 10.7 / 12 | 13% | 0.0 | 100.0 | 1.6 (1.6-1.6) | 14.1 (13.1-19.7) | 11 | 0.4 | 1 |

**Optimizer, by stretch**

| Stretch | starts at h | lasts h | loop min, median / 90% / longest | Van share | over 25 min a game | houses even % | strength line | decisions an hour | longest without one, min (median game) | front idle h | houses in front |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| house 1 | 0 | 0.5 (0.5-0.5) | 4.2 / 8.8 / 9 | 24% | 0.0 | 100.0 | - | 20.0 (19.3-21.4) | 9 | 0.0 | 1 |
| New Litter | 0.5 | 13.7 (13.1-15.7) | 3.9 / 8.5 / 14 | 32% | 0.0 | 100.0 | 2.0 (1.3-3.5) | 23.6 (21.2-25.0) | 16 | 0.0 | 58 |
| Town | 14.1 | 104.2 (86.1-108.1) | 7.0 / 15.7 / 27 | 25% | 0.6 | 98.6 | 2.0 (1.4-3.9) | 17.1 (16.8-19.9) | 32 | 2.2 | 174 |
| Tour | 118.4 | 81.9 (78.0-93.6) | 5.4 / 14.9 / 25 | 32% | 0.0 | 98.6 | 2.5 (1.4-4.7) | 20.7 (19.0-22.3) | 22 | 1.8 | 135 |
| Eclipses | 200.1 | 42.9 (41.0-52.1) | 3.3 / 14.1 / 26 | 46% | 1.3 | 93.4 | 3.6 (1.6-8.0) | 24.6 (22.0-27.7) | 23 | 0.0 | 86 |
| New Moon | 244.4 | 30.4 (28.2-38.2) | 7.3 / 14.8 / 23 | 22% | 0.0 | 99.4 | 3.6 (1.8-5.8) | 16.6 (15.0-19.0) | 33 | 3.9 | 46 |
| finale | 278.1 | 1.2 (0.8-1.3) | 6.9 / 10.1 / 13 | 17% | 0.0 | 100.0 | - | 15.2 (14.0-21.1) | 10 | 0.3 | 1 |

**Active player, kinds of houses**

| Kind | a game | minutes, median (10%-90%) | stars 1 / 2 / 3 % |
| --- | --- | --- | --- |
| lot | 202.1 | 70 (21-128) | 33 / 54 / 14 |
| call | 201.7 | 3 (1-6) | 1 / 35 / 64 |
| commission (side) | 105.6 | 127 (58-204) | 38 / 52 / 10 |
| oldAddress | 27.0 | 5 (0-15) | 72 / 28 / 0 |
| tower (side) | 23.9 | 589 (237-838) | 0 / 82 / 18 |
| commission | 16.4 | 79 (36-125) | 23 / 58 / 19 |
| dare | 16.0 | 18 (8-24) | 8 / 71 / 21 |
| exam | 15.0 | 83 (38-173) | 53 / 47 / 0 |
| corner | 14.0 | 85 (27-158) | 50 / 45 / 5 |
| capital | 8.0 | 104 (67-184) | 43 / 39 / 18 |
| phase | 8.0 | 105 (44-197) | 20 / 59 / 21 |
| first | 1.0 | 31 (30-33) | 0 / 100 / 0 |
| phase (side) | 1.0 | 95 (43-113) | 0 / 86 / 14 |
| finale | 1.0 | 81 (58-87) | 0 / 100 / 0 |
Quick Calls lost: 0.3%

What the check says:
49 of 61 targets hold in these games, which were played before D-036. The twelve others, each with its number: reports/W4.md, "Known misses".
**Read it like this**: the Van share is what the Van alone asks for in a loop. The strength line is the one of the house-end card: the time of the house without the kit against the time with it (10% to 90% of the houses).
Before the tuning (same day, ALLOW 0.1 to 0.6 decades): optimizer 174 h, active 183 h, 98-100% of a loop was waiting for the Van, and no kit made any difference.

### House 1 (measured on the real engine, 24 seeds each)
| Bot | total min, median (range) | first Topple min (latest) | loops, min | longest pause without a purchase, s: median / worst |
|---|---|---|---|---|
| optimizer | 27.4 (23.9-29.0) | 4.2 (4.3) | 4.2, 2.2, 5.1, 3.7, 6.5, 5.7 | 66 / 108 |
| active | 30.1 (28.3-35.1) | 4.4 (4.9) | 4.4, 2.7, 5.3, 4.5, 6.8, 6.2 | 69 / 96 |
| casual | 46.5 (42.3-49.8) | 5.1 (5.4) | 5.1, 3.8, 10.0, 6.9, 10.0, 10.3 | 78 / 119 |

First houses of the active player after that (28 games, house by house): house 2 first Topple after 4.2 min (1.3-7.3), 35.8 min in all; house 3 4.0 and 33.8; house 4 4.1 and 25.2; house 5 3.6 and 28.1.
The best money and income of the loop before are passed after 38% and 29% of a loop (casual 64% and 63%). The first purchase comes after 4 s. The list of goals (E-3) and the start of the Lean (E-1.1) are the last change (D-038): before it the loops of the active player took 4.4, 2.7, 2.6, 4.6, 8.2 and 9.4 min, and the last one ran to 1e58.

## E-11 Cadence limits (active profile, game time)
**What counts:** unlocks (GDD 22), choices (Habit, plot, landmark, quirk, star, card, tool, luggage) and finished goals (house, commission, Tower, district, Dare, phase). **Lines of text do not count**: favours, postcards, letters and scenes are left out. Tests assert the "limit" columns for every seed.
| Stretch | new unlock: longest gap h | limit | games inside | unlock, choice or goal h | limit | games inside |
| --- | --- | --- | --- | --- | --- | --- |
| 0-2 h | 0.6 (0.5-0.7) | 1 | 7 of 7 | 0.2 (0.2-0.2) | 1 | 7 of 7 |
| 2-24 h | 3.4 (2.4-4.5) | 4 | 6 of 7 | 0.3 (0.3-0.5) | 1.5 | 7 of 7 |
| 24-72 h | 8.0 (7.3-9.9) | 7 | 0 of 7 | 0.9 (0.7-1.7) | 5 | 7 of 7 |
| 72 h-end | 9.4 (7.8-11.5) | 8 | 1 of 7 | 1.7 (1.2-2.3) | 5.5 | 7 of 7 |
Median (10% to 90%) over the active games of E-10. Decisions and goals are dense everywhere: 17 to 21 decisions an hour, the longest stretch without one is 14 to 35 min in the median game. Unlocks by finished houses stand in the middle of a run on purpose: a run begins with something new anyway (`from: 'H:n'`).

## E-12 Peak numbers shown
Peak shown = engine peak x 10^D(a) (E-6). It follows from the address alone, not from the day: each lot adds 2 (Street), 4 (Town), 8 (Tour), 15 (Eclipse), 40 (phase) decades. Measured at the end of a game: active: shown 1e1808 (1787-1840), largest inside the engine 1e146; optimizer: shown 1e1953 (1802-2047), largest inside the engine 1e173.
Format: 1,234 / 12.3 M / 1.23e45 / from 1e1,000 as e1,234.

## E-13 Trait check
Time of the old way / best time (`node sim/audit.ts keep`, 2026-12-23, Lean of E-1.1, Packing on, no kit; every loop weighed so that the best plan needs the nominal time). First number: the best ordinary plan is kept, with the best Sweep rule. Second: the best plan, but Sweeping at x1.4 and buying as if the rule were not there. "Weak" = in more than half of the loops neither reaches 1.25.
| rule | posts | k=5 | k=6 | k=7 | k=8 | k=9 | k=10 | k=11 | best plan at 8 shelves |
|---|---|---|---|---|---|---|---|---|---|
| Heatwave | 3 | 1.5 / 1.1 | 1.6 / 1.0 | 1.7 / 1.0 | 1.7 / 1.0 |  |  |  | sh2 na7 na8 |
| Heatwave | 4 | 1.7 / 1.0 | 1.6 / 1.5 | 1.6 / 1.1 | 1.8 / 1.0 |  |  |  | sh2 sh3 na7 na8 |
| Heatwave | 5 | 1.4 / 1.0 | 1.5 / 1.0 | 1.6 / 1.3 | 1.5 / 1.0 |  |  |  | sh2 sh3 na6 na7 na8 |
| Heatwave | 6 | 1.5 / 1.0 | 1.5 / 1.5 | 1.7 / 1.0 | 1.7 / 1.2 | 1.7 / 1.0 | 1.7 / 0.9 | 1.8 / 1.0 | sh2 sh3 st4 na5 na6 na8 |
| Wobbly Tower **weak** | 3 | 1.0 / 1.0 | 1.0 / 1.0 | 1.0 / 1.0 | 1.0 / 1.7 |  |  |  | sh2 sh3 na8 |
| Wobbly Tower | 4 | 1.2 / 1.0 | 1.1 / 1.3 | 1.7 / 1.7 | 1.0 / 1.7 |  |  |  | kn1 sh2 sh3 na8 |
| Wobbly Tower | 5 | 1.1 / 1.0 | 1.5 / 1.2 | 0.9 / 1.6 | 1.6 / 1.7 |  |  |  | kn1 sh2 sh3 st4 na8 |
| Wobbly Tower | 6 | 1.4 / 1.0 | 1.2 / 1.0 | 1.7 / 1.2 | 1.6 / 1.7 | 1.0 / 1.8 | 1.0 / 1.8 | 1.0 / 1.0 | kn1 sh2 st3 sh4 st5 na6 |
| Library Below | 3 | 1.0 / 1.0 | 1.0 / 1.1 | 1.5 / 1.1 | 1.4 / 1.0 |  |  |  | kn1 kn3 na8 |
| Library Below | 4 | 1.0 / 1.0 | 1.1 / 1.0 | 1.5 / 1.0 | 1.8 / 1.0 |  |  |  | kn2 st3 kn4 na8 |
| Library Below | 5 | 1.0 / 1.0 | 1.6 / 1.0 | 1.8 / 1.0 | 1.6 / 1.0 |  |  |  | kn1 st2 kn3 st4 kn5 |
| Library Below | 6 | 0.9 / 1.0 | 1.5 / 1.0 | 1.5 / 1.2 | 1.7 / 1.1 | 2.0 / 1.0 | 2.1 / 1.0 | 1.9 / 1.0 | kn1 kn3 kn4 st5 kn6 na8 |
| Glass House | 3 | 1.0 / 1.1 | 1.0 / 2.5 | 1.5 / 1.4 | 1.5 / 0.7 |  |  |  | kn1 st2 sh3 |
| Glass House | 4 | 1.0 / 1.0 | 1.2 / 2.5 | 1.5 / 1.4 | 1.5 / 0.8 |  |  |  | kn1 st2 sh3 kn4 |
| Glass House | 5 | 0.9 / 1.0 | 1.5 / 2.6 | 1.5 / 1.1 | 1.1 / 0.6 |  |  |  | kn1 sh2 kn3 st4 kn5 |
| Glass House | 6 | 1.0 / 1.0 | 1.0 / 2.5 | 1.5 / 1.2 | 1.5 / 0.7 | 1.5 / 0.5 | 1.5 / 0.6 | 1.6 / 0.5 | kn1 sh2 kn3 st4 kn5 kn6 |
| Musical Shelves | 3 | 1.4 / 1.0 | 1.5 / 1.0 | 1.1 / 1.0 | 1.2 / 1.0 |  |  |  | sh2 st3 na4 |
| Musical Shelves | 4 | 1.5 / 1.0 | 1.6 / 1.0 | 1.2 / 1.0 | 1.1 / 1.0 |  |  |  | sh1 st2 sh3 na5 |
| Musical Shelves | 5 | 1.5 / 1.0 | 1.5 / 1.0 | 0.9 / 1.0 | 1.3 / 1.0 |  |  |  | sh1 st2 sh3 st4 na5 |
| Musical Shelves | 6 | 1.5 / 1.0 | 1.4 / 1.0 | 1.4 / 1.0 | 1.3 / 1.0 | 0.8 / 1.0 | 0.6 / 1.0 | 1.3 / 1.0 | na2 sh3 sh4 st5 sh6 sh7 |
| Closed Doors | 3 | 1.0 / 1.0 | 1.0 / 1.0 | 2.3 / 1.0 | 2.5 / 1.0 |  |  |  | kn1 st2 sh3 |
| Closed Doors | 4 | 1.0 / 1.0 | 1.1 / 1.0 | 2.5 / 1.0 | 2.5 / 1.0 |  |  |  | kn1 st2 sh3 na4 |
| Closed Doors | 5 | 1.1 / 1.0 | 1.9 / 1.1 | 2.4 / 1.0 | 2.4 / 1.0 |  |  |  | sh1 st2 sh3 st4 na5 |
| Closed Doors | 6 | 1.2 / 1.0 | 1.0 / 1.0 | 2.4 / 1.0 | 2.7 / 1.0 | 2.7 / 1.0 | 2.8 / 1.0 | 2.6 / 1.0 | sh1 sh2 st3 sh4 st5 na6 |
| Wet Paint | 3 | 1.8 / 1.0 | 2.4 / 1.0 | 2.6 / 1.0 | 2.8 / 1.0 |  |  |  | na8 |
| Wet Paint | 4 | 1.9 / 1.0 | 2.5 / 1.3 | 2.6 / 1.0 | 2.9 / 1.0 |  |  |  | na8 |
| Wet Paint | 5 | 1.7 / 1.0 | 2.4 / 1.0 | 2.6 / 1.0 | 2.8 / 1.0 |  |  |  | na8 |
| Wet Paint | 6 | 1.8 / 1.0 | 2.7 / 1.0 | 2.8 / 1.0 | 2.8 / 1.0 | 2.9 / 1.0 | 2.9 / 1.0 | 3.2 / 1.0 | na8 |
| Studio Flat | 3 | 1.0 / 1.0 | 1.0 / 1.0 | 1.5 / 1.0 | 1.5 / 1.4 |  |  |  | kn1 st2 kn3 |
| Studio Flat | 4 | 1.0 / 1.0 | 1.0 / 1.3 | 1.5 / 1.3 | 1.5 / 1.4 |  |  |  | kn1 st2 kn3 kn4 |
| Studio Flat | 5 | 1.0 / 1.0 | 1.5 / 1.0 | 1.5 / 1.2 | 1.5 / 1.2 |  |  |  | kn1 kn2 st3 kn4 |
| Studio Flat | 6 | 1.5 / 1.0 | 1.0 / 1.2 | 1.5 / 1.0 | 1.5 / 1.4 | 1.5 / 1.4 | 1.5 / 1.1 | 1.5 / 1.0 | kn1 st2 kn3 st4 |
| Vacuum Day | 3 | 1.0 / 1.5 | 1.0 / 1.7 | 1.0 / 1.7 | 1.0 / 1.8 |  |  |  | sh2 sh3 na8 |
| Vacuum Day | 4 | 1.0 / 1.5 | 1.0 / 1.8 | 0.9 / 1.9 | 1.0 / 1.8 |  |  |  | kn1 st2 sh3 na8 |
| Vacuum Day | 5 | 1.0 / 1.4 | 1.1 / 1.8 | 1.1 / 1.8 | 1.0 / 1.8 |  |  |  | sh3 kn4 st5 sh6 na7 |
| Vacuum Day | 6 | 1.0 / 1.6 | 1.0 / 1.8 | 1.0 / 2.0 | 1.0 / 2.2 | 1.0 / 1.8 | 0.9 / 1.9 | 0.9 / 2.3 | sh1 kn2 st3 kn4 kn5 na8 |
| Stage Fright, Reversed | 3 | 1.0 / 1.0 | 1.0 / 1.0 | 1.6 / 1.0 | 1.6 / 1.0 |  |  |  | st6 st7 na8 |
| Stage Fright, Reversed | 4 | 1.4 / 1.0 | 1.5 / 1.5 | 1.4 / 1.0 | 1.5 / 1.0 |  |  |  | sh3 st4 st5 na6 |
| Stage Fright, Reversed | 5 | 1.5 / 1.0 | 1.5 / 1.0 | 1.6 / 1.0 | 1.5 / 1.0 |  |  |  | sh3 st4 st5 na6 na7 |
| Stage Fright, Reversed | 6 | 1.4 / 1.0 | 1.5 / 1.4 | 1.6 / 1.1 | 1.6 / 1.0 | 1.4 / 1.0 | 1.5 / 1.0 | 1.5 / 1.0 | sh2 st3 st4 kn5 st6 na7 |
| Night Shift | 3 | 1.0 / 1.1 | 1.4 / 1.1 | 1.5 / 1.0 | 1.5 / 1.5 |  |  |  | sh2 st3 sh4 |
| Night Shift | 4 | 1.1 / 1.0 | 1.3 / 1.4 | 1.4 / 1.2 | 1.4 / 1.5 |  |  |  | sh1 sh2 st3 kn4 |
| Night Shift | 5 | 1.1 / 1.0 | 1.4 / 1.0 | 1.0 / 1.0 | 1.4 / 1.4 |  |  |  | sh1 sh2 st3 kn4 st5 |
| Night Shift | 6 | 1.0 / 1.0 | 1.0 / 1.2 | 1.5 / 1.0 | 1.6 / 1.5 | 1.5 / 1.3 | 1.4 / 1.1 | 1.1 / 1.1 | kn1 sh2 sh3 st4 sh5 kn6 |
| Thick Carpet | 3 | 1.4 / 1.0 | 1.6 / 1.0 | 1.3 / 1.0 | 1.5 / 1.0 |  |  |  | na6 st7 na8 |
| Thick Carpet | 4 | 1.4 / 1.0 | 1.6 / 1.0 | 1.4 / 1.0 | 1.5 / 1.0 |  |  |  | sh2 na6 st7 na8 |
| Thick Carpet | 5 | 1.4 / 1.0 | 1.1 / 1.0 | 1.4 / 1.0 | 1.4 / 1.0 |  |  |  | kn4 st5 na6 na7 na8 |
| Thick Carpet | 6 | 1.5 / 1.0 | 1.6 / 1.0 | 1.4 / 1.0 | 1.4 / 1.0 | 1.4 / 1.0 | 1.5 / 1.0 | 1.6 / 1.0 | sh3 kn4 st5 na6 st7 na8 |
| Winterland | 3 | 1.0 / 1.0 | 1.0 / 1.0 | 1.5 / 1.6 | 1.5 / 1.5 |  |  |  | sh2 st3 kn4 |
| Winterland **weak** | 6 | 1.0 / 1.2 | 0.7 / 1.1 | 0.3 / 0.6 | 1.3 / 1.0 | 1.7 / 1.6 |  |  | kn1 kn2 sh3 st4 kn5 kn6 |
| Ferry Coast | 3 | 1.6 / 1.0 | 1.7 / 1.0 | 1.0 / 1.3 | 0.6 / 1.0 |  |  |  | sh2 sh3 na8 |
| Ferry Coast | 6 | 1.6 / 1.3 | 1.6 / 1.3 | 1.6 / 1.0 | 1.7 / 1.3 | 1.7 / 1.0 |  |  | sh1 st2 sh3 na4 na5 na8 |
| Hand Luggage | 3 | 1.0 / 1.4 | 1.0 / 1.7 | 0.6 / 1.9 | 0.6 / 2.4 |  |  |  | kn1 st2 kn3 |
| Hand Luggage | 6 | 1.1 / 1.4 | 1.0 / 1.7 | 0.8 / 2.4 | 1.0 / 2.4 | 0.8 / 2.5 |  |  | kn1 st2 sh3 sh4 st5 na6 |
| Echo Valley **weak** | 3 | 1.0 / 1.0 | 1.2 / 1.0 | 0.9 / 1.0 | 0.7 / 1.0 |  |  |  | sh2 st3 sh4 |
| Echo Valley **weak** | 6 | 1.0 / 1.0 | 1.0 / 1.0 | 1.2 / 1.1 | 1.6 / 0.8 | 1.0 / 1.1 |  |  | st1 sh2 sh3 st4 sh5 kn6 |
| Merry-go-round | 3 | 1.0 / 1.0 | 12.8 / 1.0 | 1.0 / 1.0 | 13.0 / 1.0 |  |  |  | sh2 sh3 na8 |
| Merry-go-round **weak** | 6 | 1.2 / 1.0 | 0.9 / 1.0 | 1.0 / 1.0 | 13.3 / 1.0 | 0.9 / 1.0 |  |  | sh1 sh2 st3 kn4 kn5 na8 |
| The Plateau **weak** | 3 | 1.0 / 1.0 | 1.0 / 1.0 | 1.0 / 1.0 | 1.0 / 1.0 |  |  |  | sh2 kn3 na6 |
| The Plateau | 6 | 1.1 / 1.0 | 1.1 / 1.1 | 1.4 / 1.0 | 1.5 / 1.0 | 1.5 / 1.0 |  |  | sh1 kn2 st3 kn4 kn5 st6 |
| Pilgrim Road **weak** | 3 | 1.0 / 1.0 | 1.5 / 1.3 | 1.0 / 1.0 | 1.0 / 1.0 |  |  |  | sh2 sh3 na8 |
| Pilgrim Road | 6 | 1.3 / 1.0 | 0.9 / 0.9 | 1.5 / 1.0 | 1.5 / 1.7 | 0.9 / 1.0 |  |  | sh1 sh2 sh3 st4 na6 na8 |
| Things Fall Up | 3 | 1.7 / 1.0 | 1.7 / 1.1 | 1.8 / 1.0 | 1.8 / 1.0 |  |  |  | sh6 st7 sh8 |
| Things Fall Up | 6 | 1.6 / 1.0 | 1.7 / 1.2 | 1.8 / 1.0 | 2.3 / 1.0 | 2.4 / 1.0 | 2.6 / 1.1 | 2.5 / 1.0 | na1 kn4 st5 sh6 sh7 sh8 |
| Nothing Breaks | 3 | 1.0 / 1.0 | 1.0 / 1.0 | 1.5 / 1.0 | 1.4 / 1.0 |  |  |  | kn1 st2 kn3 |
| Nothing Breaks | 6 | 1.0 / 1.0 | 1.0 / 1.0 | 1.4 / 1.0 | 1.5 / 1.0 | 1.5 / 1.0 | 1.7 / 1.0 | 1.7 / 1.0 | kn1 st2 sh3 kn4 kn5 kn7 |
| Always Landing | 3 | 1.0 / 1.0 | 1.0 / 1.0 | 1.5 / 1.0 | 2.0 / 1.0 |  |  |  | sh2 st3 kn4 |
| Always Landing | 6 | 1.3 / 1.0 | 1.0 / 1.0 | 1.0 / 1.0 | 1.5 / 1.0 | 2.0 / 1.0 | 1.6 / 1.0 | 1.6 / 1.0 | kn1 sh2 kn3 st4 kn5 kn6 |
| Fresh Dough | 3 | 0.8 / 1.1 | 1.5 / 1.0 | 1.3 / 1.0 | 1.1 / 1.0 |  |  |  | sh2 kn3 na8 |
| Fresh Dough **weak** | 6 | 1.5 / 1.0 | 1.9 / 2.3 | 1.2 / 1.0 | 1.0 / 0.8 | 1.4 / 1.0 | 1.1 / 1.0 | 1.1 / 1.1 | kn1 kn2 st3 kn4 kn5 na8 |
- With the Lean of E-1.1 a wrong plan costs 1.3 to 3 times the time of a loop, no longer 10 times: the Lean bounds it. Every trait keeps at least one family of sizes where the old way costs more than 1.25x (E-14.9, `tests/sim/traits*.test.ts`).
- Glass House, Vacuum Day, Hand Luggage and Wobbly Tower flip the Sweep or buying rule rather than the plan.
- Mild: The Plateau with 3 posts, Echo Valley, Fresh Dough with 6 posts, Pilgrim Road with 3.
- Merry-go-round, 13: the plan of the loop before is not allowed there at all.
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
6. Any loop, any legal plan with at least one item bought: finishes within `720 + 2*ceil(log2(missing factor))` s x Pace (phase 6: 1200 instead of 720). No state with income 0 for more than 30 s x Pace.
7. Loop floor: no loop shorter than V x Pace after its first top item (Stroll and Old Address excepted).
8. Old peak is passed in at most half of the loop (median over loops 3 to 6 of house 1).
9. Trait check: for each major, the ordinary plan or ordinary Sweep rule is at least 1.25x slower than the best adapted one (5 posts, 7 shelves or where the trait bites, loops weighed to their nominal time; D-032).
10. Second-best family of plans within 1.5x of the best without trait; excluding one posture costs at most 1.4x.
11. Each branch pair within 1.35x of each other; every Habit at least 1.05 in one audit situation or over a whole house, and none above 1.35, **at 3, 4, 5 and 6 posts** (Air Kneading from 5 posts).
12. Length: optimizer at least 240 h on every seed; limits of E-11; targets of E-10.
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
Where they are tested: 1-8, 13, 14, 16-19 and 23-24 in `tests/engine`, `tests/meta`, `tests/save`, `tests/content`; 5, 6, 8, 9 and 20 in `tests/sim`; 10-12, 13, 15 and 20 over whole games by `node sim/check.ts`. New (25): every Quick Call and every Dare can be won with ordinary play when it is unlocked and at the end of the game (`tests/sim/calls.test.ts`, `dares*.test.ts`).

## E-15 Tuning knobs, safest first
**If hours run short, add content: Moonlight goal, lots, Commissions. Never raise Pace** (D-012). Pace only makes everything slower, and the player sees it.
| # | Knob | Effect | Risk |
|---|---|---|---|
| 1 | Moonlight goal, number of lots and Commissions | hours, cadence | repetition; look at E-11. A star may need at most the sum of the goals (D-031) |
| 2 | ALLOW of a run (`RUNS.allow`) | one decade more = about 3.5 h in one run (0.1 decades on every district, or on every country: about +3 h) | strength line and share of long loops move with it |
| 3 | hardness m of a lot type, `hard` of a phase | the same for one kind of house | low |
| 4 | `FIT`, `PHASE_FIT`, `STAIRS_FOUND` (sim/table.ts), `newFloor`, `mixed` | time of one trait, of first loops, of the upper floor | low; always from `sim/fit.ts`, never by feeling |
| 5 | Lean start (420 s, house 1 540 s), fall (720 s) | weak plans, longest loop | earlier = traits matter less (D-032): run `node sim/audit.ts keep` and tests/sim/traits |
| 6 | V (Van, 60 s) | floor of every loop | longer = more waiting, kits count less |
| 7 | Zoomies time, bank, Packing exponent | number of Sweeps, all balance of Sweep and Nap | recalibrate E |
| 8 | posture constants | plan balance | recalibrate, re-check traits |
| 9 | prices p | first house | re-solve house 1 (`node sim/house1.ts`) |
| 10 | v, r, s | alpha | last resort: everything moves |
| - | Pace | scales hours exactly, nothing else | only downwards, when the floor of 240 h has room |

**The way from a change of rules to numbers** (all steps are scripts):
1. `node sim/calibrate.ts --write` (or `--only tr_glass`): what the reference player needs.
2. `node sim/tune.ts --bot active --seeds 7 --gain 0.35 --target 0.9,1.03,0.98,0.8 --save a --keep a`, the same for the optimizer: a governor plays whole games and moves the allowance house by house.
3. `node sim/fit.ts a o`: what every trait, law, custom, bylaw, first loop and run needed. The numbers go into `sim/table.ts`, `balance.ts`, `runs.ts`; `node sim/calibrate.ts --groups "" --write` writes the table again.
4. `node sim/phases.ts --from a --style active`: New Moon, loop by loop.
5. Whole games with fixed numbers (`--gain 0`), then `node sim/check.ts`. The proof with new seeds: `node sim/confirm.ts --save <name>`; it goes on where it was stopped.

## E-16 What is not proven
1. **Fun.** Bots measure time and choices, not whether day 9 feels good.
2. **Even houses.** Loops of a house are even (D-023) in 98.9% of the front houses in Town, 96.8% on Tour, 93.2% in the Eclipses (goal 95%). The scatter is luck of drafts and kits against a steep answer of time to push (E-1.1); no single rule stands out any more.
3. **Gaps between unlocks** after the third day: as played 8.0 h on days 2-3 (limit 7) and 9.4 h later (limit 8) in the median game; with the last move of the unlock places, worked out from the same games, 6.9 and 8.3 h. Decisions and goals are inside their limits. The cure is content, not numbers.
4. **Two and three majors at once**: exact rows exist for pairs; three are put together from pairs (rule in `meta/ease.ts`). Rows below 5 shelves are extrapolated, at most by 0.5 decades.
5. **Weak rules** (E-13): The Plateau with few posts and Echo Valley hardly ask for another plan.
6. **Hand Luggage** needs up to 30 decades of extra push at 9 shelves. It works only through its own row in the table. The Tide needs up to 12.
7. An expert may still be faster than the optimizer bot, which picks its kit by the audit of single sources, not by trying whole kits.
8. A player who comes back after months: nothing was simulated beyond 36 h of absence at a time.
