// GDD 10, 11, 13, 14: bylaws, landmarks, customs, stamps, capitals, laws, boons, stars, phases, tools.
import type {
  BoonId, BylawId, CapitalId, CustomId, EffectDef, LandmarkId, LawId, PhaseId, StampId, StarId, ToolId,
} from '../engine/types.ts';
import type { BylawDef, CapitalDef, CustomDef, LandmarkDef, LawDef, PhaseDef, StarDef, Table } from './schema.ts';

export const BYLAWS: Table<BylawId, BylawDef> = {
  by_tall: { from: 'V:1', shelves: 2 },
  by_cupboard: { from: 'V:1', drafts: { atStart: 1, perTopple: 0, keepForRun: true } },
  by_uniform: { from: 'V:1', uniform: true },
  by_union: { from: 'V:1', rules: { rest: {} } },
  by_terrace: { from: 'V:1', lots: 3, shelves: -2 },
  by_duplex: { from: 'V:1', duplex: true },
  by_guest: { from: 'V:1', posts: 1, mods: { add: { zoomBank: -1 } } },
  by_flea: { from: 'V:1', drafts: { perTopple: 1, cards: 4, picks: 2, keepAtMost: 4 } },
};

/** Mods are per level; the source has power = level, x2 beside its favourite (or relit). */
export const LANDMARKS: Table<LandmarkId, LandmarkDef> = {
  lm_clock: { favourite: 'lm_observatory', mods: { mul: { kneadEvery: 0.96 } } },
  lm_bakery: { favourite: 'lm_fish', mods: { mul: { kneadStep: 1.04 } } },
  lm_fish: { favourite: 'lm_bakery', mods: { mul: { napRate: 1.08 } } },
  lm_reading: { favourite: 'lm_school', mods: { add: { stare: 0.03 } } },
  lm_fountain: { favourite: 'lm_garden', mods: { add: { sAdd: 0.008 } } },
  lm_garden: { favourite: 'lm_fountain', mods: { mul: { shove: 1.05 } } },
  lm_post: { favourite: 'lm_station', meta: { mul: { sidePush: 1.15 } } },
  lm_station: { favourite: 'lm_post', meta: { mul: { treatMinutes: 1.1 } } },
  lm_theatre: { favourite: 'lm_reading', meta: { add: { firstDraftCards: 1 } } },
  lm_school: { favourite: 'lm_theatre', meta: { mul: { sillSpeed: 1.1 } } },
  lm_lighthouse: { favourite: 'lm_clock', meta: { add: { offlineCredit: 0.03 } } },
  lm_observatory: { favourite: 'lm_lighthouse', meta: { mul: { push: 1.1 } } },
};

/**
 * Row order = country a of the counter ST:a.3. `from: 'G:n'` = can be chosen from the n-th country on:
 * three to choose from for the first two trips, then all that are left (GDD 11).
 */
export const CUSTOMS: Table<CustomId, CustomDef> = {
  cu_frost: {
    from: 'G:1', stamp: 'st_frost', habit: 'hb_mx4', capital: 'cp_1', rules: { rations: { perLoop: 3 } }, excludes: ['cu_ferry', 'law_landing'],
  },
  cu_ferry: { from: 'G:1', stamp: 'st_ferry', habit: 'hb_mx5', capital: 'cp_2', rules: { tide: { every: 60 } }, excludes: ['cu_frost'] },
  cu_border: {
    from: 'G:1', stamp: 'st_border', habit: 'hb_mx7', capital: 'cp_3', rules: { itemLimit: { perShelf: 13 } }, excludes: ['cu_plateau'],
  },
  cu_echo: {
    from: 'G:3', stamp: 'st_echo', habit: 'hb_mx6', capital: 'cp_4', rules: { echo: { delay: 15, down: false } }, excludes: ['law_nobreak'],
  },
  cu_rotation: { from: 'G:3', stamp: 'st_rotation', habit: 'hb_mx8', capital: 'cp_5', rules: { rotation: { loops: 1 } } },
  cu_plateau: { from: 'G:3', stamp: 'st_plateau', habit: 'hb_mx9', capital: 'cp_6', shelves: 6, excludes: ['cu_border'] },
  cu_pilgrim: {
    from: 'G:3', stamp: 'st_pilgrim', habit: 'hb_mx10', capital: 'cp_7', rules: { sweepOrder: { from: 'bottom', step: 1 } },
    excludes: ['tr_topheavy', 'law_nobreak'],
  },
  cu_quarter: { from: 'G:3', stamp: 'st_quarter', habit: 'hb_mx11', capital: 'cp_8', majors: 2 },
};

export const STAMPS: Table<StampId, EffectDef> = {
  st_frost: { mods: { add: { zoomStart: 1 } } },
  st_ferry: { rules: { afterSweepCut: { cut: 2, sec: 30 } } },
  st_border: { mods: { max: { perItemSwept: 0.25 } } },
  st_echo: { mods: { max: { splashUp: 0.2 } } },
  st_rotation: { rules: { changedPosture: { bonus: 1.2 } } },
  st_plateau: { mods: { mul: { lastLoop: 1.5 } } },
  st_pilgrim: { meta: { add: { extraDrafts: 1 } } },
  st_quarter: { meta: { mul: { harmfulMinors: 0.5 } } },
};

