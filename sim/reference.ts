// The reference player: what "played well" means for the calibration (ECONOMY E-5), the audits and the optimizer bot.
// It compares arrangements and Sweep rules by playing the loop to its Topple with the real engine.
import {
  candidatePlans, cloneHouseState, estimateLoop, House, LOOKAHEAD, type CatId, type LoopRecord, type Plan, type Policy, type PostureId,
} from '../src/engine/index.ts';

export interface Choice {
  plan: Plan;
  policy: Policy;
  sec: number;
}

/** Ordinary play: stock by payback, Sweep at x1.4, pack from x1.5 while waiting for the Van. */
export const ORDINARY: Policy = { ...LOOKAHEAD, sweepGain: 1.4, packGain: 1.5 };
/** Other rules for Sweeps that a good player finds out per house. The first one is the default. */
export const SWEEP_RULES: Policy[] = [
  ORDINARY,
  { ...ORDINARY, sweepGain: 1.15 },
  { ...ORDINARY, sweepGain: 2.2 },
  { ...ORDINARY, sweepGain: 4 },
  { ...ORDINARY, withinTopple: 60 },
  { ...ORDINARY, onlyWhenFull: true },
];

export interface Effort {
  /** candidate plans played to the Topple */
  plans: number;
  /** rounds of changing one thing at a time */
  climb: number;
  rules: readonly Policy[];
  /** house seconds after which a try is given up */
  limit: number;
}
export const FULL: Effort = { plans: 60, climb: 4, rules: SWEEP_RULES, limit: 4000 };
export const QUICK: Effort = { plans: 24, climb: 1, rules: SWEEP_RULES.slice(0, 3), limit: 4000 };

/**
 * Tries are ranked with purchases in rounds of this many seconds: a third of the work, because a high loop has over a
 * thousand purchases. The best few are then played exactly. Measured on 96 houses: 0.1% slower than ranking exactly.
 */
const ROUGH = 8;
export const rough = (policy: Policy): Policy => (policy.stockEvery < ROUGH ? { ...policy, stockEvery: ROUGH } : policy);
const FINALISTS = 3;

const POSTURES: PostureId[] = ['shove', 'knead', 'stare', 'nap'];

/** Plans one change away: another posture, another free shelf, two cats swapped, a resting cat instead. */
export function* neighbours(h: House, plan: Plan): Generator<Plan> {
  const put = (i: number, change: Partial<Plan[number]>): Plan => plan.map((q, j) => (i === j ? { ...q, ...change } : q));
  for (let i = 0; i < plan.length; i++) for (const posture of POSTURES) if (posture !== plan[i]!.posture) yield put(i, { posture });
  for (let i = 0; i < plan.length; i++) {
    for (let pos = 0; pos < h.shelves; pos++) if (!plan.some((q) => q.pos === pos)) yield put(i, { pos });
  }
  for (let i = 0; i < plan.length; i++) {
    for (let j = i + 1; j < plan.length; j++) {
      if (plan[i]!.posture !== plan[j]!.posture) yield plan.map((q, n) => (n === i ? { ...q, cat: plan[j]!.cat } : n === j ? { ...q, cat: plan[i]!.cat } : q));
    }
  }
  const resting = (Object.keys(h.spec.cats) as CatId[]).filter((cat) => !plan.some((q) => q.cat === cat));
  for (const cat of resting) for (let i = 0; i < plan.length; i++) yield put(i, { cat });
}

/** The best way to play the present loop from here. `known` = choices worth another try (last loop, last push). */
export function bestChoice(h: House, effort: Effort = FULL, known: readonly Choice[] = []): Choice {
  const now = h.s.at;
  const { rules, limit } = effort;
  const play = (plan: Plan, policy: Policy, most: number): number => {
    const e = estimateLoop(h, plan, now, policy, most * h.spec.pace);
    return e.finished ? e.sec / h.spec.pace : Infinity;
  };
  const list: Choice[] = []; // sec = rough time
  const offer = (plan: Plan, policy: Policy, most = limit): boolean => {
    const bar = list.length < FINALISTS ? most : Math.min(most, list.at(-1)!.sec);
    const sec = play(plan, rough(policy), bar);
    if (!(sec < bar)) return false;
    list.push({ plan, policy, sec });
    list.sort((a, b) => a.sec - b.sec);
    if (list.length > FINALISTS) list.pop();
    return list[0]!.plan === plan && list[0]!.policy === policy;
  };
  for (const c of known) offer(c.plan, c.policy);
  for (const plan of candidatePlans(h, effort.plans)) offer(plan, rules[0]!);
  if (!list.length) return { plan: candidatePlans(h, 1)[0] ?? [], policy: rules[0]!, sec: Infinity };

  for (const c of list.slice(0, 2)) for (const policy of rules) if (policy !== c.policy) offer(c.plan, policy);
  for (let round = 0; round < effort.climb; round++) {
    const from = list[0]!;
    for (const plan of neighbours(h, from.plan)) offer(plan, list[0]!.policy);
    if (list[0] === from) break;
    const { plan, policy: used } = list[0]!;
    for (const policy of rules) if (policy !== used) offer(plan, policy);
  }
  let best: Choice | null = null;
  for (const c of list) {
    const sec = play(c.plan, c.policy, best ? best.sec : limit);
    if (!best || sec < best.sec) best = { ...c, sec };
  }
  return best!;
}

/** The same house with another present loop: a new Topple bonus, fewer posts. */
export function withLoop(h: House, change: Partial<House['loopSpec']>): House {
  const s = cloneHouseState(h.s);
  const loops = [...s.spec.loops];
  loops[s.loop] = { ...loops[s.loop]!, ...change };
  s.spec = { ...s.spec, loops };
  return new House(s, true);
}

/** The same house with only these cats: in Fat Crescent two houses share one team. */
export function withCats(h: House, ids: readonly CatId[]): House {
  const s = cloneHouseState(h.s);
  s.spec = { ...s.spec, cats: Object.fromEntries(Object.entries(s.spec.cats).filter(([id]) => (ids as string[]).includes(id))) as House['spec']['cats'] };
  return new House(s, true);
}

/** Plays the present loop to its Topple. null = not finished within `limit` house seconds. */
export function playOut(h: House, c: Pick<Choice, 'plan' | 'policy'>, limit = 40_000): LoopRecord | null {
  const { loop } = h.s;
  h.s.policy = c.policy;
  h.refresh();
  h.setPlan(c.plan);
  const end = h.s.at + limit;
  while (h.s.loop === loop && !h.s.done && h.next <= end) h.step();
  return h.s.loop === loop && !h.s.done ? null : h.s.log.at(-1)!;
}

/** "sh2 st3 kn4": posture and shelf, from the bottom. */
export const label = (plan: Plan): string => [...plan].sort((a, b) => a.pos - b.pos).map((q) => q.posture.slice(0, 2) + (q.pos + 1)).join(' ');

/** Which rule of SWEEP_RULES, in a few letters. */
export function ruleName(p: Policy): string {
  if (p.withinTopple !== undefined) return `late${p.withinTopple}`;
  return p.onlyWhenFull ? 'full' : `x${p.sweepGain}`;
}
