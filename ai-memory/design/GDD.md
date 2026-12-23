# Push the Moon: Game Design Document
2026-12-23. Implementable spec. Numbers live in [ECONOMY.md](ECONOMY.md) (cited as E-n); rules and content live here. If the two disagree, ECONOMY wins for numbers and this file wins for rules.
Binding inputs: 00-direction.md (concept), 01-ten-days.md (length), DECISIONS D-011 and D-012 (design review applied). This file is edited by hand. The shipped data in `src/content` becomes the source of truth for numbers; `proto/` is a frozen measurement tool and still contains the old rules.
**Times.** "Measured" = whole games of the simulator, seeds 1-7, active player unless it says otherwise, a day = 24 h of game time. They were played before the last changes (D-036, D-038, the last move of the unlock places), so they show the order of size and prove nothing about the present numbers; the 102 confirmation games are not finished (reports/W4.md). "Goal" = wanted, not shown. The goal for the whole game: at least 240 h (10 days) for every optimizer (D-034); measured 256-286 h, active player 295-339 h (median 322 h, 13.4 days). Conditions (`H:3`, `V:1`...) are rules.

## 1. The game in one page
You are a household of cats who believe that everything is on a shelf and can be pushed off. Saucer first, the Moon last. The Moon is visible from the first second.

Income multiplies across shelves. Cats sit on shelves in postures. Sweeping a shelf destroys its items and leaves permanent-for-this-loop Rubble. When the top shelf's order is complete the house Topples and grows.

| # | Layer | Starts (measured, active) | Resets | Player thinks about |
|---|---|---|---|---|
| 1 | Topple | after 4.4 min (24 seeds, present numbers) | items, rubble | which shelf to sweep, which boxes to pack, where cats sit |
| 2 | Move House | after 30 min (24 seeds, present numbers) | the house, its Habits | which house, which build |
| 3 | New Litter | day 1 | Street, Keys spent, Instincts | building around one engine edit |
| 4 | Town Meeting | after 17 h, day 1 | as 3, once per district | which household takes which job, where to build |
| 5 | Grand Tour | after 129 h, day 6 | as 3; landmarks do not work abroad | what to pack: one kit for a whole country under a foreign rule |
| 6 | Eclipse | after 227 h, day 10 | as 3; landmarks and stamps go dark until relit | inverted laws, self-made exams, programming the automation |
| 7 | New Moon | after 283 h, day 12 | as 3, once per phase | which tool to give up next |
| - | Finale | after 319 h, day 14 | - | everything, with bare paws |

**Attention model.** Bigger places run on slower clocks (Pace, E-4) and have two floors (3.9) while more households run side by side. Decisions per hour of play stay roughly constant; decisions per loop are taken over by automation. Three time scales always run together:
- short: Quick Calls (1.5-4 min, two of them about 8 in the Eclipses; measured), the current loop by hand;
- medium: the front house and side households, Rematches (8.5);
- long: Towers and cat levels (6-14 h, overnight).

**Never:** required clicking after minute 1, death, purchases with real money, a permanent mistake. Every build choice is free to change at the next house at the latest, or, on tour, at stop 3.

## 2. Words
| Word | Meaning |
|---|---|
| Smithereens | the only house currency; reset at every Topple |
| push | base income per second before shelves |
| loop | time between two Topples |
| house | a set of loops on one or two floors; ends when the top shelf order of its last loop is complete |
| floor | the loops from the starting number of shelves to the last number of shelves (3.9) |
| box | a shelf that was swept late in the loop and keeps part of its rubble (3.8) |
| lot | a house that fills a place in a run; the "frontier" is the newest lot |
| par | the time for star 2: a share of the nominal house time (E-4) |
| replay | Rematch, Stroll or Old Address (8.5): a finished lot played again |
| kit | everything the player brings: Keys, souvenirs, Instincts, landmarks, stamps, stars, Boons, cat levels, quirks, Reputation |
| run | a list of houses under one rule: Litter street, District, Country, Eclipse, Phase |
| address | index of difficulty of a house, 1, 2, 3... |
| Pace | clock factor of a house; all its timers are multiplied by it |
| front house | the main household (most posts); side households have 3 posts |
| post | a place for a working cat; one cat per shelf |
| bonus | an effect minus 1; "bonus x1.3" on an effect of x3 gives 1 + 2 x 1.3 = x3.6 |

## 3. Core loop
### 3.1 House state
`shelves k`, `items[i]`, `rubble[i] (>=1)`, `highest[i]`, `sweptItems[i]`, `closed[i]`, `boxed[i]`, `Smithereens`, `zoomies`, `cats[] {cat, shelf, posture, step, nextStepAt}`, `loop`, `floor`, `topples tp`, `loopStart`, `sweepsThisLoop`, `lastBuyAt[i]`, `lastSweepAt`, `vanReadyAt`, timers of the rules, `habits[]`, the waiting drafts, `seed`, `draws`. Everything is plain data; no hidden state.

### 3.2 Income
`income = push x 3^tp x Topple bonus x product over open shelves (v_i^items_i x rubble_i) x product over cats (effect) x flat bonuses`. Exact formula E-1. Income is constant between events, so time is advanced from event to event with no approximation.

### 3.3 Actions
| Action | Cost | Rule |
|---|---|---|
| Push (click) | - | +1 Smithereens x push. Only matters in minute 1. The cat pushes by itself from the start |
| Stock i | price E-2 | +1 item on shelf i. Bulk x1, x10, Max. Max stops at the last affordable item |
| Order the top shelf | price E-2 | the top shelf counts as the goal: `need` items (E-3). One item at a time: after each, the Van needs `V x Pace / (need - 1)` s before the next |
| Sweep i | 1 Zoomies | items to 0, price restarts, `rubble_i = max(rubble_i, v_i^(items_i x s_i))`. Not on the top shelf, not on empty or closed shelves. Knead on that shelf restarts. After the first top item it also packs a box (3.8) |
| Move cat | - | any time; shelf or posture change restarts Knead. One cat per shelf |
| Topple | - | when the top shelf has `need` items. Manual or automatic |
| Leave house | - | after the first Topple; pays Keys in proportion to finished loops of all floors, rounded down (E-7), and no lot. The three offers of the lot stay the same |

**What counts as a Sweep.** A Sweep counts for "per Sweep" effects, stars and achievements only if it raises the rubble of that shelf. Sweeps caused by a rule (Domino, Echo) are free, need no turn, never start a chain of their own, and count under the same condition.

**The Van** (one sentence): the last shelf's order arrives over at least 60 s x Pace, everywhere (E-3). It stops strong builds from skipping a loop.
**The Lean** (one sentence): after 7 min x Pace in one loop push doubles again and again, quickly at first, then ever more slowly; after 12 min x Pace the tower falls and push doubles every 2 s x Pace (E-1.1). **Only in house 1 it starts after 9 min** (D-038), because there a good or a bad Sweep has to be felt; the tower falls at 12 min there too. It stops weak builds from getting stuck: no loop lasts much longer than 13 min x Pace.

### 3.4 Order of operations
At every event time, in this order: (1) add `income x dt` and Zoomies for the elapsed interval; (2) end buffs, pauses, Van wait; (3) Knead steps; (4) Lean step; (5) trait, custom and law timers; (6) automation: Sweep, then Stock, then top shelf, then Topple; (7) recompute income. Player actions happen between events and are followed by step 7. Ties inside one step go by lowest shelf.

**Guard.** At one moment a household's automation performs at most 200 actions (a bulk purchase is one action). Then it rests until the next event of this house, at most 1 s x Pace later; the end of the rest is itself a scheduled event. The counter and the moment are part of the house state and depend on nothing else, in particular not on where a call to `advance()` ends. So splitting a wait still changes nothing (E-14.2).

### 3.5 Postures
| Posture | One sentence | Effect e (before Stare) | Counter-pressure |
|---|---|---|---|
| Shove | stronger the more items stand on its shelf | `1 + 0.04 x shelf number x min(60, items)` | sweeping that shelf removes the effect |
| Knead | grows one step every 10 s while left alone | `1 + 0.3 x min(step, items)`, 20 steps | restarts when swept or moved |
| Stare | makes neighbours stronger | own effect 1; each neighbour's exponent +0.5 | useless without neighbours |
| Nap | charges Zoomies | own effect 1; charge rate `+1.5 x 10 / (10 + items)` | no push |

Final effect of a cat is `e ^ (1 + sum of Stare exponents on it)`. Stare also multiplies a Nap's rate by the same sum. "Shelf number" is the position counted from the bottom, starting at 1. Unlock: Shove at start, Nap at Topple 1, Stare at Topple 2, Knead at Topple 3 (Knead earlier is dominant with 4 shelves).

### 3.6 Zoomies
Rate `min(1/20, (1 + naps) / 150)` per second / Pace. Bank 2. House 1 starts with 0, all others with a full bank. Topple keeps Zoomies.
- **Purchases.** Where a purchase charges Zoomies (Busy Paws, Restless Paws, Restocking, Spare Hose), only an item that raises the shelf's highest count of this loop charges. `highest[i]` starts each loop at the number of items already standing. Goal items count too.
- **Bank.** Order: rules that set the bank, then all "+n" and "-n", then a floor: the bank is never smaller than the price of one Sweep.
- **"Zoomies never charge"** (Winterland, Always Landing, Early Night) stops every source: the clock, Naps, purchases, refunds, Fresh Start. Only "each loop starts with +n" and the rule's own gift still work. "+n at loop start" may go one above the bank.

### 3.7 Topple
Resets: Smithereens, items, rubble, highest, sweptItems, closed, Knead steps, all loop, trait, custom and law timers, sweep counter. The cats return to the player's plan. Keeps: Habits, Zoomies, rubble of boxes (3.8) and of carry effects. Gives: one more shelf (up to the house's maximum), push x the bonus that the card shows (E-5; the x3 is inside it), a Habit draft (1 of 3). The house ends when the loop with the maximum number of shelves is complete, on the upper floor if there is one (3.9).

A house that starts with more than 2 shelves gives the skipped Habit drafts at the door, one after the other. A house holds at most 8 Habits. With 8, a draft offers a **swap**: take a card and drop one Habit of your choice, or keep all. Taste List swaps only if the card ranks above the lowest-ranked Habit held; without it nothing is swapped.

**Carry effects.** Keepsake says "Topple keeps rubble^0.5"; carry exponents are capped at 0.7 in total. Old Dust raises what Packing keeps to rubble^0.65 (a maximum, not a sum). In the new loop the top shelf always starts empty with rubble 1, whatever was carried.

### 3.8 Packing (opens after house 2, `H:2`)
**"Once the first top item has arrived, every Sweep also packs a box: the next loop starts with that shelf's rubble^0.5."** The Van wait becomes a phase of play: which shelves get your last Zoomies?
- Window: from the first item on the top shelf of this loop until the Topple. Every Sweep of that window packs its shelf, free ones and those of Domino and Echo too. Rubble left by Splash or Copycat packs nothing.
- At the Topple a boxed shelf starts with `rubble^max(0.5, carry exponent)`. The larger one counts, they do not add.
- Boxes go through the stairs (3.9), never to the next house. In the last loop of a house there is nothing to pack.
- **The next draft opens early.** The Habit draft of the coming Topple opens when the first top item arrives. The choice takes effect at the Topple; unanswered, it stays open after it.
- Automation: when the rest of the top order is paid for, Auto-Sweep and Reflex sweep the shelf with the best rubble that has no box yet, as long as its rubble after the Sweep is at least 1.5. Setting "pack boxes", on by default.
- Not available in houses 1 and 2 and under Nothing Breaks (no Sweeps). Works everywhere else, the finale included.