/** In a capital this row REPLACES its custom as a source: it repeats the custom's rule with its own numbers. */
export const CAPITALS: Table<CapitalId, CapitalDef> = {
  cp_1: { shelves: 10, majors: 2, rules: { rations: { perLoop: 2 } } },
  cp_2: { shelves: 11, majors: 1, rules: { tide: { every: 40 } } },
  cp_3: { shelves: 11, majors: 1, rules: { itemLimit: { perShelf: 10 } } },
  cp_4: { shelves: 11, majors: 1, rules: { echo: { delay: 15, down: true } } },
  cp_5: { shelves: 11, majors: 1, rules: { rotation: { loops: 2 } } },
  cp_6: { shelves: 6, majors: 1, loops: 12 },
  cp_7: { shelves: 11, majors: 1, rules: { sweepOrder: { from: 'bottom', step: 2 } } },
  cp_8: { shelves: 11, majors: 2, minors: 3 },
};

export const LAWS: Table<LawId, LawDef> = {
  law_up: { boon: 'bn_up', reversed: true },
  law_nobreak: {
    boon: 'bn_nobreak', rules: { noSweep: {}, dash: { push: 4, sec: 30 } },
    excludes: ['tr_glass', 'tr_carpet', 'tr_night', 'tr_topheavy', 'law_landing', 'cu_echo', 'cu_pilgrim'],
  },
  law_landing: {
    boon: 'bn_landing', rules: { landing: { perTopple: 3, cap: 6 } }, mods: { max: { keepItems: 0.5, keepRubble: 1, keepMax: 1 } },
    excludes: ['tr_heatwave', 'tr_carpet', 'tr_topheavy', 'tr_glass', 'law_nobreak', 'cu_frost'],
  },
  law_dough: { boon: 'bn_dough', rules: { dough: { every: 10 } }, mods: { mul: { kneadStep: 1.8 } }, excludes: ['tr_glass'] },
};
export const BOONS: Table<BoonId, EffectDef> = {
  bn_up: { mods: { add: { sUnderTop: 0.1 } } },
  bn_nobreak: { rules: { dash: { push: 2, sec: 30 } } },
  bn_landing: { mods: { max: { keepItems: 0.05 } } },
  bn_dough: { mods: { add: { kneadCap: 5 } } },
};

/** 95 Moonlight together; three more are sold later (M:107, M:113, M:133), the Ladder after the last Eclipse. Moon dust is no star: BALANCE.dust. */
export const STARS: Table<StarId, StarDef> = {
  ml_van: { cost: 4, mods: { mul: { vanSec: 0.9 } } },
  ml_post: { cost: 4, meta: { add: { souvenirCapPerMastery: 1 } }, masteredAbove: 6 },
  ml_start: { cost: 5, meta: { max: { startShelves: 6 } } },
  ml_queue: { cost: 4, meta: { add: { runsAhead: 2 } } },
  ml_card4: { cost: 5, meta: { max: { examCards: 4 } } },
  ml_album: { cost: 4, meta: { max: { albumEach: 0.006 } } },
  ml_treat: { cost: 5, meta: { max: { callStore: 6 }, mul: { treatMinutes: 1.25 } } },
  ml_nap: { cost: 5, mods: { max: { napHalf: 15 } } },
  ml_shove: { cost: 5, mods: { add: { shoveCap: 20 } } },
  ml_offer: { cost: 5, meta: { max: { offerCards: 4 } } },
  ml_stare: { cost: 5, mods: { max: { stareStare: 0.25 } } },
  ml_knead: { cost: 5, mods: { add: { kneadCap: 5 } } },
  ml_quirk: { cost: 5, meta: { mul: { quirkPower: 1.25 } } },
  ml_inst: { cost: 7, meta: { add: { instinctSlots: 1 } } },
  ml_tower: { cost: 6, meta: { min: { towerPace: 12 } } },
  ml_fickle: { cost: 5, needs: 'M:107', meta: { add: { habitRerolls: 2, offerRerolls: 1 } } },
  ml_sill: { cost: 5, needs: 'M:113', meta: { mul: { sillSpeed: 1.5 } } },
  ml_party: { cost: 5, needs: 'M:133', meta: { add: { queue: 3 }, mul: { treatMinutes: 1.5 } } },
  ml_ladder: { cost: 6, opens: 'moon', needs: 'E:4' },
};

/** GDD 14. All start with 5 shelves and have two floors. */
export const PHASES: Table<PhaseId, PhaseDef> = {
  ph_1: { shelves: 12, hard: 0.6, cards: 0 },
  ph_2: { shelves: 9, hard: 2.5, cards: 3 },
  ph_3: { shelves: 10, hard: 4000, cards: 0, laws: ['law_up', 'law_dough'] },
  ph_4: { shelves: 8, hard: 50, cards: 0, houses: 2, posts: 3 },
  ph_5: { shelves: 10, hard: 1, cards: 0, customs: ['cu_frost', 'cu_border'] },
  ph_6: { shelves: 11, hard: 0.8, cards: 1, posts: 4, mods: { max: { leanAfter: 600, leanFalls: 1200 } } },
  ph_7: { shelves: 4, hard: 1, cards: 0, majors: ['tr_studio'], loops: 12 },
  ph_8: { shelves: 12, hard: 0.04, cards: 3, laws: ['choice'] },
};

/** Which sources go dark when a tool is put away: id prefixes, plus AutoIds for the last one. KEYS rows with `permanent` stay. */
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
