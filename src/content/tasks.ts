// GDD 8.4, 9.1, 17: Dares, automations, Quick Calls. Reference rows; the content package adds the rest.
import type { AutoId, CallId, DareId } from '../engine/types.ts';
import type { AutoDef, CallDef, DareDef, Table } from './schema.ts';

export const DARES: Table<DareId, DareDef> = {
  da_butter: { from: 'H:3', reward: 'au_stock', setup: { start: 4, end: 6 }, rules: { buyStop: { sec: 4 } } },
};
export const AUTOS: Table<AutoId, AutoDef> = {
  au_stock: { from: null },
  au_topple: { from: null },
  au_sweep: { from: null },
};
export const CALLS: Table<CallId, CallDef> = {
  qc_vase: { from: 'Q:1', shelves: 5, startZoom: 0 },
};