### 3.9 Upstairs (from the first district, `V:1`)
**"The house has two floors. After the loop with the last shelf the cats go up: open shelves return to the starting number, Habits stay. The house ends after the second floor."**
| Two floors | One floor |
|---|---|
| lots and Corner Houses of a district, stops and capitals, houses and exams of an Eclipse, all Commissions, rope houses, phases, Endless | House 1, Litter streets, Towers, Dares, Quick Calls, replays (8.5), House of the week, Seed box, finale |
- A floor has `last - start + 1` loops. The stairs are a **Topple in every respect**: same resets, a Habit draft, boxes and carry effects, Fresh Start, the +3 of Always Landing, the turn of Duplex, the "last loop" of Merry-go-round and Union Rules, timers of traits, customs and laws start again.
- What else happens at the stairs: open shelves = start, `tp = start - 2`. Shelves above the new number are gone with their rubble and boxes. Posts stay the same; a cat on a shelf that no longer exists takes the highest free shelf and keeps its posture; if none is free it waits and returns when a shelf opens. Saved plans apply again.
- Habits: all stay. There are no door drafts upstairs; at 8 Habits the swap of 3.7 applies.
- Topple bonus: the same rows of E-5 upstairs, less for the Habits already held (E-1).
- **The shown bonus is the true effect** (D-033): at least x1.5. Where a Topple is worth less than that, the rest makes the house heavier for the next loop, and the card says so: "push x1.5, taller house: 5x heavier". Nothing that was promised is taken back silently. In house 1 every Topple is x3.
- Studio Flat and The Plateau: the count of extra top items starts again upstairs.
- "Last loop" (stars, Plateau stamp, achievements) = the last loop of the upper floor. "Every loop" = the loops of both floors. Par and leaving Keys count both floors.
- The Topple card of the stairs reads "Upstairs: empty shelves, same Habits".

## 4. Shelves
| id | opens | name | text |
|---|---|---|---|
| sh_1 | X:0 | Coffee Table | Saucers. They were too close to the edge. Now they are not. |
| sh_2 | T:0 | Side Table | Mugs, mostly full. |
| sh_3 | T:1 | Bookcase | Alphabetical, briefly. |
| sh_4 | T:2 | Kitchen Counter | You are not allowed up here. Noted. |
| sh_5 | T:3 | Mantelpiece | Framed photographs of people who trusted you. |
| sh_6 | T:4 | Wardrobe Top | Suitcases. Going somewhere after all. |
| sh_7 | T:5 | Attic Beam | Boxes marked FRAGILE, which is a suggestion. |
| sh_8 | H:1 | Chimney Ledge | One stork nest, unoccupied. Checked. |
| sh_9 | E:1 | Low Cloud | Softer than it looks. Falls the same. |
| sh_10 | E:2 | Weather Balloon | Forecast: down. |
| sh_11 | E:3 | Old Satellite | It was still sending. Now it is descending. |
| sh_12 | E:4 | The Moon's Shelf | Dusty. Nobody has been up here to clean since 1972. |
Values v, price p, ratio r, rubble exponent s: E-2. House 1 ends with 7 shelves; the Chimney Ledge is the new thing of house 2. The four sky shelves open one per Eclipse.

## 5. Cats
### 5.1 Posts
House 1: 1, 1, 2, 2, 3, 3 posts for loops 1-6. Street 1: 4. From litter 2: 5. From the Grand Tour: 6. Side households and Towers: 3, whatever job they do. Dares and Quick Calls: 8.4 and 9.1. A post may stay empty. A cat works in one household at a time. At the end there are 12 posts for 14 cats. Before that, sending a cat to the Windowsill can mean an empty post: that is the choice.

### 5.2 Roster
Each cat has one temperament. Temperaments stack with everything.
| id | joins | name | temperament | text |
|---|---|---|---|---|
| cat_pudding | X:0 | Pudding | Shove bonus x1.3 | Started this. |
| cat_professor | T:2 | Professor | Stare exponent x1.3 | Peer-reviewed glare. |
| cat_dumpling | T:4 | Dumpling | Nap rate x1.6 | Asleep before the end of this sen |
| cat_biscuit | H:1 | Biscuit | Knead step time x0.7 | Bakes under pressure. |
| cat_noodle | H:4 | Noodle | her Stare reaches 2 shelves at 0.7 | Longer than expected. |
| cat_duchess | H:9 | Duchess | without neighbours: bonus x1.6 | Does not do "together". |
| cat_tank | L:3 | Tank | counts as +6 items on his shelf | Load-bearing. |
| cat_socks | L:4 | Socks | keeps 70% of Knead steps when swept | Moves on quickly. |
| cat_moonpie | L:6 | Moonpie | bonus x2 on the top two shelves | Looks up a lot. |
| cat_olive | V:1 | Olive | Knead step strength x1.25 | Small. Dense. |
| cat_captain | V:3 | Captain | Shove counts 1.5 shelves higher | Retired. From what, unclear. |
| cat_mittens | H:90 | Mittens | sweeping her shelf costs 0.7 Zoomies | Extra toes, extra reach. |
| cat_boo | H:124 | Boo | ignores the major trait | Officially, there is no such cat. |
| cat_ditto | M:80 | Ditto | uses the temperament of the nearest cat below | Ditto. |
- **Boo**: her own effect ignores the major; the shelf she sits on does not. She works beside nobody under Stage Fright and Shoves in the Library, but a painted or closed shelf keeps its rule, the music moves her too, and house-wide gates (Heatwave) still apply.
- **Ditto**: nearest cat on a lower place. Without one: no temperament.

### 5.3 Windowsill (opens in litter 3)
Cats that are not working watch birds and learn. Hours of game time per level: 2, 4, 8, 14, 22 (50 h in total); progress is kept when the cat goes back to work. Each level makes the temperament 6% stronger (its distance from "no effect" x1.06 per level). At levels 3 and 5 the cat picks 1 of 2 quirks, drawn from the quirk list by the save seed; a cat never gets the same quirk twice.
| id | quirk | effect |
|---|---|---|
| qk_lap | Lap Cat | Knead starts 3 steps higher |
| qk_loud | Loud Purr | Nap rate x1.25 |
| qk_long | Long Arms | Shove counts 1 shelf higher |
| qk_side | Side-Eye | her Stare reaches 2 shelves at 0.3 |
| qk_morning | Morning Person | bonus x1.5 in the first 2 min x pace of a loop |
| qk_tidy | Tidy Paws | sweeping her shelf refunds 0.25 Zoomies |
| qk_treat | Treat Motivated | items on her shelf cost 1.5 times less |
| qk_heavy | Heavy Sleeper | counts as +3 items |
| qk_friends | Best Friends | exponent +0.2 if a neighbour has the same posture |
| qk_owl | Night Owl | bonus x1.3 in Towers |
| qk_home | Homebody | bonus x1.3 in side households |
| qk_proud | Proud | bonus x1.3 on the upper half of the shelves |

## 6. Habits
At each Topple draft 1 of 3 (seeded; no repeats inside a house; a dropped Habit does not come back). At most 8 per house, then swaps (3.7). Habits last until the house ends, on both floors. New Habits join the pool over time; the pool is filtered to unlocked postures.
| id | pool from | name | effect | text |
|---|---|---|---|---|
| hb_sh3 | T:1 | High Paws | Shove counts 0.8 shelves higher | Reach is a mindset. |
| hb_sh1 | T:1 | Muscle Memory | Shove also counts half of the items swept off this shelf this loop | The paw remembers. |
| hb_sh5 | T:1 | Follow-Through | Shove effects x1.45 for 30 s after a Sweep | Commit to the bit. |
| hb_sh7 | T:1 | Floor Work | Shove counts 1.5 shelves higher, but is x0.8 | Why climb. Things are also down here. |
| hb_sh8 | T:1 | Light Touch | Shove x1.8, but counts at most 20 items | One claw. Well placed. |
| hb_sh9 | T:1 | One Big Pile | Shove x1.3, counts up to 40 more items | All eggs, one shelf. Good. |
| hb_mx12 | T:1 | Bulk Order | all shelves except the top one cost 1.6 times less | A dozen of each. The human will pay. |
| hb_sw3 | T:1 | Fine Rubble | rubble exponent +0.04 on every shelf | Smaller pieces, more places. |
| hb_sw4 | T:1 | Chain Reaction | a second Sweep within 20 s costs 0.4 Zoomies | And another thing. |
| hb_sw5 | T:1 | Bottom Drawer | rubble exponent +0.1 on the first shelf | Start with the socks. |
| hb_na3 | T:1 | Bigger Basket | Zoomies bank +1, charge time x0.9 | Room for the tail. |
| hb_na5 | T:1 | Fresh Start | each Topple fills Zoomies to bank +1; Nap rate +0.5 | New floor, new me. |
| hb_st2 | T:2 | Unblinking | Stare exponent +0.1 | You blinked. |
| hb_st1 | T:2 | Long Stare | Stare reaches 2 shelves away at 0.6 | Across the room, through the soul. |
| hb_kn3 | T:3 | Already Warm | Knead starts at step 8 | Pre-heated. |
| hb_kn4 | T:3 | Quick Paws | Knead step time x0.5 | Biscuits, express. |
| hb_sh4 | H:2 | Team Lift | each Shove x1.07 per other Shove | Lift with the back paws. |
| hb_sw1 | H:3 | Splash | sweeping also leaves rubble one shelf up at half exponent | Collateral. |
| hb_na1 | H:4 | Power Nap | Nap ignores items; rate x1.6 | Seven minutes. Legendary. |
| hb_kn2 | H:5 | Deep Pile | Knead cap +8, step time x0.75 | That blanket is finished. |
| hb_st4 | H:6 | Price Check | shelves next to a Stare cost 4 times less | Nobody haggles with that face. |
| hb_sw6 | H:7 | High Dive | rubble exponent +0.4 on shelves 5 and up | From up there everything is small. |
| hb_sh6 | H:8 | Show-off | Stare on a Shove cat +0.3 | Are you watching? Watch this. |
| hb_sw2 | H:15 | Domino | a Sweep also sweeps the shelf below for free | It was like that when I got here. |
| hb_kn1 | H:21 | Stubborn | sweeping does not reset Knead; cap uses the highest item count this loop | No. |
| hb_st5 | H:28 | Judgement | rubble exponent +0.08 next to a Stare | You did that. On purpose. Good. |
| hb_na4 | H:198 | Cuddle Puddle | neighbouring Naps charge 150% more | Limbs: shared. |
| hb_sh2 | H:71 | Weight Behind It | Shove also counts 60% of the items one shelf up | Physics is on your side. |
| hb_kn5 | H:94 | Purr Engine | each Knead at step 10+ charges Zoomies like half a Nap | Runs on warmth. |
| hb_na2 | H:105 | Dream Pushing | a Nap cat pushes x(1 + stored Zoomies) | The paws twitch. Something falls. |
| hb_st3 | H:109 | Supervisor | a Stare cat pushes +20% per neighbour | Delegation. |
| hb_kn6 | H:118 | Air Kneading | Knead ignores the item cap (only offered with 5 or more posts) | There is no blanket. |
| hb_na6 | H:162 | One Eye Open | a Nap stares at its neighbours with exponent +0.3 | Fast asleep. Sees everything. |
| hb_mx1 | V:1 | Full House | each standing item +0.3% push | Every surface, used. |
| hb_mx2 | V:2 | On a Roll | each Sweep this loop +8% push | Why stop. |
| hb_mx3 | V:4 | Full Cast | all four postures present: push x1.5 | Everyone has a job. One of them is asleep. |
| hb_mx4 | ST:1.3 | Personal Space | cats without neighbours: effect bonus x2.6 | Not you. |
| hb_mx5 | ST:2.3 | Clearance | the top shelf costs 8 times less | Everything must go. |
| hb_mx6 | ST:4.3 | Old Dust | boxes keep rubble^0.65 instead of ^0.5 (3.8) | Heritage. |
| hb_mx7 | ST:3.3 | Morning Rush | push x5 in the first 60 s x pace of a loop | First paw, first served. |
| hb_mx8 | ST:5.3 | Tall Pile | every cat counts as +3 items | It is structural. |
| hb_mx9 | ST:6.3 | Side Door | the van needs 30% less time | The driver has been befriended. |
| hb_mx10 | ST:7.3 | Restless Paws | each new item charges 0.012 Zoomies (3.6) | New thing. New thing. New thing. |
| hb_mx11 | ST:8.3 | Lean On Me | the Lean starts at 5.5 min x pace instead of 7 | Weight, applied with affection. |
Edge cases: `Splash`, `Domino` and `Copycat` never touch the top shelf's items; shelves "above" and "below" mean the order of goods (matters under Things Fall Up). `Chain Reaction` gives one discount per full-price Sweep. "Shelves 5 and up" means goods 5 and up.

