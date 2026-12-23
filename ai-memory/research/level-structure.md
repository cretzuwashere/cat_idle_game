# Level structure research: Deforest a Planet and comparable games
Date: 2026-12-23. Author: level-structure analyst agent. Method: web search and page/API fetches only; the game was NOT played, no video watched.
Labels: **FROM SOURCES** = stated by the store, developer, source code or a named kind of player post. **INFERRED** = my reading. **unverified** = not confirmed.
Use this for structure only. Do not reuse planet names, texts or value tables.

## 0. How good is the evidence
Moderate. The game released 2026-12-15, so there is no wiki or guide that I found. The store page, achievement list, itch page and forum are informative. Terrain generation is almost undocumented.
Steam's review API redirected, so I read only the ~11 reviews shown on the community page, out of 60 in total. Google Play showed 3.

## 1. Deforest a Planet

### FROM SOURCES
**Loop on a planet** [S1][S2]
- The planet is a small sphere covered in trees. You start with one woodcutter; workers chop and haul automatically.
- Each log delivered to a mill pays money. Six in-run purchases: damage, chop speed, crit, move speed, more workers, more mills.
- The player's real decisions are mill placement and which upgrade fixes the current bottleneck. Rivers and mountains block paths.
- Trees do not grow back, so the haul distance keeps rising and new mills are needed. This is the natural mid-level difficulty curve.

**Completion and moving on** [S2][S3][S4]
- Goal: remove every tree. Progress is shown as a percentage and a remaining count.
- Clearing unlocks the next, bigger planet. A player reports workers travel along; another says logs being carried at the switch are lost.
- Early on you had to press a button to continue. An auto-skip setting was added on 21 Dec [S5].

**How planets differ**
- Ten planets [S3][S6]. Bigger each time, with a different tree type, tougher trees and more money per log [S2]. One player measured the base log price at $1 on planet 1 and $12 on planet 2 [S7].
- One player gives the last four planets 88k, 108k, 134k and 172k trees [S8].
- Each has its own look and music (player comments) [S2][S3]. Worker marker colour changes on the snow planet for contrast (developer) [S9].
- No source describes a planet-specific rule or a second resource.

**Challenges: the same four on each planet, each rewarded once with a permanent bonus** [S2][S4]
1. Clear it.
2. Clear it in under 5 minutes.
3. Clear it with few mills. The cap grows with the planet: 1, 1, 2, 2, 3, 4, 5, 6, 8, 10.
4. Hidden: clear it in under 1 minute with the other challenges done; every later run then passes that planet automatically. Achievements exist for the first six planets only, and a player complains it stops from the seventh.

**What is kept and what resets** [S1][S2]
- Prestige is manual, at any time, and restarts from planet 1. Money, workers, mills and in-run upgrades reset.
- Kept: prestige points, permanent upgrades, challenge rewards, planet skips.
- Points come per 1% of a planet cleared, with a bonus for a full clear, and later planets pay more per percent.
- Permanent upgrades include rule changers: multi-tree swings, mills placeable deep in forest, workers needing no mill.
- Skipped planets still grant their special mill workers automatically (developer) [S3].

**Generation**
- itch and Steam both carry a "Procedural Generation" tag [S3][S1]. That is the only evidence found.

**Length**
- Store: 30 to 50 h. Demo (7 of 10 planets): 20 to 40 h [S1][S3]. Player reports: about 31 h for 100%, one 61 h finish, one about 21 h on an older version [S6].
- Global achievements: planet 1 cleared by 85.7%, planet 5 by 52.6%, planet 10 by 24.6% [S10].

**Reception** (65% positive of 60 on Steam [S1]; 4.6 on Google Play [S11])
- Praise: watching the forest visibly vanish, breezing through a planet that used to be slow, the one-mill challenge, music.
- Complaints:
  - It slows down late; one player says the last three planets are a grind because of tree health, not tree count [S6].
  - No power spikes; replaying the first ~4 planets took 15+ minutes per prestige [S11].
  - Too passive to be active, yet needs a click to continue; no auto-buy [S2][S12].
  - Forced restart from planet 1, and points could not be spent before starting [S13].
  - One misclick ruins a long one-mill attempt (several players) [S3][S11][S14].
  - No visible run timer for timed challenges; no counter for a cumulative achievement [S3][S8].

