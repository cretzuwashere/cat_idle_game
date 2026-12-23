// GDD 7.1 and 7.2. Reference rows; the content package adds the rest.
import type { MinorId, TraitId } from '../engine/types.ts';
import type { MinorDef, Table, TraitDef } from './schema.ts';

export const TRAITS: Table<TraitId, TraitDef> = {
  tr_restless: {
    from: 'H:2',
    pips: 1,
    rules: { music: { every: 45 } },
    excludes: ['tr_doors', 'tr_watched'],
    star3: (log) => log.every((l) => !l.postures.knead),
    souvenir: 'sv_restless',
  },
  tr_topheavy: {
    from: 'H:1',
    pips: 2,
    rules: { sweepOrder: { from: 'top', step: 1 } },
    excludes: ['tr_glass', 'cu_pilgrim', 'law_nobreak'],
    star3: (log) => log.some((l) => l.rounds >= 2),
    souvenir: 'sv_topheavy',
  },
};

export const MINORS: Table<MinorId, MinorDef> = {
  mi_basket: { from: 'H:3', pips: 1, mods: { add: { zoomBank: -1 } }, excludes: ['tr_heatwave'] },
};