## 7. Houses
### 7.1 Traits
Each house has one major trait (two in Corner Houses, Old Quarter, where a card or capital says so). Each breaks or inverts something the ordinary plan relies on. Numbers in the text are the rule.
| id | from | name | rule | counter hint | text |
|---|---|---|---|---|---|
| tr_heatwave | H:1 | Heatwave | if fewer than half of your cats Nap, push is x0.01 | two or three Naps, then Shove and Stare on what is left | Too hot. Shade first. |
| tr_topheavy | H:1 | Wobbly Tower | Sweeps go in order: the highest shelf below the top first, then downwards, then again from the top | let the low shelves grow while the high ones go first | Someone stacked this like a dare. |
| tr_library | H:1 | Library Below | Shove does nothing; each Sweep stops pushing for 15 s | Knead and Stare; few, big Sweeps | Shhh. |
| tr_glass | H:2 | Glass House | rubble exponent is 1.3, but a swept shelf stays closed until the Topple | sweep late, once per shelf | It sparkles. Once. |
| tr_restless | H:2 | Musical Shelves | every 45 s all cats move up one shelf; Knead restarts; a new loop starts from your plan | plans that work anywhere; no Knead | The music stopped. Nobody sat. |
| tr_doors | H:3 | Closed Doors | a shelf counts only with a cat on it | concentrate items where cats are | A closed door is an insult. |
| tr_clingy | H:4 | Wet Paint | a shelf with a cat on it does not count | fewer cats, on cheap shelves; Naps at the edge | Paw prints: many. |
| tr_studio | H:5 | Studio Flat | only 4 shelves; each Topple needs one more top item | depth: all cats on few shelves | Cosy, says the advert. |
| tr_vacuum | H:6 | Vacuum Day | each purchase action is 1 Noise (-1 per 3 s); at 12 all rubble is lost, Kneads reset, no push for 8 s; then it rests until 30 s after it came | few, large batches | It has eyes. |
| tr_watched | H:7 | Stage Fright, Reversed | a cat works only next to a Stare cat; a Stare cat works only next to another Stare cat | paired Stares in the middle | No audience, no show. |
| tr_night | H:10 | Night Shift | 30 s day: no pushing, Sweeps free, each shelf at most once per day; 90 s night: no Sweeps. Each loop starts with a day | sweep everything at every dawn; no Naps | Normal cat hours. |
| tr_carpet | H:13 | Thick Carpet | items count ^0.6; rubble exponent x1.6 (together 0.96 of the usual rubble) and rubble stacks | Naps; sweep the same shelf again and again | Things land with a disappointing thup. |
Pips are the difficulty: Heatwave and Musical Shelves 1; Closed Doors and Wet Paint 3; all others 2. Trait timers are multiplied by Pace.
**Order of Sweeps** (Wobbly Tower, Pilgrim Road): only the shelf whose turn it is can be swept; its turn passes only when it is swept. An empty shelf needs an item first; a flooded or closed one makes the others wait. The order starts again at every Topple. Sweeps caused by a rule need no turn and do not move the order. The next shelf is marked.
Star condition (third star):
| major | third star |
|---|---|
| Heatwave | never have more Naps than the rule needs (half of the posts, rounded up) |
| Wobbly Tower | two full rounds in one loop |
| Library Below | at most 3 Sweeps in every loop |
| Glass House | close at least 4 shelves in the last loop |
| Musical Shelves | never use Knead |
| Closed Doors | have 40 or more items on one shelf |
| Wet Paint | keep every post filled for the whole house |
| Studio Flat | reach rubble x3 on one shelf |
| Vacuum Day | the Vacuum never comes |
| Stage Fright, Reversed | use Nap in every loop |
| Night Shift | sweep 3 shelves in one dawn, twice |
| Thick Carpet | sweep the same shelf 4 times in one loop |

### 7.2 Minor traits
| id | from | name | effect | pips |
|---|---|---|---|---|
| mi_basket | H:6 | Small Basket | Zoomies bank -1 | +1 |
| mi_dusty | H:8 | Dusty | rubble exponent +0.04 | -1 |
| mi_ceiling | H:11 | High Ceilings | shelves 5+ cost 30 times more | +2 |
| mi_radiator | H:13 | Warm Radiators | Nap rate x1.5 | -1 |
| mi_slick | H:68 | Polished Floors | rubble exponent -0.04 | +2 |
| mi_mirror | H:83 | Mirrors | Stare exponent +0.15 | -1 |
| mi_drowsy | H:98 | Drowsy | Zoomies charge time x1.4 | +1 |
| mi_tom | H:114 | Rival Tom | every 75 s he takes your biggest rubble | +2 |

### 7.3 Order of the goods
The goods always stand in the order of section 4. The only exception is the law Things Fall Up. There is no other layout.

### 7.4 Generator
`house = generate(saveSeed, runIndex, lot, reroll, card, version)`. Integer PRNG, one separate stream each for majors, minors, name (seed = hash of all inputs + stream name). Three cards per lot. **The offers of a lot are drawn once, when they are first shown, and saved.** Leaving the house does not change them; only a reroll (House Hunter) does.
1. Major pool = unlocked majors minus the last two majors played, minus those excluded by the run's rule (7.5). Draw three different ones. If fewer than three remain, allow the older of the two last majors.
2. Pip budget by address: 1-3: at most 2, no minors. 4-8: at most 3, 1 minor (none while no minor is unlocked). 9-20: 2-4, 1-2 minors. From 21: 3-6, 1-2 minors. Draw minors that keep the total inside; after 20 failed draws use no minor.
3. Name: "The" + word A + word B + word C, for example "The Crooked Kettle House".
4. Reward: Keys 2, +1 at three stars, +1 if pips are 4 or more, **+1 for the slowest of the offers** by the estimate on the card. Which one that is gets decided when the offers are first shown and is saved with them; ties go to the first card.
Cards show trait, rule, pips, minors, counter hint, estimated time for your saved plan (a real lookahead run of the engine), own best star count, Keys.
A major is first offered in the run after its unlock, alone, with no harmful minor.

### 7.5 Incompatible
Within a house: Glass House + Thick Carpet; Glass House + Night Shift; Wet Paint + Closed Doors; Library Below + Night Shift; Musical Shelves + Closed Doors; Studio Flat + Closed Doors; Wobbly Tower + Glass House; Musical Shelves + Stage Fright, Reversed; Wobbly Tower + Wet Paint; Night Shift + Thick Carpet; Library Below + Thick Carpet (D-036: together they made the longest loops of the game). Wobbly Tower never on Pilgrim Road (stops, capital, commissions). Small Basket never with Heatwave. Rival Tom never with Glass House (he takes rubble that cannot come again). Under laws: Nothing Breaks excludes Glass House, Thick Carpet, Night Shift, Wobbly Tower; Always Landing excludes Heatwave, Thick Carpet, Wobbly Tower, Glass House; Fresh Dough excludes Glass House. Two laws at once: never Nothing Breaks with Always Landing. Endless: Nothing Breaks excludes Echo Valley and Pilgrim Road; Hand Luggage excludes The Plateau; Winterland excludes Ferry Coast and Always Landing. Majors that take turns (Duplex) may be any two.

### 7.6 Special houses
| Kind | Shelves | Floors | Traits | Where |
|---|---|---|---|---|
| Corner House | +2 | as its street | two majors at once | last lot of a street from litter 3 and of a district |
| Capital | +2 | 2 | see 11.3 | last stop of a country |
| Commission | 8 | 2 | one major asked for | any household (10) |
| Tower | 10, starts at 5, Pace 16 | 1 | none | one side household; the overnight house |
| Exam | as run | 2 | 2-4 cards of your choice | Eclipse, front household |
| Rope house | 8 | 2 | contract of the next phase (14) | side households |

**Shelves by place**
| Place | Starts with | Last loop has |
|---|---|---|
| House 1 | 2 | 7 |
| Litter street, District | 2; 3 / 4 / 5 with Spare Key / Second Step / Third Step | 8; Corner House 10; bylaws change it |
| Country | same | 9; capital 11 unless 11.3 says otherwise |
| Eclipse n (houses and exams) | same; 6 with Skylight | 8 + n |
| Commission, rope house | 5 | 8 |
| Tower | 5 | 10 |
| Dare | 4 (Vertigo 3) | 6 (Vertigo 10) |
| Phase | 5 | section 14 |
| Finale | 3 | 12 |

Floors: 3.9; both floors of a house have the same first and last number. Before the Eclipse, shelves 9 to 12 are drawn as Attic, Roof, Chimney and Flagpole, stocked with old Boxes. They use the numbers of rows 9 to 12 in E-2. The sky goods replace them, one per Eclipse.

### 7.7 Stars and mastery
Star 1: finish. Star 2: finish within par: 0.7 of the nominal time (E-4), everywhere. Star 3: the trait's condition. With two majors every condition must hold; the result goes to each of them. Where majors take turns, a condition is checked only in the loops its major rules.

**Star sheet.** Stars are kept as the best result per major and era: Street, Town, Tour, Eclipse (phases count as Eclipse) = 12 x 4 x 3 = 144 stars. They are won by front houses, exams and Rematches (era of the lot that is replayed). The first 60 stars push +10% each; more are for the sheet and achievements.

A major is **mastered** by one 3-star house or by finishing it three times. Only frontier lots, exams and Rematches count, not Commissions, Dares, Quick Calls, Strolls or Old Address. Mastery gives its Souvenir (8.3) and its Trait Card (12).

## 8. Street and Keys (layer 2)
### 8.1 Street
Finishing a house fills the next lot. Each lot multiplies push by the era's lot value (E-6) and the next house is heavier by the same factor and a little more. Each different major on the current street: push +4%. First street 9 lots, later streets 6. From house 2 on, the moving queue holds the next 3 houses (offer and plan chosen in advance), so the night is used from day 1. The next run (Instinct) can be chosen in advance too. Finished lots can be played again: 8.5.

### 8.2 Keys tree
Free respec between houses. Take one of Hoarder / Hooligan and one of Homebody / Wanderer; the other closes. Nodes of a branch are bought top down; trunk nodes in any order. The four branches are fitted to take the same time (0-4% apart on average, up to 10% on the Tour for the active player; measured, D-035). Keys: E-7. **Helpful Human, Reflex and Cat Flap, once bought, stay for good**: they survive every reset and cost no Keys in later runs.
| id | branch | cost | name | effect |
|---|---|---|---|---|
| key_t1 | trunk | 1 | Spare Key | houses start with 3 shelves |
| key_t2 | trunk | 1 | Helpful Human | shelves 1-2 stock themselves; permanent |
| key_t3 | trunk | 2 | Reflex | sweeps the best shelf when Zoomies are full; permanent |
| key_t4 | trunk | 2 | Second Step | houses start with 4 shelves |
| key_t5 | trunk | 3 | Second Helping | Habit drafts show 4 |
| key_t6 | trunk | 2 | Warm Welcome | each loop starts with +1 Zoomies |
| key_t7 | trunk | 2 | Change of Heart | 1 Habit reroll per house |
| key_t8 | trunk | 2 | House Hunter | 1 reroll of the house offers per lot |
| key_t9 | trunk | 4 | Third Step | houses start with 5 shelves |
| key_t10 | trunk | 3 | Longer Shelf | souvenir capacity +2 |
| key_t11 | trunk | 2 | Cat Flap | offline credit +10 points; permanent |
| key_t12 | trunk | 5 | Master Key | also open the first node of both closed branches |
| key_a1 | hoarder | 2 | Collector | each standing item +0.4% push |
| key_a2 | hoarder | 2 | Sit On It | every cat counts +1 item (Shove and Knead) |
| key_a3 | hoarder | 3 | Overflow | Shove item cap +30 |
| key_a4 | hoarder | 3 | Guarding | Stare exponent +0.03 |
| key_a5 | hoarder | 3 | Nesting | Knead cap +5, step time x0.9 |
| key_a6 | hoarder | 5 | Museum | each standing item +0.3% push |
| key_b1 | hooligan | 2 | Momentum | each Sweep this loop +20% push |
| key_b2 | hooligan | 2 | Thorough | rubble exponent +0.02 |
| key_b3 | hooligan | 3 | Zoom Zoom | Zoomies charge time x0.85 |
| key_b4 | hooligan | 3 | High Jinks | rubble exponent +0.1 on shelves 5+ |
| key_b5 | hooligan | 3 | Deep Breath | Zoomies bank +1 |
| key_b6 | hooligan | 5 | Unstoppable | each Sweep this loop +35% push |
| key_c1 | homebody | 2 | Favourite Spot | Knead starts 6 steps higher |
| key_c2 | homebody | 3 | Sunday | Nap rate x1.8 |
| key_c3 | homebody | 4 | Window Seat | Stare reaches 2 shelves at +0.6 |
| key_d1 | wanderer | 2 | Swagger | Shove strength x1.25 |
| key_d2 | wanderer | 3 | Restocking | each new item charges 0.01 Zoomies (3.6) |
| key_d3 | wanderer | 4 | Early Riser | push x4 in the first 60 s x pace of a loop |

