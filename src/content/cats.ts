// GDD 5.2 and 5.3. Reference rows; the content package adds the rest.
import type { CatId, QuirkId } from '../engine/types.ts';
import type { CatDef, QuirkDef, Table } from './schema.ts';

export const CATS: Table<CatId, CatDef> = {
  cat_pudding: { from: 'X:0', temper: { mul: { shove: 1.3 } } },
  cat_professor: { from: 'T:2', temper: { mul: { stare: 1.3 } } },
  cat_dumpling: { from: 'T:4', temper: { mul: { nap: 1.6 } } },
  cat_biscuit: { from: 'H:1', temper: { mul: { kneadEvery: 0.7 } } },
};

export const QUIRKS: Table<QuirkId, QuirkDef> = {
  qk_heavy: { temper: { add: { items: 3 } } },
};
