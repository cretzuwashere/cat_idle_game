// The content registry. The engine reads tables from here and nowhere else.
import type { EffectDef, SourceId } from '../engine/types.ts';
import { INSTINCTS, KEYS, SOUVENIRS } from './build.ts';
import { HABITS } from './habits.ts';
import { BOONS, BYLAWS, CAPITALS, CUSTOMS, LANDMARKS, LAWS, PHASES, STAMPS, STARS } from './places.ts';
import { CALLS, DARES } from './tasks.ts';
import { MINORS, TRAITS } from './traits.ts';

export * from './balance.ts';
export * from './build.ts';
export * from './calibration.gen.ts';
export * from './cats.ts';
export * from './habits.ts';
export * from './places.ts';
export * from './runs.ts';
export * from './shelves.ts';
export * from './story.ts';
export * from './tasks.ts';
export * from './traits.ts';

/** Every row that can carry mods, rules or meta mods, by id. A house refers to these ids in spec.sources. */
export const SOURCES: Record<SourceId, EffectDef> = {
  ...HABITS, ...TRAITS, ...MINORS, ...KEYS, ...SOUVENIRS, ...INSTINCTS, ...DARES, ...CALLS, ...BYLAWS, ...LANDMARKS, ...CUSTOMS,
  ...STAMPS, ...CAPITALS, ...LAWS, ...BOONS, ...STARS, ...PHASES,
};
