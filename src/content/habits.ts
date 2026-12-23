// GDD 6. Three reference rows; the content package adds the rest.
import type { HabitId } from '../engine/types.ts';
import type { HabitDef, Table } from './schema.ts';

export const HABITS: Table<HabitId, HabitDef> = {
  hb_sh3: { from: 'T:1', posture: 'shove', mods: { add: { shoveShelf: 0.8 } } },
  hb_sh5: { from: 'T:1', posture: 'shove', rules: { afterSweepShove: { mul: 1.45, sec: 30 } } },
  hb_sw3: { from: 'T:1', mods: { add: { sAdd: 0.04 } } },
};
