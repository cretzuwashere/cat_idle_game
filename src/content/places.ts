// GDD 10, 11, 13, 14: bylaws, landmarks, customs, stamps, capitals, laws, boons, stars, phases, tools.
// Reference rows; the content package adds the rest.
import type {
  BoonId, BylawId, CapitalId, CustomId, EffectDef, LandmarkId, LawId, PhaseId, StampId, StarId, ToolId,
} from '../engine/types.ts';
import type { BylawDef, CapitalDef, CustomDef, LandmarkDef, LawDef, PhaseDef, StarDef, Table } from './schema.ts';

export const BYLAWS: Table<BylawId, BylawDef> = {
  by_tall: { from: 'V:1', shelves: 2 },
  by_duplex: { from: 'V:4', duplex: true },
};
export const LANDMARKS: Table<LandmarkId, LandmarkDef> = {
  lm_fountain: { favourite: 'lm_garden', mods: { add: { sAdd: 0.008 } } },
  lm_garden: { favourite: 'lm_fountain', mods: { mul: { shove: 1.05 } } },
};
export const CUSTOMS: Table<CustomId, CustomDef> = {
  cu_frost: { from: 'G:1', stamp: 'st_frost', habit: 'hb_mx4', capital: 'cp_1', rules: { rations: { perLoop: 3 } } },
  cu_ferry: { from: 'G:2', stamp: 'st_ferry', habit: 'hb_mx5', capital: 'cp_2', rules: { tide: { every: 60 } } },
  cu_echo: { from: 'G:5', stamp: 'st_echo', habit: 'hb_mx6', capital: 'cp_4', rules: { echo: { delay: 15, down: false } } },
  cu_pilgrim: { from: 'G:7', stamp: 'st_pilgrim', habit: 'hb_mx10', capital: 'cp_7', rules: { sweepOrder: { from: 'bottom', step: 1 } } },
};
export const STAMPS: Table<StampId, EffectDef> = {
  st_frost: { mods: { add: { zoomStart: 1 } } },
};
export const CAPITALS: Table<CapitalId, CapitalDef> = {
  cp_1: { shelves: 10, majors: 2, rules: { rations: { perLoop: 2 } } },
};
export const LAWS: Table<LawId, LawDef> = {
  law_up: { boon: 'bn_up', reversed: true },
};
export const BOONS: Table<BoonId, EffectDef> = {
  bn_up: { mods: { add: { sUnderTop: 0.1 } } },
};
export const STARS: Table<StarId, StarDef> = {
  ml_van: { cost: 3, mods: { mul: { vanSec: 0.9 } } },
};
export const PHASES: Table<PhaseId, PhaseDef> = {
  ph_1: { shelves: 12, cards: 0 },
};
/** Which sources go dark when a tool is put away: id prefixes, plus AutoIds for the last one. */
export const TOOLS: Table<ToolId, string[]> = {
  tl_keys: ['key_'],
  tl_souvenirs: ['sv_'],
  tl_instincts: ['in_'],
  tl_landmarks: ['lm_'],
  tl_stamps: ['st_'],
  tl_quirks: ['qk_'],
  tl_stars: ['ml_'],
  tl_autos: ['au_stock2', 'au_sweep2'],
};
