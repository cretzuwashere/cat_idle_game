# Concept A: Push the Moon
2026-12-23. Lens: number engine. Title not checked for prior use.

**Pitch:** You are a cat. Every shelf a thing falls past multiplies the smash. Start with a saucer on a coffee table; finish by pushing the Moon off the sky.

## The number engine: fall height is a product
`Smithereens/s = push speed x F1 x F2 x ... x Fk`, one factor per shelf. `F = clutter x topple bonus x rubble`.

- **Stock** a shelf: its clutter factor rises (x1.5 on the lowest, x7 on the highest). Low shelves are cheap and bought constantly; high ones once or twice per loop.
- **Sweep** a shelf: destroy all its clutter. Its price falls back to the start, and `clutter^0.25` stays as rubble until the loop ends (best sweep counts).
- A sweep costs one **Zoomies**: charged by napping (3 min), bank of 2.

**The same rule repeats at larger scales:** a finished house becomes one shelf of the Street, and the Street becomes one shelf of the Sky.

**Evidence** (throwaway script, greedy bot, prices solved so each loop lasts about 400 s; not the real engine):

| Shelves in loop | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
|---|---|---|---|---|---|---|---|---|
| Peak, log10 | 3 | 4 | 6 | 9 | 14 | 22 | 33 | 48 |

- Sweep choice matters: at 8 shelves, best shelf 398 s, always lowest 912 s, always the highest below the top 1114 s.
- Unlimited sweeps broke the design: spamming halved loops. Hence the charge.
- Without sweeps, loops with 6+ shelves exceed 50 min, so idle players need auto-sweep.

## First 10 minutes
| Min | Event |
|---|---|
| 0 | One cat, one saucer, two shelves (one empty). Click: it falls, +1 |
| 0:15 | First stock; a second saucer appears |
| 1 | Cat pushes by itself |
| 2 | Stock shelf 2; falls pass shelf 1 and the number visibly multiplies |
| 3 | Zoomies meter; first Sweep, with before/after preview |
| 4 | Income/s, breakdown and ETA panel |
| 5 | Topple card: requirement and reward (Bookcase shelf, x2.5) |
| 6-7 | **First Topple**; taller furniture arrives |
| 8 | Old peak passed; shelf 3 in stock |
| 9 | Second charge: sweep shelf 1 again or shelf 2? |
| 10 | Bulk buying; silhouette of a second cat |

## Core loop and decisions
Stock, nap, sweep, Topple; 6-7 minutes at first.
1. Which shelf to sweep, and now or after one more purchase?
2. Save for the high shelf or feed the low ones?
3. Where does each cat sit? **Perch** (pushes faster), **Loaf** (kneads one shelf; bonus ramps, resets if moved), **Basket** (charges Zoomies).

## Systems
| Hour | System | Rule |
|---|---|---|
| 0 | Shelves, Sweep | above |
| 0:07 | Topple | layer 1 |
| 0:25 | Cats (8 by hour 12) | each has one post and two temperaments that bend a rule |
| 0:45 | Catnip | doubles one cat for 90 s, then it is immune for 6 min |
| 0:55 | Houses, Keys | layer 2 |
| 2 | Street | finished houses multiply all future houses |
| 3 | Dares | a house with one habit forbidden; first clear pays an automation |
| 4:30 | Windowsill | idle cats stalk prey; eat (cat level), gift (Keys) or leave (better house offers) |
| 6 | Lives, Instincts | layer 3 |
| 8:30 | Cardboard | pack shaped boxes into a small grid; adjacency sets the loadout |
| 11 | House rules | conditions for automation: "sweep when rubble gain > x" |
| 15 | Eclipse, Skylight | layer 4; shelves 9-12 above the roof |
| 18 | Moon phases | choose up to 4 handicaps for more Moonlight |
| 21 | Hybrid houses | two major traits at once |

## Prestige layers
**1. Topple** (first at 0:07)
- Trigger: 2 items on the top shelf. Resets: Smithereens, clutter, rubble. Keeps: cats, shelves.
- Gives: a new shelf, x2.5 on opened shelves. Topples 1-6 each add furniture; the 7th ends the house.
- Play change: the best sweep target moves.

**2. Move House** (first at 0:55)
- Trigger: 7 Topples. Resets: shelves, Topples. Keeps: cats, Keys, Street.
- Gives: Keys for a 30-node tree with two exclusive branches (Hoarder: clutter; Hooligan: sweeps), free respec. The house takes one of 6 Street lots, valued by its record.
- New rule: pick 1 of 3 generated houses. Neighbours with the same major trait do not multiply, so variety is required.
- Play change: choose, order and replace houses.

**3. Spend a Life** (first at 6 h; 8 spends)
- Trigger: 6 lots filled above a target. Resets: Street, Keys, tree. Keeps: cats, automation, Windowsill, Cardboard.
- Gives: 1 of 3 offered **Instincts**, which edit the engine. Examples: *Long Drop* (top shelf counts twice, bottom not at all); *Loafer* (no sweeping, Loaf ramps never reset); *Copycat* (a sweep also leaves rubble one shelf up, but the bank holds one Zoomies).
- New rule: a **Ghost** of your past life permanently fills one lot with its best house.
- Play change: build around Instincts; later, improve Ghosts instead of refilling streets.

