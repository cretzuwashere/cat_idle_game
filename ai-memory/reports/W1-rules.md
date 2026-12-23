# W1: which mods and rules a content row uses (2026-12-23)

Contract for W3 (rows) and W2 (specs). Types: `RuleParams`, `Stats`, `CatSheet` in `src/engine/types.ts`, base values in
`src/engine/sheet.ts`. `value = min(max((base + adds) x muls, ...max), ...min)`. These names are final.

## Rows that differ from what is in src/content on 2026-12-23: please change
| row | should be | why |
|---|---|---|
| tr_library | `rules: { idle: { posture: 'shove' }, sweepStop: { sec: 15 } }` | "Shove does nothing", it is not forbidden; Boo Shoves here (GDD 5.2). `noPosture` forbids and is for da_blind |
| qc_dawn | `rules: { night: { day: 30, night: 90, startNight: true } }`, no `major`, no `startNight` field | the start at night is a number of the rule. W2 still puts tr_night into `spec.majors` for the UI, but not into `sources` |

Everything else in src/content matches. `earlySec` is now 120 in the base, so `QuirkDef.earlySec` is not needed (harmless).
Base values that make `max` and `add` equal: chainCost 0, chainSec 20, zoomRefill 0, dawnSec 60, napHalf 10, stareStare 0, perItemSwept 0.

## Rules by row
| row | rule and numbers |
|---|---|
| hb_sh5 | afterSweepShove {mul 1.45, sec 30} |
| tr_heatwave | heat {napShare .5, push .01} |
| tr_topheavy | sweepOrder {from top, step 1} |
| tr_library | idle {posture shove} + sweepStop {sec 15} |
| tr_glass | glass {exp 1.3} + noPack {} (D-017) |
| tr_restless | music {every 45} |
| tr_doors / tr_clingy | doors {} / wetPaint {} |
| tr_studio | no rule: maxShelves 4, W2 builds the loops |
| tr_vacuum | noise {limit 12, decay 3, stop 8, rest 30} |
| tr_watched | watched {} |
| tr_night | night {day 30, night 90} |
| tr_carpet | mods only: mul vExp .6, sMul 1.3; max stacks 1 |
| mi_tom | tom {every 75} |
| by_union | rest {} |
| cu_frost, cp_1, da_early | rations {perLoop 3 / 2 / 3} |
| cu_ferry, cp_2 | tide {every 60 / 40} |
| cu_border, cp_3, da_border | itemLimit {perShelf 13 / 10 / 13} |
| cu_echo, cp_4 | echo {delay 15, down false / true} |
| cu_rotation, cp_5, da_swap | rotation {loops 1 / 2 / 1} |
| cu_pilgrim, cp_7 | sweepOrder {from bottom, step 1 / 2} |
| st_ferry | afterSweepCut {cut 2, sec 30} |
| st_rotation | changedPosture {bonus 1.2} |
| law_nobreak, bn_nobreak | noSweep {} + dash {push 4, sec 30}; dash {push 2, sec 30} |
| law_landing | landing {perTopple 3, cap 6} + max keepItems .5, keepRubble 1, keepMax 1 |
| law_dough | dough {every 10} + mul kneadStep 1.8 |
| da_butter / da_tidy / da_slow | buyStop {sec 4} / buyLimit {perLoop 12} / buyCooldown {sec 20} |
| da_paws / da_trick / da_blind | noSweep {} / onePosture {} / noPosture {posture stare} |
| qc_exact / qc_short / qc_mirror | exactSweeps {count 6} / timeLimit {sec 300} + min leanMul 1 / fixedPlan {} |

All times are house seconds; Pace is applied outside.

## Mods worth a word
| row | mods | note |
|---|---|---|
| hb_st1, key_c3 | max stareFar .6 | they do not add up |
| hb_na5 | max zoomRefill 1, add napRate .5 | does nothing where Zoomies never charge |
| hb_kn5 | add kneadPurr .5 | charges .5 x napRate, "like half a Nap" (it was .5 raw before) |
| hb_kn6 | max kneadFree 1, minPosts 5 | the engine reads `minPosts` and `posture` when it draws cards |
| in_copy | max splashUp, splashDown .8; add zoomBank -1 | base 2 - 1 = "set to 1", +n still counts; never below one Sweep |
| ml_stare | max stareStare .25 | the Stare a cat GIVES is x1.25 per Stare cat next to her |
| cat_ditto | max copyBelow 1 | copies from `HouseSpec.tempers` |
| cat_boo | max ignoreMajor 1 | |

## For W2
- `dash: (g, a) => g.withHouse(a.hh, (h) => h.dash())` in actions.ts.
- `plan` action: `h.setPlan(plan)` is strict (Reason); `h.setPlan(plan, true)` keeps what is not allowed as a wish and applies the rest (GDD 17). Use the second for saved plans and at house starts. `s.plan` is the wish, `s.posts` what works now.
- A capital REPLACES its custom as source (never both). Law and Boon of the same law may both be sources: the strongest Dash counts.
- Packing off (houses 1 and 2): `base.pack = 0`.
- `spec.tempers` = temperament x level without quirks (Ditto); withoutKit must reset it too. `spec.fixedPlan` for qc_mirror.
- A house with `s.lost` (timeLimit) is done but pays nothing.
- st_quarter: harmful minors get `power` .5. For mi_tom the engine turns that into "half of the rubble, on a log scale".
- A major that takes turns: `SourceUse.turn {of 2, is 0/1}`. Rules of a source whose id starts with `tr_` count as major (Boo).
- Quirks with `side` / `onlyIn`: leave the mod out of the cat sheet elsewhere.
