// The house modules directly, not through engine/index.ts: tests of the house do not need the outer game.
import { House } from '../src/engine/house/house.ts';
import { LOOKAHEAD } from '../src/engine/house/view.ts';
import { catSheets, loopList } from '../src/engine/meta/spec.ts';
import type { HabitId, HouseSpec, Mods, Plan, Policy, RuleName, RuleParams, SourceUse, Stats } from '../src/engine/types.ts';
import { HABITS, SOURCES } from '../src/content/index.ts';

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

export { candidatePlans } from '../src/engine/house/plans.ts';
export { MANUAL } from '../src/engine/house/house.ts';
export { estimateHouse, estimateLoop, explainIncome, houseView, previewSweep, rankPlans } from '../src/engine/house/view.ts';
export { catSheets, House, LOOKAHEAD, loopList };

let made = 0;
/** A source of its own with these rules or mods: engine tests do not depend on what content does with a rule. */
export function source(rules: Partial<RuleParams>, mods: Mods<Stats> = {}, major = false): SourceUse {
  const id = `${major ? 'tr' : 'mi'}_test${++made}`;
  SOURCES[id] = { rules, mods };
  return { id, power: 1, kit: false };
}

/** One house per rule, with numbers like those of the content. Used by the exactness test: no rule can be forgotten. */
export const RULE_HOUSES: Record<RuleName, () => Partial<HouseSpec>> = {
  heat: () => ({ sources: [source({ heat: { napShare: 0.25, push: 0.01 } })] }),
  sweepOrder: () => ({ sources: [source({ sweepOrder: { from: 'bottom', step: 2 } })] }),
  sweepStop: () => ({ sources: [source({ sweepStop: { sec: 15 } })] }),
  idle: () => ({ sources: [source({ idle: { posture: 'shove' } })] }),
  glass: () => ({ sources: [source({ glass: { exp: 1.3 } })] }),
  noPack: () => ({ sources: [source({ glass: { exp: 1.3 }, noPack: {} })] }),
  music: () => ({ sources: [source({ music: { every: 45 } })], habits: ['hb_sh5'] }),
  doors: () => ({ sources: [source({ doors: {} })] }),
  wetPaint: () => ({ sources: [source({ wetPaint: {} })] }),
  noise: () => ({ sources: [source({ noise: { limit: 12, decay: 3, stop: 8, rest: 30 } })] }),
  watched: () => ({ sources: [source({ watched: {} })] }),
  night: () => ({ sources: [source({ night: { day: 30, night: 90 } })] }),
  tom: () => ({ sources: [source({ tom: { every: 75 } })] }),
  dash: () => ({ sources: [source({ dash: { push: 2, sec: 30 } })] }),
  noSweep: () => ({ sources: [source({ noSweep: {}, dash: { push: 4, sec: 30 } })] }),
  landing: () => ({ sources: [source({ landing: { perTopple: 3, cap: 6 } }, { max: { keepItems: 0.5, keepRubble: 1, keepMax: 1 } })] }),
  dough: () => ({ sources: [source({ dough: { every: 10 } }, { mul: { kneadStep: 1.8 } })] }),
  rations: () => ({ sources: [source({ rations: { perLoop: 3 } })] }),
  tide: () => ({ sources: [source({ tide: { every: 60 } })] }),
  echo: () => ({ sources: [source({ echo: { delay: 15, down: true } }), { id: 'in_busy', power: 1, kit: true }] }),
  itemLimit: () => ({ sources: [source({ itemLimit: { perShelf: 13 } })] }),
  rotation: () => ({ sources: [source({ rotation: { loops: 2 } })] }),
  rest: () => ({ sources: [source({ rest: {} })], cats: catSheets(['cat_pudding', 'cat_professor', 'cat_dumpling', 'cat_biscuit', 'cat_noodle', 'cat_duchess', 'cat_tank']) }),
  buyStop: () => ({ sources: [source({ buyStop: { sec: 4 } })] }),
  buyLimit: () => ({ sources: [source({ buyLimit: { perLoop: 12 } })] }),
  buyCooldown: () => ({ sources: [source({ buyCooldown: { sec: 20 } })] }),
  onePosture: () => ({ sources: [source({ onePosture: {} })] }),
  noPosture: () => ({ sources: [source({ noPosture: { posture: 'stare' } })] }),
  exactSweeps: () => ({ sources: [source({ exactSweeps: { count: 6 } })] }),
  timeLimit: () => ({ sources: [source({ timeLimit: { sec: 700 } }, { min: { leanMul: 1 } })] }),
  fixedPlan: () => ({ sources: [source({ fixedPlan: {} })], fixedPlan: PLAN }),
  afterSweepShove: () => ({ sources: [source({ afterSweepShove: { mul: 1.45, sec: 30 } })] }),
  afterSweepCut: () => ({ sources: [source({ afterSweepCut: { cut: 2, sec: 30 } })] }),
  changedPosture: () => ({ sources: [source({ changedPosture: { bonus: 1.2 }, rotation: { loops: 1 } })] }),
};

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
  h.setPlan(PLAN, true);
  return h;
}

/** A house with lots of money, for testing rules at one instant. */
export function rich(over: Partial<HouseSpec> = {}): House {
  const h = House.start(spec(over));
  h.setPlan(PLAN, true);
  h.s.cash = 1e60;
  h.refresh();
  return h;
}
