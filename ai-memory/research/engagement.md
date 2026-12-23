# Player engagement research: what keeps a 24h+ incremental fresh

Date: 2026-12-23. Author: player-experience researcher.
Extends an earlier genre study (DP/AP numbers below refer to `Fable Cat Idler/.orchestrator/research/design-principles.md`). Already covered there and not repeated: cost curves, sublinear prestige, offline caps, progressive disclosure, breakdowns.

**How to read this**
- SOURCED = stated by the linked page or read directly in the game's public code. INFERRED = my design conclusion. **unverified** = not confirmed.
- VaporLens [V*] pages are automated summaries of Steam reviews. The counts are mentions, not percentages of players. Directional only.
- Facts from game code describe rules only. Do not reuse code, text or value tables.
- No source gives an hour-by-hour unlock log for these games. Every "hour N" target here is INFERRED and must be checked by our simulator.

## 1. Strongest conclusions (INFERRED from sections 2-6)
1. Plan a new **decision or rule** at regular intervals, not a new number. Slow pacing and boredom are the top complaints even in the best-loved long games.
2. Make challenges the source of automation: a rule twist, completed once, pays by removing a chore the player already knows.
3. Never require about a dozen manual resets before the reset is automated. Automate after 3-5.
4. Several builds must work, and a wrong pick must be cheap to undo. Test the runner-up build in the simulator.
5. Feedback on an experiment must arrive in minutes, not an hour.
6. A level trait must change which action is best. "Income x0.5" alone is not a trait.
7. End the content on purpose, with a visible finale.

## 2. Mechanics by phase

### Hours 0-2: the hook must land here
SOURCED
- Reported "time to anchor" is about 2h for NGU Idle and Antimatter Dimensions (AD), about 1h for Cookie Clicker [V1][V2][V3]. AD reviewers say it improves once automation and new mechanics arrive [V2].
- Digseum's early game is called slow, with frequent prestiging required [V4].

INFERRED: we cannot rely on a good hour 2. Show one automation, one real choice and one locked teaser in the first 20 minutes.

### Hours 2-5: same board, new rules
SOURCED
- AD's twelve normal challenges each alter one familiar rule: purchases halt production, which recovers over 3 minutes; buying a tier erases the lower tiers; costs are paid in a lower tier; a rising "matter" counter chases you; each tier feeds the one two below. Each first completion gives an autobuyer [C1].
- Trimps' early challenges remove one crutch (no miners; housing holds 50% fewer but gathering is +50%; stacks of decay build until you advance) [C2].
- Evolve changes the run through species: some skip lumber, some cannot farm, some depend on hunters [E1].

INFERRED: hours 2-5 should offer the first challenges, the first persistent choice (breed or personality) and level traits.

### Hours 5-12: builds, bottlenecks, parallel tracks
SOURCED
- AD's time studies form a tree with mutually exclusive branches. Respec refunds everything and is free on the next eternity [A1].
- Realm Grinder's most-mentioned praise is varied factions and playstyles (57) [V5]. Its research needs limited points and slots [R1].
- Exponential Idle runs its theories in parallel with the main game. Students can be moved between uses, and theories range from active to purely idle [X1][X2].
- Cookie Clicker attaches four different minigames to existing buildings [K1].

INFERRED: add one slot-limited loadout, one exclusive tree and one slow parallel track. Attach new systems to things the player already owns instead of adding tabs.

### Hours 12-24+: recombine, invert, then conclude
SOURCED
- AD's dilation re-runs a known loop with multipliers raised to ^0.75 and pays a new currency [A1]. Its first Infinity Challenge activates the earlier challenge restrictions together, with exceptions [C3].
- Synergism's corruptions are player-chosen handicaps that raise the reward [S1]. Evolve's challenge genes do the same: up to four, and more genes raise the reward [E2].
- Trimps' Challenge² reuses 15 standard challenges, then merges 12 into 6 hybrids [T1].
- Kittens challenges pay structural rewards: beating "only winter" removes cold winters, beating "no hunting" improves trade [C4].
- AD's "beautiful and satisfying ending" has 31 praise mentions [V2].

