// Which Habits can do something in this house (D-016). Derived from the numbers a Habit changes and from what the
// rules of the house make impossible (Rule.voids), never from content ids.
import { HABITS } from '../../content/index.ts';
import type { HabitId, Need, PostureId, RuleUse, Stats } from '../types.ts';
import type { House } from './house.ts';
import { RULES } from './rules.ts';

const POSTURE_IDS: readonly PostureId[] = ['shove', 'knead', 'stare', 'nap'];
const OPS = ['add', 'mul', 'max', 'min'] as const;

/** What must be possible for a number to matter. All of it; empty = it always matters. */
const NEEDS: Record<keyof Stats, readonly Need[]> = {
  push: [], vExp: [],
  zoomSec: ['charge'], zoomMin: ['charge'], zoomBank: ['charge'], zoomStart: ['spend'], zoomRefill: ['charge', 'topple'], zoomPerBuy: ['charge'],
  sweepCost: ['sweep', 'paid'], chainCost: ['sweep', 'paid'], chainSec: ['sweep', 'paid'],
  sMul: ['sweep'], sAdd: ['sweep'], sFirst: ['sweep'], sHigh: ['sweep', 'high'], sUnderTop: ['sweep'], sStare: ['sweep', 'stare'], sMax: ['sweep'],
  splashUp: ['sweep'], splashDown: ['sweep'], domino: ['sweep'], stacks: ['sweep'], phantom: ['sweep'],
  keepRubble: ['topple'], keepMax: ['topple'], pack: ['sweep', 'topple'], keepItems: ['topple'],
  shove: ['shove'], shoveCap: ['shove'], shoveShelf: ['shove'], shoveMemory: ['shove', 'sweep'], shoveUp: ['shove'], shoveTeam: ['shove', 'pair'],
  kneadStep: ['knead'], kneadCap: ['knead'], kneadEvery: ['knead'], kneadStart: ['knead'], kneadKeep: ['knead', 'sweep'], kneadFree: ['knead'],
  kneadPurr: ['knead', 'charge'],
  stare: ['stare', 'pair'], stareFar: ['stare', 'pair'], stareSelf: ['stare', 'pair'], stareShove: ['stare', 'shove', 'pair', 'mixed'], stareStare: ['stare', 'pair'],
  napRate: ['nap', 'charge'], napHalf: ['nap', 'charge'], napFull: ['nap', 'charge'], napPush: ['nap'], napPile: ['nap', 'charge', 'pair'],
  napStare: ['nap', 'pair'],
  catItems: [], alone: [], perItem: [], perItemSwept: ['sweep'], perSweep: ['sweep'], quartet: ['four'], oneMind: [],
  dawn: [], dawnSec: [], earlySec: [], lastLoop: [],
  topCut: [], stareCut: ['stare'], allCut: [], highCost: [],
  vanSec: [], leanAfter: ['lean'], leanFalls: ['lean'], leanEvery: ['lean'], leanMul: [],
};

/** Everything that cannot happen, or cannot matter, from this loop to the end of the house. */
function impossible(h: House): Set<Need> {
  const { spec, loop } = h.s;
  const rest = spec.loops.slice(loop);
  const last = spec.loops.length - 1;
  const out = new Set<Need>();
  for (const x of POSTURE_IDS) if ((spec.gates[x] ?? 0) > last) out.add(x).add('four');
  if ((spec.gates.sweep ?? 0) > last) out.add('sweep');
  if (rest.every((l) => l.posts < 2)) out.add('pair');
  if (rest.every((l) => l.posts < 4)) out.add('four');
  if (rest.every((l) => l.shelves < 6)) out.add('high'); // the fifth goods can be swept when a sixth is the goal
  if (rest.length < 2) out.add('topple');
  if (h.st.leanMul <= 1) out.add('lean');
  const boo = Object.values(spec.cats).some((cat) => cat.ignoreMajor);
  for (const r of h.rules) {
    if (!r.impl.voids || !lasts(h, r) || (r.major && r.impl.catWorks && boo)) continue; // a cat that does not care can still use it
    for (const x of r.impl.voids(h, r.p)) out.add(x);
  }
  // Zoomies pay for Sweeps and Dashes; Dream Pushing likes them stored
  if ((out.has('sweep') || out.has('paid')) && !h.dashRule && !h.st.napPush) out.add('charge').add('spend');
  return out;
}

/** In a Duplex a rule may only hold in every second loop. */
function lasts(h: House, r: RuleUse): boolean {
  const turn = h.s.spec.sources.find((x) => x.id === r.source)?.turn;
  return !turn || h.s.spec.loops.every((_, i) => i < h.s.loop || i % turn.of === turn.is);
}

/** Of these Habits, the ones that would change anything. */
export function usefulHabits(h: House, ids: HabitId[]): HabitId[] {
  const gone = impossible(h);
  const possible = (needs: readonly Need[]) => !needs.some((x) => gone.has(x));
  return ids.filter((id) => {
    const { posture, mods = {}, rules = {} } = HABITS[id] ?? {};
    if (posture && gone.has(posture)) return false;
    if (Object.keys(rules).some((name) => possible(RULES[name as keyof typeof RULES].needs ?? []))) return true;
    return OPS.some((op) => (Object.entries(mods[op] ?? {}) as [keyof Stats, number][]).some(([key, x]) => {
      const now = h.st[key];
      const then = op === 'add' ? now + x : op === 'mul' ? now * x : op === 'max' ? Math.max(now, x) : Math.min(now, x);
      return then !== now && !gone.has(key) && possible(NEEDS[key]);
    }));
  });
}

/** What a Habit is about: its own posture, and everything that its numbers and rules need. */
function subjects(id: HabitId): Need[] {
  const { posture, mods = {}, rules = {} } = HABITS[id] ?? {};
  return [
    ...(posture ? [posture] : []),
    ...OPS.flatMap((op) => (Object.keys(mods[op] ?? {}) as (keyof Stats)[]).flatMap((key) => NEEDS[key])),
    ...(Object.keys(rules) as (keyof typeof RULES)[]).flatMap((name) => RULES[name].needs ?? []),
  ];
}

/**
 * Of these Habits, the ones about things a new player has met when a draft opens in this loop (D-024): the Sweep and Zoomies
 * from the loop that brings them, a posture only after a whole loop with it.
 */
export function familiarHabits(h: House, ids: HabitId[], loop: number): HabitId[] {
  const { gates } = h.s.spec;
  const met = (x: Need): boolean => {
    if (x === 'sweep' || x === 'charge' || x === 'spend') return loop >= (gates.sweep ?? 0);
    const gate = POSTURE_IDS.includes(x as PostureId) ? gates[x as PostureId] ?? 0 : 0;
    return !gate || loop > gate;
  };
  return ids.filter((id) => subjects(id).every(met));
}