### 8.3 Souvenirs
Total weight at most the capacity: 2 at first, 4 from litter 3, 6 from Town, 8 from the Tour, +2 Longer Shelf, + Sixth Sense.
| id | from mastering | name | effect | weight |
|---|---|---|---|---|
| sv_glass | Glass House | Magnifying Glass | rubble exponent +0.03 | 2 |
| sv_vacuum | Vacuum Day | Spare Hose | each new item charges 0.006 Zoomies (3.6) | 2 |
| sv_library | Library Below | Library Card | Knead step +0.06 | 2 |
| sv_studio | Studio Flat | Rug | rubble exponent +0.06 on shelf 1 | 2 |
| sv_restless | Musical Shelves | Wind-up Mouse | Shove strength x1.2 | 2 |
| sv_heatwave | Heatwave | Desk Fan | Zoomies charge time x0.8 | 2 |
| sv_clingy | Wet Paint | Lint Roller | every cat counts +3 items | 3 |
| sv_watched | Stage Fright, Reversed | Googly Eyes | Stare exponent +0.1 | 2 |
| sv_night | Night Shift | Moon Lamp | each loop starts with +1 Zoomies, bank +1 | 1 |
| sv_carpet | Thick Carpet | Loft Bed | rubble exponent +0.15 on shelves 5+ | 2 |
| sv_topheavy | Wobbly Tower | Plumb Line | the top shelf costs 12 times less | 1 |
| sv_doors | Closed Doors | Doorstop | each standing item +0.3% push | 2 |

**Worn luggage** (from the first full page, `C:44`): "The four postcards of a country make a page. A full page makes one Souvenir of your choice weigh 1 less." Eight pages, so eight choices. Each Souvenir once, minimum weight 1. The choice is permanent and can wait; the default is the heaviest Souvenir worn.

### 8.4 Dares
A Dare is a small house (start 4, up to 6 shelves, Pace 1, no major trait unless stated) with one restriction. Try any time, leave any time, no cost. The front house waits meanwhile. First clear pays an automation and 1 Key; the last two Dares, when every automation is given away, pay 3 Treats and 1 Key. The card says so before the start. Post counts are fixed per Dare. No Upstairs. Van 60 s.
| id | from | name | posts | restriction | reward |
|---|---|---|---|---|---|
| da_butter | H:3 | Butterfingers | 4 | each purchase action stops pushing for 4 s | Auto-Stock (au_stock) |
| da_tidy | H:4 | Tidy Cat | 4 | 12 purchase actions per loop (top shelf free) | Auto-Topple (au_topple) |
| da_paws | H:5 | Paws Off | 4 | no Sweeps | Auto-Sweep (au_sweep) |
| da_trick | H:6 | One Trick | 4 | all cats share one posture | Plan Book (au_plans) |
| da_plain | H:8 | Old Dog | 4 | no Habits | Taste List (au_habits) |
| da_alone | L:2 | Home Alone | 1 | one cat | House Rules (au_traitplans) |
| da_slow | L:3 | Slow Paws | 5 | one purchase action per 20 s | Stock Conditions (au_stock2) |
| da_early | L:4 | Early Night | 5 | Zoomies never charge; 3 per loop | Sweep Conditions (au_sweep2) |
| da_twice | L:5 | Double Trouble | 5 | two random compatible majors | House Hunter's List (au_house) |
| da_tall | L:6 | Vertigo | 5 | 10 shelves, start with 3 | Auto-Move (au_move) |
| da_blind | H:57 | Eyes Shut | 5 | no Stare | Night Porter (au_tower) |
| da_swap | H:78 | Fidget | 5 | no cat may repeat last loop's posture on the same shelf | Packed Bags (au_kits) |
| da_border | H:136 | Travel Light | 6 | at most 13 items per open shelf in total | Standing Orders (au_orders) |
| da_law | M:38 | Night School | 6 | a random law and a random major | Autopilot (au_runs) |
| da_sunday | M:83 | Sunday | 6 | 4 to 7 shelves; push x0.01 unless every cat Naps | 3 Treats |
| da_count | M:117 | Measure Twice | 6 | 5 to 8 shelves; exactly 3 Sweeps in every loop, the Topple waits for them | 3 Treats |

### 8.5 Replays: Rematch, Stroll, Old Address
Finished front lots stay on the map with their offer. A replay is played by the front household while its house waits (like a Dare), or by a side household. It uses the ground floor only, Pace 1, the original majors, minors, bylaw, custom and law, your present posts and kit.
| | Rematch (from `H:5`) | Stroll (from `H:5`) | Old Address (from `L:2`) |
|---|---|---|---|
| In one sentence | an old house, weighed again | an old house with all your present strength | every new run opens with your last house |
| Weight | hardness m 0.55 (E-6); house 1: 1 | original weight, present push (E-6) | as Stroll |
| Van | 60 s | none | none |
| Pays | stars, mastery | nothing | one Treat |
| Never pays | Keys, Moonlight, lots, Night Log cells | the same, and no stars, no mastery | the same as Stroll |
- **Old Address** is an extra lot in front of lot 1 of every litter from 2, District, Country and Eclipse. It falls in minutes. It can be skipped (no Treat) and does not count as a lot, a finished house or a major played. New Moon has none. Treats earned before the call board opens (`L:4`) are kept.
- Achievements count in every replay. `ac_5` can be won by a Rematch of house 1.
- Autopilot (13.1) plays Rematches from a list.

### 8.6 Feeling stronger
- **Strength line** on every house-end card from house 3: "Without your kit: 3 h 10. You: 1 h 50." One lookahead run of the same house, Habits and saved plan with the whole kit taken off.
- **Reputation**: one bar for achievements, stars, album, Night Log, Towers, spare Keys and Moon dust together (their product, E-6). Single gains are not announced; each full +10% is.

## 9. New Litter (layer 3)
Trigger: 6 lots filled (first time: 9). Button "New Litter": kittens arrive, the elders stay on the fence, nobody leaves.
Resets: Street, Keys spent (replaced by the key ring: 14 Keys after the first run, 6 more after each, E-7), Instincts, Habits, the running house. Keeps: Helpful Human, Reflex, Cat Flap, cats, levels, quirks, souvenirs, cards, stars, automations, album.
Gives: 1 of 3 **Instincts** (seeded, no immediate repeats), a head start (Old Address, 8.5, then an easy first lot, E-6), a new cat or system.
Instinct slots: 1; 2 from Town; 3 from the Tour; 4 with the Fourth Instinct star.
| id | name | engine edit |
|---|---|---|
| in_copy | Copycat | a Sweep also leaves rubble on both neighbours at 0.8 exponent; the bank is set to 1 (3.6) |
| in_heavy | Gravity | every cat counts as +6 items |
| in_quartet | Quartet | all four postures present: push x2.6 |
| in_avalanche | Avalanche | rubble exponents x1.5; Zoomies charge time x1.4 |
| in_busy | Busy Paws | each new item charges 0.02 Zoomies (3.6) |
| in_dawn | Crack of Dawn | push x30 in the first 60 s x pace of a loop |
| in_drop | Long Drop | rubble exponent +0.5 on shelves 5+, -0.1 on shelf 1 |
| in_dream | Lucid | Naps also Stare at 0.6 |
| in_phantom | Phantom Paw | Sweeps leave the items standing (the price stays too); rubble exponents x1.3 |
| in_onemind | One Mind | if all cats that do not Nap share Shove or Knead: push x(1 + 1.0 per such cat) |
| in_solo | Only Cat | cats without neighbours: bonus x3 |
| in_keepsake | Keepsake | Topple keeps rubble^0.5 (carry effect, 3.7) |

### 9.1 Quick Calls (from litter 4)
The board gets one call per 90 min of game time and stores 4. A call is one loop at Pace 1 with a fixed setup: 6 shelves, 4 posts, a full bank and no Habits unless the table says otherwise. 1.5 to 4 minutes by hand, two of them about 8 in the Eclipses (measured; the goal of 3-8 was missed, D-035), optional, never expires; the front house waits meanwhile. Reward: one **Treat**: any household runs at double speed for 12 minutes. Two Treats on one household add their minutes. That is the whole advantage of playing attentively: at most about 13%, more with Station and Jar of Treats.
Treats cannot be given to a phase house or the finale. No Quick Calls during the finale.

| id | after calls | name | setup |
|---|---|---|---|
| qc_vase | Q:1 | The Last Vase | 1 loop, 5 shelves, Zoomies start at 0 |
| qc_three | Q:3 | Three Wishes | 1 loop with three fixed Habits you did not choose |
| qc_exact | Q:5 | Exactly Six | finish with exactly 6 Sweeps: the Topple waits for the 6th, a 7th is not possible |
| qc_lonely | Q:8 | One Cat Job | 1 loop, one cat, 4 shelves |
| qc_noisy | Q:11 | Shh | 1 loop, Vacuum Day, 6 shelves |
| qc_swap | Q:15 | Wrong Order | 1 loop, Things Fall Up, 6 shelves |
| qc_short | Q:20 | Before Lunch | 1 loop, no Lean, 5 min |
| qc_lucky | H:171 | Mystery Box | random major, random Habits, 7 shelves |
| qc_dawn | H:179 | Up Already | 1 loop, Night Shift, starting at night, 7 shelves |
| qc_mirror | H:188 | Copy the Neighbour | use exactly the plan shown |

## 10. Town Meeting (layer 4)
Trigger: 6 streets finished. From now on each run is a **District**.
- **Map**: 12 plots, 4 x 3. Eight plots carry one bylaw each, four are Quiet Plots (no bylaw, only 2 landmark choices). **At most 3 of your 10 districts may be Quiet Plots.** Positions come from the save seed; the eight bylaw plots always form one connected group. Pick any plot; from the second on it must touch a filled one.
- **District** = 12 or 13 jobs: **8 lots in districts 1-3, 9 from the fourth on** (the last one is the Corner House), and 4 **Commissions** (houses with a requested major; each pays a Favour for the album). All are under the plot's bylaw. **Any household may take any job**, several at once. When all are done, choose 1 of 3 landmarks for the plot.
- Scheduling rules: lots start in order (lot number, address and hardness go by the order of starting; the Corner House starts last), Commissions at any time. A job runs with the posts of its household; side households need 1.5 times the Pace (E-4). A lot pays its Keys whoever builds it. The default plan sends lots to the front household and Commissions to the others.
- The Town is complete with 10 districts; the other plots stay parks.
| id | name | rule |
|---|---|---|
| by_tall | Tall Order | houses have 2 more shelves |
| by_cupboard | Shared Cupboard | Habits are kept for the whole district; one draft per house at its door, no other drafts |
| by_uniform | Uniform Street | you choose one major trait for all houses |
| by_union | Union Rules | a cat that worked one loop rests the next |
| by_terrace | Terraced Row | 3 more lots; houses have 2 fewer shelves |
| by_duplex | Duplex | every house has two majors, but only one rules at a time; they change at every Topple |
| by_guest | Guest Room | one more post; Zoomies bank -1 |
| by_flea | Flea Market | every draft: take 2 of 4 Habits; keep at most 4 |
- Shared Cupboard: cancels the door drafts of 3.7 and the draft of the stairs; each household keeps its own cupboard for the district; with 8 Habits the draft is a swap. Extra drafts (Pilgrim stamp) still come.
- Uniform Street ignores the "no repeat" rule. The second major of its Corner House is drawn. Commissions ask for other majors as usual.
- Union Rules: a cat sent back to work too early counts as an empty post.
- Terraced Row: 11 or 12 lots and 4 Commissions, 15 or 16 jobs.
- Duplex: the first major rules loops 1, 3, 5... counted through both floors. Its Corner House has both at once, so there they must be compatible.
- Flea Market: the swap of 3.7 starts at 4 Habits.