INFERRED: late content is cheapest and freshest when it combines known rules. Give players a self-built difficulty dial, and finish with an exam that uses every system.

## 3. Automation as a reward
SOURCED
- AD: autobuyers come from challenges [C1]. Eternity milestones then arrive at 1, 2, 3... eternities, each one removing a chore or starting the run further ahead, up to auto-eternity at 100 [C5].
- Trimps: AutoStorage arrives as a story event around zone 20, a better version around zone 100, AutoEquip around zone 350 [C2]. Automation itself has tiers.
- An itch.io player refused to "manually prestige a dozen or so times" to get automation [I1].
- "Waiting times and automation issues" is a named AD complaint (30) [V2]. To the Core players used AutoHotkey to skip the grind [V6].

INFERRED ladder, for every chore: **do it -> do it in bulk -> automatic with a simple rule -> automatic with player-set conditions -> kept through resets.**
- Each step is a named reward, shown before it is earned.
- Remove a chore only when a new decision is ready to take its place (AP-004).
- Settings matter: AD's reset autobuyers accept thresholds [A1]. That turns automation into a decision.
- Test: list every action repeated 20+ times in the simulator. Each needs an unlock within about 60 minutes of becoming routine.

## 4. Challenges and loadouts that create decisions
SOURCED
- Gnorp Apologue: "very limited viable builds" (41) and "build choices can brick runs" (40) are its top complaints, despite wide praise [V7]. One reviewer disliked waiting about an hour per rebirth to learn if an experiment worked [I2].
- NGU: "frustrating challenge mechanics" has 18 mentions [V1].
- Synergism guides recommend separate loadouts per goal, such as farming versus pushing [S1].

INFERRED rules
- A good challenge states one rule, one goal, one permanent reward, and can be left at any time without loss.
- It should make a neglected system the best one. If the normal plan still wins, slower, redesign it.
- First completion: 10-25 minutes for early challenges, at most 45 late.
- Reward types, best first: automation, removal of an annoyance, a new option, a multiplier.
- Loadouts: 3-5 slots, saved presets, free swap between levels. Unlock presets the moment swapping becomes routine.
- Balance target: the second-best build within 1.5x of the best build's time, any sensible build within 3x. These thresholds are proposals for the simulator.

## 5. UI and game feel
SOURCED
- Nodebuster: well paced, short, steady sense of power, with praise for particles and soundtrack [V8]. Criticised for upgrades with no visible effect, unexplained deaths and a hard-to-navigate tree [N1][V8]. Shake and flashes caused discomfort for some [V8].
- To the Core: audio is the most-mentioned praise (97), upgrades "feel impactful" (89) [V6].
- Humour and flavour text: 30 mentions for Cookie Clicker, 34 for NGU's humour and art [V3][V1].
- Performance hurts: NGU background CPU, heat and battery [V1]; Realm Grinder resource use (20) [V5].

INFERRED checklist
- Every purchase changes something visible in the scene within 100 ms, plus a "before -> after" number in the tooltip.
- Hold-to-buy, x1/x10/next-milestone/max, and hotkeys. Autobuyer toggle on one key.
- Always visible: next cheap goal, next system (silhouette with its condition), current reset gain and gain per minute.
- Return screen: what was earned, what became affordable, one suggested next action.
- Unlocks get a short unique moment. Routine purchases stay quiet.
- Badge only tabs with a real decision. No permanent red dots.
- Reduced-motion option from day one. Cap background work and pause drawing when hidden.
- Explain each rule on the card where it applies. No wiki dependence.