### INFERRED
- Planets are a fixed ordered ladder. Variety comes mostly from size, tree toughness, price, terrain and challenge constraints, not from different rules.
- The challenge layer creates most of the strategy change: one mill favours movement and carrying; a time limit favours burst investment.
- Its strongest ideas for us: a finite level that visibly empties; self-made logistics difficulty; mastery turning into automation (skip).
- Its main weakness is what our brief asks to beat: levels that differ in numbers more than in play.

### **unverified**
- Whether terrain is regenerated per run, per player, or built once by the developer. Do not claim "same as Deforest" on this point.
- Whether later planets have unique mechanics, and exact worker/mill formulas.
- Whether the points-before-start complaint is still valid after the December patches.

## 2. How other incrementals make levels play differently

### FROM SOURCES
- **Evolve** (random planets, from its open source text) [E1]. After certain resets you choose among several generated planets. A planet = biome + up to two traits + resource deposit modifiers + year length. Biomes push different industries and decide which species can appear. Some traits change rules: consecutive sunny days build a production penalty; quakes add iron costs to buildings; a shrinking orbit shortens the year.
- **Trimps daily challenges** (seeded, from source) [T1]. The date is the seed. The generator picks a target difficulty weight, draws modifiers by chance, gives each a strength and computed weight, rejects ones that overshoot, removes incompatible ones, limits how many small/medium/large ones appear, and stops near the target. The reward scales with total weight, clamped at both ends.
- **Trimps maps** [T1]. Player-made side levels: sliders for loot, size and difficulty narrow the random range; better rolls cost more currency; a biome and a special modifier can be chosen.
- **Trimps challenges** [T1]. One removes miners entirely; one gives a large boost that decays every second; one rations maps by credits; one alternates good and bad zones.
- **Antimatter Dimensions challenges** [A1]. Each breaks one habit: buying halts production, which then recovers over 3 minutes; buying a tier erases lower tiers; upgrades are paid with a lower tier; a rising rival quantity forces a reset. Rewards are mostly automation of the thing just mastered.
- **Kittens Game challenges** [K1]. Only winter; no hunting; doubled energy use. Rewards are linked to the restriction.

### INFERRED
Four ways to make a level different, strongest first:
1. Remove or invert a habit (no miners, buying hurts).
2. Add a clock or rhythm (decay, alternation, rising rival).
3. Move the bottleneck (distance, storage, breeding, energy).
4. Scale a number. This alone is a reskin unless it is large enough to change the best purchase order.

## 3. Proposed trait taxonomy (INFERRED, our own design)
Every trait declares: the axis it hits, what it favours, what it hurts, its counter, its difficulty weight, its unlock stage, its incompatible traits.

| Axis | Trait idea | Strategy it forces |
|---|---|---|
| Space | Distant clusters / river split | Few well placed bases, movement first |
| Space | Cramped: few building slots | Quality over quantity; replace buildings |
| Target mix | Many weak targets | Wide crew, area effects |
| Target mix | Few huge targets | Damage, crit, focus |
| Target mix | One shy target that flees when rushed | Patience, stealth, small crew |
| Rhythm | Day/night: crew naps by day, frenzy by night | Bank by day, spend and act at night |
| Rhythm | Rain windows | Prepare indoor production, timed bursts |
| Decay | Stock spoils above a cap | Spend continuously, no hoarding |
| Decay | Strong start bonus that fades | Rush, early exit |
| Growth | Targets regrow or spread | Contain borders before harvesting |
| Rival | Another collector takes a share | Race for the best areas, or invest in defence |
| Economy | One generator type absent | Substitute chain |
| Economy | Buying pauses production briefly | Batch purchases |
| Economy | Two resources, one conversion | Ratio management |
| Crew | Moody crew: crowding lowers output | Small specialised teams |
| Crew | Only one role allowed at a time | Sequencing |
| Information | Fogged map | Scouting before committing |

Cat fits: naps and night frenzy; cardboard boxes as scarce slots; milk that sours; a laser dot as fleeing target; a rival tomcat; vacuum cleaner as periodic threat; territorial cats that dislike crowds; rain that keeps cats indoors; knocking things off shelves as "few huge targets".

Best six to build first: day/night naps, spoiling stock, rival collector, few-huge vs many-weak targets, crowding mood, buying pauses production. They touch different axes, need little new UI, and can be simulated.

**Level recipe:** size + target mix + layout + 1 major trait (rule) + 0 to 2 minor traits (numbers) + 1 resource bias + 1 optional objective.
Each level should show its trait and a one-line counter hint before the player commits.

