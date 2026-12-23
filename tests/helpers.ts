import { catSheets, House, LOOKAHEAD, loopList, type HabitId, type HouseSpec, type Plan, type Policy } from '../src/engine/index.ts';
import { HABITS } from '../src/content/index.ts';

/** A small ordinary house for engine tests; override what the test is about. */
export function spec(over: Partial<HouseSpec> = {}): HouseSpec {
  return {
    kind: 'free', seed: 7, address: 1, decades: 0, pace: 1, push: 1, extra: 1, loops: loopList([5, 8], 1, () => 4, () => 1),
    majors: [], minors: [], laws: [], customs: [], bylaw: null, reversed: false, sources: [], base: {},
    cats: catSheets(['cat_pudding', 'cat_professor', 'cat_dumpling', 'cat_biscuit']), gates: {},
    drafts: { pool: Object.keys(HABITS) as HabitId[], atStart: 0, perTopple: 1, cards: 3, firstCards: 0, picks: 1, keepAtMost: 8, rerolls: 0 },
    habits: [], startZoom: 'full', ...over,
  };
}

export const kit = (id: string) => ({ id, power: 1, kit: true });

export const PLAN: Plan = [
  { cat: 'cat_pudding', pos: 1, posture: 'shove' },
  { cat: 'cat_professor', pos: 2, posture: 'stare' },
  { cat: 'cat_biscuit', pos: 3, posture: 'knead' },
  { cat: 'cat_dumpling', pos: 0, posture: 'nap' },
];

/** Full automation: gives the engine something to do at every kind of event. */
export const AUTO: Policy = LOOKAHEAD;

export function played(over: Partial<HouseSpec> = {}, policy: Policy = AUTO): House {
  const h = House.start(spec(over), policy);
  h.setPlan(PLAN);
  return h;
}

/** A house with lots of money, for testing rules at one instant. */
export function rich(over: Partial<HouseSpec> = {}): House {
  const h = House.start(spec(over));
  h.setPlan(PLAN);
  h.s.cash = 1e60;
  h.refresh();
  return h;
}