## 6. Why players quit
| Reason | Evidence (SOURCED) | Guard (INFERRED) |
|---|---|---|
| Slow progress, time walls | AD: slow pacing 39, timewalls 19 [V2]; NGU: long playtime 36, slow progression 26 [V1] | Hard gap limits, section 7 |
| Repetition | AD boring 40 [V2]; Cookie Clicker tedious 31 [V3]; Digseum repetitive 22 [V4] | Rule change every 1-2h |
| Difficulty curve inverts: slow, then trivial | Nodebuster's top complaint [V8]; last levels ignorable [N1] | Simulate the end as carefully as the start |
| Stuck or bricked build | Gnorp [V7] | Free respec, no permanent dead ends |
| Must use guides | NGU depends on external wikis [V1b] | Explain in game |
| A stall becomes a permanent exit | Forum player leaves on a stall and does not return [Q1] (search excerpt only) | Always offer another track |
| Tedious completion goals | To the Core: grind 58, unreasonable achievements 51 [V6] | Achievements reward variety, not volume |
| "Idle" label but active play needed | Nodebuster [V8] | State the active bonus, keep idle viable |

## 7. "New thing" cadence for 24h+ (INFERRED, proposal for Phase 2)
Active-profile hours, offline excluded. Three sizes:
- **Small**: upgrade tier, trait, cat, milestone, story beat.
- **Medium**: a choice, a challenge, an automation, a level type.
- **Large**: a system or prestige layer that changes how you play.

| Hours | Small, max gap | Medium, max gap | Large | Focus |
|---|---|---|---|---|
| 0-0.25 | 2 min | 8 min | - | First buy under 1 min, first automation by 10 min |
| 0.25-1 | 5 min | 15 min | about 1h: prestige 1 | First levels, first either/or choice |
| 1-2 | 7 min | 20 min | 2h: loadout or personality slots | Second run clearly faster, reset feels good |
| 2-5 | 10 min | 25 min | 3h: challenges; 4.5h: parallel track | Challenges hand out automation |
| 5-8 | 12 min | 30 min | 6h: prestige 2 | Prestige 1 becomes automatic soon after |
| 8-12 | 15 min | 40 min | 8h: exclusive tree; 10.5h: minigame or territory map | Builds matter most here |
| 12-18 | 15 min | 45 min | 13h: prestige 3; 16h: self-set handicaps | Old rules inverted or combined |
| 18-24 | 20 min | 45 min | 19h: hybrid levels; 22h: last system | Everything interacts |
| 24-30 | 20 min | 60 min | 25h: final layer; ending at 28h+ | Exam and authored finale |

Rules
- **Hard limit: no gap over 20 min without something new, and none over 60 min without a medium item.** Large gaps stay under about 3h.
- No stretch over 10 min without a useful action for the active profile.
- Two overlapping tracks at all times, so a wall in one is a goal in the other.
- After each Large item allow 20-30 min of power fantasy before the next wall.
- A Large item passes only if it adds a verb, a constraint or a trade-off. A multiplier alone counts as Small.
- Total: roughly 10-12 Large, 45-60 Medium, 120+ Small.
- The simulator should log item, size, time and the longest gap per size.

## 8. Fifteen cat behaviours as mechanics
Behaviour facts are SOURCED where linked. All mechanics are INFERRED and original proposals.

