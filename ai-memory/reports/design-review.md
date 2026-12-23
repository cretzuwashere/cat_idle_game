# Design review: Push the Moon (hostile but constructive)
Date: 2026-12-23. Reviewer: independent critic, did not write the design. Reviewed: GDD.md, ECONOMY.md (E-n), 00-direction, 01-ten-days, principles, research/engagement, research/twisty-infinity, `proto/`.

**How to read the evidence.** "Measured" = I ran a scratch copy of the prototype (`proto/` itself is untouched). "Ladder" = the authors' projection model, re-run. "Reasoned" = from the text only. House samples are small (6 per cell), so single-trait figures are directional. No full playthrough exists.

## 0. Verdict
The core (Sweep, postures, traits that flip the plan) is good and original. The outer 13 days are not yet what the user asked for:
1. The length is made mostly by slowing the clock, not by content (F1).
2. Four rule holes give free infinite growth or hang the engine (F2, F3), and one lets the player skip three Eclipses (F4).
3. All eight Tour customs are rules the player has already met elsewhere (F5).
4. The player is never shown being stronger (F6).

All four can be fixed inside the present engine structure.

### Prestige layers
| Layer | Distinct? | Why |
|---|---|---|
| 1 Topple | **Yes** | which shelf, when, who sits where |
| 2 Move House | **Yes** | the trait flips the plan. Best layer of the game |
| 3 New Litter | **Mostly** | an Instinct edits the engine, but two of twelve do nothing, and the reset takes about 25 Keys and returns 4 (F9) |
| 4 Town Meeting | **Half** | parallel households are new. The run itself is "a street with one rule + 4 commissions". Not a reskinned Litter, but the map is thin |
| 5 Grand Tour | **No, as written** | same template, and no new rule in 100 h (F5). Packing is the only new verb |
| 6 Eclipse | **Half** | law = custom, Boon = Stamp, 4 commissions again: a reskinned Tour. Exams are the real idea, but they are dominated (F7) |
| 7 New Moon | **Yes** | giving tools away is a new decision |
| Finale | **Yes** | but about 60% of it is waiting for the Van (F1) |

Layers 4-6 share one template (6 houses, one global rule, 4 commissions) for 20 runs and about 260 of 337 h.

## 1. Blockers
### F1. Three quarters of the game is clock slowdown
**Evidence.** E-4: a house at Pace 4 "plays exactly like the same house at Pace 1, four times slower". E-15 knob 1: Pace "scales its hours exactly, nothing else". 01-ten-days (binding): "must be content, not stretched numbers".

Measured with the ladder, seed 1, front houses only:
| Era | Loops | Hours, optimizer / active | Median loop, min | Van share of the loop |
|---|---|---|---|---|
| Litter | 187 | 18 / 22 | 5.8 / 6.7 | 41% / 33% |
| Town | 214 | 52 / 64 | 14.7 / 16.8 | 66% / 53% |
| Tour | 256 | 89 / 105 | 18.1 / 22.0 | 63% / 53% |
| Eclipse | 181-191 | 69 / 105 | 21.7 / 31.5 | 77% / 53% |
| New Moon | 60 | 28 / 32 | 22.9 / 28.3 | 67% / 60% |
| **All** | ~900 | **255 / 328** | | **66% / 53%** |

At Pace 1 the same play lasts **60 h (optimizer) / 76 h (active)**. More than half of every later loop is the player looking at a delivery timer after the first top item is bought. The better you play, the larger that share. In Twisty Infinity loops stay near 6 min and old runs shrink to seconds; here they grow from 6 to 30 min and never shrink.

**Fix 1a, "Upstairs" (hours unchanged, Pace halved, loops doubled).** Replacement rule: *"From the first district, every front house and Commission has two floors. After the loop with the last shelf the cats go up: open shelves return to the starting number, Habits stay. With 8 Habits a draft offers a swap. The house ends after the second floor."*
- New Pace: Districts 1.4, 1.6, 1.8, 2, 2, 2.2, 2.3, 2.5; Countries 2.5, 2.5, 2.6, 2.6, then 2.7; Eclipses 2.95, 2.95, 2.9, 2.9; Phases 3.15. Towers stay at 16: they are the overnight track.
- Engine: `floors: 2` in the place table; at the end of floor 1 set `k = start`, `tp = start - 2`. The rows of E-5 are reused; floor 2 continues the -0.068 correction per extra Habit.
- Studio Flat and The Plateau: the extra-item counter restarts upstairs.
- Result by construction: same hours, median active loop 8-16 min instead of 17-32, twice as many Topples and drafts, and one absolute Van wait is halved.

