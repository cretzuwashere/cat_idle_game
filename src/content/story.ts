// GDD 7.4, 20, 23, 24, 25: systems, scenes, achievements, album, house names. Reference rows; the content package adds the rest.
import type { AchievementId, SceneId, SystemId } from '../engine/types.ts';
import type { AchievementDef, SystemDef, Table } from './schema.ts';

export const SYSTEMS: Table<SystemId, SystemDef> = {
  sy_shelves: { from: 'X:0' },
  sy_topple: { from: 'T:1' },
  sy_houses: { from: 'H:1' },
};
export const SCENES: Table<SceneId, SystemDef> = {
  sc_1: { from: 'X:0' },
  sc_2: { from: 'T:1' },
};
export const ACHIEVEMENTS: Table<AchievementId, AchievementDef> = {
  ac_1: { need: ['items', 1] },
  ac_2: { need: ['topples', 1] },
};
/** How many favours, postcards and letters exist; the lines are in src/text. */
export const ALBUM = { fv: 32, pc: 32, lt: 24 };
/** Word lists A, B, C of house names have these lengths; the words are in src/text. */
export const NAME_WORDS: [number, number, number] = [12, 12, 8];