| # | Behaviour | Mechanic and the decision it creates |
|---|---|---|
| 1 | **Naps**: over half of cats sleep 12-18 h a day [B1] | Napping cats produce less but fill an energy bank. Choose who naps now. Offline time is one long nap, spent on return |
| 2 | **Zoomies**: short bursts, often under about 5 min, after inactivity [B2] | Spend banked energy on a burst. Longer charge is stronger but overflows. Triggers can later be automated |
| 3 | **Knocking things off** (motive is expert opinion [B3]) | Tip a producer off the shelf: lose it for an instant payout scaled by its height. Sacrifice versus steady income |
| 4 | **Boxes**: hiding boxes lowered shelter-cat stress sooner, n=19 [B4] | Box slots with shapes. A cat that fits gets calm and a role bonus. A small packing puzzle and loadout |
| 5 | **Moods and personality**: five factors found in 2,802 cats [B5] | Each cat has two leanings that alter rules (bold, shy, bossy, impulsive, friendly). Team composition matters |
| 6 | **Territory and scent**: cheek rubbing marks places as safe [B1] | Marked map tiles give adjacency bonuses and fade. Expand wide or refresh a tight core |
| 7 | **Time-sharing places**: most sites were used by one cat, some by up to four [B6] | Spots have day phases. Schedule cats in shifts; overlaps cause hisses unless they are friends |
| 8 | **Dusk and dawn activity** [B1] | An in-game day cycle: hunt at twilight, nap at noon. Never tied to the real clock |
| 9 | **Stalk and pounce**: success was 17% in dense cover, 70% in the open (feral cats) [B7] | Level terrain sets hunting odds. Stalk longer for a surer catch or pounce often. Show expected value, avoid luck gates |
| 10 | **Kneading**: a self-soothing rhythm, often before sleep [B1][B8] | A ramp that grows while a cat keeps one job and resets when moved. Commitment versus flexibility |
| 11 | **Slow blink**: cats approached blinking humans more [B1] | Trust: grows if you resist harvesting a stray. Take now, or wait and recruit it |
| 12 | **Catnip**: about 10 min of effect, then temporary immunity [B9]; 50-75% respond [B8] | Strong boost followed by immunity. Rotate it between cats; non-responders are steady workers |
| 13 | **Free food preferred over puzzles**: 17 cats [B10] | Cats pick the easiest job by themselves. Shape effort with bowls and toys: indirect control, later automated |
| 14 | **Bringing prey home**: 23% returned, 49% left behind, 28% eaten [B11] | Choose a split for each catch: eat (growth), gift (prestige currency), leave (territory lure) |
| 15 | **Grooming**: about 8% of resting time [B1] | Fur builds up with production and slows it. Shed it for a second resource, or let it clump into a risky, valuable hairball |

Best five for the core, because they generate decisions repeatedly: **1+2 as one energy loop, 3 as sacrifice, 4 as loadout, 5 as team building, 6+7 as the level map.** Keep 9, 12 and 14 for level traits and mid-game systems. Introduce them one at a time (AP-030).

Example level traits built from these (INFERRED)
- *Glass Shelf House*: knocking pays triple, but shelves do not refill.
- *One Sunbeam*: only one great nap spot, and it moves.
- *Tall Grass*: pounces usually fail, so stalking and patience win.
- *Vacuum Day*: a rising noise meter forces cats into boxes.
- *Closed Doors*: rooms open only while a cat waits at the door and does nothing else.

## 9. Gaps and limits
- Not reachable: Fandom wikis (402), Patreon, GameDev.net, Game Vault, MobyGames and a Reddit mirror (403). [S1], [T1], [R1], [Q1], [I1] context and most behaviour links marked "excerpt" below rest on search excerpts, not full pages.
- Steam's review endpoint redirected, so there is no first-hand sample of negative reviews by playtime.
- A Dark Room, Universal Paperclips and Prestige Tree mods: nothing new beyond the earlier study.
- Twisty Infinity player comments were not found by search. The reference-game agent covers it.
- VaporLens playtime fields disagree with each other and were not used, except time to anchor.
- The 17%/70% hunting figures come from a search excerpt. The article page did not load.
- Knocking things over: motive **unverified** beyond expert opinion. Zoomies have no settled scientific cause.

