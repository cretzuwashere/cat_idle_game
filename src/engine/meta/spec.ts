// Turns the state of the outer game into a frozen HouseSpec. The only place where outer progress becomes house numbers.
// Slice: house 1 only. The meta package adds one builder per HouseOrder kind; all of them end in makeSpec.
import { BALANCE, CATS, FIRST_HOUSE_LEAN, FIRST_HOUSE_POSTS, HABITS, RUNS } from '../../content/index.ts';
import { BASE_CAT, buildSheet } from '../sheet.ts';
import { hash } from '../rng.ts';
import type { CatId, CatSheet, HabitId, HouseSpec, LoopSpec } from '../types.ts';

/**
 * The loops of an ordinary house: shelves start..end, once per floor. `ease(k)` is E(k) of ECONOMY E-5, house 1 has none.
 * Studio Flat, The Plateau, Vertigo and the phases get list builders of their own.
 */
export function loopList(shelves: [start: number, end: number], floors: number, posts: (loop: number) => number, ease?: (k: number) => number): LoopSpec[] {
  const [start, end] = shelves;
  return Array.from({ length: (end - start + 1) * floors }, (_, i) => {
    const k = start + (i % (end - start + 1));
    const habits = i + start - 2; // Habits more than at two shelves
    const bonus = ease ? 10 ** (ease(k) - habits * BALANCE.habitCorrection) : 1;
    return { floor: Math.floor(i / (end - start + 1)), shelves: k, need: BALANCE.need[k - 1]!, posts: posts(i), boost: BALANCE.tau ** (k - 2) * bonus };
  });
}

export function catSheets(ids: CatId[]): Record<CatId, CatSheet> {
  return Object.fromEntries(ids.map((id) => [id, buildSheet(BASE_CAT, [{ id, mods: CATS[id]!.temper, power: 1 }])]));
}

/** GDD 3, 5.1 and 19: two shelves, one cat, everything else arrives with the Topples. */
export function firstHouse(seed: number): HouseSpec {
  const run = RUNS.first![0]!;
  return {
    kind: 'first', seed: hash(seed, 'house', 0, 0), address: 1, decades: 0, pace: run.pace, push: 1,
    extra: 1,
    loops: loopList(run.shelves, run.floors, (i) => FIRST_HOUSE_POSTS[i]!),
    majors: [], minors: [], laws: [], customs: [], bylaw: null, reversed: false, sources: [],
    base: { vanSec: run.van, leanAfter: FIRST_HOUSE_LEAN },
    cats: catSheets(['cat_pudding', 'cat_professor', 'cat_dumpling']),
    gates: { sweep: 1, nap: 1, stare: 2, knead: 3, cat_professor: 2, cat_dumpling: 4 },
    drafts: {
      pool: (Object.keys(HABITS) as HabitId[]).filter((id) => HABITS[id]!.from.startsWith('T:')),
      atStart: 0, perTopple: 1, cards: 3, firstCards: 0, picks: 1, keepAtMost: 99, rerolls: 0,
    },
    habits: [], startZoom: 0,
  };
}

/** The same house for somebody without your build: the comparison on the house-end card. */
export function withoutKit(spec: HouseSpec): HouseSpec {
  return { ...spec, extra: 1, sources: spec.sources.filter((x) => !x.kit), cats: catSheets(Object.keys(spec.cats) as CatId[]) };
}
