// GDD 8.2, 8.3 and 9: Keys tree, souvenirs, Instincts. Reference rows; the content package adds the rest.
import type { InstinctId, KeyId, SouvenirId } from '../engine/types.ts';
import type { InstinctDef, KeyDef, SouvenirDef, Table } from './schema.ts';

export const KEYS: Table<KeyId, KeyDef> = {
  key_t1: { branch: 'trunk', cost: 1, meta: { add: { startShelves: 1 } } },
  key_a1: { branch: 'hoarder', cost: 2, mods: { add: { perItem: 0.004 } } },
};

export const SOUVENIRS: Table<SouvenirId, SouvenirDef> = {
  sv_restless: { weight: 2, mods: { mul: { shove: 1.2 } } },
  sv_topheavy: { weight: 2, mods: { add: { sHigh: 0.05 } } },
};

export const INSTINCTS: Table<InstinctId, InstinctDef> = {
  in_keepsake: { mods: { add: { keepRubble: 0.5 } } },
  in_busy: { mods: { add: { zoomPerBuy: 0.02 } } },
  in_copy: { mods: { max: { splashUp: 0.8, splashDown: 0.8 }, min: { zoomBank: 1 } } },
};