## 10. Sources
- [V1] https://vaporlens.app/app/1147690/ngu_idle ; [V1b] same page, search excerpt
- [V2] https://vaporlens.app/app/1399720/antimatter_dimensions
- [V3] https://vaporlens.app/app/1454400/cookie_clicker
- [V4] https://vaporlens.app/app/3361470/digseum
- [V5] https://vaporlens.app/app/610080/realm_grinder
- [V6] https://vaporlens.app/app/1988550/to_the_core
- [V7] https://vaporlens.app/app/1473350/the_gnorp_apologue
- [V8] https://vaporlens.app/app/3107330/nodebuster.md
- [N1] https://blog.lauramichet.com/played-nodebuster/
- [A1] AD how-to, from an older fan-hosted fork: https://raw.githack.com/aarextiaokhiao/ivark.github.io/master/howto.html
- [C1] AD normal challenges: https://github.com/IvarK/AntimatterDimensionsSourceCode/blob/master/src/core/secret-formula/challenges/normal-challenges.js
- [C2] Trimps config: https://github.com/Trimps/Trimps.github.io/blob/master/config.js
- [C3] AD infinity challenges: https://github.com/IvarK/AntimatterDimensionsSourceCode/blob/master/src/core/secret-formula/challenges/infinity-challenges.js
- [C4] Kittens Game strings: https://github.com/nuclear-unicorn/kittensgame/blob/master/res/i18n/en.json
- [C5] AD eternity milestones: https://github.com/IvarK/AntimatterDimensionsSourceCode/blob/master/src/core/secret-formula/eternity/eternity-milestones.js
- [E1] https://wooledge.org/~greg/evolve/guide.html
- [E2] https://www.tvtropes.org/pmwiki/pmwiki.php/VideoGame/EvolveIdle (excerpt); gene list in https://github.com/pmotschmann/Evolve/blob/master/strings/strings.json
- [R1] https://www.pcgamer.com/realm-grinder-guide/2 (excerpt)
- [S1] https://game-vault.net/wiki/Synergism_Start_to_Singularity_Guide and https://game-vault.net/wiki/Synergism_Singularity_Guide (excerpts)
- [T1] https://trimps.fandom.com/wiki/Challenge%C2%B2 (excerpt)
- [X1] https://exponential-idle-guides.netlify.app/guides/intro-to-grad/
- [X2] https://spqcey-additions--exponential-idle-guides.netlify.app/guides/theory-strategies (excerpt)
- [K1] https://cookieclicker.wiki.gg/wiki/Cookie_Clicker
- [I1] https://itch.io/post/13778508
- [I2] https://www.incrementaldb.com/community/review/940
- [Q1] https://forum.quartertothree.com/t/broken-mouse-convention-the-latest-thread-on-incremental-games-e-g-cookie-clicker-etc/159223 (excerpt; page returned 404)
- [B1] https://en.wikipedia.org/wiki/Cat_behavior
- [B2] Zoomies, excerpts: https://www.care.com/c/why-do-cats-get-the-zoomies , https://cats.com/cat-zoomies . The five-minute figure came from an unnamed result in the same search
- [B3] Excerpt from a search on cat behaviour; exact article not identified, **unverified**
- [B4] Vinke et al. 2014 (excerpt): https://research-portal.uu.nl/en/publications/will-a-hiding-box-provide-stress-reduction-for-shelter-cats/
- [B5] Litchfield et al. 2017 (excerpt): https://pmc.ncbi.nlm.nih.gov/articles/PMC5568325
- [B6] Norwegian cat-tracking study (excerpt; which result it came from was not stated, probably https://static02.nmbu.no/mina/studier/moppgaver/2022-Prestmoen.pdf , **unverified**)
- [B7] Feral cat hunting by habitat (excerpt), probably https://pmc.ncbi.nlm.nih.gov/articles/PMC4545751 , **unverified** link
- [B8] https://www.ucdavis.edu/magazine/6-common-cat-behaviors-explained
- [B9] https://www.scientificamerican.com/article/experts-how-does-catnip-work-on-cats/ (excerpt; other sites give immunity of up to 2-3 h)
- [B10] https://www.ucdavis.edu/news/cats-prefer-get-free-meals-rather-work-them (excerpt)
- [B11] Suburban KittyCam study of 55 owned cats (excerpt); specific link not confirmed, **unverified**