### 10.1 Landmarks
Effect per level, levels 1-3, **doubled while it touches its favourite** (left, right, above, below).
| id | name | per level | favourite neighbour |
|---|---|---|---|
| lm_clock | Clock Tower | Knead step time -4% | Observatory |
| lm_bakery | Bakery | Knead step strength +4% | Fishmonger |
| lm_fish | Fishmonger | Nap rate +8% | Bakery |
| lm_reading | Reading Room | Stare exponent +0.03 | School |
| lm_fountain | Fountain | rubble exponent +0.008 | Catnip Garden |
| lm_garden | Catnip Garden | Shove strength +5% | Fountain |
| lm_post | Post Office | side households push +15% | Station |
| lm_station | Station | Treats last 10% longer | Post Office |
| lm_theatre | Theatre | the first Habit draft of a house shows 1 more | Reading Room |
| lm_school | School | Windowsill learning +10% | Theatre |
| lm_lighthouse | Lighthouse | offline credit +3 points | Clock Tower |
| lm_observatory | Observatory | push +10% | Lighthouse |
Landmark levels come from Towers: each finished Tower raises one landmark of your choice by a level.

### 10.2 Households
Second household from the first district, third from the fourth. Each has 3 posts, its own plan, Habit list and moving queue, and runs the full engine. The queue holds 4 next houses (3 before the first Town Meeting). With House Hunter's List a free household picks its next work itself inside the current run (never the last open lot for a side household); the queue holds only the orders of the player. The next run (plot, country, Instinct) can be chosen in advance: 1 run, 3 with Packed Bags, +2 with Long Van.

### 10.3 Towers (from district 2)
One side household at a time may build a Tower instead of a job: 10 shelves on one floor at Pace 16, a whole night, no attention needed. Pays a landmark level in Town, afterwards an extra album frame every 4th Tower, and +4% push each (max 40).

## 11. Grand Tour (layer 5)
Trigger: Town complete. Each run is now a **Country**. The Town stays at home and keeps working for the side households; the front household travels.
- **Passport**: eight countries. The first two can be chosen from three, afterwards from all that are left.
- **Luggage**: choose 6 cats, souvenirs, Keys tree and Instincts before departure. They are locked until you come home, except for **one free repack at stop 3**; plans and Habits stay free. The other cats work at home. Going home early keeps filled stops.
- **Country** = 8 stops + capital by the front household, in every one of the eight, + 4 commissions under the same custom by side households (each pays a Postcard; four make a page, 8.3). Front and side households do not swap jobs here.
- Stop 3 teaches a **local Habit** that joins the pool for good.
- Finishing gives the country's **Stamp**, a permanent small version of its custom.
| id | country | custom | local Habit | Stamp |
|---|---|---|---|---|
| cu_frost | Winterland | Zoomies never charge; every loop starts with 3 | Personal Space | st_frost: each loop starts with +1 Zoomies |
| cu_ferry | Ferry Coast | **Tide**: every 60 s x pace the water changes sides: first the upper, then the lower half of the shelves is flooded. A flooded shelf does not count, cannot be stocked or swept, and its cat does nothing. The top shelf stays dry | Clearance | st_ferry: shelves cost 2 times less for 30 s x pace after a Sweep |
| cu_border | Hand Luggage | at most 13 items per open shelf in total | Morning Rush | st_border: swept items count for a quarter in "per standing item" effects |
| cu_echo | Echo Valley | **Echo**: 15 s x pace after a Sweep the shelf above is swept too, for free, and so on upwards | Old Dust | st_echo: a Sweep also leaves rubble one shelf up at 0.2 exponent |
| cu_rotation | Merry-go-round | no cat may repeat last loop's posture on the same shelf | Tall Pile | st_rotation: a cat that changed posture since the last loop: bonus x1.2 |
| cu_plateau | The Plateau | houses have 6 shelves; Topples go on: each needs one more top item | Side Door | st_plateau: the last loop of a house: push x1.5 |
| cu_pilgrim | Pilgrim Road | **Step by step**: Sweeps go in order: shelf 1, then 2, and so on up to the last one below the top, then again from shelf 1 | Restless Paws | st_pilgrim: each house starts with 1 extra Habit draft |
| cu_quarter | Old Quarter | every house has two majors, both at once | Lean On Me | st_quarter: minor traits with positive pips are half as strong |

- **Tide**: with k open shelves the lower half is shelves 1 to floor((k - 1) / 2), the upper half the rest below the top. Every loop starts with the upper half flooded. A flooded shelf's items, rubble and price stay; its factor is left out of the product. Its cat has effect 1, does not Stare, does not charge; Knead steps go on.
- **Echo**: every Sweep of your own (by hand or by automation) starts one echo. It climbs one shelf every 15 s x pace, sweeps what stands there and ends below the top. Empty, closed and flooded shelves are passed over, the echo goes on. Several echoes run side by side; all end at the Topple.
- **Step by step**: order rules in 7.1.
- **Merry-go-round** and Union Rules: if the saved plan is not allowed, see 17.
- **The Plateau**: with s starting shelves, a floor has the usual number of loops; a loop that would open shelf 7 or more keeps 6 shelves and needs that many more top items (E-3).

### 11.1 Combined Tickets (after 4 stamps)
Travel to two countries in one trip with both customs at once: 16 stops, one merged capital with both rules, 8 commissions (two postcard pages). Gives both stamps, both local Habits and +1 Key per stop. Harder houses (E-6), one capital less: about as long as two separate trips. Not combinable: Hand Luggage with The Plateau; Winterland with Ferry Coast.

### 11.2 What travelling does to the numbers
Landmarks do not work for the front household abroad. Stamps work everywhere.

### 11.3 Capitals
| id | name | rules |
|---|---|---|
| cp_1 | Frostburg | Winterland; 10 shelves, two majors, Zoomies: 2 per loop |
| cp_2 | Port Saucer | Ferry Coast; the water changes sides every 40 s x pace |
| cp_3 | Gate 9 | Hand Luggage; 10 items per open shelf |
| cp_4 | Lower Echo | Echo Valley; every Sweep also sends an echo down, to shelf 1 |
| cp_5 | Carousel | Merry-go-round; no posture may repeat for two loops |
| cp_6 | Flatminster | The Plateau; each floor goes on to the loop that would open shelf 12, which needs 6 more top items |
| cp_7 | Long Mile | Pilgrim Road; the order goes in steps of two: shelves 1, 3, 5..., then 2, 4, 6..., then again from 1 |
| cp_8 | Old Old Town | Old Quarter; two majors and three minors |
Every capital has two floors and one major unless the table says two.

## 12. Drafting Table (from district 6)
Put 1-3 Trait Cards of mastered majors on the table (4 with Fourth Card) and get a house with exactly those majors. Uses: any commission, any corner house (pays +1 Key per card above 1), and exams. Incompatible pairs cannot be placed (7.5). From the third Eclipse there are Law Cards too (13).

## 13. Eclipse (layer 6)
Trigger: 8 stamps. Friendly: the Earth steps in front of the lamp.
Resets: as New Litter, and landmarks and stamps go dark (no effect) until relit. Keeps everything else.
**Lamplighting**: each commission in an Eclipse is a house with 2 cards and relights one landmark or stamp of your choice for good. 10 landmarks + 8 stamps = 18 lamps: 5 per Eclipse, 3 in the fourth; an Eclipse needs its lamps to end. **A relit landmark shines: it always counts as touching its favourite**, for good.
Each Eclipse: choose one of the remaining **laws**; it applies to every household until the Eclipse ends. One **sky shelf** opens, so houses have 9, 10, 11, 12 shelves.
| id | law | rule | Boon |
|---|---|---|---|
| law_up | Things Fall Up | the order of goods is reversed: cheap things live on top; position effects follow the shelf | rubble exponent +0.1 on the top-but-one shelf |
| law_nobreak | Nothing Breaks | no Sweeps; 1 Zoomies = Dash: push x4 for 30 s x pace | Dash is available everywhere: x2 for 30 s x pace |
| law_landing | Always Landing | Topple keeps half the items and all rubble; Zoomies never charge, +3 per Topple, cap 6 | Topple keeps 5% of the items |
| law_dough | Fresh Dough | Knead starts full and fades one step per 10 s x pace; a Sweep refreshes it; step x1.8 | Knead cap +5 |
**Moonlight** pays for stars:
| Source | Moonlight |
|---|---|
| ordinary house under the law | 1, +1 if it fills an empty Night Log cell |
| exam with 2 / 3 / 4 cards | 3 / 5 / 8, minus 1 per card already used in an exam of this Eclipse (at least 1) |
| hands-off bonus of an exam | +1 if it finishes within star-2 par without any player action after the start |
- The first six lots of an Eclipse are ordinary offers; then every lot can be an offer or an exam.
- **Hands-off**: placing a cat, buying, sweeping, choosing a Habit, giving a Treat or changing a setting of that household is a player action. Everything automation does is not, Standing Orders and Taste List included. Time away counts.
- An Eclipse ends when 34 Moonlight were earned in it and its lamps are lit; then the next one may start. Moonlight above 34 is kept.
- **Law Cards** (from the third Eclipse): a law whose Boon you own is a card for exams. It counts as two cards, for the size of the exam and for its pay, and as one used card. Its rule applies on top of the running law. Never Nothing Breaks with Always Landing; the majors excluded by either law are excluded. An exam needs at least one major.
On ending an Eclipse you keep its **Boon** (last column).
**Night Log**: 12 majors x 4 laws = 48 cells; the first finish of each allowed pair fills a cell: push +5%. An exam fills the cell of each of its majors, under the running law. Nine cells are closed by incompatibility (7.5) and stay grey: 39 can be filled.
| id | cost | name | effect |
|---|---|---|---|
| ml_van | 4 | Night Shift Driver | the van needs 10% less time |
| ml_post | 4 | Sixth Sense | +1 souvenir capacity per mastered major above 6 |
| ml_start | 5 | Skylight | houses start with 6 shelves |
| ml_queue | 4 | Long Van | two more runs can be chosen in advance |
| ml_card4 | 5 | Fourth Card | exams may use 4 cards |
| ml_album | 4 | Frame | album items give +0.6% instead of +0.4% |
| ml_treat | 5 | Jar of Treats | Quick Calls store 6, Treats +25% |
| ml_nap | 5 | Siesta Star | Nap curve 10 becomes 15 items |
| ml_shove | 5 | Paw Star | Shove item cap +20 |
| ml_offer | 5 | Star Chart | house offers show 4 |
| ml_stare | 5 | Eye Star | Stare cats strengthen each other at 0.25 |
| ml_knead | 5 | Dough Star | Knead cap +5 |
| ml_quirk | 5 | Old Friends | quirk bonuses x1.25 |
| ml_inst | 7 | Fourth Instinct | one more Instinct slot |
| ml_tower | 6 | Night Express | Tower pace 16 becomes 12 |
| ml_fickle | 5 | Fickle Star | two more Habit rerolls per house, one more reroll of the offers; sold after 107 Moonlight in all |
| ml_sill | 5 | Early Bird | Windowsill learning x1.5; sold after 113 Moonlight in all |
| ml_party | 5 | Fish Supper | Treats +50%, queues hold 3 more houses; sold after 133 Moonlight in all |
| ml_ladder | 6 | The Ladder | opens New Moon; sold only after the fourth Eclipse has ended |
**The end of the fourth Eclipse**: with 34 Moonlight and 3 lamps (5 in the others) it ends, you get its Boon, and the Ladder goes on sale. Until you buy it the street stays open under that law and keeps paying, so nobody can run out of Moonlight.
Moon dust: 3 Moonlight, push +20%, fourteen times; sold after all other stars are bought (the Ladder too). The stars cost 95 together, four Eclipses pay at least 136. The three late stars open in the fourth Eclipse; none may ask for more than the 136 that everybody gets (D-031). No respec needed: everything can be bought in the end, the order is the choice.

### 13.1 Automation of runs
Autopilot (Night School) plays a list of Rematches (8.5), one after the other, in one household of your choice: for stars, mastery and achievements. Standing Orders switch kits and plans by trait, law, custom, loop number or time.

