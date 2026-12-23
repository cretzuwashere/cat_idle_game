# Twisty Infinity: what creates the pull (research note)

Date: 2026-12-23. Game version seen: 0.5.1 (browser build). Author of the game: soodarong.
Purpose: recreate the FEELING in an original cat game. Do not reuse names, texts, puzzle theme or value tables.

How to read this note
- **OBSERVED DIRECTLY** = seen in about 35 minutes of play on a fresh save.
- **FROM SOURCES** = itch page, devlogs, player comments, reviews. Player claims are one person's word.
- **INFERRED** = my reading. **unverified** = not confirmed by play or by the developer.
- Hands-on play covered only the first phase, up to and including the 5th Scramble. I did NOT reach the first Big Crunch.
  Everything from the Big Crunch upward comes from sources.

## 1. The game in one minute

You buy self-solving puzzles. Each solve pays money (Twisty). Higher puzzle tiers do not pay money: each solve
creates more puzzles of the tier below. The field of puzzles grows on screen from one cube on a desk to a galaxy, and a
"diameter" gauge (cm, m, km ... light-years) is the real progress bar. Resets are nested, and every outer layer first
speeds up, then automates, then hides the layer inside it:

| # | Layer | Trigger | Resets | Gives | How it changes play | Basis |
|---|---|---|---|---|---|---|
| 0 | Buying puzzles | always | - | production | buy when affordable | observed |
| 1 | Scramble | own 2 of the current top tier (more later) | money and all bought puzzles | a NEW tier plus x2.5 on tiers already open | same climb, faster, one step longer; after the last tier it unlocks other things (Rotation Speed) and then only multiplier | observed |
| 2 | Big Crunch | universe full (100 billion light-years) | the whole universe run, including Scrambles (inferred) | Universe Points (UP) for an upgrade tree | from hand-buying to choosing upgrades, automation and rule-changing speedruns; runs shrink from about 1.5 h to seconds | sources |
| 2b | Enlightenment (an upgrade, not a reset) | bought in the UP tree | nothing known (**unverified**) | the universe no longer ends at its edge | "finish the run" becomes "how far do I push before resetting?" | sources |
| 3 | Singularity | grow far enough past the edge | universe progress, UP and its tree (achievements stay) | Singularity Points (SP): second tree, achievements, automation | you replay layer 2 quickly; achievements remove its chores | sources |
| 3b | Transcendence (an upgrade) | bought in the SP tree | nothing known (**unverified**) | the Singularity stops ending the run; SP scales with diameter | the same trick as Enlightenment, one layer up; adds Singularity Cubes, Floppy Cube, Trials | sources |
| 4 | Collapse | end of the bar, stated as 1e13000 Singularities | the universe (everything below) | one permanent collapsed cube plus Collapse EXP, stats, traits, macros | from playing to programming a full run | sources |
| 5 | Dimensions | trait bought after Collapse | separate universe per dimension | same game with changed rules, own macro, one-time feats | replay under different constraints | sources |

## 2. OBSERVED DIRECTLY

### Test conditions
Fresh save, built-in browser, one "Buy Max" press about every 10 s and no optimisation. The browser pane was hidden, so timing
may differ slightly from a focused window. The first ~20 s were lost to an input problem of my tool. Time is counted from
page start. "Ready by" is the first check where it was available; it may have been ready up to ~1.5 min earlier.

### Opening
- The first screen is nearly empty: a counter at 0 and one button, "Get Cube!". No text, no tutorial, no tabs.
- The first cube is free. Its first solve pays 1, and the next cube costs 1. First purchase possible within seconds.
- UI appears only when needed: buy panel after the first cube, next tier only when the previous one is relevant, the
  Scramble card only once its tier exists.

### Core structure: a cascade
- Tooltip on each higher tier: on solve, +1 of the tier below. So tier 3 makes tier 2, which makes tier 1, which makes money.
  This gives accelerating (polynomial, then steeper) growth WITHOUT new purchases. The owned count (hundreds, then trillions)
  runs far ahead of the bought count (1 to 65).
