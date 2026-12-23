// Plays one whole house (no outer game) in the style of a profile: plan and Sweep rule per loop, Habits from the drafts.
// Used by the audits. The bots of the full game use the same styles, but act through dispatch.
import { candidatePlans, estimateLoop, House, rng, type HabitId, type HouseSpec, type LoopRecord, type Plan, type Policy, type PostureId } from '../src/engine/index.ts';
import { bestChoice, FULL, label, neighbours, ORDINARY, QUICK, rough, ruleName, withLoop, type Choice, type Effort } from './reference.ts';
import { BALANCE } from '../src/content/index.ts';

export interface Style {
  id: 'optimizer' | 'active' | 'casual';
  /** seconds between two looks: rounds of buying by hand */
  react: number;
  /** seconds until a possible Topple is pressed, and to think after a house */
  topple: number;
  house: number;
  /** `rules`: the first one ranks the plans; the others are tried with the chosen plan */
  effort: Effort;
  /** picks one of the n best plans */
  among: number;
  /** a loop that looks slow (over the nominal time): moves one cat so many times and keeps what makes the clock beside the goal run shorter */
  moves?: number;
  /** compares Habit cards by playing them */
  lookahead: boolean;
  /** all cats in this posture */
  only?: PostureId;
}
/**
 * Playing worse on purpose, to see that waiting for the Lean is no strategy: never sweeps, only shoves, or both with any Habit.
 * ECONOMY E-14: each must take at least 1.5 times as long as the same player at his best.
 */
export type Way = 'nosweep' | 'shove' | 'waits';
export const WAYS: readonly Way[] = ['nosweep', 'shove', 'waits'];
export function lazy(style: Style, way: Way | undefined): Style {
  if (!way) return style;
  return {
    ...style, ...(way === 'nosweep' ? {} : { only: 'shove' }), ...(way === 'waits' ? { lookahead: false } : {}),
    effort: { ...style.effort, rules: way === 'shove' ? style.effort.rules : [{ ...style.effort.rules[0]!, sweep: false }] },
  };
}
const rule = (sweepGain: number): Policy => ({ ...ORDINARY, sweepGain });
/** ECONOMY E-10. */
export const STYLES: Record<Style['id'], Style> = {
  optimizer: { id: 'optimizer', react: 2, topple: 4, house: 20, effort: { ...FULL, plans: 36, climb: 2 }, among: 1, lookahead: true },
  active: { id: 'active', react: 4, topple: 8, house: 45, effort: { ...QUICK, plans: 36, climb: 0, rules: [rule(1.4), rule(4)] }, among: 3, moves: 20, lookahead: true },
  casual: { id: 'casual', react: 15, topple: 25, house: 120, effort: { ...QUICK, plans: 16, climb: 0, rules: [rule(2)] }, among: 8, lookahead: false },
};

export interface Played {
  loops: (LoopRecord & { k: number; plan: string; rule: string; zoomAtStart: number })[];
  /** house seconds without the pauses of the player */
  sec: number;
  habits: HabitId[];
  finished: boolean;
}

/**
 * Union Rules: who works now rests in the next loop. A player who sends everybody has nobody left then, so half of the team
 * works at a time, and all of the rested ones in the last loop.
 */
export function halfTeam(h: House): House {
  if (h.spec.bylaw !== 'by_union' || h.s.loop === h.spec.loops.length - 1) return h;
  return withLoop(h, { posts: Math.min(h.loopSpec.posts, Math.ceil(Object.keys(h.spec.cats).length / 2)) });
}

