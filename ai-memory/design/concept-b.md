# Concept B: Every Window Lit
2026-12-23. Lens: generated levels. All times and numbers are proposals for the simulator.

**Pitch:** Winter emptied the town. The cats are moving in, one house at a time, until every window is lit.

**A level** is a cold house in cutaway: 6-16 dark blue rooms joined by doors. You buy rooms with **Warmth**, furnish their slots and reach the **Stove**. Rooms turn amber, frost melts, cats sprawl, vases fall, the chimney smokes. The house then becomes one lit window on a street, later in a town, later in a thawing valley.

## First 10 minutes
| Time | Event |
|---|---|
| 0:00 | Dark house, one cat at the door, one button: "Let her in". The hall lights up |
| 0:15 | First Cushion bought |
| 0:45 | First choice: open the Kitchen (Bowl) or the Lounge (second Cushion) |
| 1:30 | A Bowl attracts strays by itself: growth without buying |
| 2:30 | Stove price, reward and ETA appear. Each slot takes a Cushion OR a Bowl |
| 3:30 | Rested cats fill the Energy bar; first Zoomies |
| 5:00 | Dash to the Stove, or open the sunny Study first? |
| 6:45 | Stove lit. Keep one of two cats. **Move On**: +Keys, Shelves unlocked |
| 8:30 | House 2, old peak already passed; first minor trait |
| 9:30 | First Key: auto-buy Cushions, or start with two rooms |

## Core loop
Open room -> assign slots -> buy levels -> time the burst -> leave or stay.

Five shop rows only. Levels belong to a furnishing **type**; rooms supply **slots**. Type strength = `level multiplier * (sum of slot weights)^0.6`, so mixed homes beat mono-builds.

- **Cushion:** cats make Warmth.
- **Bowl:** makes cats over time.
- **Scent Post:** makes Bowls refill faster (house 3).
- **Shelf:** stores Warmth; Zoomies tips it for a fixed, visible payout (house 2).
- **Box:** hides cats from crowding and noise (house 4).

Decisions: route (short or wide), slot mix, spend or bank, burst timing, when to leave.

Four natural styles: **Crowd** (Bowls), **Pamper** (few cats, high Cushions), **Rampage** (Shelves + Zoomies), **Settle** (kneading: rooms left unchanged ramp to x4).

## Systems
| Hour | System | Rule |
|---|---|---|
| 0 | Rooms | Each opened room makes the next dearer; its kind boosts one furnishing |
| 0:04 | Energy | Naps fill it, Zoomies spends it |
| 0:07 | Keys | Buy starts, automation and house perks |
| 0:07 | Residents | Three kept cats, each with a nature that bends one rule |
| 0:25 | Doors | Choose the next house from 2, later 3, with traits shown |
| 0:50 | Overstay | The Stove no longer ends the house: keep heating for more Keys |
| 1:05 | Street map | Choose a route; finished houses give street bonuses |
| 1:10 | Habits | Four exclusive branches matching the styles; free respec between houses |
| 2:30 | Dares | Curated rule-breaking houses that pay automation |
| 4:30 | Town landmarks | Bakery, clock tower and others absorb spare Warmth on a slow parallel track |
| 7 | Drafting Table | Compose your own houses from mastered traits |
| 16.5 | Laws of Winter | Each Thaw removes one global law, in your order |
| 20.5 | Twin houses | Two houses share one cat pool |
| 24.5 | Crews | Three houses at once, run by standing orders |

Natures (10): Bossy, her room counts as a Kitchen. Shy, x5 when alone. Clumsy, her Shelf refills once. Sleepy, Energy overflows. Bold, opens one non-adjacent room. Others follow this pattern.

## Prestige layers
| Layer | Trigger | Resets | Keeps | New rule | Play becomes |
|---|---|---|---|---|---|
| 1 **Move On** | Stove lit, ~7 min | Warmth, cats, rooms, levels | Keys, Residents, unlocked types | Houses 1-6 each add an object or verb; then Doors and Overstay | Furnisher -> judge of houses |
| 2 **Street Supper** | 8 houses, first ~1:05 | Keys, perks, street, Residents except one collared | Ribbons (Habits), Dare rewards, trait stars | Streets carry a shared bylaw; route matters | Router and specialist |
| 3 **Blackout** | 7 streets, first ~7 h | Ribbons, Habits, streets | Matches, stars, automation, landmarks, collars | Fourth chain tier (**Rumours** make Scent Posts); you draft houses | Architect who sets the difficulty |
| 4 **Thaw** | Whole town lit, ~16.5 h | Matches and all below | Laws melted, stars, automation, landmarks | Removes one law, adds one winter structure | Commander of many houses |

Laws to melt include "one Resident per room", "Shelves never refill" and "Habit branches exclude each other". Order matters: each changes which draft is best.

## House generation
`house = f(saveSeed, winter, street, index, door, generatorVersion)`, integer PRNG, separate streams for layout, traits and rewards.

1. **Layout:** Row, Ring, Tree, Two Wings or Tower; 6-16 rooms; 1-4 slots; Stove 3-7 doors away.
2. **Room kinds:** at least one Kitchen and one Lounge within two doors.
3. **Traits:** one major from house 5, plus 0-2 minors (numbers only, e.g. "Big Kitchen").
4. **Budget:** `1 + 0.25*depth`, capped at 5; weights 1-3; helpful minors negative; accept within 10%.
5. **Reward:** x0.8-1.6 by measured difficulty.

