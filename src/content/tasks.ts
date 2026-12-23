// GDD 8.4, 9.1, 17: Dares, automations, Quick Calls.
import type { AutoId, CallId, DareId } from '../engine/types.ts';
import { TRAITS } from './traits.ts';
import type { AutoDef, CallDef, DareDef, Table } from './schema.ts';

export const DARES: Table<DareId, DareDef> = {
  da_butter: { from: 'H:3', reward: 'au_stock', setup: { start: 4, end: 6, posts: 4 }, rules: { buyStop: { sec: 4 } } },
  da_tidy: { from: 'H:4', reward: 'au_topple', setup: { start: 4, end: 6, posts: 4 }, rules: { buyLimit: { perLoop: 12 } } },
  da_paws: { from: 'H:5', reward: 'au_sweep', setup: { start: 4, end: 6, posts: 4 }, rules: { noSweep: {} } },
  da_trick: { from: 'H:6', reward: 'au_plans', setup: { start: 4, end: 6, posts: 4 }, rules: { onePosture: {} } },
  da_plain: { from: 'H:8', reward: 'au_habits', setup: { start: 4, end: 6, posts: 4 }, noHabits: true },
  da_alone: { from: 'L:2', reward: 'au_traitplans', setup: { start: 4, end: 6, posts: 1 } },
  da_slow: { from: 'L:3', reward: 'au_stock2', setup: { start: 4, end: 6, posts: 5 }, rules: { buyCooldown: { sec: 20 } } },
  da_early: { from: 'L:4', reward: 'au_sweep2', setup: { start: 4, end: 6, posts: 5 }, rules: { rations: { perLoop: 3 } } },
  da_twice: { from: 'L:5', reward: 'au_house', setup: { start: 4, end: 6, posts: 5 }, majors: 2 },
  da_tall: { from: 'L:6', reward: 'au_move', setup: { start: 3, end: 10, posts: 5 } },
  da_blind: { from: 'H:57', reward: 'au_tower', setup: { start: 4, end: 6, posts: 5 }, rules: { noPosture: { posture: 'stare' } } },
  da_swap: { from: 'H:78', reward: 'au_kits', setup: { start: 4, end: 6, posts: 5 }, rules: { rotation: { loops: 1 } } },
  da_border: { from: 'H:136', reward: 'au_orders', setup: { start: 4, end: 6, posts: 6 }, rules: { itemLimit: { perShelf: 13 } } },
  da_law: { from: 'M:38', reward: 'au_runs', setup: { start: 4, end: 6, posts: 6 }, majors: 1, randomLaw: true },
  // everybody asleep: Zoomies in plenty, and no push but from items and rubble
  da_sunday: { from: 'M:83', treats: 3, setup: { start: 4, end: 7, posts: 6 }, rules: { heat: { napShare: 1, push: 0.01 } } },
  // three Sweeps in a loop, no more and no less: each one has to be the big one
  da_count: { from: 'M:117', treats: 3, setup: { start: 5, end: 8, posts: 6 }, rules: { exactSweeps: { count: 3 } } },
};

/** All fourteen come from their Dare (DareDef.reward). */
export const AUTOS: Table<AutoId, AutoDef> = {
  au_stock: { from: null },
  au_topple: { from: null },
  au_sweep: { from: null },
  au_plans: { from: null, slots: 6 },
  au_habits: { from: null },
  au_traitplans: { from: null },
  au_stock2: { from: null },
  au_sweep2: { from: null },
  au_house: { from: null },
  au_move: { from: null },
  au_tower: { from: null },
  au_kits: { from: null },
  au_orders: { from: null, slots: 6 },
  au_runs: { from: null },
};

/** One loop at Pace 1. Defaults: 4 posts, a full bank, no Habits. */
export const CALLS: Table<CallId, CallDef> = {
  qc_vase: { from: 'Q:1', shelves: 5, startZoom: 0 },
  qc_three: { from: 'Q:3', shelves: 6, habits: 3 },
  qc_exact: { from: 'Q:5', shelves: 6, rules: { exactSweeps: { count: 6 } } },
  qc_lonely: { from: 'Q:8', shelves: 4, posts: 1 },
  qc_noisy: { from: 'Q:11', shelves: 6, major: 'tr_vacuum' },
  qc_swap: { from: 'Q:15', shelves: 6, reversed: true },
  qc_short: { from: 'Q:20', shelves: 6, rules: { timeLimit: { sec: 300 } }, mods: { min: { leanMul: 1 } } },
  qc_lucky: { from: 'H:171', shelves: 7, major: 'random', habits: 3 },
  qc_dawn: { from: 'H:179', shelves: 7, ease: 'tr_night', rules: { night: { ...TRAITS.tr_night!.rules!.night!, startNight: true } } },
  qc_mirror: { from: 'H:188', shelves: 6, rules: { fixedPlan: {} } },
};