/** The style's choice for the present loop. `known` = plans worth another try. */
export function choose(house: House, style: Style, key: string, known: readonly Choice[] = []): Choice {
  const h = halfTeam(house);
  if (style.among === 1) return bestChoice(h, style.effort, known);
  const policy = style.effort.rules[0]!;
  const limit = style.effort.limit * h.spec.pace;
  const time = (plan: Plan, rule: Policy, most = limit): number => {
    const e = estimateLoop(h, plan, h.s.at, rough(rule), most);
    return e.finished ? e.sec / h.spec.pace : Infinity;
  };
  const plans = candidatePlans(h, style.effort.plans).map((p) => (style.only ? p.map((q) => ({ ...q, posture: style.only! })) : p));
  const ranked = [...known.map((c) => c.plan), ...plans]
    .map((plan): Choice => ({ plan, policy, sec: time(plan, policy) })).sort((a, b) => a.sec - b.sec);
  const best = ranked.slice(0, style.among).filter((c) => c.sec < Infinity);
  let mine = best[rng(h.spec.seed, style.id, 'plan', key).int(best.length)] ?? { plan: ranked[0]?.plan ?? [], policy, sec: Infinity };
  // the slider for Sweeps: moved where the house asks for it (few Zoomies: Winterland, Early Night)
  for (const other of style.effort.rules.slice(1)) {
    const sec = time(mine.plan, other, Math.min(limit, mine.sec * h.spec.pace));
    if (sec < mine.sec * 0.95) mine = { ...mine, policy: other, sec };
  }
  if (style.moves && mine.sec > BALANCE.loopSec) {
    const dice = rng(h.spec.seed, style.id, 'moves', key);
    let next = [...neighbours(h, mine.plan)];
    for (let i = 0; i < style.moves && next.length; i++) {
      const plan = next.splice(dice.int(next.length), 1)[0]!;
      const sec = time(plan, mine.policy, Math.min(limit, mine.sec * h.spec.pace));
      if (sec < mine.sec) { mine = { ...mine, plan, sec }; next = [...neighbours(h, plan)]; }
    }
  }
  return mine;
}

/** Which card, and what to drop for it. plan = null: as the cats sit now. null = keep the old set. */
export function chooseHabit(h: House, style: Style, plan: Plan | null): { card: number; drop: HabitId | null } | null {
  const draft = h.s.drafts[0];
  if (!draft) return null;
  const { habits } = h.s;
  if (!style.lookahead) {
    const r = rng(h.spec.seed, style.id, 'habit', draft.no);
    return { card: r.int(draft.cards.length), drop: h.dropNeeded ? habits[r.int(habits.length)]! : null };
  }
  const time = (change: (copy: House) => void): number => {
    const copy = h.fork();
    change(copy);
    return estimateLoop(copy, plan, copy.s.at, rough(style.effort.rules[0]!), style.effort.limit * h.spec.pace).sec;
  };
  let best: { card: number; drop: HabitId | null; sec: number } | null = null;
  // the Habit that is missed least goes first
  const drop = h.dropNeeded
    ? habits.map((id) => ({ id, sec: time((copy) => copy.takeHabit(draft.cards[0]!, id)) })).sort((a, b) => a.sec - b.sec)[0]!.id : null;
  draft.cards.forEach((id, card) => {
    const sec = time((copy) => copy.takeHabit(id, drop));
    if (!best || sec < best.sec) best = { card, drop, sec };
  });
  if (drop && best && time(() => {}) <= (best as { sec: number }).sec) return null; // the old set is better
  return best;
}

/** One loop, from its first second to its Topple: seats, Habits, seats again, then the policy plays. null = not finished in `limit` seconds. */
export function playLoop(h: House, style: Style, limit: number, known: Choice[]): Choice | null {
  const { loop } = h.s;
  let choice = choose(h, style, `${loop}`, known);
  let took = false;
  while (h.s.drafts.length) {
    const pick = chooseHabit(h, style, choice.plan);
    if (pick && h.pickHabit(pick.card, pick.drop).ok) took = true;
    else h.skipDraft();
  }
  if (took) choice = choose(h, style, `${loop}b`, [choice]);
  h.s.policy = { ...choice.policy, stockEvery: style.react };
  h.refresh();
  h.setPlan(choice.plan);
  const end = h.s.at + limit;
  // drafts that open during the Van wait are answered at the start of the next loop
  while (h.s.loop === loop && !h.s.done && h.next <= end) h.step();
  return h.s.loop === loop && !h.s.done ? null : choice;
}

export function playHouse(spec: HouseSpec, style: Style, limit = 20_000): Played {
  const h = House.start(spec);
  const loops: Played['loops'] = [];
  let known: Choice[] = [];
  while (!h.s.done) {
    const { loop, zoom: zoomAtStart } = h.s;
    const choice = playLoop(h, style, limit, known);
    if (!choice) return { loops, sec: h.s.at, habits: h.s.habits, finished: false };
    loops.push({ ...h.s.log.at(-1)!, k: loop, plan: label(choice.plan), rule: ruleName(choice.policy), zoomAtStart });
    known = [choice];
  }
  return { loops, sec: h.s.at, habits: h.s.habits, finished: true };
}
