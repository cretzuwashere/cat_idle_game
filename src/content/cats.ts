// GDD 5.2 and 5.3: 14 cats, 12 quirks.
import type { CatId, QuirkId } from '../engine/types.ts';
import type { CatDef, QuirkDef, Table } from './schema.ts';

export const CATS: Table<CatId, CatDef> = {
  cat_pudding: { from: 'X:0', temper: { mul: { shove: 1.3 } } },
  cat_professor: { from: 'T:2', temper: { mul: { stare: 1.3 } } },
  cat_dumpling: { from: 'T:4', temper: { mul: { nap: 1.6 } } },
  cat_biscuit: { from: 'H:1', temper: { mul: { kneadEvery: 0.7 } } },
  cat_noodle: { from: 'H:4', temper: { max: { reach2: 0.7 } } },
  cat_duchess: { from: 'H:9', temper: { mul: { alone: 1.6 } } },
  cat_tank: { from: 'L:3', temper: { add: { items: 6 } } },
  cat_socks: { from: 'L:4', temper: { max: { kneadKeep: 0.7 } } },
  cat_moonpie: { from: 'L:6', temper: { mul: { topTwo: 2 } } },
  cat_olive: { from: 'V:1', temper: { mul: { kneadStep: 1.25 } } },
  cat_captain: { from: 'V:3', temper: { add: { shoveShelf: 1.5 } } },
  cat_mittens: { from: 'H:90', temper: { mul: { sweepCost: 0.7 } } },
  cat_boo: { from: 'H:124', temper: { max: { ignoreMajor: 1 } } },
  cat_ditto: { from: 'M:80', temper: { max: { copyBelow: 1 } } },
};

export const QUIRKS: Table<QuirkId, QuirkDef> = {
  qk_lap: { temper: { add: { kneadStart: 3 } } },
  qk_loud: { temper: { mul: { nap: 1.25 } } },
  qk_long: { temper: { add: { shoveShelf: 1 } } },
  qk_side: { temper: { max: { reach2: 0.3 } } },
  qk_morning: { temper: { mul: { early: 1.5 } }, earlySec: 120 },
  qk_tidy: { temper: { add: { sweepRefund: 0.25 } } },
  qk_treat: { temper: { mul: { priceCut: 1.5 } } },
  qk_heavy: { temper: { add: { items: 3 } } },
  qk_friends: { temper: { add: { friends: 0.2 } } },
  qk_owl: { temper: { mul: { bonus: 1.3 } }, onlyIn: ['tower'] },
  qk_home: { temper: { mul: { bonus: 1.3 } }, side: true },
  qk_proud: { temper: { mul: { upperHalf: 1.3 } } },
};