**Fix 1b, "Packing" (the Van wait becomes a phase of play).** *"Once the first top item has arrived, every Sweep also packs a box: the next loop starts with that shelf's rubble^0.5."* And: the Habit draft of the next Topple opens at the same moment, so it is chosen during the wait.
- Hook: like Keepsake, only for Sweeps with `n[top] > 0`; not across houses.
- Measured over whole houses: x1.05-1.08 for active, x0.99-1.19 for the optimizer with a naive packing rule. ^0.3 is too weak (0.93-1.07).
- Recalibrate the Topple bonus with Packing on, otherwise the optimizer drops below 240 h.

**Fix 1c.** Finale: V = 60 s instead of the inherited 180 s (now up to 36 of its 60 minutes are the Van).

### F2. Purchases that charge Zoomies pay for their own Sweep
**Evidence.** GDD `in_busy`, `key_d2`, `sv_vacuum`, `hb_mx10`. A Sweep resets the shelf's price, so rebuying is nearly free, and the rebuy refunds the Sweep. Measured: with Busy Paws alone, rebuying shelf 1 yields at least 1 Zoomies (84-89 items) after 200 s (5 posts, 8 shelves), 80 s (10 shelves), 44 s (12 shelves). `key_d2` + `sv_vacuum` alone do it from 348 / 148 / 92 s.
- With a full kit I made 400 Sweeps and 100,000 purchases in **zero game time**. Under Thick Carpet (rubble stacks) income became `Infinity`.
- With Momentum, Unstoppable and On a Roll each such Sweep adds +48% push, without limit. An automation loop at one time step can hang the engine.

**Fix.** *"Only an item that raises the shelf's highest count of this loop charges Zoomies."* (`highest[i]` already exists.) New numbers, measured with that rule: `in_busy` 0.012 -> **0.02** (x1.14-1.48, was 1.22-1.55); `hb_mx10` 0.006 -> **0.015** (x1.12-1.41; use 0.012 if the 1.35 cap must hold for 3 posts). `key_d2` and `sv_vacuum` 0.004 -> 0.006 (not measured).

### F3. Free and repeated Sweeps are unbounded
**Evidence.** Night Shift: "Sweeps free" by day, buying allowed. Measured: 2,000 Sweeps of a one-item shelf at one instant. With Hooligan push rises x10^2.3 and keeps growing with each Sweep; with **Night Shift + Thick Carpet**, a pair that 7.5 does not forbid, x10^20.9.

**Fix.** (a) *"A Sweep counts for 'per Sweep' effects, stars and achievements only if it raises that shelf's rubble."* (b) Add Night Shift + Thick Carpet to 7.5. (c) Night Shift: *"each shelf can be swept once per day"*. (d) Hard guard: at most 200 automated actions per event time, then continue at the next event.

### F4. The Ladder can be bought in Eclipse 1
**Evidence.** Section 13 sells `ml_ladder` for 5 Moonlight, section 14 says "Trigger: The Ladder", section 13 also says "After the fourth: New Moon". Nothing gates the purchase. A player with 5 Moonlight skips three Eclipses (about 50-70 h) and reaches a 12-shelf phase without shelves 10-12.

**Fix.** *"The Ladder is sold only after the fourth Eclipse has ended."* The New Moon trigger is: fourth Eclipse ended **and** Ladder bought.

### F5. The Tour contains no new rule
**Evidence.** Every custom repeats something older:
| Custom | Already met as |
|---|---|
| Winterland | Dare Early Night ("never charge; 3 per loop"), identical |
| Hand Luggage | Dare Travel Light, identical |
| Merry-go-round | Dare Fidget, identical |
| The Plateau | trait Studio Flat with 6 shelves |
| Pilgrim Road | bylaw Shared Cupboard (one Habit per house, kept for the run), identical |
| Old Quarter | bylaw Duplex (two majors), identical |
| Echo Valley | Instinct Keepsake; keep factor 1.0 (E-13) |
| Ferry Coast | keep factor 0.9-1.2 (E-13) |

