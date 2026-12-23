// The run catalogue: one row per litter, district, country... (ECONOMY E-3, E-4, E-6; GDD 7.6).
// The n-th run of a kind uses row n, later ones the last row.
import type { HouseModeTable, JobTable, RunDef, RunTable } from './schema.ts';

const rows = (paces: number[], row: Omit<RunDef, 'pace'>, change: (n: number) => Partial<RunDef> = () => ({})): RunDef[] =>
  paces.map((pace, i) => ({ ...row, pace, ...change(i + 1) }));

/** What the kit of a player is expected to be worth in the n-th run of a kind, in decades of push. Measured: sim/tune.ts, ECONOMY E-6. */
const kit = (...decades: number[]) => (n: number): { allow: number } => ({ allow: 10 ** decades[n - 1]! });
const STREET_KIT = kit(2.95, 3.4, 4, 4.5, 4.7, 5.1);
const TOWN_KIT = kit(5.4, 5.7, 5.9, 6.1, 6.3, 6.6, 6.8, 7, 7.3, 7.5);
const TOUR_KIT = kit(7.1, 7.3, 7.6, 7.8, 8.1, 8.3, 8.5, 8.8);
const SKY_KIT = kit(8.5, 11.4, 13, 13.5);

const LITTER: Omit<RunDef, 'pace'> = {
  lots: 6, lotDecades: 2, allow: 1, van: 60, hard: [2.2, 0.55], shelves: [2, 8], floors: 1, posts: 5, commissions: 0,
};
const ECLIPSE: Omit<RunDef, 'pace'> = {
  lots: 6, lotDecades: 15, allow: 1, side: 6, van: 60, hard: [2.2, 0.55], shelves: [2, 9], floors: 2, posts: 6, commissions: 4,
};

export const RUNS: RunTable = {
  first: [
    { lots: 1, pace: 1, lotDecades: 0, allow: 1, van: 60, hard: [1, 1], shelves: [2, 7], floors: 1, posts: 3, commissions: 0 },
  ],
  litter: [
    // House 1 is the first of the nine lots of street 1.
    { ...LITTER, ...STREET_KIT(1), lots: 8, pace: 1, hard: [1.5, 0.2], posts: 4 },
    // Corner Houses from litter 3.
    ...rows([1.1, 1.2, 1.3, 1.4, 1.5], LITTER, (n) => ({ ...STREET_KIT(n + 1), ...(n >= 2 ? { lastShelves: 10, lastHard: 0.5 } : {}) })),
  ],
  district: rows([1.4, 1.6, 1.8, 1.8, 1.8, 1.8, 1.8, 1.8, 1.8, 1.8], {
    lots: 6, lotDecades: 4, allow: 1, side: 4, van: 60, hard: [2.2, 0.55], lastHard: 0.5, shelves: [2, 8], lastShelves: 10, floors: 2, posts: 5,
    commissions: 4,
  }, (n) => ({ ...TOWN_KIT(n), lots: n < 4 ? 8 : 9 })),
  // Eight stops and the capital. CAPITALS may change the shelves of the last one.
  country: rows([1.8, 1.8, 1.8, 1.8, 1.8, 1.8, 1.8, 1.8], {
    lots: 6, lotDecades: 8, allow: 1, side: 4, van: 60, hard: [2.2, 0.55], lastHard: 0.5, shelves: [2, 9], lastShelves: 11, floors: 2, posts: 6,
    commissions: 4,
  }, (n) => ({ ...TOUR_KIT(n), lots: 9 })),
  // Six ordinary offers, then as many houses and exams as the Moonlight goal takes. Commissions = lamps: ten landmarks and eight stamps.
  eclipse: rows([1.8, 1.8, 1.8, 1.8], ECLIPSE, (n) => ({ ...SKY_KIT(n), shelves: [2, 8 + n], commissions: n < 4 ? 5 : 3 })),
  // Eight phases, PHASES has the shelves. Commissions = ropes per phase.
  moon: [
    { lots: 8, pace: 1.8, lotDecades: 40, allow: 10 ** 4, van: 60, hard: [0.4, 0.4], shelves: [5, 12], floors: 2, posts: 6, commissions: 4 },
  ],
  finale: [
    { lots: 1, pace: 1.2, lotDecades: 0, allow: 10 ** 4, van: 60, hard: [0.55, 0.55], shelves: [3, 12], floors: 1, posts: 6, commissions: 3 },
  ],
  endless: [{ ...ECLIPSE, allow: 10 ** 14, pace: 1.8, shelves: [2, 12], commissions: 0 }],
};

/** Houses that are not lots of a run (GDD 7.6, ECONOMY E-4, E-6). A missing field follows the current run. */
export const JOBS: JobTable = {
  commission: { hard: 1, shelves: [5, 8], floors: 2 },
  rope: { hard: 1, shelves: [5, 8], floors: 2, posts: 3 },
  exam: { hard: 0.45, floors: 2 },
  tower: { hard: 0.5, shelves: [5, 10], floors: 1, pace: 16, posts: 3 },
  /** Dares and calls have fewer cats, dealt Habits or none: only a part of the kit counts there (sim/calls.ts) */
  dare: { hard: 2, kit: 0.85, floors: 1, pace: 1, van: 60 },
  call: { hard: 2, kit: 0.75, floors: 1, pace: 1, van: 60, posts: 4 },
  /** House of the week, Seed box */
  free: { hard: 1, shelves: [5, 10], floors: 1, pace: 1, posts: 6, van: 60 },
};

/** GDD 8.5, ECONOMY E-6. */
export const HOUSE_MODES: HouseModeTable = {
  rematch: { hard: 0.55, pace: 1, van: 60, pays: { treat: 0, stars: true, mastery: true } },
  stroll: { hard: 'present', pace: 1, van: 0, pays: { treat: 0, stars: false, mastery: false } },
  oldAddress: { hard: 'present', pace: 1, van: 0, pays: { treat: 1, stars: false, mastery: false } },
};

/** Posts of house 1 by loop (GDD 5.1). */
export const FIRST_HOUSE_POSTS = [1, 2, 2, 2, 3, 3];
/**
 * Top items of house 1 by loop. The first house is written with names, so no order may cost 1e33 or more, and every loop has to end with
 * larger orders than the one before (tests/ui/house.test.ts). More items only lead to loops that everybody ends by waiting for the Lean.
 */
export const FIRST_HOUSE_NEED = [5, 3, 4, 3, 4, 3];
/** When the Lean starts in house 1, s. Two minutes later than elsewhere: here a good or a bad Sweep has to be felt (ECONOMY E-2). */
export const FIRST_HOUSE_LEAN = 540;
/** Push of the loops of house 1: x3, then x6 with every Topple. There are fewer Habits here than elsewhere, and no Knead yet. */
export const FIRST_HOUSE_BOOST = [1, 3, 18, 108, 648, 3888];
