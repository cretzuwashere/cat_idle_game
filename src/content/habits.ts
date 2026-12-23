// GDD 6: 44 Habits. The last eight come home from the countries (stop 3).
import type { HabitId } from '../engine/types.ts';
import type { HabitDef, Table } from './schema.ts';

export const HABITS: Table<HabitId, HabitDef> = {
  hb_sh3: { from: 'T:1', posture: 'shove', mods: { add: { shoveShelf: 0.8 } } },
  hb_sh1: { from: 'T:1', posture: 'shove', mods: { add: { shoveMemory: 0.5 } } },
  hb_sh5: { from: 'T:1', posture: 'shove', rules: { afterSweepShove: { mul: 1.45, sec: 30 } } },
  // about pushing, items and Shove only: a new player knows nothing else at the first draft (D-024)
  hb_sh7: { from: 'T:1', posture: 'shove', mods: { add: { shoveShelf: 1.5 }, mul: { shove: 0.8 } } }, // sit low
  hb_sh8: { from: 'T:1', posture: 'shove', mods: { mul: { shove: 1.8 }, min: { shoveCap: 20 } } }, // move on to a shelf with few items
  hb_sh9: { from: 'T:1', posture: 'shove', mods: { mul: { shove: 1.3 }, add: { shoveCap: 40 } } }, // one shelf, many items
  hb_mx12: { from: 'T:1', mods: { mul: { allCut: 1.6, topCut: 0.625 } } }, // fill all shelves; the top shelf keeps its price
  hb_sw3: { from: 'T:1', mods: { add: { sAdd: 0.04 } } },
  hb_sw4: { from: 'T:1', mods: { max: { chainCost: 0.4, chainSec: 20 } } },
  hb_sw5: { from: 'T:1', mods: { add: { sFirst: 0.1 } } },
  hb_na3: { from: 'T:1', mods: { add: { zoomBank: 1 }, mul: { zoomSec: 0.9 } } },
  hb_na5: { from: 'T:1', mods: { add: { napRate: 0.5 }, max: { zoomRefill: 1 } } },
  hb_st2: { from: 'T:2', posture: 'stare', mods: { add: { stare: 0.1 } } },
  hb_st1: { from: 'T:2', posture: 'stare', mods: { max: { stareFar: 0.6 } } },
  hb_kn3: { from: 'T:3', posture: 'knead', mods: { add: { kneadStart: 8 } } },
  hb_kn4: { from: 'T:3', posture: 'knead', mods: { mul: { kneadEvery: 0.5 } } },

  // About the middle of a district from H:68 on, and late in countries 2 to 8 from H:119 on (Terraced Row moves them by three houses).
  // Counted in houses and not by stop, so that a Combined Ticket or an old save cannot miss one.
  hb_sh4: { from: 'H:2', posture: 'shove', mods: { add: { shoveTeam: 0.07 } } },
  hb_sw1: { from: 'H:3', mods: { max: { splashUp: 0.5 } } },
  hb_na1: { from: 'H:4', posture: 'nap', mods: { mul: { napRate: 1.6 }, max: { napFull: 1 } } },
  hb_kn2: { from: 'H:5', posture: 'knead', mods: { add: { kneadCap: 8 }, mul: { kneadEvery: 0.75 } } },
  hb_st4: { from: 'H:6', posture: 'stare', mods: { mul: { stareCut: 4 } } },
  hb_sw6: { from: 'H:7', mods: { add: { sHigh: 0.4 } } },
  hb_sh6: { from: 'H:8', posture: 'shove', mods: { add: { stareShove: 0.3 } } },
  hb_sw2: { from: 'H:15', mods: { max: { domino: 1 } } },
  hb_kn1: { from: 'H:21', posture: 'knead', mods: { max: { kneadKeep: 1 } } },
  hb_st5: { from: 'H:28', posture: 'stare', mods: { add: { sStare: 0.08 } } },
  hb_na4: { from: 'H:198', posture: 'nap', mods: { add: { napPile: 1.5 } } },
  hb_sh2: { from: 'H:71', posture: 'shove', mods: { add: { shoveUp: 0.6 } } },
  hb_kn5: { from: 'H:94', posture: 'knead', mods: { add: { kneadPurr: 0.5 } } },
  hb_na2: { from: 'H:105', posture: 'nap', mods: { add: { napPush: 1 } } },
  hb_st3: { from: 'H:109', posture: 'stare', mods: { add: { stareSelf: 0.2 } } },
  hb_kn6: { from: 'H:118', posture: 'knead', minPosts: 5, mods: { max: { kneadFree: 1 } } },
  hb_na6: { from: 'H:162', posture: 'nap', mods: { max: { napStare: 0.3 } } },

  hb_mx1: { from: 'V:1', mods: { add: { perItem: 0.003 } } },
  hb_mx2: { from: 'V:2', mods: { add: { perSweep: 0.08 } } },
  hb_mx3: { from: 'V:4', mods: { mul: { quartet: 1.5 } } },
  hb_mx4: { from: 'ST:1.3', mods: { mul: { alone: 2.6 } } },
  hb_mx5: { from: 'ST:2.3', mods: { mul: { topCut: 8 } } },
  hb_mx7: { from: 'ST:3.3', mods: { mul: { dawn: 5 }, max: { dawnSec: 60 } } },
  hb_mx6: { from: 'ST:4.3', mods: { max: { pack: 0.65 } } },
  hb_mx8: { from: 'ST:5.3', mods: { add: { catItems: 3 } } },
  hb_mx9: { from: 'ST:6.3', mods: { mul: { vanSec: 0.7 } } },
  hb_mx10: { from: 'ST:7.3', mods: { add: { zoomPerBuy: 0.012 } } },
  hb_mx11: { from: 'ST:8.3', mods: { min: { leanAfter: 330 } } },
};