This is days 4-8, 30% of the game, and the reason days 7-8 feel thin. A Dare that rehearses a custom is fine; the other five are not.

**Fix: replace three customs and one bylaw** (same slots, stamps and local Habits; one engine hook each). Keep factor = time with the ordinary plan and Sweep rule / 300 s, measured at 5, 7, 9 shelves and 6 posts:
| id | New rule | Keep factor |
|---|---|---|
| `cu_ferry` | **Tide.** *"Every 60 s x pace the water changes sides: first the upper, then the lower half of the shelves is flooded. A flooded shelf does not count, cannot be stocked or swept, and its cat does nothing. The top shelf stays dry."* | 1.4 / 2.5 / 1.4 |
| `cu_pilgrim` | **Step by step.** *"Sweeps go in order: shelf 1, then 2, and so on up to the last one below the top, then again from shelf 1."* | 1.2 / 2.5 / 3.0 |
| `cu_echo` | **Echo.** *"15 s x pace after a Sweep the shelf above is swept too, for free, and so on upwards."* | 1.0 / 1.5 / 1.2 (mild, still better than 1.0) |
| `by_duplex` | **Duplex.** *"Every house has two majors, but only one rules at a time; they change at every Topple."* | not measured; uses the calibrated single-trait rows, so the 0.7 guess of E-5 is not needed |

Capitals: Port Saucer = tide every 40 s; Lower Echo = the echo runs down as well; Long Mile = the order runs in steps of two. New Topple-bonus rows are needed; log10 push at 5 / 7 / 9 shelves: Tide 2.0 / 6.1 / 8.2, Step by step -0.7 / -0.1 / 0.9, Echo -1.1 / -1.2 / -1.5. I also tested "the two fullest shelves cannot be swept" and one- and two-shelf ferry windows; the first was too weak (1.0-1.2 at 5 posts).

## 2. Majors
### F6. The player never feels stronger
**Evidence.** Houses are re-weighed (E-0), lot 1 is "the last house again, now easy", but E-6 says time falls only as m^-0.3: four times the push is 1.5 times faster. An old lot replayed at Pace 5.4 with V = 150 cannot finish under about **67 min** (5 loops x 13.5 min), although 8.1 promises "nearly instant". Principle 2 (old peak in half the time) holds inside a loop, not between runs. Permanent rewards are +0.4%, +0.5% and +1% push; one 6-14 h Tower after level 3 is worth about 0.1% time.

**Fix.**
- **Old Address** (part of addition A1): *"Every new run opens with your last house, at Pace 1 and without the Van. It falls in minutes and pays one Treat."* It is an extra lot, so no hours are lost. Ladder: optimizer minimum 247.6 h, median 251.5 h with this, F7 and F8 together (base 246.4 / 251.6).
- **Strength line** on the house-end card: *"Without your kit: 3 h 10. You: 1 h 50."* One look-ahead run of the engine.
- **Show rewards in steps.** Album, achievements and Night Log stay in EXTRA, but the screen shows one bar "Reputation" and announces each full +10%.

### F7. Exams are dominated by ordinary houses
**Evidence.** Section 13: an ordinary house pays 1, +1 if its major is new in this Eclipse = 2 at m 2.2-0.55. A two-card exam pays 2, minus reused cards, at m 0.45 with two majors. Exams are worse until the majors run out, and "used" does not say whether an ordinary house uses the card.

**Fix.** *"Ordinary house: 1, +1 if it fills an empty Night Log cell. Exam with 2 / 3 / 4 cards: 3 / 5 / 8, minus 1 per card already used in an exam of this Eclipse (at least 1). An exam fills one cell per card. +1 if it finishes inside star-2 time without any player action after the start."* Goal per Eclipse 16 -> **20**. Star costs total 64 -> **80** (patch list). Length stays at about 8 houses per Eclipse. The last clause is what makes this layer "programming the automation"; Standing Orders finally have a use.

