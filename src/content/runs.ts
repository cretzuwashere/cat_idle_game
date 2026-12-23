// The run catalogue: one row per litter, district, country... (ECONOMY E-3, E-4, E-6; GDD 7.6).
// The n-th run of a kind uses row n, later ones the last row.
import type { HouseModeTable, JobTable, RunDef, RunTable } from './schema.ts';

const rows = (paces: number[], row: Omit<RunDef, 'pace'>, change: (n: number) => Partial<RunDef> = () => ({})): RunDef[] =>
  paces.map((pace, i) => ({ ...row, pace, ...change(i + 1) }));

const LITTER: Omit<RunDef, 'pace'> = {
  lots: 6, lotDecades: 2, allow: 1.3, van: 100, hard: [2.2, 0.55], shelves: [2, 8], floors: 1, posts: 5, commissions: 0,
};
const ECLIPSE: Omit<RunDef, 'pace'> = {
  lots: 6, lotDecades: 15, allow: 3.5, van: 180, hard: [2.2, 0.55], shelves: [2, 9], floors: 2, posts: 6, commissions: 4,
};

export const RUNS: RunTable = {
  first: [
    { lots: 1, pace: 1, lotDecades: 0, allow: 1, van: 100, hard: [1, 1], shelves: [2, 7], floors: 1, posts: 3, commissions: 0 },
  ],
  litter: [
    // House 1 is the first of the nine lots of street 1.
    { ...LITTER, lots: 8, pace: 1, hard: [0.55, 0.55], posts: 4 },
    // Corner Houses from litter 3.
    ...rows([1.1, 1.3, 1.5, 1.8, 2.1], LITTER, (n) => (n >= 2 ? { lastShelves: 10, lastHard: 0.5 } : {})),
  ],
  district: rows([1.4, 1.6, 1.8, 2, 2, 2.2, 2.3, 2.5, 2.5, 2.5], {
    lots: 6, lotDecades: 4, allow: 1.9, van: 150, hard: [2.2, 0.55], lastHard: 0.5, shelves: [2, 8], lastShelves: 10, floors: 2, posts: 5,
    commissions: 4,
  }),
  // Five stops and the capital, six from the third country on. CAPITALS may change the shelves of the last one.
  country: rows([2.5, 2.5, 2.6, 2.6, 2.7, 2.7, 2.7, 2.7], {
    lots: 7, lotDecades: 8, allow: 2.6, van: 150, hard: [2.2, 0.55], lastHard: 0.5, shelves: [2, 9], lastShelves: 11, floors: 2, posts: 6,
    commissions: 4,
  }, (n) => (n < 3 ? { lots: 6 } : {})),
  // Six ordinary offers, then as many houses and exams as the Moonlight goal takes. Commissions = lamps: ten landmarks and eight stamps.
  eclipse: rows([2.95, 2.95, 2.9, 2.9], ECLIPSE, (n) => ({ shelves: [2, 8 + n], commissions: n < 4 ? 5 : 3 })),
  // Eight phases, PHASES has the shelves. Commissions = ropes per phase.
  moon: [
    { lots: 8, pace: 3.15, lotDecades: 40, allow: 4, van: 180, hard: [0.4, 0.4], shelves: [5, 12], floors: 2, posts: 6, commissions: 4 },
  ],
  finale: [
    { lots: 1, pace: 1.2, lotDecades: 0, allow: 4, van: 60, hard: [0.55, 0.55], shelves: [3, 12], floors: 1, posts: 6, commissions: 3 },
  ],
  endless: [{ ...ECLIPSE, pace: 2.9, shelves: [2, 12], commissions: 0 }],
};

/** Houses that are not lots of a run (GDD 7.6, ECONOMY E-4, E-6). A missing field follows the current run. */
export const JOBS: JobTable = {
  commission: { hard: 1, shelves: [5, 8], floors: 2 },
  rope: { hard: 1, shelves: [5, 8], floors: 2, posts: 3 },
  exam: { hard: 0.45, floors: 2 },
  tower: { hard: 0.5, shelves: [5, 10], floors: 1, pace: 16, posts: 3 },
  dare: { hard: 0.8, floors: 1, pace: 1, van: 100 },
  call: { hard: 1, floors: 1, pace: 1, van: 100, posts: 4 },
  /** House of the week, Seed box */
  free: { hard: 1, shelves: [5, 10], floors: 1, pace: 1, posts: 6, van: 100 },
};

/** GDD 8.5, ECONOMY E-6. */
export const HOUSE_MODES: HouseModeTable = {
  rematch: { hard: 0.55, pace: 1, van: 100, pays: { treat: 0, stars: true, mastery: true } },
  stroll: { hard: 'present', pace: 1, van: 0, pays: { treat: 0, stars: false, mastery: false } },
  oldAddress: { hard: 'present', pace: 1, van: 0, pays: { treat: 1, stars: false, mastery: false } },
};

/** Posts of house 1 by loop (GDD 5.1). */
export const FIRST_HOUSE_POSTS = [1, 1, 2, 2, 3, 3];
/** Top items of house 1 by loop. */
export const FIRST_HOUSE_NEED = [3, 3, 3, 3, 3, 3];
/** The Lean starts earlier in house 1. */
export const FIRST_HOUSE_LEAN = 420;
