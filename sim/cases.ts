// Houses without an outer game: what the calibration and the audits play.
// A case says "this world, these majors, so many posts and shelves"; houseOf turns it into the same HouseSpec the game would build.
import { BALANCE, BYLAWS, CALLS, CAPITALS, CATS, CUSTOMS, DARES, HABITS, LAWS, PHASES, RUNS, SHELVES, TRAITS } from '../src/content/index.ts';
import { catSheets, type CatId, type CustomId, type HabitId, type HouseSpec, type LawId, type LoopSpec, type SourceUse, type TraitId } from '../src/engine/index.ts';

export interface Case {
  /** 'none' or the id of a law, custom, capital, bylaw, Dare, phase or call; two laws at once: 'law_up+law_dough' */
  world: string;
  majors: TraitId[];
  posts: number;
  /** loop numbers of the first and the last loop of a floor */
  shelves: [from: number, to: number];
  floors?: number;
  /** default: the Van of the runs */
  van?: number;
  /** majors take turns (Duplex) */
  turns?: boolean;
  /** sources of the player: Keys, souvenirs, Instincts, stamps... */
  kit?: (string | SourceUse)[];
  /** harmful or helpful extras of the house */
  minors?: string[];
  habits?: HabitId[];
  /** drafts as in the game; default none */
  drafts?: boolean;
  cats?: CatId[];
  push?: number;
  seed?: number;
  startZoom?: number | 'full';
  /** the Lean comes as early as in the game. Default: long after the nominal time, so that the push alone is measured */
  lean?: boolean;
}

/** Who stands ready: about what the player has when houses with this many posts are common. */
export function rosterOf(posts: number): CatId[] {
  return (Object.keys(CATS) as CatId[]).slice(0, posts <= 1 ? 5 : posts === 5 ? 7 : posts >= 6 ? 9 : posts);
}

interface World {
  sources: string[];
  laws: LawId[];
  customs: CustomId[];
  majors: TraitId[];
  bylaw: string | null;
  /** most shelves; later loops need more top items */
  cap: number;
  reversed: boolean;
  startZoom?: number | 'full';
}

export const idsOf = (world: string): string[] => (world === 'none' ? [] : world.split('+'));

/** The parts a world adds to a house, as in meta/spec.ts. */
export function worldOf(world: string): World {
  const out: World = { sources: [], laws: [], customs: [], majors: [], bylaw: null, cap: Infinity, reversed: false };
  const add = (id: string): void => {
    out.sources.push(id);
    if (id in LAWS) {
      out.laws.push(id as LawId);
      out.reversed ||= !!LAWS[id as LawId]!.reversed;
    } else if (id in CUSTOMS) {
      out.customs.push(id as CustomId);
      out.cap = Math.min(out.cap, CUSTOMS[id as CustomId]!.shelves ?? Infinity);
    } else if (id in CAPITALS) {
      out.cap = Math.min(out.cap, CAPITALS[id as keyof typeof CAPITALS]!.shelves);
    } else if (id in BYLAWS) {
      out.bylaw = id;
    } else if (id in PHASES) {
      const def = PHASES[id as keyof typeof PHASES]!;
      out.cap = Math.min(out.cap, def.shelves);
      out.majors.push(...(def.majors ?? []));
      for (const x of [...(def.laws ?? []), ...(def.customs ?? [])]) if (x !== 'choice') add(x);
    } else if (id in CALLS) {
      const def = CALLS[id as keyof typeof CALLS]!;
      out.reversed ||= !!def.reversed;
      out.startZoom = def.startZoom ?? 'full';
      if (def.major && def.major !== 'random') out.majors.push(def.major);
    } else if (!(id in DARES)) throw new Error(`no such world: ${id}`);
  };
  for (const id of idsOf(world)) add(id);
  return out;
}

/** The Van is the same in every run (ECONOMY E-3). */
export const vanOf = (c: Pick<Case, 'van'>): number => c.van ?? RUNS.litter![0]!.van;

/** One loop as meta/spec.ts builds it. `ease` in decades, without the x3 per Topple. */
export function loopOf(k: number, floor: number, posts: number, cap: number, ease: number): LoopSpec {
  const shelves = Math.min(k, cap);
  return { floor, shelves, need: BALANCE.need[shelves - 1]! + (k - shelves), posts, boost: BALANCE.tau ** (k - 2) * 10 ** ease };
}

/** `ease(i, k)` = decades of Topple bonus of loop i (from 0) with loop number k. */
export function houseOf(c: Case, ease: (i: number, k: number) => number): HouseSpec {
  const w = worldOf(c.world);
  const majors = [...w.majors, ...c.majors.filter((id) => !w.majors.includes(id))];
  const [from, to] = c.shelves;
  const loops: LoopSpec[] = [];
  for (let floor = 0; floor < (c.floors ?? 1); floor++) {
    for (let k = from; k <= to; k++) {
      const i = loops.length;
      const ruling = c.turns ? [majors[i % majors.length]!] : majors;
      const cap = Math.min(w.cap, SHELVES.length, ...ruling.map((id) => TRAITS[id]!.maxShelves ?? Infinity));
      loops.push(loopOf(k, floor, c.posts, cap, ease(i, k)));
    }
  }
  const plain = (id: string): SourceUse => ({ id, power: 1, kit: false });
  return {
    kind: 'free', seed: c.seed ?? 1, address: 1, decades: 0, pace: 1, push: c.push ?? 1, extra: 1, loops,
    majors, minors: [], laws: w.laws, customs: w.customs, bylaw: null, reversed: w.reversed,
    sources: [
      ...majors.map((id, i) => (c.turns ? { ...plain(id), turn: { of: majors.length, is: i } } : plain(id))),
      ...(c.minors ?? []).map(plain), ...w.sources.map(plain),
      ...(c.kit ?? []).map((x) => (typeof x === 'string' ? { id: x, power: 1, kit: true } : x)),
    ],
    base: { vanSec: vanOf(c), ...(c.lean ? {} : { leanAfter: 2 * BALANCE.loopSec }) }, cats: catSheets(c.cats ?? rosterOf(c.posts)), gates: {},
    drafts: {
      pool: c.drafts ? (Object.keys(HABITS) as HabitId[]) : [], atStart: c.drafts ? from - 2 : 0, perTopple: c.drafts ? 1 : 0,
      cards: 3, firstCards: 0, picks: 1, keepAtMost: BALANCE.houseHabits, rerolls: 0,
    },
    habits: c.habits ?? [], startZoom: c.startZoom ?? w.startZoom ?? 0,
  };
}

/** May these stand together? Exclusions are written on either side. */
export function fits(ids: readonly string[]): boolean {
  const all = { ...TRAITS, ...CUSTOMS, ...LAWS } as Record<string, { excludes?: string[] }>;
  return ids.every((a) => ids.every((b) => a === b || !(all[a]?.excludes?.includes(b) || all[b]?.excludes?.includes(a))));
}

export const MAJORS = Object.keys(TRAITS) as TraitId[];