### F8. Overload on day 1, famine on days 2-8
**Evidence.** Day 1: 174 events, 9 systems, 28 Habits, 12 majors, 30 Keys nodes. At 2.0 h stars, Dares, Professor, a Habit, a trait and a minor arrive together; at 8.4 h New Litter, Corner Houses and Night Shift. A house at hour 9 has about 30 active modifiers (major, 2 minors, layout, 5-6 Habits, ~14 nodes, souvenirs, 5 temperaments, Instinct). Then days 2-3 have gaps up to 6.4 h.

**Fix: move 19 unlocks, cut 5 items, add nothing.** Moves are in the patch list. Measured with the ladder, 9 seeds, active, longest gap between unlocks (median / worst):
| Stretch | Now | Moved |
|---|---|---|
| hours 2-24 | 1.7 / 3.5 | 1.4 / 1.8 |
| days 2-3 | 5.2 / 6.4 | 4.1 / 6.1 |
| day 4 to end | 7.2 / 7.6 | 7.6 / 9.1, worse |
| optimizer minimum hours | 246.4 | 247.2 |

Day 2 rises from 29 to 38 events. The late stretch needs additions A2-A4, not moves.
- **Cut** `lay_swap12/23/13`: they shift the balance by 0.05-0.10 decades (E-5), about 5% time. They only look different, and they complicate every "above/below" rule.
- **Cut** `mi_sour` (0.99 / 1.01) and `mi_narrow` (0.96 / 0.95) (E-8).
- Breakdown panel: always four groups (House, Cats, Habits, You), at most three lines each, the rest behind a tap.

The cuts were not in the moved-ladder run (it moved the layouts to districts 2, 3 and 5).

### F9. The first New Litter feels like a punishment
**Evidence.** Section 9 resets Keys to the ring; E-7: ring = 4 x runs finished. After street 1 the player owns roughly 25-30 Keys and gets **4**. Helpful Human, Reflex and most starting shelves are gone. This breaks "outer layers delete inner chores". The ladder never models this loss: it only adds Keys.

**Fix.** Ring = `min(56, 8 + 6 x runs finished)` = 14, 20, 26, ... full after 8 runs. And: *"Helpful Human, Reflex and Cat Flap, once bought, stay for good."* Re-run the ladder.

### F10. Replays: free mastery and possibly endless Keys
**Evidence.** 8.1 lets any lot be replayed with present push; 7.7 masters a major by three finishes or one 3-star house; E-7 pays Keys for "every front house" and +1% push per Key above the tree without a cap. Nothing says that a replay pays no Keys, Moonlight or mastery.

**Fix = addition A1, Rematch** (section 4). Also cap spare Keys at +40%.

### F11. House choice collapses to "shortest ETA"
**Evidence.** 7.4 shows the estimated time of each card, all pay 2 Keys unless pips reach 4. Measured time ratios differ by a factor of 2 and more: at 6 posts (optimizer, m 0.4) Studio Flat 0.59, Stage Fright 0.60, Musical Shelves 0.62 against Vacuum Day 1.11 and Carpet 1.04; for active Wet Paint 1.79, Vacuum 1.51, Musical 0.67. Pips do not follow this (Studio Flat and Vacuum Day both 2).

**Fix.** *"The slowest of the three offers (by the shown estimate) pays +1 Key."* It balances itself. Recalibrate Musical Shelves, Studio Flat, Stage Fright, Wet Paint and Vacuum Day so that active medians lie within 0.75-1.25.

### F12. Dead rewards
**Evidence.** House Hunter's List (day 1) refills the queue without limit (10.2; the ladder returns 99). So Post Office, the queue bonuses of district 3 and stamp 1, and the star Long Van give nothing. `key_t2` and `key_t3` are replaced by Dares within hours.

**Fix.** Post Office: *"side households push +15% per level"*. Long Van: *"two more runs can be chosen in advance"*. Drop the two queue bonuses. Keys nodes: see F9.

### F13. Attended play is thin
**Evidence.** The human profile: 525 logged choices or finished goals in 74 attended hours, one per 8.5 min, falling to 25-35 a day after day 6. A 45-min visit in the Tour sees about two Topples. Quick Calls are capped at 3 stored.

**Fix.** Upstairs doubles Topples, Packing fills the wait, Rematch gives a 15-20 min hands-on house at any time. Quick Calls: one per 90 min, store 4; Treat 15 -> 12 min, so the total advantage stays near 10%.