- Every purchase of a tier doubles that tier's multiplier. The number is on the card, always a clean doubling.
- The price step per purchase grows steeply with tier: about x4 at the bottom, x100 for tier 2, x10^4 for tier 3, rising to
  roughly x10^10 and beyond at the top. Result: the bottom tier is bought constantly (every few seconds), middle tiers roughly every
  30-60 s, and top tiers once or twice per run. One screen shows short, medium and long goals at the same time.
- Each price pill is also a progress bar, so you see how close every option is.

### Scramble pacing (the main measured result)

| Loop | Ready by | Loop length | Money needed at the end (order) | Diameter at the end |
|---|---|---|---|---|
| 1 | 6:53 | ~6.5 min | 10^6 | ~3 m |
| 2 | 13:42 | ~6.7 min | 10^11 | ~41 m |
| 3 | 20:06 | ~6.4 min | 10^17 | ~1.1 km |
| 4 | 26:27 | ~6.3 min | 10^25 | ~180 km |
| 5 | 32:59 | ~6.5 min | 10^38 | ~138,000 km |

- **Loop length stays almost constant (about 5-7 min) while the target exponent grows faster each time** (+5, +6, +8, +13).
- **Replaying old ground gets dramatically faster:**
  - about 5x10^5 money: ~6.5 min in loop 1, ~3.3 min in loop 2;
  - a few 10^9: ~5 min in loop 2, ~3 min in loop 3;
  - about 10^17: ~6.3 min in loop 3, ~3.6 min in loop 4;
  - 10^18: under 80 s in loop 5, once Rotation Speed was available.
- So each loop is roughly half victory lap, half new ground.
- The reset is cheap and exciting: confetti, back to one cube, new tier highlighted, multipliers visibly higher.
- The card states requirement and reward BEFORE you can press it ("needs 2 X, unlocks Y, x2.5"). There is always a named next thing.

### The first change of kind (~33 min)
- The 5th Scramble gives no new tier. It unlocks **Rotation Speed**: all puzzles turn faster, about +3% compounding per level, x10 price
  per level (17 levels gave x1.65 within 80 s). It affects every tier of the cascade, so a small number is very strong.
- The next Scramble then asks for more of the top tier and promises only a multiplier.

### Presentation
- Individual solves with confetti and "+N" pops, then dozens, then a disc of dots, then a spinning coloured galaxy. The picture IS the number.
- The diameter bar refills in a new colour again and again, so there is always a bar about to complete.
- Units change (cm, m, km), which feels like new places.
- No income-per-second display and only one button that matters early on. Early play has few real decisions.
- Settings: number notation, music and sound, hide reward numbers, offline progress on/off with an adjustable tick cap (default 2,000,000),
  background time, export and import. No console errors were seen on the itch page.

## 3. FROM SOURCES

Main page: https://soodarong.itch.io/twisty-infinity
Comments: https://soodarong.itch.io/twisty-infinity/comments (older pages: ?before=111, ?before=71, ?before=31)

### Big Crunch and Universe Points
- Full universe = 100 billion light-years; it collapses and pays UP for a tree: automation, faster rotation, universe cubes,
  speedrun challenges (itch page).
- Speedruns are challenge runs with their own rules. The faster your record, the bigger the permanent reward; under 1 s counts as Clear,
  the maximum (devlog 0.2.0: https://soodarong.itch.io/twisty-infinity/devlog/1773644/version-020-beyond-enlightenment ;
  devlog 0.4.0 says 1 s counts).
  This makes old challenges worth repeating as you grow.
- Rules as players describe them (**unverified**): Miser quickly drives cube multipliers to zero, so you buy almost nothing; Restriction caps Scramble at 4;
  Fixed gives no benefit from Rotation Speed. Miser and Fixed are the classic sticking points.
- Miser is solved by turning most autobuyers OFF: the challenge flips the habit you just automated (several players).

