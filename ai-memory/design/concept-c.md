# Concept C: The Moon Is on a Shelf
2026-12-23. **[T]** = seen in a throwaway toy simulation (6-shelf posture sweep, 4,096 plans per trait). Everything else is a proposal.

**Pitch:** You run a household of cats who believe everything is on a shelf, and everything on a shelf can be pushed off. Start with a mug. Finish with the Moon, visible through the window from the first second.

## Core loop
Shelves are stacked. Clutter pushed from shelf N knocks more clutter loose on shelf N-1. Whatever hits the floor makes the human react: that is **Fuss**, the currency. The human puts everything back, so clutter is never used up. Fuss buys clutter; every 5th piece completes a **Row** (shelf x2.2). Low shelves are bought every few seconds, high ones once or twice a run.

One cat works each shelf in one **posture**:

| Posture | Rule |
|---|---|
| Shove | This shelf runs x3.5. |
| Nap | Runs x0.6, fills the shared **Rest** bank. |
| Stare | Runs x1; the shelves above and below run x2.6, unless they also Stare. |
| Knead | Climbs from x1 to x7 over 5 min; changing posture restarts it. |

**Zoomies** spend Rest to double the whole house. **Tip** empties a shelf: its accumulated clutter lands below as 60 s of flow, bought pieces stay. **Boxes** protect a shelf.

Decisions: posture pattern, when to burn Rest or Tip, what to box, reset or push on. Plans keep working untouched.

**[T]** Several mixed plans finish within 5% of each other; all-Shove takes about 2.2x as long, all-Knead 1.5-1.9x.

## First 10 minutes
- **0:** One mug, one cat, the Moon outside. Push it. The human puts it back.
- **0:10:** First purchase, a second mug.
- **1:** Shelf 2 (books). First cascade. Name the cat.
- **2:** First Row; the shelf visibly fills.
- **3:** Shelf 3 (lamps). Second cat. **Shove or Stare**: first real choice.
- **4:** The human starts buying shelf 1 for you (first automation).
- **5:** Tidy-Up card appears with its requirement and reward.
- **6:** Tip unlocks: spend shelf 3's clutter to reach the requirement sooner.
- **7:** First **Tidy-Up**: shelf 4, third cat, pick 1 of 3 Habits.
- **9:** Old peak passed. Nap shown as a silhouette.

## Systems
| Unlock | System | Rule |
|---|---|---|
| 0:03 | Postures | One cat, one posture per shelf. |
| 0:06 | Tip | Trade a shelf's clutter for a burst below. |
| 0:07 | Habits | Each Tidy-Up, draft 1 of 3 rules lasting until you move. |
| 0:15 | Nap, Zoomies | Bank Rest, spend it on speed. |
| 0:30 | Knead | Reward for leaving a cat alone. |
| 1:10 | Listings | Choose 1 of 3 generated houses. |
| 1:15 | Boxes | A boxed shelf keeps its purchases through Tidy-Ups and ignores the house trait, but its posture is locked. |
| 2:30 | Favourites | A cat in its favourite posture works x1.5. |
| 3:30 | Perfect Crimes | One optional restriction per trait, one permanent reward. |
| 4:30 | Skylight | Keep pushing after the house is finished, for more Cardboard. |
| 6:00 | Quirks, Family | Cats carry rule-changing leanings; relatives on adjacent shelves cooperate. |
| 9:00 | Upbringing | Three exclusive branches; free respec on moving. |
| 12:30 | Street map | Finished houses become tiles. |
| 19:00 | Dreams | Build your own house from traits you own. |

**Habits are the build engine**: 30, in five families of six (Nap, Shove, Stare, Knead, Tip). They change rules, not only numbers. Examples: "Naps next to a Stare still charge during Zoomies"; "Tipping does not restart Knead"; "Shoves also push the shelf two below at 20%". One free swap per Tidy-Up.

## Prestige layers
**1. Tidy-Up** (first 7 min, then every 5-8 min)
- Trigger: a set number of pieces on the top shelf.
- Resets: Fuss, clutter, Rest. Keeps: cats, Habits, Boxes.
- Gives: a new shelf, a boost to open shelves, one Habit.
- Change: the stack grows and the plan must be rearranged.

**2. Moving Day** (first about 70 min; house 1 has 7 shelves)
- Trigger: push the house's **Centrepiece** (piano, aquarium, chandelier).
- Resets: shelves, Tidy-Ups, Habits. Keeps: cats, automation.
- Gives: **Cardboard** for a tree of Boxes, automation and starting shelves.
- Change: every run has a house trait, so you plan before you play. Skylight later turns "finished" into "push or move".

**3. New Litter** (first about 6 h, three times)
- Trigger: nine cats Settled (each finished a house in its favourite posture).
- Resets: house depth, Cardboard spent. Keeps: Box slots, automation, Perfect Crimes.
- Gives: kittens inheriting one Quirk from each chosen parent, plus **Kin** for Upbringing. Elders move to the windowsill for good: nobody dies or disappears.
- Change: from choosing plans to choosing cats. Quirks: *Light Sleeper* (Naps at full flow, half Rest), *Exhibitionist* (stronger when stared at, idle otherwise), *Stubborn* (Knead survives one change).