### F14. Rules that are missing or contradict each other
| # | Where | Problem | Rule |
|---|---|---|---|
| a | 7.2, 9, 10, 11 | Small Basket + Guest Room or Copycat: bank 0. Copycat or Small Basket in old Echo Valley: bank 1, cost 2. **No Sweep possible, with a locked kit** | "The bank is never smaller than the price of one Sweep." Order: set, add, then this floor |
| b | 9, 11, 6 | Keepsake 0.5 + Old Dust 0.3 + st_echo 0.15 (+ Echo Valley 0.5): sum up to 1.45; above 1 rubble grows forever | exponents add, total at most **0.7**; Packing takes the maximum, does not add |
| c | 7.7, 24, E-6 | Stars are kept per major: 12 x 3 = 36. `ac_27` and the EXTRA cap want 60 | star sheet per major **and era** (A1) |
| d | 7.1 | Heatwave star: "exactly half" is impossible with 3 or 5 posts | "never more Naps than the rule needs (half, rounded up)" |
| e | 7.1 | Studio Flat star "rubble x100": a studio loop affords about 23 items on shelf 1 = x2, x13 even at the exponent cap | "rubble x3 on one shelf" |
| f | 7.7, E-4 | Star 2 at 0.7 while the Van alone is 0.5-0.6 of nominal | par 0.7 (V 100), 0.8 (V 150), 0.9 (V 180) |
| g | 1, 11 | "Every build choice is free to change at the next house" against a kit locked for ~13 h | one free repack at stop 3 |
| h | 10 | Shared Cupboard: "no Topple drafts" says nothing about door drafts (7.6) | door drafts are cancelled too |
| i | 9, 11, 13 | "Zoomies never charge" against Busy Paws and others | no charge from any source; "each loop starts with +n" still works |
| j | 13, 17 | Nothing Breaks: who uses Dash offline? | Auto-Sweep and Reflex Dash at a full bank |
| k | 14 | Fat Crescent has no shelf count | two houses, 3 posts, 5 to 8 shelves each |
| l | 8.4, 9.1 | Dares and Quick Calls have no post count | Dares 4 posts to litter 3, then 5 (Home Alone 1); calls 4 |
| m | 5.2 | Boo, Ditto | Boo: her own effect ignores the major; the shelf does not. Ditto without a cat below: no temperament |
| n | 10 | Uniform Street and its Corner House | second major is drawn |
| o | 14 | Leaning Moon "no Keys" is empty if Keys are already gone | "no Lean, one card, 11 shelves, at most 4 posts" |
| p | 24 | `ac_5` can be missed forever | a Rematch of house 1 counts |
| q | 16 | Trait album says 48 cells, nine are closed | 39 |

## 3. Minors
- **M1. Casual house 1 = 75 min.** Measured, 9 seeds, medians (max): now 74.9 (81.4). Lean at 7 min only: 66.7. End house 1 after **7 shelves, Lean at 7 min: casual 55.5 (61.0)**, active 35.7, optimizer 25.3. Chimney Ledge becomes the new object of house 2.
- **M2. Early Habits.** The audit rule looks only at 5+ posts, but side households have 3 posts for the whole game. Measured at 3 posts / 6 shelves: Air Kneading 1.68, Unblinking 1.54, Supervisor 1.51. Fix: `hb_st2` +0.2 -> **+0.1** (1.28 at 3 and 4 posts); `hb_st3` +50% -> **+20%** (1.23-1.26); `hb_kn2` cap +15 -> **+8** (1.21-1.24); `hb_kn6` is not offered with fewer than 5 posts; `hb_kn1` moves to house 17, when there are 5 posts (1.07).
- **M3. Weak Instincts.** `in_onemind` 0.6 -> **1.0** per cat (1.07-1.43). `in_drop`: +0.5 on shelves 5+, **-0.1** on shelf 1 instead of none (1.03-1.18).
- **M4. Homebody.** `key_c2` x1.4 -> **x1.8**, `key_c3` +0.4 -> **+0.6**: 1.10-1.22 against Wanderer 1.07-1.29.
- **M5. Wobbly Tower** (keep factor mostly near 1). A stricter cap needs 20-40 decades of push. Replace: *"The tower is taken down from the top: Sweeps go in order, highest shelf below the top first, then downwards, then again from the top."* Measured 1.2 / 3.0 / 3.8 (5 posts, 6/7/8 shelves), 3.2 / 2.9 / 1.4 (6 posts, 8/10/12). Exclude with Glass House (as now), Pilgrim Road and Nothing Breaks. New star: "two full rounds in one loop". Hint: "let the low shelves grow while the high ones go first".
- **M6. Quiet Plots** let the player avoid four of eight bylaws. *"At most 2 of the 8 districts may be Quiet Plots."*
- **M7. Town verb.** *"A district is 10 jobs: 6 lots and 4 Commissions. Any household may take any job."* That is the scheduling puzzle the section promises.
- **M8. Eclipse takes toys and sells them back.** *"A relit landmark shines: it always counts as touching its favourite."*
- **M9. Offers can be rerolled** by leaving a house (the last two majors change). Offers of a lot are drawn once and saved.
- **M10. Album text is 88 of 311 events after day 1.** Do not count text lines as cadence. Count only unlocks, choices and finished goals.
- **M11. First-minute stack** (Crack of Dawn x Early Riser x Morning Rush = x600): measured 390 -> 306 s. Harmless, the Van holds.