**4. Eclipse** (first at 15 h; 4 total)
- Trigger: ninth life with a full Street. Resets: lives, Instincts, Ghosts. Keeps: cats, all automation, Cardboard, one chosen Ghost.
- Gives: Moonlight, a second Instinct slot, one sky shelf, and one **Inverted Law** for that Eclipse: *Things Fall Up* (price order reversed), *Nothing Breaks* (sweeps leave no rubble), *Always Landing* (Topple keeps clutter but adds no shelf), *Quiet Night* (each purchase wakes the house).
- Play change: you program a full run, then fix what the law breaks.

## Generated houses
A house is a normal run with a seed: shelf count, prices, one major trait, 0-2 minor traits, optional objective. No second engine. It visibly empties. Leaving pays Keys per percent. Mastered houses auto-clear.

| Major trait | Rule | Strategy flip |
|---|---|---|
| Glass House | rubble doubled, swept shelves cannot be restocked | sweep late, once per shelf |
| Rival Tom | every 90 s he empties your fullest shelf | stay even; sweep before he arrives |
| One Sunbeam | the lit shelf counts twice; the light moves | buy ahead of the light |
| Vacuum Day | purchases add noise; at full, rubble is lost | few, large batches |
| Thick Carpet | clutter counts half, rubble double | Zoomies first, cats in Basket |
| Closed Doors | a shelf counts only with a cat on it | choose shelves, abandon Perch |
| Night Shift | day: half prices, no pushing; night: x5 | stock by day, sweep at dusk |
| Sour Milk | savings above 60 s of income spoil | low shelves; no saving |
| Studio Flat | only 4 shelves | depth over height; Loaf shines |
| Wobbly Legs | uneven neighbours collapse | balanced buying |

Offers never repeat the last two majors; cards show a counter hint. Flips are untested: each must pass a five-policy bot check.

## Automation
| Chore | Automatic after |
|---|---|
| Stocking | Dare *Butterfingers* (buying stops pushing 8 s), 3 h |
| Sweeping | simple version with third Key node, 1:45; conditions at 11 h |
| Topple | Dare *Tidy* (12 purchases per loop), 3:45 |
| Catnip, posts | presets, Life 2 |
| House choice | priority list, Life 4 |
| Spending a life | Eclipse 2 |

## Growth as a place
The gauge is **fall height** in real units, mapped from log10 of the peak: saucer 40 cm, bookcase 2 m, attic 9 m, church tower, cloud, satellite, Moon 384,000 km. The camera pulls back: room, house, street, town, night sky. Rubble stays drawn. SVG scenes, canvas for falling pieces.

## Timeline
| Hours | Content |
|---|---|
| 0-0:55 | 7 Topples, 2 cats, catnip |
| 0:55-3 | Houses 2-4, first traits, Keys, Street |
| 3-6 | Houses 5-10, four Dares, Windowsill, cat 4 |
| 6-8:30 | Lives 1-2, Instincts, Ghosts |
| 8:30-11 | Lives 3-4, Cardboard, last traits |
| 11-15 | Lives 5-8, House rules, all cats |
| 15-18 | Eclipse 1, Skylight, first Inverted Law |
| 18-21 | Eclipse 2, Moon phases |
| 21-24:30 | Eclipse 3, hybrid houses |
| 24:30-27 | Eclipse 4, all phases |
| 27-28 | **Finale:** one long tower using every scale; each Ghost pushes once, then you push the Moon |

Post-game: weekly seed, endless Eclipses with law pairs, trait album, speed records.

## Number skeleton
| Item | Value |
|---|---|
| Clutter gain per item | 1.5 to 7 |
| Price step per item | 7.6, 34, 550, 9e4, 9e7, 2e13, 9e19, 1e28 |
| Alpha at 8 shelves | 0.71 clutter + 0.18 rubble + 0.04 Loaf = 0.93 |
| Keys | log10(peak)/4 - 10; about 2 for house 1 |
| Lot value | record-based, x5 to x30; 6 lots |
| Instincts | net +0.03 alpha in total |
| Sky shelves 9-12 | +0.05 alpha; rubble exponent drops to 0.15, total 0.94 |
| Peak per run (log10) | 1 h: 48; 6 h: 85; 15 h: 140; 27 h: 230 (cap 280) |

Only hour 1 was modelled; the rest are targets.

## Weaknesses and risks
1. **Fragile product.** At alpha 0.93 small bonuses explode; One Sunbeam on a low shelf passes 1 briefly. All bonuses finite; a static alpha check fails the build.
2. **Loop shape resembles the main reference** (a reset opens a tier). Product and Sweep must be visible within 5 minutes.
3. **Regaining the old peak was too fast** in the model (under 10% of the loop from shelf 4), leaving little victory lap. Lower x2.5 or raise early prices.
4. **Hours 15-27 are the thinnest.** Eclipses repeat unless laws change the build.
5. **Losing Ghosts at Eclipse may hurt.** Recovery must take under 20 min.
6. Trait, Instinct and Law combinations need large bot batches.

**Cut order:** Cardboard, Moon phases, hybrid houses, Windowsill, Eclipse 4 (then replace its hours with content). **Never cut:** Sweep, traits, Street, Instincts.
