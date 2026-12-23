# Incremental math: formulas, tuning recipe, simulator requirements

Date: 2026-12-23. Author: economy research agent. Scope: math only, no theme or final numbers.

Evidence tags used below:
- **[S#]** = external source (list in section 12). Web pages were read through a summarising fetcher, so exact wording was not checked.
- **[P]** = measured in the user's two earlier games (local docs, section 9).
- **[D]** = derived here. "**[D, checked]**" = also confirmed numerically today with a small throwaway script.
- **[J]** = design judgement, a starting value to test, not a fact.
- **unverified** = not confirmed by a source or a test.

## 0. The one-page version

1. Describe every growth source by its **power** `a = ln(value multiplier) / ln(cost multiplier)`. Powers on one production chain ADD; parallel generators take the MAX.
2. `alpha` = total power inside a run. `alpha < 1` slows down (polynomial), `= 1` is exponential, `> 1` reaches infinity in finite time.
3. Resource in a run grows like `C ~ (M*t)^G` with `G = k / (1 - alpha)`, k = tiers in the chain.
4. For a prestige `P gain = (C/C0)^q`, bonus `M = P^b`: **push value** `a = q*G`, **loop gain** `L = a*b`. You want `a > 1` AND `L < 1`. So `b` must be below 1 (softcapped bonus). Plain "sqrt + linear bonus per point" cannot satisfy both.
5. The next layer sees `G_next = a / (1 - L)`. Upper layers therefore need much smaller exponents.
6. To hold a constant pace, an upgrade priced R times higher must multiply income by `R^(1 - alpha)`.
7. Tune by event gaps and run lengths measured by a bot on the real engine, not by looking at final numbers.

## 1. Cost and purchase formulas

```
cost(n)      = c0 * r^n                                   n = owned (bought) count
bulk(n,k)    = c0 * r^n * (r^k - 1)/(r - 1)
maxBuy(B,n)  = floor( log_r( B*(r-1)/(c0*r^n) + 1 ) )     then correct by +-1 (float error)
```
Sources: [S1]. The +-1 correction was needed in [P].

- Common r: 1.07 to 1.15 [S1, S7]. Higher r = fewer, chunkier buys and lower alpha.
- Bulk formulas hold only inside one cost segment. If r changes at thresholds, sum per segment and round once on the total [S1, P].
- For chained generators, price by **bought** count, not total owned [S2].
- Time between buys of one generator at a steady growth rate: `dt = T2 * ln(r)/ln(2)`, T2 = time for income to double. At T2 = 60 s: r 1.07 -> 5.9 s, 1.10 -> 8.3 s, 1.15 -> 12.1 s. N generators bought in parallel divide it by N. **[D]**

## 2. Growth inside one run

### 2.1 Power of a source

| Source | Power a |
|---|---|
| Upgrade: value x m, cost x r | `ln m / ln r` |
| Milestone x m every K units, cost ratio r | `ln m / (K ln r)` |
| Linear generator, no milestones | about 0 (only logarithmic gain) |
| Finite list of one-off upgrades | contributes only while upgrades remain |

Milestone examples, x2 every K units **[D, checked]**:

| r | K | a | Outcome |
|---|---|---|---|
| 1.15 | 25 | 0.20 | slow |
| 1.10 | 25 | 0.29 | slow |
| 1.07 | 25 | 0.41 | fair |
| 1.07 | 15 | 0.68 | fast |
| 1.07 | 10 | 1.02 | **diverges**: 1e280 after 92 simulated seconds |

Guard: every endless milestone rule needs `m < r^K`.

### 2.2 From power to time

```
one tier:     dC/dt = M*C^alpha              C ~ (M t)^(1/(1-alpha))
chain of k:   tier k makes tier k-1 ... makes C, each with power a_i
              alpha = sum(a_i)               C ~ (M t)^G,  G = k/(1-alpha)
blow-up:      alpha > 1  ->  finite time     t* = C_start^(1-alpha) / (M (alpha-1))
```
M is a multiplier applied to every tier (a pure speed-up). If it applies to one tier only, use `M^(1/k)`.
Measured exponents for chains matched to 2 decimals: (k=3, a=0.1) 4.29, (4, 0.15) 10.0, (4, 0.2) 20.0. Discrete milestone runs came out 6 to 10 % above the formula. **[D, checked]**

A chain with constant tiers and no purchases gives `sum of D_i * t^i / i!`, i.e. a polynomial that approaches e^t as tiers are added [S2].

**Consequence:** in a chain, G is very sensitive. With k = 4, moving alpha from 0.60 to 0.80 doubles G from 10 to 20. Adding a small bonus to all tiers of a chain is a large buff.

### 2.3 Keeping log10(resource) close to linear in time

`d ln C / dt = M * C^(alpha-1)`: for alpha < 1 the pace always decays, so upgrades must refill it.

```
pace-preserving upgrade:   m = R^(1 - alpha)      R = price ratio to the previous such upgrade
```
| alpha | R = 10 | R = 100 | R = 1000 |
|---|---|---|---|
| 0.2 | x6.3 | x40 | x251 |
| 0.5 | x3.2 | x10 | x32 |
| 0.8 | x1.6 | x2.5 | x4.0 |

Sensitivity (alpha 0.5, R 100, 12 steps) **[D, checked]**: exponent exactly right keeps every step at 18 s; 10 % too weak makes steps 18 -> 143 s by step 10; 10 % too strong makes them 18 -> 2.3 s. So:
- aim for a total (sources + upgrade ladder) of **0.90 to 0.97** inside a content stretch [J]. A gentle slowdown is what makes the next unlock or prestige welcome;
- never tune by eye over a few steps; errors compound geometrically;
- check total power "just under 100 %", the same rule used by Exponential Idle theory authors: below decays, above diverges [S5].

Pace target: pick decades per active hour `D(t)` for each stretch, then `T2 = 3600*log10(2)/D` seconds. D = 3 means income doubles every 6 min; D = 10 every 1.8 min. **[D]**

### 2.4 Parallel generators: avoid "newest always wins"

With equal multipliers the newest generator dominates and old ones die; different multiplier sizes and thresholds per generator make priority rotate [S1]. Tools: uneven milestones, cross-tier synergies, chains (every tier stays a factor), late re-scalers. In [P] re-scalers of x200 to x1000 were needed to keep old tiers above 5 % share.

Payback of the first unit (`c0/p0`) should rise smoothly per tier. In [P] x2 per tier collapsed weeks of content into days; x2.6 to x3.2 held.

## 3. Diminishing returns and softcaps

```
power softcap   f(x) = x                        x <= T
                f(x) = T*(x/T)^s                x > T, 0 < s < 1     continuous, never stops growing
log softcap     f(x) = T*(1 + ln(x/T))          x > T                very strong
hyperbolic      f(x) = Lmax * x/(x + h)         for percentages with a real ceiling (cost cuts, crit, cooldown)
additive group  1 + sum(b_i)                    for sources with no count limit
```
- A power softcap multiplies the source's **power** by s beyond T. That is the clean way to repair alpha or loop gain.
- Cost reduction must be hyperbolic or clamped: a discount near 100 % is infinite production.
- Rule from [P], keep it: unbounded counts (points, achievements, repeatables) go in additive groups or behind a softcap, never as raw multiplicative factors; finite hand-made upgrades may multiply.
- Feedback edges (A boosts B, B boosts A): additive loop with round-trip gain g sums to `1/(1-g)`; reject g >= 1 and reject multiplicative loops [P].
- Show active softcaps in the UI. Do not stack many: use one knee per source and prefer changing the base formula. One game built around softcaps is notable for having five of them on one value [S9].
- Kittens Game reportedly uses "linear to 75 % of the limit, then hyperbolic to the limit": **unverified** (not found today).

## 4. Prestige formulas

### 4.1 Families

| Form | Formula | To double currency | Behaviour |
|---|---|---|---|
| Root | `(C/C0)^q` | earn `2^(1/q)` times more | real push decision; default choice |
| Log | `c*log10(C/C0)` | square C/C0 | flattens fast; good for skill points |
| Threshold | +1 at `C0*g^n` | equals log with base g | clear goals, good for structural layers |
| Triangular | `(sqrt(1+8C/C0)-1)/2` | about x4 | like q = 0.5 |

Published examples [S3]: AdVenture Capitalist `150*sqrt(life/1e15)`; Cookie Clicker cube root of `life/1e12` (x8 to double); Realm Grinder triangular on max coins; Egg, Inc. `(run/1e6)^0.14` (about x128 to double). Reference only, do not copy values.

Antimatter Dimensions' `10^(log10(x)/308 - 0.75)` [S4] looks logarithmic but is algebraically a root: `x^(1/308) * 10^-0.75`. A tiny exponent suits a game whose G is huge. **[D]**

Basis: **run** = independent runs, repeatable; **lifetime** or **max** = repeating the same point yields little or nothing [S3]. If currency is run-based, subtract any starting capital given to the player from the metric, or instant resets print currency [P].

### 4.2 When is it right to reset?

Reset when the gain rate stops rising: `d/dt ln(P_after) = ln(P_after/P_before) / (t + overhead)`. For gain ~ `t^a` with no overhead, the best gain fraction x solves `(1+x) ln(1+x) = a x` **[D, checked]**:

| a = q*G | best x (gain / owned) |
|---|---|
| <= 1.0 | **0: reset spam is optimal** |
| 1.2 | +46 % |
| 1.3 | +73 % |
| 1.4 | +105 % |
| 1.5 | +140 % |
| 2.0 | +390 % |
| 3.0 | +1580 % |

A common player rule is +50 % to +200 % [S6]; that matches a = 1.2 to 1.65. **Target a = 1.3 to 1.5** [J].
Rebuild overhead pushes x up: with overhead equal to 20 % of the time needed for x = 1, a = 1.0 gives x = 0.70 and a = 1.4 gives 1.75.

### 4.3 Loop gain and run length

With bonus `M = P^b`, `L = a*b`:
```
income speed-up per reset      f   = (1+x)^b            aim 1.4 to 2.0 [J]
run-length ratio               rho = (1+x)^((1-L)/a)    [D, checked to 4 decimals]
L < 1 runs lengthen, L = 1 constant, L > 1 runs shrink to zero (runaway)
number of runs from t1 to tn   n   = 1 + ln(tn/t1)/ln(rho)
total time of those runs       T   = (rho*tn - t1)/(rho - 1)
solve for ratio                rho = (T - t1)/(T - tn)
solve for bonus exponent       L   = 1 - a*ln(rho)/ln(1+x),   b = L/a
```
**Why sqrt plus "+X % per point" misbehaves:** a linear bonus has b = 1, so L = a. Either a <= 1 (reset spam) or L > 1 (runaway). [P] saw both sides: 2 to 4 minute treadmill runs, and 63 billion points by day 30 before the exponent was cut. Fix with a softcapped bonus (b about 0.45 to 0.65), or spend points on a finite shop, or both.

First resets are special: for small P, `1 + beta*P` behaves differently from `P^b`. Choose beta so that reset 1 cuts time to the same point by 30 to 50 %. In [P], +2 % per point gave 3.8 % (pointless) and +30 % gave 31 %.

### 4.4 Composing layers

A whole epoch of layer 1 behaves like one run of layer 2 **[D, checked]**:
```
P1(epoch) ~ (M2 * T)^G2        G2 = a1/(1 - L1)
a2 = q2*G2,  L2 = a2*b2        general: G[j+1] = a[j]/(1 - L[j]),  a[j] = q[j]*G[j]
if M2 also multiplies P1 gain by M2^e, multiply L2 by (1 + e/a1)
```
With a1 = 1.4: L1 = 0.70 -> G2 4.7; 0.80 -> 7.0; 0.90 -> 14; 0.95 -> 28. A small buff to layer 1 can therefore send layer 2 over the edge. **After any change in a lower layer, recompute every layer above it.**

Extra layer-1 resets needed per further layer-2 reset: `ln(1+x2) / (q2 * ln(1+x1))`, about `1/q2` when x1 = x2. In a test with q2 = 0.13 each epoch needed 7 to 8 more resets than the last (13 rising to 73) and its first runs fell below one minute. So:
- keep L1 at **0.60 to 0.80**, not 0.9 [J], so q2 can stay near 0.25 to 0.4;
- each new layer must automate, skip or keep part of the one below.

### 4.5 Give layers different jobs

If all layers only multiply income, they collapse into one multiplier. Suggested split [J]:

| Layer | Changes | Math role |
|---|---|---|
| 1 | income multiplier, first automation | M in the loop |
| 2 | choice of build or level type, keeps some of layer 1 | changes which a_i are active |
| 3 | rules: new chain tier, different caps | raises k or T, finite steps only |
| 4 | long goal, challenges, ending | mostly unlocks, very weak multiplier |

Exponent bonuses (`income^1.05`) change alpha directly. Allow only constant, finite, hand-placed ones, and recompute G after each.

## 5. Procedural levels

- Level cost `H(n) = H0*h^n`; clear time `H(n)/DPS`. Highest level reached is about `log_h(C)`, so a reward `u^n` is a root prestige with `q = ln u / ln h`. Include it in the loop-gain sum. **[D]**
- Give each trait a budget: a trait that weakens one strategy must strengthen another. Traits may change multipliers, thresholds or available tiers. Avoid traits that change exponents, unless bounded.
- Par time: for each seed, run the bot and record `par = best time over strategies`. Accept a seed if par is within 0.7 to 1.5 of the target for its depth, else reroll with `seed+1` deterministically [J].
- Difference test: across archetypes the best strategy must change. Require that no strategy is best on more than about 50 % of seeds and that using the wrong one costs at least 25 % time [J].
- Levels must not be farmable at low depth: reward per minute must rise with depth up to the player's frontier.

## 6. Pacing targets

"Waiting" is not content, and a purchase that is always "max all" stops being a decision [S8]. So count **distinct events**: first-time unlock, new mechanic, new level archetype, new automation, prestige-tree choice, challenge done, first purchase of a tier. Exclude repeat unit buys and re-earned milestones.

Starting gap limits between distinct events, active play [J]:

| Stretch | Typical gap | Hard maximum | Events needed |
|---|---|---|---|
| 0 to 10 min | 45 s | 2 min | about 13 |
| 10 to 60 min | 2.5 min | 6 min | about 20 |
| 1 to 6 h | 6 min | 15 min | about 50 |
| 6 to 24 h | 12 min | 25 min | about 90 |

Total: about **170 distinct events for 24 h**. If the content list is shorter, numbers cannot fix it; only waiting would fill the gap.

Other targets:
- First purchase under 15 s (hard limit 60 s); first automation around 3 min; the next goal always visible with a time estimate.
- First prestige 35 to 55 min for the active profile and under 75 min for a casual one [J]. One developer's 30-minute games use 10 to 15 min [S10]; that is for much shorter games.
- A single step should change the number by at least about 20 % to be felt; 1 % is not noticed [S11].
- Every reset regains the previous peak in 50 % to 70 % of the previous run's time (this is 1/f for f = 1.4 to 2.0, section 4.3).

## 7. Tuning recipe

1. **Write the time budget first.** Hours per layer, first and last run length (t1, tn), sum of at least 26 to 30 h so 24 h survives tuning. Exclude offline time.
2. **List distinct events** on that timeline (section 6). Fix holes with content before touching numbers.
3. **Pick a and x** per layer: a = 1.4, x = 1.0 to 1.5.
4. **Solve** rho, then L, b, n with section 4.3. Check that n (resets) is fun: 5 to 10 manual resets per layer [J].
5. **Choose the run model**: k and the powers a_i, giving alpha and G. Keep intrinsic alpha at 0.4 to 0.75 so upgrades matter.
6. **Set q1 = a/G1**, then G2, q2, and so on upward.
7. **Price the upgrade ladder**: choose R from the event gap and pace, then `m = R^(1-alpha)`, slightly weaker (total 0.90 to 0.97).
8. **Set anchors from the simulator**: C0 of each prestige = resource the bot holds at the wanted time. Never guess anchors.
9. **Simulate, then change one knob at a time**, bottom layer first. Knob order: anchors, then multipliers, then bonus exponent b, then q. Touch r and milestones last because they move G for every layer above.
10. **Stress**: all profiles, +-10 % on each main parameter, single-strategy bots, no-X scenarios (section 8).
11. **Freeze** and store results as regression bounds.

Worked example (arithmetic only, not final numbers): a = 1.4, x = 1.5, L = 0.65 gives b = 0.46, speed-up x1.53, rho = 1.26. Runs from 12 to 45 min: about 7 runs, 2.9 h, plus the first 40 min run. Then G2 = 1.4/0.35 = 4.0 and q2 = 0.35, needing about 3 more layer-1 resets per later layer-2 reset. For G1 = 2.8, q1 = 0.5.

Quick fixes:

| Symptom | First knob |
|---|---|
| Wall at one point | add an event or upgrade there; else lower its anchor |
| Whole layer slows too fast | raise b (L up) slightly |
| Runs shrink every reset | lower b; check lower-layer G |
| Upper layer explodes after a lower buff | lower q of the upper layer |
| Resets feel pointless | raise beta for the first few points |
| Best play is reset spam | raise a above 1.2, or add a threshold |

## 8. Simulator requirements

**Must**
1. Drive the **real engine and real config**; no reimplemented math. [P]'s analytic model missed a blocker that the real-engine run found.
2. Headless, deterministic (fixed seed, no wall clock), same output for same input.
3. Variable step: jump to the next event (affordable purchase, buff end, level clear) with a maximum step; report active time and offline time **separately**.
4. Model rebuying after a reset; without it run-2 speed is meaningless [P].
5. Profiles: optimal-ish, active human (reaction delay, buys every few seconds, misses some events), casual, mostly idle, poor buyer (most expensive affordable), and single-strategy bots.
6. Log per event: active time, log10 of each resource, income, multiplier breakdown, layer, level seed.
7. Export realistic saves at checkpoints for the admin panel.

**Purchase evaluation**
```
score(item) = max(0, cost - bank)/G + cost/dG       lower is better;  dG = G_after - G_before
```
- With an empty bank this is the paper's efficiency score `y/x + y/G`; greedy on it is within `1 + O(1/log M)` of optimal for increasing costs, while plain best gain/cost can be bad [S12].
- Get dG by applying the purchase to a cloned state, so milestones, synergies and softcaps are counted.
- Also score **bundles** "buy up to the next milestone", or the bot never sees milestone value.
- In a chain, income now is the wrong measure: upper tiers pay later. Score by resource projected at a horizon H (for example 10 to 25 % of the remaining run) and pick the largest gain. **[D]**
- Stop buying near the end of a run when `cost > dG * time_left`.
- Purchases that do not raise income (automation, unlocks) need explicit rules or value tables; greedy never buys them.
- Prestige rule: track `ln(P_after/P_before)/(t + overhead)` and reset when it peaks. Also sweep fixed x of 0.5, 1, 2, 4 and keep the best, because greedy per-layer timing ignores upper layers.

**Report**
- time of each event and the largest gap per stretch; time to each layer; resets and run lengths; decades per hour; income share per source; total hours to end of content.

**Acceptance checks** (bounds from sections 4 and 6): end of content over 24 h active for the active profile; gaps under the hard maximum; run ratios within 0.9 to 1.5; no source under 5 % or over 70 % of useful power for a whole layer [J]; best single-strategy bot at least 25 % slower than the mixed bot [J]; optimal-ish profile not below about 60 % of the active human's time [J].

## 9. Lessons from the two earlier games [P]

Fable Idler (`C:\Projects\Games\Fable Idler\ai-memory\03, 11, 13, 14`), Purrpetuity (`C:\Projects\Games\Fable Cat Idler\.orchestrator\economy\`, `validation\balance-verdict.md`):

| What broke | Why | Rule for us |
|---|---|---|
| Whole economy frozen for days after a reset | A converter survived the reset and drained all income (demand far above production); 5 of 7 failed checks | Converters take a **share of income**, or halt; simulate every persistent item right after each reset |
| 71 % of income from random clicks | Bonus of 900 s of income every 4 min; fixed at 45 s | Lump share = `lump seconds / mean interval`; keep under 10 to 20 % |
| Pace far hotter than the model | 10 min lump every 11.5 min = +87 % | Include every lump, buff and achievement in the model |
| Publish runs of 2 to 4 min | sqrt gain with linear bonus | Loop gain below 1 (4.3) |
| 63 billion points by day 30 | Same root on a far larger resource | Re-solve q when the resource range grows; joined roots 1/2, 1/6, 1/12 repaired it |
| Weeks of content gone in 3 days | Payback only x2 per tier, nearly flat deep costs, cheap gates | Payback about x3 per tier; price gates from simulated income |
| Free currency by instant reset | Starting capital counted as earned | Subtract seeded capital |
| Second layer hurt players for days | It wiped automation and shop; income fell from 2.7e13/s to 2.1e5/s | A new layer must recover its previous peak quickly and keep some automation |
| "Time to next purchase" was always about 0 | Something cheap is always affordable | Measure gaps between **distinct events** |
| x2 on one old generator never bought | Poor return against global upgrades | Test that every upgrade is bought by some reasonable profile |
| Gaps of up to 108 h while saving for a gate | No new content in that stretch | Fix with content, not cheaper prices |
| Late 1.0x or 4.95x "speed-up" readings | Metric mixed offline gaps with play | Measure in active time |

## 10. Failure modes and detection tests

| Failure | Test | Fail when |
|---|---|---|
| Divergence in a run | `alphaHat` = slope of ln(income) against ln(resource) over a sliding 2 to 3 decades, envelope including upgrades | above 1.0 for more than 2 decades |
| Finite-time blow-up | decades per hour | rises 3 windows in a row, or doubles inside one stretch |
| Wall | largest distinct-event gap; decades per hour | gap over the hard maximum, or pace under 40 % of the stretch median |
| Runaway loop | `Lhat`: restart a run with M x1.1 and the same duration; `Lhat = change in ln(new M) / ln 1.1`, using run gain only | above 0.95; warn above 0.85 |
| Shrinking runs | ratio of consecutive optimal run lengths | under 0.9 three times |
| Reset spam | bot sweep over x including very small values | best x under 0.3 |
| Pointless reset | time to previous peak, before against after | improvement under 25 % |
| Layer interaction | +10 % income everywhere, compare total time | total time changes over 25 % |
| Dominant source | remove each source in turn | removal changes time under 2 % (useless) or over x3 (mandatory) |
| Dominant strategy | single-strategy bots per level archetype | one bot within 10 % of the best everywhere |
| Deadlock | after each reset and unlock, run 5 min with the poor-buyer bot | no purchase possible |
| Net-negative reset | power 30 active min after the reset against before | lower than before |
| Offline exploit | N short absences against one long absence | differ by more than 2 % |
| Endless milestone | static config check | `m >= r^K` or total chain power >= 1 |
| Bad numbers | scan of every state value | NaN, Infinity, negative, or a decreasing lifetime total |

The first check to automate is the static one: compute alpha, G, a and L for each layer from config and fail the build if a rule in section 0 is broken.

## 11. Offline progress and very large numbers

**Offline**
- Reuse the online tick with fewer, longer steps: `dt = remaining / remainingTicks`. Antimatter Dimensions does this, with a 50 ms base step and a tick limit [S4].
- Euler steps understate chains. For a 4-tier chain: 10 steps gave 50 % of the exact result, 100 gave 94 %, 1000 gave 99.4 % **[D, checked]**. Better: update each tier with the Taylor sum `D_i += D_(i+1) dt + D_(i+2) dt^2/2 + ...`, which is exact while multipliers stay constant.
- Split steps at buff ends, caps and automation purchases.
- Offline rate e with `C ~ (M t)^G` means a loss of `e^G`, not e: 50 % speed at G = 10 gives 0.1 % of the resource. Define offline efficiency as **time credited** and show it that way. **[D]**
- Cap the time (8 to 24 h). Negative elapsed time gives 0 and must not move the saved timestamp back [P].
- The 24 h content claim must hold with offline off.

**Numbers**
- Native double: up to about 1.8e308, integers exact to about 9.0e15. Fastest and simplest.
- break_infinity.js: up to about 1e(9e15), speed over accuracy; its author claims large speed-ups over decimal.js [S13]. break_eternity.js: far larger range, similar speed (within 2x), but log functions return a Decimal [S14].
- Decide once from the decade budget: `sum over stretches of D(t) * hours`, for the largest single resource. If the peak with a 1.3x margin stays below 1e280, use doubles. Otherwise use a library from day one, behind one number module; retrofitting touches saves, formatting and every formula. [J]
- Compute costs in logs when `r^n` could overflow. Compare with a relative epsilon. `floor` of a root needs a small guard (`1e6^(1/6)` gives 9.999...) [P].
- Format with suffixes, then scientific; 3 significant digits.

## 12. Sources (read 2026-12-23)

- [S1] Pecorella, Math of Idle Games I: https://www.gamedeveloper.com/design/the-math-of-idle-games-part-i
- [S2] Part II (chains): https://www.gamedeveloper.com/game-platforms/the-math-of-idle-games-part-ii
- [S3] Part III (prestige): https://www.gamedeveloper.com/design/the-math-of-idle-games-part-iii
- [S4] Antimatter Dimensions source (formulas, offline): https://raw.githubusercontent.com/IvarK/AntimatterDimensionsSourceCode/master/src/game.js (studied for ideas only; do not copy code)
- [S5] Exponential Idle guides, balancing a theory: https://exponential-idle-guides.netlify.app/ct-creation/day-5
- [S6] Pecorella, Quest for Progress, GDC Europe 2016: https://www.slideshare.net/slideshow/quest-for-progress-gdc-europe-2016/65405507
- [S7] Numbers Getting Bigger: https://code.tutsplus.com/numbers-getting-bigger-the-design-and-math-of-incremental-games--cms-24023a
- [S8] The Paper Pilot, What is Content?: https://code.incremental.social/thepaperpilot/pages/src/branch/master/site/garden/guide-to-incrementals/what-is-content/index.md
- [S9] TV Tropes, Too Many Softcaps (search excerpt only): https://www.tvtropes.org/pmwiki/pmwiki.php/VideoGame/TooManySoftcaps
- [S10] 7 idle games in 30 days: https://dev.to/aguier/i-built-7-idle-games-in-30-days-what-i-learned-about-incremental-design-5d3f
- [S11] Guan, Idle Game Design Principles: https://ericguan.substack.com/p/idle-game-design-principles
- [S12] Demaine et al., Cookie Clicker: https://ar5iv.labs.arxiv.org/html/1808.07540
- [S13] break_infinity.js (search excerpt only): https://patashu.github.io/break_infinity.js/index.html
- [S14] break_eternity.js: https://github.com/Patashu/break_eternity.js
- Also read: Idle Idol balancing (one global value drives all costs; equal cooldowns balanced on paper but felt bland): https://gamedeveloper.com/design/balancing-tips-how-we-managed-math-on-idle-idol ; a Kittens Game economy model (convert resources to one common unit, diversify): https://freethoughtblogs.com/atrivialknot/2024/11/16/my-economic-simulation-of-spacefaring-kittens

## 13. Limits and open questions

- The scaling laws assume long runs and smooth power laws. Early game (clicks, few units, `1 + beta*P`) must be simulated directly.
- The layer formulas were tested on an abstract model, not on a game with levels, buffs or shops. Finite shops lower the loop gain once bought out.
- No published source was found that gives event-gap limits for 24 h incrementals; section 6 is judgement to confirm by playtest.
- Twisty Infinity's own numbers are not covered here (another agent has the references).
