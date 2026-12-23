// GDD 7.1, 7.2, 7.5: 12 majors, 8 minors. Every exclusion is written on both sides.
import type { LoopRecord, MinorId, TraitId } from '../engine/types.ts';
import type { MinorDef, Table, TraitDef } from './schema.ts';

/** The third star and the number its sentence shows, in one place. */
const star = (starNeed: number, test: (log: LoopRecord[], need: number) => boolean) => ({
  starNeed,
  star3: (log: LoopRecord[]) => log.length > 0 && test(log, starNeed),
});

export const TRAITS: Table<TraitId, TraitDef> = {
  tr_heatwave: {
    from: 'H:1', pips: 1, souvenir: 'sv_heatwave',
    rules: { heat: { napShare: 0.5, push: 0.01 } },
    excludes: ['mi_basket', 'law_landing'],
    ...star(0.5, (log) => log.every((l) => !l.manyNaps)),
  },
  tr_topheavy: {
    from: 'H:1', pips: 2, souvenir: 'sv_topheavy',
    rules: { sweepOrder: { from: 'top', step: 1 } },
    excludes: ['tr_glass', 'tr_clingy', 'cu_pilgrim', 'law_nobreak', 'law_landing'],
    ...star(2, (log, n) => log.some((l) => l.rounds >= n)),
  },
  tr_library: {
    from: 'H:1', pips: 2, souvenir: 'sv_library',
    rules: { idle: { posture: 'shove' }, sweepStop: { sec: 15 } },
    excludes: ['tr_night', 'tr_carpet'],
    ...star(3, (log, n) => log.every((l) => l.sweeps <= n)),
  },
  tr_glass: {
    from: 'H:2', pips: 2, souvenir: 'sv_glass',
    rules: { glass: { exp: 1.3 }, noPack: {} },
    excludes: ['tr_carpet', 'tr_night', 'tr_topheavy', 'mi_tom', 'law_nobreak', 'law_landing', 'law_dough'],
    ...star(4, (log, n) => log.at(-1)!.closed >= n),
  },
  tr_restless: {
    from: 'H:2', pips: 1, souvenir: 'sv_restless',
    rules: { music: { every: 45 } },
    excludes: ['tr_doors', 'tr_watched'],
    ...star(0, (log) => log.every((l) => !l.postures.knead)),
  },
  tr_doors: {
    from: 'H:3', pips: 3, souvenir: 'sv_doors',
    rules: { doors: {} },
    excludes: ['tr_clingy', 'tr_restless', 'tr_studio'],
    ...star(40, (log, n) => log.some((l) => l.maxItems >= n)),
  },
  tr_clingy: {
    from: 'H:4', pips: 3, souvenir: 'sv_clingy',
    rules: { wetPaint: {} },
    excludes: ['tr_doors', 'tr_topheavy'],
    ...star(0, (log) => log.every((l) => !l.emptyPost)),
  },
  tr_studio: {
    from: 'H:5', pips: 2, souvenir: 'sv_studio',
    maxShelves: 4,
    excludes: ['tr_doors'],
    ...star(3, (log, n) => log.some((l) => l.maxRubble >= n)),
  },
  tr_vacuum: {
    from: 'H:6', pips: 2, souvenir: 'sv_vacuum',
    rules: { noise: { limit: 12, decay: 3, stop: 8, rest: 30 } },
    ...star(0, (log) => log.every((l) => l.vacuums === 0)),
  },
  tr_watched: {
    from: 'H:7', pips: 2, souvenir: 'sv_watched',
    rules: { watched: {} },
    excludes: ['tr_restless'],
    ...star(1, (log, n) => log.every((l) => (l.postures.nap ?? 0) >= n)),
  },
  tr_night: {
    from: 'H:10', pips: 2, souvenir: 'sv_night',
    rules: { night: { day: 30, night: 90 } },
    excludes: ['tr_glass', 'tr_library', 'tr_carpet', 'law_nobreak'],
    ...star(2, (log, n) => log.reduce((sum, l) => sum + l.dawns3, 0) >= n),
  },
  tr_carpet: {
    from: 'H:13', pips: 2, souvenir: 'sv_carpet',
    mods: { mul: { vExp: 0.6, sMul: 1.6 }, max: { stacks: 1 } },
    excludes: ['tr_glass', 'tr_night', 'tr_library', 'law_nobreak', 'law_landing'],
    ...star(4, (log, n) => log.some((l) => l.maxSameSweeps >= n)),
  },
};

export const MINORS: Table<MinorId, MinorDef> = {
  mi_basket: { from: 'H:6', pips: 1, mods: { add: { zoomBank: -1 } }, excludes: ['tr_heatwave'] },
  mi_dusty: { from: 'H:8', pips: -1, mods: { add: { sAdd: 0.04 } } },
  mi_ceiling: { from: 'H:11', pips: 2, mods: { mul: { highCost: 30 } } },
  mi_radiator: { from: 'H:13', pips: -1, mods: { mul: { napRate: 1.5 } } },
  mi_slick: { from: 'H:68', pips: 2, mods: { add: { sAdd: -0.04 } } },
  mi_mirror: { from: 'H:83', pips: -1, mods: { add: { stare: 0.15 } } },
  mi_drowsy: { from: 'H:98', pips: 1, mods: { mul: { zoomSec: 1.4 } } },
  mi_tom: { from: 'H:114', pips: 2, rules: { tom: { every: 75 } }, excludes: ['tr_glass'] },
};