### Exploits
| Exploit | Status | Fix |
|---|---|---|
| Self-refunding Sweeps | proven | F2 |
| Free Sweeps, stacked rubble | proven | F3 |
| Early Ladder | in the text | F4 |
| Replay for Keys, mastery, stars | in the text | A1 |
| Leaving to reroll offers | in the text | M9 |
| Clock forward, back, forward | reasoned | credit only time later than the latest clock value ever seen |
| Never closing the tab: 100% instead of 50-80%, also while the computer sleeps | in 18 | a silence over 10 min counts as away |
| Treats in the finale or on phases | undefined | not usable there |
| Respec | no exploit found | - |

## 4. Additions (four, small)
| # | Name | Rule | Fills | Hook |
|---|---|---|---|---|
| A1 | **Rematch and Old Address** | *"Any finished lot can be played again. Stroll: present push, no Van, Pace 1, pays nothing. Rematch: weighed again at m 0.55, Pace 1, by hand or automatic; it can win stars and count for mastery, never Keys, Moonlight or lots."* Stars are kept per major and era (Street, Town, Tour, Eclipse): 144 stars, push bonus still capped at 60. Old Address: F6 | attended play, days 7-12 | house config `m`, `pace`, `V` |
| A2 | **Packing** | F1b | every loop | `keepRub` for marked shelves |
| A3 | **Worn luggage** | *"The four postcards of a country make a page. A full page makes one Souvenir of your choice weigh 1 less (each Souvenir once, minimum 1)."* | days 5-8: one choice per country, tied to packing | data: `weight - 1` |
| A4 | **Law cards** | *"From the third Eclipse a law whose Boon you own is a card for exams. It counts as two cards."* Not Nothing Breaks with Always Landing | days 11-12: the player's own law pairs before First Quarter uses one | second law in the modifier list |

Upstairs (F1a) is a number in the place table, not a system. Days 13-14: no addition; make the rope Commissions of a phase use the phase's own contract, so they are training for it.