## 14. New Moon (layer 7)
Trigger: the fourth Eclipse has ended **and** the Ladder is bought. Eight **phases**, one house of two floors each, in any order. Before each phase **put one tool away**; it stays away for all later phases, in every household. The Moon is weighed again after each phase, so difficulty follows the average value of what is left (E-6): the question is which tool this contract can spare.
Order: choose the next phase, its cards and the tool; haul its 4 **ropes**; the phase starts.
**Ropes** are Commissions built by the side households under the contract of the chosen phase: same laws, customs, cards, Studio rule and Lean rule, but 5 to 8 shelves and 3 posts. So they are training for it. Each pays a Letter. The first phase needs none; every later phase, and the finale, needs its 4 ropes (32 in all). The ropes of the finale have no trait.
| id | phase | contract |
|---|---|---|
| ph_1 | Thread Moon | 12 shelves, no trait |
| ph_2 | Thin Crescent | three cards of your choice, 9 shelves |
| ph_3 | First Quarter | two laws at once (Things Fall Up, Fresh Dough), 10 shelves |
| ph_4 | Fat Crescent | two houses at once, no trait, 3 posts and 5 to 8 shelves each; both must finish |
| ph_5 | Full Moon | two customs at once (Winterland, Hand Luggage), 10 shelves |
| ph_6 | Leaning Moon | the Lean comes late: from 10 min x pace, the tower falls at 20; one card, 11 shelves, at most 4 posts |
| ph_7 | Last Quarter | Studio Flat; each floor goes on to the loop that would open shelf 12, which needs 8 more top items |
| ph_8 | Dark Moon | one law, three cards, 12 shelves |
Tools: Keys (every node except the three permanent ones) (tl_keys), Souvenirs (tl_souvenirs), Instincts (tl_instincts), Landmarks (tl_landmarks), Stamps (tl_stamps), Quirks (tl_quirks), Moonlight stars (tl_stars), Auto-Sweep and Auto-Stock conditions (tl_autos).
Edge cases: phases start with 5 shelves whatever the kit says. In Fat Crescent the front household splits its 6 cats 3 + 3, the houses run side by side and one plan is saved for each. With automation conditions put away, Auto-Stock and Auto-Sweep still work, with their default settings.

## 15. The Last Push (finale)
The coffee table from minute 0. No tools, no traits, Pace 1.2, start with 3 shelves, all twelve open one by one: saucer, mug, books, ... cloud, satellite, Moon's Shelf. One floor, Van 60 s. Six cats, postures, Habits, Zoomies, Packing, automation off. About 80 min (58-87, measured), only by hand. Every cat pushes once, in the order they joined, then you push the Moon.
It lands on the coffee table. The human puts it back.

## 16. After the Moon
- **Endless**: addresses go on as streets of 6 lots with the numbers of the fourth Eclipse; every run lets you pick bylaw, custom and law together (7.5). No new permanent power, records only.
- **House of the week**: seed from the calendar week, own best time. **Seed box**: type any seed and address, play that house. Both: one floor, 5 to 10 shelves, 6 posts, Pace 1, hardness 1, one major, the first six cats without levels, no other kit, so the time is the same challenge for everybody.
- Trait album: best stars for every allowed major x law (39 cells), by Rematch or Endless.

## 17. Automation ladder
| id | from Dare | name | does |
|---|---|---|---|
| au_stock | Butterfingers | Auto-Stock | buys the item with the best payback on all shelves except the top |
| au_topple | Tidy Cat | Auto-Topple | buys the top shelf and Topples; stop at chosen shelf count |
| au_sweep | Paws Off | Auto-Sweep | sweeps the best shelf when gain is at least x (slider 1.1 to 5); packs boxes (3.8) |
| au_plans | One Trick | Plan Book | 6 saved posture plans, one tap to apply |
| au_habits | Old Dog | Taste List | drafts Habits by your ranked list |
| au_traitplans | Home Alone | House Rules | a saved plan is applied by major trait |
| au_stock2 | Slow Paws | Stock Conditions | per shelf: on/off, batch seconds, save for the top at y s |
| au_sweep2 | Early Night | Sweep Conditions | keep z Zoomies, per shelf on/off, only at dawn, only before the Topple |
| au_house | Double Trouble | House Hunter's List | picks offers by ranked majors and pips |
| au_move | Vertigo | Auto-Move | moves on when a house is finished |
| au_tower | Eyes Shut | Night Porter | Towers restart with the last plan |
| au_kits | Fidget | Packed Bags | saves whole kits: tree, souvenirs, Instincts, plans |
| au_orders | Travel Light | Standing Orders | 6 rules IF (trait, law, custom, loop, time) THEN (kit, plan, slider) |
| au_runs | Night School | Autopilot | plays a list of Rematches |
Earlier helpers: Helpful Human (shelves 1-2), Reflex (sweeps at a full bank), Ask the Professor (from house 3: tries 24 legal plans with the real engine and shows the best three; it does not know Habits you have not taken).
Away from the game the human always stocks and Topples, whatever is unlocked. Sweeping needs Reflex or Auto-Sweep.
**Dash** (law Nothing Breaks and its Boon): Auto-Sweep and Reflex Dash when the bank is full; with the Boon only if no Sweep reaches the minimum gain. A Dash during a Dash starts its 30 s again.
**Plan not allowed**: when a rule forbids a placement of the saved plan, that cat takes the next allowed posture on its shelf in the order Shove, Knead, Stare, Nap; if there is none, a resting cat takes the place; otherwise the post stays empty for this loop.
Settings of Auto-Sweep: minimum gain x (default 1.4), keep z Zoomies, per shelf on/off, only at dawn, only within y s of the Topple, pack boxes on/off. Stock Conditions: per shelf on/off, batch every b s, never buy when the shelf's next Sweep gain is above x. Standing Orders: 6 rules, first match wins.

## 18. Offline
1. Credited time = away time x credit (E-9), away time capped at 36 h. **Only time later than the latest clock value ever seen is credited**; that value is saved and never goes down. Clock moved backwards: 0.
2. The same engine runs event to event with your automations; every household until its queue is empty; Towers, Windowsill, call board and Zoomies run on credited time.
3. Runs end on their own; the next one starts only if chosen in advance.
4. Never happens offline: Habit choice without Taste List (then the first card is taken), quirk choices, phases, the finale, Worn luggage. Choices wait. Old Address is played by the automations like any house.
5. Return screen: time credited, houses finished, items found, one suggestion. Offline time is stored separately from online time.
A tab in the background counts as online: the engine jumps over the missed time at full rate. **A silence of more than 10 minutes between two ticks counts as away**, also with the page open (computer asleep, tab frozen); the whole silence is then credited as in point 1.

## 19. First 10 minutes
The order is the rule, the times are goals. Measured with the present numbers (24 seeds, active): first purchase after 4 s, first Topple after 4.4 min (casual 5.1), the six loops 4.4, 2.7, 5.3, 4.5, 6.8 and 6.2 min, the house 30.1 min (casual 46.5).
| Time | On screen | Teaches |
|---|---|---|
| 0:00 | One coffee table, one saucer, one cat, the Moon in the window. A button: Push | - |
| 0:03 | The saucer falls. +1. The cat starts pushing by itself (1/s) | income |
| 0:04 | First Stock (4 Smithereens) | buying |
| 0:30 | Pudding can sit on a shelf: Shove | posts |
| 1:30 | First item on shelf 2: the number visibly multiplies, once with a line under it | product |
| 2:30 | Panel "Why this number": push x table x side table x Pudding; ETA of the next item | breakdown |
| 3:00 | Topple card: "5 mugs on the Side Table. Reward: Bookcase, push x3, a Habit" | goal and reward |
| 4:30 | **First Topple.** Furniture slides, a bookcase comes in. First Habit, 1 of 3 | prestige |
| 4:40 | Zoomies meter and the Sweep button with a before/after preview; Nap | core decision |
| 6:00 | Old peak passed again. Buy Max | growth |
| 6:30 | First full Zoomies: sweep the table now, or after two more items? | timing |
| 7:00 | Outline of a second cat at the door | next goal |
No text box blocks play. Each hint is one line, shown once, near the thing it explains.

## 20. Progressive disclosure
Nothing below is visible before its condition, except one silhouette of the next system. The condition is the rule. The day is worked out from the measured length of the stretches (section 21) for the active player, not measured for each system.
| id | condition | day, about | appears |
|---|---|---|---|
| sy_shelves | X:0 | 1 | Shelves and Stock |
| sy_topple | T:1 | 1 | Topple, Sweep and Habits |
| sy_houses | H:1 | 1 | Houses, traits, Keys and the Street |
| sy_packing | H:2 | 1 | Packing (3.8) |
| sy_dares | H:3 | 1 | Dares |
| sy_stars | H:5 | 1 | House stars, star sheet and mastery |
| sy_replays | H:5 | 1 | Rematch and Stroll (8.5) |
| sy_souvenirs | H:7 | 1 | Souvenirs; majors mastered earlier pay theirs now |
| sy_litter | L:2 | 1 | New Litter and Instincts |
| sy_address | L:2 | 1 | Old Address (8.5) |
| sy_corner | L:3 | 1 | Corner Houses (two majors, 10 shelves) |
| sy_sill | L:3 | 1 | Windowsill: cat levels and quirks |
| sy_calls | L:4 | 1 | Quick Calls and Treats |
| sy_town | V:1 | 1 | Town Meeting: map, bylaws, second household, jobs |
| sy_upstairs | V:1 | 1 | Upstairs: houses with two floors (3.9) |
| sy_towers | V:2 | 2 | Towers (overnight houses) |
| sy_levels | W:1 | 2 | Landmark levels |
| sy_house3 | V:4 | 3 | Third household |
| sy_table | V:6 | 4 | Drafting Table: your own houses from trait cards |
| sy_world | G:1 | 6 | Grand Tour: countries, customs, luggage |
| sy_luggage | C:44 | 6 | Worn luggage: postcard pages (8.3) |
| sy_stampuse | K:1 | 6 | Stamps |
| sy_ticket | K:4 | 8 | Combined Tickets: two customs in one trip |
| sy_eclipse | E:1 | 10 | Eclipse: laws, sky shelves, Moonlight |
| sy_lamps | E:1 | 10 | Lamplighting: side households relight landmarks and stamps |
| sy_log | E:1 | 10 | Night Log: every major under every law |
| sy_stars2 | M:4 | 10 | Moonlight stars |
| sy_exams | EX:1 | 10 | Exams: self-made houses for Moonlight |
| sy_lawcards | E:3 | 11 | Law Cards (13) |
| sy_moon | P:0 | 12 | New Moon: phases and farewells |
| sy_finale | P:8 | 14 | The Last Push |
Shelves, Habits, majors, minors, cats, Dares and calls show their own condition in their tables. At most two systems open with the same trigger, except at a new layer.
Condition letters: `T` Topples in house 1, `X` minutes in house 1, `H` front houses and lots finished (by any household; no Dares, calls or replays), `D` Dares cleared, `L` litter number, `V` districts started, `B` districts finished, `C` Commissions finished, `W` Towers, `G` countries started, `K` stamps, `ST:a.3` stop 3 of the country in row a of section 11, `E` Eclipses started, `EX` exams possible (after the sixth lot of the first Eclipse), `M` Moonlight earned, `P` phases finished (0 = New Moon started), `Q` Quick Calls answered, `S` cat levels.