**Optional objectives:** par time, few buildings, no manual clicks, one crew type. Reward once, and let full mastery grant auto-clear, so early levels never become a chore.

## 4. Rules to keep random levels fair (INFERRED; numbers are starting proposals to tune in the simulator)
1. **Determinism:** level = f(seed, depth, generatorVersion). Use separate random streams for layout, traits and rewards, so adding a trait later does not change old layouts. Save the version with the level.
2. **Difficulty budget:** budget grows with depth. Traits have weights that depend on strength; helpful traits have negative weight. Draw until within about 10% of budget.
3. **Slot limits:** at most one major trait, at most one per axis.
4. **Incompatibility list plus simulated pair weights:** two medium traits can multiply into an impossible one. Measure pairs, do not just add weights.
5. **Every malus has an available counter:** a trait can roll only if the player owns or can buy its counter in that level.
6. **Bounds:** clamp the final multipliers after stacking (for example total slowdown between 0.6x and 1.8x of par).
7. **Solvability check at generation:** run a cheap greedy bot. Expected clear time must fall within about 0.5x to 2x of the target for that depth. Otherwise reroll from the next sub-seed, up to 20 times, then use a hand-checked fallback.
8. **Layout checks:** all targets reachable; no essential resource missing; first purchase affordable within about 30 s.
9. **Non-triviality check:** in batch tests, run 4 or 5 simple policies (wide, tall, rush, hoard, balanced) over about 1,000 seeds. No policy should win more than about 45% of levels, and the winner should beat the median policy by at least 15% on most levels.
10. **Reskin test:** if removing a trait does not change the best policy or purchase order, cut it or strengthen it.
11. **Rewards follow measured difficulty**, clamped at both ends.
12. **Player choice:** offer 3 levels with different major traits, avoid the last two major traits, give a limited reroll. Never softlock: leaving a level always keeps partial, proportional reward.
13. **Introduce traits one at a time** in curated early levels, then mix.
14. **Scale by more than health:** later depth should add combinations and new axes. Growing target health alone is the grind players complained about.

## 5. Lessons to carry over from Deforest's complaints
- Partial progress pays (per percent), so resets are never wasted.
- After a prestige, let the player spend first, then choose a level; mastered levels auto-clear.
- Offer auto-buy and auto-advance early.
- Protect constrained runs: confirm or undo the action that would break the constraint. Show the timer and the counter.
- Give a visible power spike at each prestige, not only small percentages.
- Show the level emptying on screen, so progress reads at a glance.

## 6. Open questions
- Is Deforest terrain random per run? Two demo runs of the first planet would answer it.
- Our target clear time per level depth: decided in the economy design.

## Sources (all fetched 2026-12-23)
- [S1] https://store.steampowered.com/app/5326060/Deforest_a_Planet/ and its appdetails API
- [S2] https://steamcommunity.com/app/5326060/reviews/
- [S3] https://venusian-games.itch.io/deforest-a-planet (description, changelog, comments; older comments may describe older builds)
- [S4] https://steamcommunity.com/stats/5326060/achievements/
- [S5] Steam news for app 5326060, 17 and 21 Dec 2026 (ISteamNews API)
- [S6] https://steamcommunity.com/app/5326060/discussions/0/570431816429735377/
- [S7] https://steamcommunity.com/app/5326060/discussions/0/570431816429769854/
- [S8] https://steamcommunity.com/app/5326060/discussions/0/239417339072930252/
- [S9] https://steamcommunity.com/app/5326060/discussions/0/239417339072864984/
- [S10] Steam GetGlobalAchievementPercentagesForApp, gameid 5326060
- [S11] https://play.google.com/store/apps/details?id=com.venusiangames.deforestaplanet
- [S12] https://steamcommunity.com/app/5326060/discussions/0/239417339072782971/
- [S13] https://steamcommunity.com/app/5326060/discussions/0/570431816429833250/
- [S14] https://steamcommunity.com/app/5326060/discussions/0/239417339072754580/
- [E1] https://github.com/pmotschmann/Evolve (strings/strings.json, src/space.js)
- [T1] https://github.com/Trimps/Trimps.github.io (config.js, main.js)
- [A1] https://github.com/IvarK/AntimatterDimensionsSourceCode (normal-challenges.js)
- [K1] https://github.com/nuclear-unicorn/kittensgame (res/i18n/en.json)