**4. The Street** (about 12.5 h)
- Trigger: finish a depth-12 house with third-generation cats.
- Resets: depth, Cardboard, Kin spent. Keeps: nine chosen cats, all rules learned.
- Gives: a 12-tile street. Each finished house becomes a tile that turns its trait into **your** perk: Cold Flat becomes "Zoomies run without Rest for 20 s". Adjacent tiles pair up.
- Change: you now pick houses for the trait you want to own. Obstacles become a collection.

**5. The Long Nap** (about 19 h, five Dreams)
- Trigger: street full.
- Resets: the current house only.
- Gives: one sky shelf per Dream (Cloud, Satellite, Comet, Star, Moon).
- Change: you stack up to four owned traits as handicaps; more difficulty, more **Moonlight**. Self-built exams.

## Generated houses
`house = f(seed, depth, version)`: shelves, Centrepiece, one major trait, 0-2 minor traits, one optional Perfect Crime. Three listings, never repeating the last two majors. Leaving early pays proportionally.

| Major trait | Rule | Flips play to |
|---|---|---|
| Cold Flat | Naps give no Rest | No Zoomies: Stare/Knead |
| Camera-Shy | Staring slows neighbours | Drop Stare, mass Knead |
| Library Below | Shove is almost muted | Knead/Stare, quiet |
| Restless | Knead restarts every minute | Shove/Stare |
| Low Ceiling | Five shelves only, extra Rows | Deep buying, few resets |
| Glass Cabinets | Tip pays triple, shelf stays empty 2 min | Sacrifice rhythm |
| Carpet Everywhere | Shelf 1 makes no Fuss; only Tips do | Build tall, Tip on time |
| Vacuum Thursday | Noise builds; when full it clears unboxed shelves | Boxes, quiet plans |
| Two Cushions | Each posture usable twice at most | Mixed plans |
| Night Shift | By day only Naps work; at night Zoomies are free | Bank, then burst |

**[T]** Time lost by keeping the best normal plan: Camera-Shy about 3x, Library Below 1.8x, Restless 1.2-1.35x, Cold Flat only 1.1-1.2x (needs a second effect). The other six are untested as written.

**[T] Important:** softer versions failed. Sunny spot (triple Rest), nosy human (buying pauses work), rival cat and thin walls cost the normal plan under 5%. They are minor traits only. **Traits must break or invert a posture, not scale it.**

## Automation
Autobuy per shelf (0:04 onward) -> auto-Zoomies with threshold (1:30) -> auto-Tidy-Up (after 4 manual moves or by Perfect Crime, about 3:30) -> Habit preference list (5:00) -> saved posture plans per trait (6:30) -> auto-move through mastered depths (10:00) -> auto-Tip conditions (14:00). Offline is one long nap: time credited at 50%, capped, plus a full Rest bank.

## Growth as a place
The camera pulls back: shelf, room, house, street, city, clouds, orbit. Clutter goes from mugs to pianos to buses to weather. Finished houses stay lit, elders in their windows. The Moon grows at every layer.

## Timeline (active hours, to be verified)
| Hours | Content |
|---|---|
| 0-1.2 | House 1: 7 shelves, 6 Tidy-Ups, all postures |
| 1.2-3.5 | Houses 2-4: Boxes, first traits, Favourites |
| 3.5-6 | Houses 5-7: Perfect Crimes, Skylight, auto-Tidy-Up |
| 6-9 | Litter 1: Quirks, Family, saved plans |
| 9-12.5 | Litters 2-3: Upbringing, two-trait houses |
| 12.5-16 | Street tiles 1-6, trait perks |
| 16-19 | Tiles 7-12, adjacency, auto-Tip |
| 19-24 | Dreams 1-3, stacked handicaps |
| 24-27.5 | Dreams 4-5, all systems |
| ~28 | Push the Moon. It lands on the first mug's shelf. The human puts it back. |

Post-game: endless seeded Dreams and a cat gallery.

## Number skeleton
- 7 shelves in house 1, 9 later, 5 sky shelves with their own small currency.
- Price ratios per shelf: 1.9, 3, 5, 9, 16, 30, 60, 120, 250.
- Rows x2.2 per 5 pieces: alpha about 0.70 (7 shelves) and 0.76 (9); G about 23 and 38.
- **[T]** With x2.5 per Row and per Tidy-Up, 7-minute loops with 3-8 shelves reach 1e3, 1e10, 1e22, 1e37, 1e57, 1e86: constant loop, growing exponent, but **runaway by shelves 8-9**. Hence x2.2; not re-simulated.
- Cardboard: exponent q about 0.05 (doubles per 6 decades of overshoot), a about 1.4, loop gain target 0.7.
- House 1 ends near 1e55, the Street near 1e180, the Moon near 1e240. Cap 1e280.

## Risks and honest weaknesses
1. **G is very steep.** Any bonus to all shelves is huge. Habits and Quirks need simulated budgets; tuning cost is high.
2. **Postures can be solved.** The unmodified optimum is an alternating pattern. Interest depends on traits, Habits and Quirks breaking it often enough. If they do not, the concept is thin after hour 5.
3. **The cascade resembles the main reference.** Postures and Tip are ours; the skeleton is related.
4. Houses 2-7 may feel long at 40-55 min each.
5. Tile and Quirk combinations are hard to test exhaustively.
6. Hours 19-27 recombine more than they add.

**Cut order:** tile adjacency, Family, the third Litter, two Dreams, Upbringing. **Never cut:** postures, Habits, structural traits, the Moon.