## 21. Day by day (active player)
**Measured** (seven games, see the top of this file): Street 17.2 h, Town 111.6, Tour 97.7, Eclipses 56.5, New Moon 36.1, finale 1.3; the optimizer 14.3 / 100.1 / 83.5 / 44.1 / 31.4 / 1.1. 17 to 21 decisions an hour. Gaps, decisions and peaks: E-10 to E-12. **Worked out from these**, not measured: which day a run falls on (about 11 h a district, 12 h a country, 14 h an Eclipse, 4.5 h a phase).
| Day | Stage | New systems | Overnight |
|---|---|---|---|
| 1 | House 1, streets 1-6, district 1 opens | Shelves; Topple, Sweep, Habits; Houses, Keys; Packing; Dares; Stars, Replays; Souvenirs; New Litter, Old Address; Corner Houses; Windowsill; Quick Calls; Town Meeting; Upstairs | front house stocks and Topples alone; 3 houses queued |
| 2 | districts 1-3 | Towers; Landmark levels | first Tower; 4 houses queued |
| 3 | districts 3-5 | Third household | Tower; two side households share the jobs |
| 4 | districts 5-8 | Drafting Table | Tower |
| 5 | districts 8-10 | - | Tower; first country chosen in advance |
| 6 | district 10, countries 1-2 | Grand Tour; Worn luggage; Stamps | Tower; packed stops queued |
| 7 | countries 2-4 | - | Tower; postcards by side households |
| 8 | countries 4-6 | Combined Tickets | full queue under the custom; Tower |
| 9 | countries 6-8 | - | full queue; Tower |
| 10 | country 8, Eclipse 1 | Eclipse; Lamplighting; Night Log; Moonlight stars; Exams | law houses queued; lamps by side households |
| 11 | Eclipses 1-3 | Law Cards | exam queue for the hands-off bonus; lamps |
| 12 | Eclipses 3-4, phase 1 | New Moon | last exams; ropes |
| 13 | phases 2-7 | - | a phase house; ropes with the contract of the next phase |
| 14 | phases 7-8, finale | The Last Push | none: the finale is played by hand |
**What each stretch is made of.** Street: new systems. Town: a bylaw and a landmark per district, unlocks in the middle of the runs. Tour: a new rule per country (Tide, Echo, Step by step are met nowhere else), one luggage choice and one local Habit each. Eclipses: exams that must run without hands, law pairs, the order of the stars. New Moon: one tool given up per phase, 4 ropes each as training (32 in all).
**Thin parts to watch**: days 5, 7, 9 and 13 have no new system. If a stretch misses the limits of E-11, add lots, Moonlight or content there; never raise Pace (E-15).

## 22. Event list by trigger
Everything that appears by itself, in the order of play (rows with `H` stand where the houses of streets, districts and countries add up to that number). Gaps between unlocks: E-11.
| trigger | events |
|---|---|
| `X:0` | **Shelves and Stock** `sy_shelves`; Coffee Table `sh_1`; Side Table `sh_2`; Push `ba_push`; Stock `ba_stock`; Shove `ba_shove`; Posts `ba_post`; Pudding `cat_pudding`; a coffee table, one cat, the Moon in the window `sc_1` |
| `X:2` | Every Shelf Counts `ba_product` |
| `X:4` | Why This Number `ba_panel` |
| `X:5` | Topple Card `ba_topplecard` |
| `T:1` | **Topple, Sweep and Habits** `sy_topple`; Bookcase `sh_3`; Buy Max `ba_max`; Zoomies `ba_zoom`; Sweep `ba_sweep`; Topple `ba_topple`; Nap `ba_nap`; The Van `ba_van`; High Paws `hb_sh3`; Muscle Memory `hb_sh1`; Follow-Through `hb_sh5`; Floor Work `hb_sh7`; Light Touch `hb_sh8`; One Big Pile `hb_sh9`; Bulk Order `hb_mx12`; Fine Rubble `hb_sw3`; Chain Reaction `hb_sw4`; Bottom Drawer `hb_sw5`; Bigger Basket `hb_na3`; Fresh Start `hb_na5`; the living room `sc_2` |
| `T:2` | Kitchen Counter `sh_4`; Stare `ba_stare`; Professor `cat_professor`; Unblinking `hb_st2`; Long Stare `hb_st1` |
| `T:3` | Mantelpiece `sh_5`; Knead `ba_knead`; The Lean `ba_lean`; Already Warm `hb_kn3`; Quick Paws `hb_kn4`; a whole wall of furniture `sc_3` |
| `T:4` | Wardrobe Top `sh_6`; Dumpling `cat_dumpling` |
| `T:5` | Attic Beam `sh_7`; the attic, roof beams `sc_4` |
| `H:1` | **Houses, traits, Keys and the Street** `sy_houses`; Chimney Ledge `sh_8`; Biscuit `cat_biscuit`; Heatwave `tr_heatwave`; Wobbly Tower `tr_topheavy`; Library Below `tr_library`; the house from outside, one lit window `sc_5` |
| `H:2` | **Packing** `sy_packing`; Team Lift `hb_sh4`; Glass House `tr_glass`; Musical Shelves `tr_restless` |
| `H:3` | **Dares** `sy_dares`; Ask the Professor `ba_advice`; Splash `hb_sw1`; Closed Doors `tr_doors`; Dare: Butterfingers `da_butter` |
| `H:4` | Noodle `cat_noodle`; Power Nap `hb_na1`; Wet Paint `tr_clingy`; a street, four lit houses `sc_6`; Dare: Tidy Cat `da_tidy` |
| `H:5` | **House stars, star sheet and mastery** `sy_stars`; **Rematch and Stroll** `sy_replays`; Deep Pile `hb_kn2`; Studio Flat `tr_studio`; Dare: Paws Off `da_paws` |
| `H:6` | Price Check `hb_st4`; Vacuum Day `tr_vacuum`; Small Basket `mi_basket`; Dare: One Trick `da_trick` |
| `H:7` | **Souvenirs** `sy_souvenirs`; High Dive `hb_sw6`; Stage Fright, Reversed `tr_watched` |
| `H:8` | Show-off `hb_sh6`; Dusty `mi_dusty`; Dare: Old Dog `da_plain` |
| `H:9` | Duchess `cat_duchess` |
| `L:2` | **New Litter and Instincts** `sy_litter`; **Old Address** `sy_address`; the street at dusk, kittens on the fence `sc_7`; Dare: Home Alone `da_alone` |
| `H:10` | Night Shift `tr_night` |
| `H:11` | High Ceilings `mi_ceiling` |
| `H:13` | Thick Carpet `tr_carpet`; Warm Radiators `mi_radiator` |
| `H:15` | Domino `hb_sw2` |
| `L:3` | **Corner Houses** `sy_corner`; **Windowsill** `sy_sill`; Tank `cat_tank`; Dare: Slow Paws `da_slow` |
| `H:21` | Stubborn `hb_kn1` |
| `L:4` | **Quick Calls and Treats** `sy_calls`; Socks `cat_socks`; rooftops, washing lines, chimney smoke `sc_8`; Dare: Early Night `da_early` |
| `L:5` | Dare: Double Trouble `da_twice` |
| `H:28` | Judgement `hb_st5` |
| `L:6` | Moonpie `cat_moonpie`; Dare: Vertigo `da_tall` |
| `V:1` | **Town Meeting** `sy_town`; **Upstairs** `sy_upstairs`; Olive `cat_olive`; Full House `hb_mx1`; the town map, unlit `sc_9` |
| `V:2` | **Towers** `sy_towers`; On a Roll `hb_mx2` |
| `V:3` | Captain `cat_captain` |
| `H:57` | Dare: Eyes Shut `da_blind` |
| `W:1` | **Landmark levels** `sy_levels` |
| `V:4` | **Third household** `sy_house3`; Full Cast `hb_mx3` |
| `H:68` | Polished Floors `mi_slick` |
| `H:71` | Weight Behind It `hb_sh2` |
| `B:4` | the first streets of a town, lamps, a clock tower `sc_10` |
| `H:78` | Dare: Fidget `da_swap` |
| `V:6` | **Drafting Table** `sy_table` |
| `H:83` | Mirrors `mi_mirror` |
| `H:90` | Mittens `cat_mittens` |
| `H:94` | Purr Engine `hb_kn5` |
| `H:98` | Drowsy `mi_drowsy` |
| `H:105` | Dream Pushing `hb_na2` |
| `H:109` | Supervisor `hb_st3` |
| `H:114` | Rival Tom `mi_tom` |
| `H:118` | Air Kneading `hb_kn6` |
| `H:124` | Boo `cat_boo` |
| `G:1` | **Grand Tour** `sy_world`; a night train, the town behind `sc_11` |
| `ST:1.3` | Personal Space `hb_mx4` |
| `C:44` | **Worn luggage** `sy_luggage` |
| `K:1` | **Stamps** `sy_stampuse` |
| `H:136` | Dare: Travel Light `da_border` |
| `ST:2.3` | Clearance `hb_mx5` |
| `ST:3.3` | Morning Rush `hb_mx7` |
| `K:3` | a coast from the air, a passport on the seat `sc_12` |
| `ST:4.3` | Old Dust `hb_mx6` |
| `H:162` | One Eye Open `hb_na6` |
| `K:4` | **Combined Tickets** `sy_ticket` |
| `ST:5.3` | Tall Pile `hb_mx8` |
| `H:171` | Mystery Box `qc_lucky` |
| `ST:6.3` | Side Door `hb_mx9` |
| `H:179` | Up Already `qc_dawn` |
| `ST:7.3` | Restless Paws `hb_mx10` |
| `H:188` | Copy the Neighbour `qc_mirror` |
| `ST:8.3` | Lean On Me `hb_mx11` |
| `H:198` | Cuddle Puddle `hb_na4` |
| `E:1` | **Eclipse** `sy_eclipse`; **Lamplighting** `sy_lamps`; **Night Log** `sy_log`; Low Cloud `sh_9`; one window lit `sc_13` |
| `M:4` | **Moonlight stars** `sy_stars2` |
| `EX:1` | **Exams** `sy_exams` |
| `E:2` | Weather Balloon `sh_10` |
| `M:38` | Dare: Night School `da_law` |
| `E:3` | **Law Cards** `sy_lawcards`; Old Satellite `sh_11`; a satellite, a very small town far below `sc_14` |
| `M:80` | Ditto `cat_ditto`; darkness; the Moon behind the Earth |
| `M:83` | Dare: Sunday `da_sunday` |
| `E:4` | The Moon's Shelf `sh_12` |
| `M:117` | Dare: Measure Twice `da_count` |
| `P:0` | **New Moon** `sy_moon` |
| `P:1` | the Moon, close, with a rim like a saucer `sc_15` |
| `P:8` | **The Last Push** `sy_finale`; the coffee table again; the Moon on it `sc_16` |
| `Q:1` | The Last Vase `qc_vase` |
| `Q:3` | Three Wishes `qc_three` |
| `Q:5` | Exactly Six `qc_exact` |
| `Q:8` | One Cat Job `qc_lonely` |
| `Q:11` | Shh `qc_noisy` |
| `Q:15` | Wrong Order `qc_swap` |
| `Q:20` | Before Lunch `qc_short` |

Events the player causes, spread over the game:
| What | How many | When |
|---|---|---|
| Keys nodes | 30 | litters 1-5, bought freely |
| Automations, by Dare | 14 | one per Dare, the last two Dares pay Treats |
| Souvenirs and Trait Cards, by mastery | 12 | from `H:7` |
| Instincts, first time offered | 12 | one per run from `L:2`: litters 2-6, districts, then countries |
| Stars of the star sheet | 144 | from `H:5` |
| Bylaws | 7 to 8 | one per district |
| Landmarks built | 10 | one per district |
| Landmark levels | 20, then a record every 4th Tower | one per Tower from district 2 |
| Quirk choices | 28 | cat levels 3 and 5 |
| Customs, capitals, stamps | 8 each | one per country |
| Luggage choices | 8 | one per full postcard page |
| Laws, Boons | 4 each | one per Eclipse |
| Lamps | 18 | five per Eclipse, three in the fourth |
| Night Log cells | 39 | Eclipses, then Endless |
| Moonlight stars | 19 | from `M:4`; three from the fourth Eclipse on |
| Phases, farewells | 8 each | New Moon |
| Ropes | 32 | New Moon |
| The Moon falls | 1 | the end |

The 104 album lines and the 16 scenes are decoration: they are shown, but never counted as cadence (E-11).

## 23. Growth as a place
The scene is always one zoom step back from the running house. Finished houses stay lit. The Moon grows a little at every layer.
| id | from | scene |
|---|---|---|
| sc_1 | X:0 | a coffee table, one cat, the Moon in the window |
| sc_2 | T:1 | the living room |
| sc_3 | T:3 | a whole wall of furniture |
| sc_4 | T:5 | the attic, roof beams |
| sc_5 | H:1 | the house from outside, one lit window |
| sc_6 | H:4 | a street, four lit houses |
| sc_7 | L:2 | the street at dusk, kittens on the fence |
| sc_8 | L:4 | rooftops, washing lines, chimney smoke |
| sc_9 | V:1 | the town map, unlit |
| sc_10 | B:4 | the first streets of a town, lamps, a clock tower |
| sc_11 | G:1 | a night train, the town behind |
| sc_12 | K:3 | a coast from the air, a passport on the seat |
| sc_13 | E:1 | darkness; the Moon behind the Earth; one window lit |
| sc_14 | E:3 | a satellite, a very small town far below |
| sc_15 | P:1 | the Moon, close, with a rim like a saucer |
| sc_16 | P:8 | the coffee table again; the Moon on it |
Rubble stays drawn on its shelf until the Topple. A height gauge maps log10 of the best peak to real heights (saucer 0.4 m ... Moon 384,000 km).

