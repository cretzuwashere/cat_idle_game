// The run catalogue: one row per litter, district, country... (ECONOMY E-3, E-4, E-6). Reference rows; the content package adds the rest.
import type { HouseModeTable, RunTable } from './schema.ts';

export const RUNS: RunTable = {
  first: [
    {
      lots: 1, pace: 1, lotDecades: 0, allow: 1, van: 100, hard: [1, 1], shelves: [2, 7], floors: 1, posts: 3, commissions: 0,
    },
  ],
  litter: [
    {
      lots: 9, pace: 1, lotDecades: 2, allow: 1.3, van: 100, hard: [0.55, 0.55], shelves: [2, 8], floors: 1, posts: 4, commissions: 0,
    },
  ],
  district: [
    {
      lots: 6, pace: 1.4, lotDecades: 2, allow: 2, van: 150, hard: [2.2, 0.55], shelves: [2, 8], floors: 2, posts: 5, commissions: 4,
    },
  ],
};

/** Review A1 and F6. */
export const HOUSE_MODES: HouseModeTable = {
  rematch: { hard: 0.55, pace: 1, van: 100, pays: { treat: 0, stars: true, mastery: true } },
  stroll: { hard: 'present', pace: 1, van: 0, pays: { treat: 0, stars: false, mastery: false } },
  oldAddress: { hard: 'present', pace: 1, van: 0, pays: { treat: 1, stars: false, mastery: false } },
};

/** Posts of house 1 by loop (GDD 5.1). */
export const FIRST_HOUSE_POSTS = [1, 1, 2, 2, 3, 3];
/** The Lean starts earlier in house 1. */
export const FIRST_HOUSE_LEAN = 420;