## 5. Patch list
**GDD**
- 1: layer table, row 6: "as 3; landmarks and stamps go dark until relit". Replace "Every build choice is free to change at the next house at the latest" by "... or, on tour, at stop 3".
- 3.3: The Van: "at least 100 s, later 150 or 180 s, x Pace". Add Packing. Leave house: offers stay the same.
- 3.4: after step 6 add "at most 200 automated actions per event time".
- 3.6: add "Only an item above the shelf's highest count of this loop charges Zoomies" and "The bank is never smaller than the price of one Sweep".
- 3.7, 5.1, 7.6: House 1 ends with 7 shelves; posts 1, 1, 2, 2, 3, 3; Lean at 7 min in house 1. `sh_8` opens at `H:1`.
- 5.2: Boo and Ditto as F14m.
- 6: `hb_st2` +0.1; `hb_st3` +20%; `hb_kn2` cap +8; `hb_kn6` min 5 posts; `hb_mx10` 0.015. Pool from: `hb_sw2` H:14 (stays), `hb_kn1` H:17, `hb_st5` H:20, `hb_na4` H:23, `hb_sh2` H:26, `hb_kn5` H:32, `hb_na2` H:38, `hb_st3` H:42, `hb_kn6` H:48.
- 7.1: `tr_topheavy` as M5; `tr_night` "each shelf once per day"; stars of Heatwave, Studio Flat, Wobbly Tower.
- 7.2: delete `mi_sour`, `mi_narrow`. From: `mi_basket` H:6, `mi_dusty` H:8, `mi_ceiling` H:11, `mi_radiator` H:13, `mi_slick` H:17, `mi_mirror` H:20, `mi_drowsy` H:28, `mi_tom` H:44.
- 7.3: delete the section; 7.4 step 3 too; E-5 layout line too.
- 7.4: step 5 add "+1 for the slowest of the three offers".
- 7.5: add Night Shift + Thick Carpet; Wobbly Tower + Pilgrim Road.
- 7.6: Upstairs row for District, Country, Eclipse, Commission, Phase.
- 7.7: par and star sheet; mastery through frontier houses or Rematches only.
- 8.1: replace the last sentence by A1. 8.2: `key_c2` x1.8, `key_c3` +0.6, `key_d2` 0.006; t2, t3, t11 permanent. 8.3: `sv_vacuum` 0.006; add A3.
- 8.4: post counts.
- 9: Old Address; `in_busy` 0.02; `in_onemind` 1.0; `in_drop` -0.1 on shelf 1; carry exponents total at most 0.7. 9.1: one call per 90 min, store 4, Treat 12 min, not in phases or finale.
- 10: any household, any job; at most 2 Quiet Plots; `by_duplex` as F5; `by_cupboard` cancels door drafts; `by_uniform` corner. 10.1: `lm_post`. 10.2: queue bonuses out.
- 11: `cu_ferry`, `cu_echo`, `cu_pilgrim` as F5; `cp_2`, `cp_4`, `cp_7`; one repack at stop 3.
- 13: Moonlight table and goal 20 (F7); M8; A4; costs `ml_van` 4, `ml_post` 4, `ml_start` 5, `ml_queue` 4, `ml_card4` 5, `ml_album` 4, `ml_treat` 5, `ml_nap` 5, `ml_shove` 5, `ml_offer` 5, `ml_stare` 5, `ml_knead` 5, `ml_quirk` 5, `ml_inst` 7, `ml_tower` 6, `ml_ladder` 6 (sum 80); Ladder only after the fourth Eclipse.
- 14: trigger; `ph_4`, `ph_6`; ropes use the phase's contract.
- 15: V = 60 s. 16: 39 cells. 18: latest clock value; 10 min silence = away.
- 20: `sy_stars` H:5, `sy_souvenirs` H:7, `sy_corner` L:3. 24: `ac_5` by Rematch.

**ECONOMY**
- E-3: finale V 60. E-4: Pace table F1a; star par by V. E-5: new rows (3 customs, Wobbly Tower), recalibrate with Packing, reference rows for 3 posts to 10 shelves (Towers have none).
- E-6: cap spare Keys at +40%; Old Address is not a weighed lot. E-7: ring 8 + 6 x runs.
- E-11: do not count text lines; keep the limits. E-14: add "no action sequence at one instant raises income more than once per shelf"; rule 11 must hold at 3 posts too, over a whole house.
- E-14.12 stays: optimizer at least 240 h on every seed. **The margin is only 6 h.** Re-run after Packing, the key ring and Upstairs. If it fails, first raise the number of Moonlight or lots, never Pace.

## 6. What I could not verify
- Upstairs, the new `by_duplex`, A3, A4, the key ring and the hands-off bonus were not simulated.
- The combined ladder run (moves, Old Address, Moonlight 20) gives a minimum of 247.6 h for the optimizer and 323.1 h for active, but its worst unlock gap after day 4 is 11.2 h in one active seed (h 245, star purchases). With A4 unlocking at Eclipse 3 (about h 236) this should shrink; test it against the 8 h limit.
- Keep factors of the new customs come from the no-Habit reference player at 6 posts.
- Whether any of this is fun. Put Upstairs + Packing + one Tide house in front of the user first: about 20 min of play decides more than another ladder run.