| Major trait | Rule | Flips from -> to | Counter |
|---|---|---|---|
| Thin Walls | Output drops per cat beyond 2 in a room | Crowd -> Pamper | Boxes |
| Drafty Stairs | Rooms with under 2 warm neighbours cool down | Dash -> tight cluster | Cushions insulate |
| Glass Cabinets | Shelves pay x6, never refill | Steady -> one timed Rampage | Clumsy cat |
| Light Sleeper | Bursts wake a dog that shuts your best room | Rampage -> Settle | Boxes |
| One Sunbeam | One room gets x8; it moves every 90 s | Settle -> mobile ring | Scent Posts slow it |
| Locked Pantry | No Bowls until the Pantry opens | Bowl opening -> Pamper, detour | Bossy cat |
| Wet Paint | Any purchase stops that type for 10 s | Trickle -> batch buying | Shelves bank |
| Sour Milk | Loose Warmth above 60 s of income rots | Saving -> small spends | Shelves |
| Rival Tom | He takes optional rooms from the far side | Economy first -> block a doorway | Zoomies evicts him |
| Kitten Nursery | Cats arrive x5, idle for their first 60 s | Late Bowls -> early Bowls, stop near the end | Sleepy cat |
| Old Floorboards | Levels count only up to 10 per slot | Tall -> wide | Boxes add slots |
| Closed Doors | A cat must hold each new door open | Wide -> Dash | Bold cat |

**Fairness:** the Stove is always reachable and Tom cannot take its path. A major appears only if its counter is owned or sold there. Three doors never share a major or repeat the last two. One free reroll per street. Leaving early pays proportional Keys. Each trait first appears alone in a gentle house.

**Checks:** offline, bots play 2,000 seeds with the four styles plus mixed play. Expected time 0.7-1.5x target; no style best on more than 45%; the wrong style at least 25% slower. If removing a trait does not change the winner, cut it. At runtime only cheap graph checks and a fitted estimate run, with a hand-checked fallback.

## Automation
- Keys: auto-buy per type; Dares: auto-Zoomies, auto-open by route rule, auto-assign from saved floor plans.
- **House-sitter:** three stars on a trait (clear, par time, twist) auto-plays its houses below your record depth.
- After 3 Suppers: auto-Move On with conditions ("leave when Keys/min falls").
- After 2 Blackouts: auto-streets. Winter 4: standing orders per trait.

Below the frontier, houses run themselves; at the frontier, you play. Dares flip this: "The Minimalist" is won only by switching auto-buy off.

## Growth as a place
Room -> house -> street -> town -> valley, by continuous zoom-out. Every lit window is a finished house and opens a card with its seed, trait and best time. Snow recedes with each Thaw. The progress bar is **temperature outside**, -40 to +20 C.

## Timeline (active hours)
| Hours | New content |
|---|---|
| 0-1 | Five furnishings, Residents, Doors, first 3 majors, Overstay |
| 1-2.5 | First Supper, Habits, bylaws, majors 4-6 |
| 2.5-4.5 | Dares 1-5, floor plans, majors 7-9 |
| 4.5-7 | Landmarks, majors 10-12, auto-Move On, Dares 6-8 |
| 7-9.5 | First Blackout, Rumours, Drafting Table |
| 9.5-12 | Double-trait drafts, auto-streets |
| 12-16.5 | Dares 9-12, last natures, landmark powers, Blackouts 3-4 |
| 16.5-20.5 | Thaw 1; double-major houses |
| 20.5-24.5 | Thaw 2; Twin houses |
| 24.5-27 | Thaw 3; Crews |
| 27-28 | **The Manor:** 24 rooms, four wings; you assign one mastered trait to each |

**Ending:** the Manor's Stove melts the last snow. The humans return and are given one chair. **Post-game:** weekly seeded house, seed sharing, endless Drafting Table with difficulty records.

Distinct events: about 170 (12 majors, 10 minors, 10 natures, 12 Dares, 24 Key perks, 20 Habits, 16 Match drafts, 3 laws chosen from 9, 20 landmarks, 14 automations, rest rooms and story).

## Number skeleton
- Chain tiers k: 2 at start, 3 at house 3, 4 after Blackout. In-run alpha 0.50 / 0.55 / 0.62 gives G about 4 / 6.7 / 10.5.
- Frontier houses last 6-8 min early, 10-12 min later. Stove price in log10: 5, 8, 11.5, 15.5, 20, 25, 30, 35 on street 1.
- Peaks: ~1e95 at Blackout 1, ~1e150 at Thaw 1, ~1e240 at the Manor. Multipliers apply to every chain tier: about 1e12 total at Blackout 1, 1e20 at the end.
- Key gain `(Warmth/Stove price)^q1`, q1 about 0.21 at k=3, 0.13 at k=4 (a = 1.4). Loop gain 0.65-0.75; upper q about 0.30.
- Matches and Thaws buy finite items only. Zoomies stays under 20% of income, about 35% in Rampage.

## Risks and honest weaknesses
1. **Repetition.** Roughly 400 houses, about 140 played by hand. If traits feel alike, the game fails.
2. **Traits drown in multipliers.** Traits matter only at the frontier, so prices must track player power tightly.
3. **Balance surface.** Traits x styles x natures is the largest simulator job. A bot that routes, assigns and bursts is harder than a buy-bot.
4. **Chain sensitivity.** Adding tier four shifts G; every layer above needs retuning.
5. **Phones.** Sixteen rooms with slots are cramped; needs tap-room, bottom sheet and saved plans.
6. Hours 12-16.5 are thinnest.

**Cut first:** Crews, then Twin houses (replace with double-major streets), landmark powers, natures 7-10, Closed Doors and Kitten Nursery. **Never cut:** Doors choice, trait stars with House-sitter, Overstay, Drafting Table.

**Build split:** engine/chain, generator, bot/simulator, layers/automation, house renderer, map/UI, texts.