## 24. Achievements
72 achievements, each +10% push (additive), shown in the Reputation bar (8.6). None can be missed for good. Hidden ones show "?" until 50% done.
| id | name | condition | id | name | condition |
|---|---|---|---|---|---|
| ac_1 | First, a saucer | push 1 item | ac_2 | Gravity works | first Topple |
| ac_3 | Again | 3 Topples | ac_4 | House trained | finish house 1 |
| ac_5 | House trained, quickly | finish house 1 in under 40 min (a Rematch counts) | ac_6 | Clean sweep | 25 Sweeps |
| ac_7 | Spring cleaning | 250 Sweeps | ac_8 | Minimalist | 2,500 Sweeps |
| ac_9 | Nothing on the shelf | sweep every sweepable shelf in one loop | ac_10 | Patient paws | a loop without a Sweep in a house of 7+ shelves |
| ac_11 | A hundred at once | own 100 items on one shelf | ac_12 | Clutter | own 300 items at once |
| ac_13 | Warehouse | own 600 items at once | ac_14 | Biscuits | a Knead at step 20 |
| ac_15 | Bakery hours | three Kneads at the cap together | ac_16 | Stare down | a Shove cat between two Stares |
| ac_17 | Everybody asleep | all posts on Nap for 1 min | ac_18 | Eye contact | all posts on Stare for 1 min |
| ac_19 | Heavy paw | a Shove effect of x1,000 | ac_20 | Full basket | Zoomies at bank for 5 min |
| ac_21 | Neighbours | fill 3 lots | ac_22 | Full street | fill 9 lots |
| ac_23 | Variety | 6 different majors on one street | ac_24 | One of each | finish a house with every major |
| ac_25 | Three stars | first 3-star house | ac_26 | Constellation | 25 stars on the star sheet |
| ac_27 | Milky Way | 60 stars on the star sheet | ac_28 | Perfect street | all lots of one street with 3 stars (Rematches count) |
| ac_29 | Dare taker | first Dare | ac_30 | Dare devil | 10 Dares |
| ac_31 | No dare left | 16 Dares | ac_32 | Keyring | 20 Keys spent at once |
| ac_33 | Locksmith | a whole exclusive branch | ac_34 | Undecided | respec 5 times |
| ac_35 | New Litter | first New Litter | ac_36 | Nine siblings | own 9 cats |
| ac_37 | Full house | own 14 cats | ac_38 | Instinctive | use 6 different Instincts |
| ac_39 | Every instinct | use all 12 | ac_40 | Bird watcher | first cat level |
| ac_41 | Ornithologist | 30 cat levels | ac_42 | Knows every bird | 70 cat levels |
| ac_43 | Quirky | 10 quirks | ac_44 | Good neighbour | 5 Quick Calls |
| ac_45 | On speed dial | 50 Quick Calls | ac_46 | Town Meeting | found the first district |
| ac_47 | Urban planner | two landmarks touching their favourites on the map | ac_48 | City that sleeps | all 10 districts |
| ac_49 | Night porter | first Tower | ac_50 | Skyline | 20 Towers |
| ac_51 | Landmark | a landmark at level 3 | ac_52 | Old friends | 24 favours |
| ac_53 | Drafted | finish a self-designed house | ac_54 | Passport | first stamp |
| ac_55 | Well travelled | 8 stamps | ac_56 | Two birds | a Combined Ticket |
| ac_57 | Album | 24 postcards | ac_58 | Light packer | finish a country with 2 empty posts |
| ac_59 | Lights out | first Eclipse | ac_60 | Loophole | finish a house under each law |
| ac_61 | Lawless | 4 Boons | ac_62 | Examiner | a 3-card exam |
| ac_63 | Head examiner | a 4-card exam with 3 stars | ac_64 | Lamplighter | relight all 8 landmarks |
| ac_65 | Astronomer | buy every star | ac_66 | Pen pal | 16 letters |
| ac_67 | Half Moon | 4 phases | ac_68 | Bare paws | finish a phase with 6 tools away |
| ac_69 | The Last Push | push the Moon | ac_70 | Put it back | start again after the Moon |
| ac_71 | Overnight success | a Tower finished while you were away | ac_72 | Did nothing, as planned | 6 Rematches in a row finished by Autopilot |

## 25. Album
104 items, +0.4% push each (additive), one line of text each, one source each. The four postcards of a country are one page; a full page gives a Worn luggage choice (8.3).
**Favours** (Town commissions, in order): 1. Mrs Pell wants her chimney looked at. It was looked at. 2. The baker had too many plates. 3. A piano, second floor, unloved. 4. The postman dropped nothing today. Help him. 5. Number 12 collects bells. Collected. 6. A chess game nobody was winning. 7. The twins built a tower of blocks. Rivals. 8. The florist asked for less vase. 9. A model ship reached the floor. 10. The tailor lost a button. Found forty. 11. The clockmaker would like it to be later. 12. Somebody alphabetised the spices. 13. A trophy for second place. 14. The librarian looked away on purpose. 15. A very expensive egg. 16. The mayor has a snow globe. Had. 17. Jam, eleven jars, one shelf. 18. The dentist keeps teeth. Kept. 19. A ladder that needed company. 20. The optician sees it coming. 21. Wedding china, twice. 22. The night guard was asleep. Respect. 23. A cactus. Lesson learned. 24. Forty-one spoons, one evening. 25. The aquarium was already empty. Officially. 26. A typewriter, letter by letter. 27. The butcher left a stool out. An invitation. 28. A birthday cake, two floors. 29. The architect wants to see it from below. 30. One perfect pyramid of oranges. 31. The school bell, for silence. 32. The town map itself. Folded, then flat. 33. The new district has new shelves. Rude not to. 34. A choir of glasses. One low note. 35. The plumber keeps spare taps. Kept. 36. Somebody ironed everything. We sat on it. 37. A globe. Practice. 38. The cinema had one tall screen. 39. The tram driver waved us through the shop. 40. Last house in town. They left the door open.
**Postcards** (country commissions, 4 per country): 1. Snow is a tablecloth. Pulled it. 2. Icicles: nature's shelf edge. 3. The sled went first. 4. The ferry has railings. For now. 5. Gulls are loud Rival Toms. 6. Pushed a buoy. It came back. Unsettling. 7. They weighed us at the gate. Insulting. 8. One bag each. We are the bag. 9. Duty free means free to push. 10. Said meow. It agreed. 11. The valley returned my vase in pieces. 12. Quiet here if you stop. We did not. 13. Round and round and off. 14. The horse did not blink. Hired. 15. Dizzy is just Zoomies sideways. 16. Nothing here is tall. We persevere. 17. You can see the edge from here. Lovely. 18. Six shelves. Enough for anyone. 19. Walked. Sat. Walked. Pushed a milestone. 20. The road provides. The road had crockery. 21. Blisters: none. Beans: many. 22. This cup is 900 years old. Was. 23. Two museums in one house. Two exits. 24. The guide said please. We said no. 25. Snowman: standing item. Swept. 26. The ferry cat outranks everyone. 27. They stamped my paw. I stamped the desk. 28. Shouted at the cliff. It started it. 29. Rode backwards. Saw where I had been. Fine. 30. The horizon is one long shelf. 31. Kilometre 40. Still no edge. 32. A fountain older than furniture.
**Letters** (ropes, in order): 1. Rope one. The Moon has not noticed. 2. It noticed. 3. It is heavier on Thursdays. 4. The rope smells of tuna. Morale is high. 5. From here the town is a saucer. 6. Someone waved. We pushed the wave. 7. The Moon hums. Dumpling hums back. 8. Half the rope is Noodle. 9. We have found the edge. It is round. 10. The Professor says it is mostly cheese. Peer review pending. 11. Tank leaned. It moved. 12. Put it back? No. 13. The tide came in to watch. 14. The human is holding a ladder. Nobody asked. 15. Boo pulled too. Officially, nobody did. 16. The knot is a cat. 17. Duchess supervises the rope. 18. Three ropes hum the same note. 19. We are on the news. Asleep, but on. 20. The Moon left a ring on the sky. Coaster next time. 21. It smells of old fireworks up here. 22. Mittens tied a bow. It holds. 23. A comet went past. We let it. Busy. 24. Clouds are not load-bearing. Noted. 25. The far side is where the lost socks are. 26. We counted the ropes. Then we slept on the count. 27. An owl asked for a permit. We showed it the Moon. 28. Down there, every light is on for us. Or for breakfast. 29. It leaned back. Rude. 30. One more rope. Then no more ropes. 31. The rope is shorter. The Moon is not smaller. 32. Paws only from here.

## 26. Tone and text rules
Dry, short, on the cat's side. A line is at most 12 words. No sad cats, no puns on "purr" as a multiplier name, no exclamation marks except from humans. All strings live in one file keyed by the ids above.

## 27. Screens
Phone first: shelves as a vertical list, cat chips on the shelf, one big action row (Sweep, Topple). Tabs appear with their system: House, Street, Keys, Cats, Town, Tour, Sky. Households are a swipe strip. Every multiplier can be tapped for its breakdown. The panel "Why this number" always shows four groups, **House** (push, Topples, shelves, rubble, Lean), **Cats**, **Habits**, **You** (kit and Reputation), with at most three lines each; the rest opens with a tap. Boxes, flooded shelves and the next shelf of an order are marked on the shelf itself. Colours are never the only signal.

## 28. Notes for the bot
Every choice has a default a bot can take: first legal card, saved plan, ranked lists; a Habit swap defaults to "keep all", Worn luggage to the heaviest worn Souvenir, plots to the first legal one. All rules above are functions of the state; no reaction time is needed anywhere.

## 29. Resolved
Contradictions found while applying the review, each closed with the simplest rule. The rules stand in the sections named.
1. **Moonlight and star prices**: four Eclipses pay at least 136, the stars cost 95. A player who bought Moon dust first could not afford the Ladder. Dust is sold last, and the fourth Eclipse stays open until the Ladder is bought (13).
2. **Restless Paws** 0.015 or 0.012: 0.012, because the cap of 1.35 must hold at 3 posts too (6, E-14.11).
3. **"Packing"** meant the boxes and the tour bags. Packing = boxes (3.8); the tour has Luggage (11).
4. **Floors of a replay**: ground floor only, so a Rematch stays short (8.5).
5. **Tall Order + Corner House** has 12 shelves in Town, one more than was drawn: Flagpole (7.6).
6. **Quiet Plots, at most 3**, could leave no legal neighbour: the eight bylaw plots are always connected (10).
7. **Side households may take lots** in Town only. On tour the kit is packed for the front household, so stops stay there (11).
8. **Duplex Corner House**: both majors at once, like every Corner House (10).
9. **Shared Cupboard** and the stairs: no draft there either (10).
10. **Posts of Dares**: the counts the rows of E-5 were measured with, fixed per Dare (8.4).
11. **Leaning Moon and Last Quarter**: "no Keys" dropped; "10 Topples" became the same loop rule as Flatminster, on both floors (14).
12. **Tool "Keys (both branches)"**: every node except the three permanent ones (14).
13. **First lot of a run** was called "the last house again". That is Old Address now; lot 1 is a new house at the same address with hardness 2.2 (E-6).
14. **Stars before souvenirs**: majors mastered between `H:5` and `H:7` pay their Souvenir at `H:7`; mastery by three finishes counts from `H:1` (7.7, 20).
15. **Old Address before Treats exist**: the Treat is kept until litter 4 (8.5).
16. **Minors start at `H:6`**, but the generator wanted one from address 4: none while none is unlocked (7.4).
17. **Autopilot, "5 addresses below your best"**: dropped, because a Rematch is weighed again anyway (13.1).
18. **Background tab at full rate vs. sleeping computer**: ticks go on = online; more than 10 min of silence = away (18).