### Enlightenment and Singularity
- Enlightenment lets you grow past the edge (devlog 0.2.0). The developer said it also auto-buys the endless upgrades (comments ?before=31).
- First Singularity: the Upgrades tab splits into Universe and Singularity; the first SP upgrade opens Achievements, which survive Singularity
  resets (devlog 0.2.1: https://soodarong.itch.io/twisty-infinity/devlog/1774157/version-021-singularity-achievements ).
- 10 Singularities: every run starts with all one-time universe upgrades maxed and all autobuyers open
  (devlog 0.2.2: https://soodarong.itch.io/twisty-infinity/devlog/1790243/version-022 ). Repetition count itself deletes the old chore.
- Same devlog: the fastest-Singularity record makes each single move of the basic cube pay 0.1% to 10% of a solve. Speed becomes a resource.

### Transcendence to Collapse
- SP tree, growth up to 1e13000 Singularities, SP scaling with diameter, seven Singularity Cubes, four harder speedruns, 12 more achievements
  (devlog 0.3.0: https://soodarong.itch.io/twisty-infinity/devlog/1809872/version-030-after-the-singularity ).
- Trials give free Scrambles, up to a maximum (player comments, details **unverified**).
- Collapse: each one leaves a permanent cube, gives EXP for stats, and the first one unlocks macros
  (devlog 0.4.0: https://soodarong.itch.io/twisty-infinity/devlog/1847426/version-040-after-the-collapse ).
- Dimension 2: six cube types, everything unlocked from the start, "overscramble" (spend more than required for a bigger boost), its own macro
  (devlog 0.5.0: https://soodarong.itch.io/twisty-infinity/devlog/1872946/version-050-dimension-2-and-the-new-macro ).

### Durations reported by players (single reports, different versions)
- First full run about 1.5 h; first challenge about 15 min; one harder challenge 3+ h, later a couple of minutes (Hexx_Vixtar).
- Occasional 10-30 min waits in the middle; "some hours" over a couple of days on an early version (jamuspsi).
- About 12 h played in one day (cole368).
- One Collapse: 18 h including some offline time (Jzuck24); 8 h when optimised (Vova450).
- A collapsed cube turns about once per hour and needs about a day per solve (Vova450, delphiav).
- In a dimension run about half the time goes to the first Enlightenment, most of the rest to Transcendence, then only minutes
  to Collapse; the player calls this unbalanced (LouisLikeIncremantal).

### Praise
- Cost/income ratio and prestige that is worth it. ^densch attacks games that ask for half a day for a 0.5-10% gain and contrasts this one.
- Mix of strong and gradual upgrades (Hexx_Vixtar); no big roadblocks, best of its kind after Antimatter Dimensions (DunnoMan).
- Scale made visible: "The rendering is VERY technically impressive" (jamuspsi, comments ?before=31).
- Challenges need a little thought. Frequent updates.
- Three short reviews on incrementaldb show scores 3, 3 and 5, scale not stated: https://www.incrementaldb.com/community/review/12301 ,
  https://www.incrementaldb.com/community/review/12295 , https://www.incrementaldb.com/community/review/12314

### Complaints
- **Stall at Scramble 6** (Jukz72): suddenly one long wait for one upgrade that barely helped, after always having something to buy.
  He also missed an income-per-second number.
- Once Scramble is available there is no reason to stay in the run (incrementaldb 12301).
- The logarithmic diameter bar is not explained (Jukz72).
- Entering a high-layer challenge wipes progress and is too easy to click (Bloopser, Lingluo3).
- Auto-reset under 1 s blocked input: soft-lock (ltpbro, belthesar). Flashing on rapid resets hurts eyes. Dark mode requested often.
- Macros: the 0.4 block editor felt like programming to some; the 0.5 replacement deleted existing macros and angered experts who lost control.
- After Collapse: 18 h for a small step, stat points could not be moved (respec arrived in 0.5.0), unclear what to do.
- Replaying the whole game by hand in a new dimension is tedious (Bloopser). Offline gains feel small or unclear (ldyaceina and others).

## 4. INFERRED

### Why it holds people for days
1. **The logarithm grows at a felt, steady speed.** You think in exponents, and each loop brings a bigger jump of exponents in the same minutes.
2. **Power is proven by replay.** You cross yesterday's wall in seconds. The reset is the reward, not the price.
3. **Nested horizons.** Seconds (cheap tier), a minute (middle tier), ~6 min (Scramble), ~1-2 h at first (Crunch), a day or more (Singularity and beyond).
4. **The end keeps moving.** "The universe is full" looks like the end, then an upgrade removes the end. This happens twice (Enlightenment, Transcendence).
5. **The player's job is promoted:** buyer, then planner, then challenge solver, then automator, then programmer.

### Why people come back
A nearly finished bar, a challenge record that is now beatable, an unlock already named on screen, and curiosity about the next layer.
Offline gain seems secondary, since players complain about it and still return.

### Pacing between beats (approximate; only the first two rows were measured)

| Phase | New beat every | What the beat is |
|---|---|---|
| 0-1 min | seconds | first cube, first purchase, second tier |
| 1-33 min | ~6 min | new tier per Scramble, then a new KIND of upgrade |
| ~0.5-1.5 h | slower; reported stall near Scramble 6 | multiplier-only Scrambles, then first Crunch |
| hours 2-10 (**unverified**) | minutes | upgrade tree, automation, challenges, shrinking runs |
| day 1-3 (**unverified**) | hours | Enlightenment, Singularity, achievements, Transcendence |
| after | ~8-18 h per cycle | Collapse, stats, macros, dimensions; many find this too thin |

## 5. Transferable principles for our game

1. **Hold loop time constant and grow the exponent.** Aim for 5-8 min soft resets in the first hour, each target a clearly larger power jump.
   The simulator should check loop length AND time to regain the previous peak.
2. **Regain the old peak in at most half the time.** Then the rest of the loop is new ground.
3. **Every reset gives a new object plus power.** Never pay only a multiplier for more than one or two resets in a row; that is where this game stalls.
4. **Make tiers interact.** Tiers that feed each other (or in our case, react to each other through cat behaviour) beat a list of independent earners.
   Use our own relation, not this exact cascade.
5. **Give tiers very different price steps**, so short, medium and long goals are visible on one screen.
6. **Show requirement and reward before the button is usable.** Keep one named next goal visible at every layer.
7. **Remove the ceiling as a reward.** Let a layer end hard at first, then sell the upgrade that turns the ending into a push-or-reset decision.
8. **Outer layers delete inner chores.** Automate a task only after the player has mastered it, and link it to repetition milestones.
9. **Challenges flip the habit you just automated**, with rewards that scale with your record, so they are worth revisiting.
10. **Turn numbers into a place.** Growth must be visible in the scene and in real-world units, with a bar that completes often.
11. **One small global multiplier late in the first hour** (their speed upgrade) refreshes everything already built.
12. **Avoid their failures:** show income per second and time to next goal; protect against accidental high-layer resets; cap reset animation rate and
    flashes; keep input alive during fast auto-resets; allow respec; keep automation readable, with an advanced mode; never delete player setups in an update.

Differentiate deliberately: they have weak early decisions (Buy Max is enough) and thin content after layer 4. Our generated levels with traits should
supply decisions exactly there.

## 6. Not verified / open
- First Big Crunch time, UP amounts, tree contents, and all later layers: not seen in play.
- What exactly each reset keeps from layer 2 up; exact speedrun and Trial rules; what the Floppy Cube does.
- Whether 2,000,000 offline ticks equals about 24 h (one player's claim).
- Total time to the end of current content; no source gives a reliable figure.
- No Reddit thread, wiki or written guide turned up in five web searches. The Android listing was not found either.
- Possible follow-up: a player posted a public save code in the comments (?before=111, Omniparadox137), described as after one Collapse and before
  the next Singularity. It could show the later UI, but I did not use it.
- My test progress stays in the built-in browser's own storage for this game; no user save existed there before.
