// GDD 8.2, 8.3 and 9: Keys tree, souvenirs, Instincts.
import type { InstinctId, KeyId, SouvenirId } from '../engine/types.ts';
import type { Branch, InstinctDef, KeyDef, SouvenirDef, Table } from './schema.ts';

export const KEYS: Table<KeyId, KeyDef> = {
  key_t1: { branch: 'trunk', cost: 1, meta: { add: { startShelves: 1 } } },
  key_t2: { branch: 'trunk', cost: 1, permanent: true, helper: 'helper', helperShelves: 2 },
  key_t3: { branch: 'trunk', cost: 2, permanent: true, helper: 'reflex' },
  key_t4: { branch: 'trunk', cost: 2, meta: { add: { startShelves: 1 } } },
  key_t5: { branch: 'trunk', cost: 3, meta: { add: { draftCards: 1 } } },
  key_t6: { branch: 'trunk', cost: 2, mods: { add: { zoomStart: 1 } } },
  key_t7: { branch: 'trunk', cost: 2, meta: { add: { habitRerolls: 1 } } },
  key_t8: { branch: 'trunk', cost: 2, meta: { add: { offerRerolls: 1 } } },
  key_t9: { branch: 'trunk', cost: 4, meta: { add: { startShelves: 1 } } },
  key_t10: { branch: 'trunk', cost: 3, meta: { add: { souvenirCap: 2 } } },
  key_t11: { branch: 'trunk', cost: 2, permanent: true, meta: { add: { offlineCredit: 0.1 } } },
  key_t12: { branch: 'trunk', cost: 5, meta: { max: { masterKey: 1 } } },
  key_a1: { branch: 'hoarder', cost: 2, mods: { add: { perItem: 0.004 } } },
  key_a2: { branch: 'hoarder', cost: 2, mods: { add: { catItems: 3 } } },
  key_a3: { branch: 'hoarder', cost: 3, mods: { add: { shoveCap: 30 } } },
  key_a4: { branch: 'hoarder', cost: 3, mods: { add: { stare: 0.1 } } },
  key_a5: { branch: 'hoarder', cost: 3, mods: { add: { kneadCap: 5 }, mul: { kneadEvery: 0.9 } } },
  key_a6: { branch: 'hoarder', cost: 5, mods: { add: { perItem: 0.006 } } },
  key_b1: { branch: 'hooligan', cost: 2, mods: { add: { perSweep: 0.15 } } },
  key_b2: { branch: 'hooligan', cost: 2, mods: { add: { sAdd: 0.02 } } },
  key_b3: { branch: 'hooligan', cost: 3, mods: { mul: { zoomSec: 0.85 } } },
  key_b4: { branch: 'hooligan', cost: 3, mods: { add: { sHigh: 0.1 } } },
  key_b5: { branch: 'hooligan', cost: 3, mods: { add: { zoomBank: 1 } } },
  key_b6: { branch: 'hooligan', cost: 5, mods: { add: { perSweep: 0.25 } } },
  key_c1: { branch: 'homebody', cost: 2, mods: { add: { kneadStart: 6 } } },
  key_c2: { branch: 'homebody', cost: 3, mods: { mul: { napRate: 1.8 } } },
  key_c3: { branch: 'homebody', cost: 4, mods: { max: { stareFar: 0.6 } } },
  key_d1: { branch: 'wanderer', cost: 2, mods: { mul: { shove: 1.15 } } },
  key_d2: { branch: 'wanderer', cost: 3, mods: { add: { zoomPerBuy: 0.006 } } },
  key_d3: { branch: 'wanderer', cost: 4, mods: { mul: { dawn: 4 }, max: { dawnSec: 60 } } },
};
/** Take one of each pair; the other closes. Trunk nodes in any order, branch nodes in table order. */
export const BRANCH_PAIRS: [Branch, Branch][] = [['hoarder', 'hooligan'], ['homebody', 'wanderer']];

/** Each comes from mastering the major that names it (TraitDef.souvenir). */
export const SOUVENIRS: Table<SouvenirId, SouvenirDef> = {
  sv_glass: { weight: 2, mods: { add: { sAdd: 0.03 } } },
  sv_vacuum: { weight: 2, mods: { add: { zoomPerBuy: 0.006 } } },
  sv_library: { weight: 2, mods: { add: { kneadStep: 0.06 } } },
  sv_studio: { weight: 2, mods: { add: { sFirst: 0.06 } } },
  sv_restless: { weight: 2, mods: { mul: { shove: 1.2 } } },
  sv_heatwave: { weight: 2, mods: { mul: { zoomSec: 0.8 } } },
  sv_clingy: { weight: 3, mods: { add: { catItems: 3 } } },
  sv_watched: { weight: 2, mods: { add: { stare: 0.1 } } },
  sv_night: { weight: 1, mods: { add: { zoomStart: 1, zoomBank: 1 } } },
  sv_carpet: { weight: 2, mods: { add: { sHigh: 0.15 } } },
  sv_topheavy: { weight: 1, mods: { mul: { topCut: 12 } } },
  sv_doors: { weight: 2, mods: { add: { perItem: 0.003 } } },
};

export const INSTINCTS: Table<InstinctId, InstinctDef> = {
  // "The bank is set to 1" is written as -1: the base is 2, and other +n and -n still count (GDD 3.6: set first, then add).
  in_copy: { mods: { max: { splashUp: 0.8, splashDown: 0.8 }, add: { zoomBank: -1 } } },
  in_heavy: { mods: { add: { catItems: 6 } } },
  in_quartet: { mods: { mul: { quartet: 2.6 } } },
  in_avalanche: { mods: { mul: { sMul: 1.5, zoomSec: 1.4 } } },
  in_busy: { mods: { add: { zoomPerBuy: 0.02 } } },
  in_dawn: { mods: { mul: { dawn: 30 }, max: { dawnSec: 60 } } },
  in_drop: { mods: { add: { sHigh: 0.5, sFirst: -0.1 } } },
  in_dream: { mods: { max: { napStare: 0.6 } } },
  in_phantom: { mods: { mul: { sMul: 1.3 }, max: { phantom: 1 } } },
  in_onemind: { mods: { add: { oneMind: 1 } } },
  in_solo: { mods: { mul: { alone: 3 } } },
  in_keepsake: { mods: { add: { keepRubble: 0.5 } } },
};
