// Typed shapes of all content tables. Types only. Owner: content package.
// Content holds ids and numbers. Names and texts live in src/text, keyed by the same id.
// A table row never contains logic: it names mods (numbers) and rules (implemented in engine/house/rules.ts).

import type {
  AutoId, BoonId, CatSheet, CustomId, EffectDef, HouseKind, LandmarkId, LoopRecord, Mods, PostureId, SouvenirId, StampId,
  TraitId,
} from '../engine/types.ts';
import type { Cond, ReplayMode, RunKind } from '../engine/meta-types.ts';

export interface ShelfDef {
  from: Cond;
  v: number; // factor per item
  p: number; // price of the first item
  r: number; // price growth
  s: number; // rubble exponent
}

export interface HabitDef extends EffectDef {
  from: Cond;
  /** only offered when this posture is unlocked in the house */
  posture?: PostureId;
}

export interface TraitDef extends EffectDef {
  from: Cond;
  pips: number;
  excludes?: string[]; // majors, minors, laws; checked both ways
  star3: (log: LoopRecord[]) => boolean;
  souvenir: SouvenirId;
  /** Studio Flat: at most this many shelves, later loops need more top items instead */
  maxShelves?: number;
}

export interface MinorDef extends EffectDef {
  from: Cond;
  pips: number; // negative = helps the player
  excludes?: string[];
}

export interface CatDef {
  from: Cond;
  temper: Mods<CatSheet>;
}
export interface QuirkDef {
  temper: Mods<CatSheet>;
  onlyIn?: HouseKind[]; // Night Owl, Homebody
}

export type Branch = 'trunk' | 'hoarder' | 'hooligan' | 'homebody' | 'wanderer';
export interface KeyDef extends EffectDef {
  branch: Branch;
  cost: number;
}
export interface SouvenirDef extends EffectDef {
  weight: number;
}
export type InstinctDef = EffectDef & { excludes?: string[] };

/** A list of loops: shelves of the first and last loop, posts, floors... */
export interface SetupDef {
  start: number;
  end: number;
  posts?: number;
  floors?: number; // default 1
}
export interface DareDef extends EffectDef {
  from: Cond;
  reward: AutoId;
  setup: SetupDef;
  majors?: number; // random majors
  randomLaw?: boolean;
  noHabits?: boolean;
}
export interface AutoDef {
  from: Cond | null; // null = by its Dare
}
export interface CallDef extends EffectDef {
  from: Cond;
  shelves: number;
  posts?: number; // default 4
  startZoom?: number;
  habits?: number; // random fixed Habits
  major?: TraitId | 'random';
  reversed?: boolean;
}

export interface BylawDef extends EffectDef {
  from: Cond;
  shelves?: number; // added to the last loop
  lots?: number;
  posts?: number;
  majors?: number;
  /** two majors that take turns, loop by loop */
  duplex?: boolean;
  uniform?: boolean;
  drafts?: { atStart: number; perTopple: number; cards?: number; picks?: number; keepAtMost?: number; keepForRun?: boolean };
}
export interface LandmarkDef extends EffectDef {
  favourite: LandmarkId;
}
export interface CustomDef extends EffectDef {
  from: Cond;
  stamp: StampId;
  habit: string; // local Habit
  capital: string;
  excludes?: CustomId[];
  majors?: number;
  shelves?: number; // houses have exactly this many; later loops need more top items
}
export interface CapitalDef extends EffectDef {
  shelves: number;
  majors: number;
  minors?: number;
  loops?: number;
  noHabits?: boolean;
}
export interface LawDef extends EffectDef {
  boon: BoonId;
  reversed?: boolean;
  excludes?: string[]; // majors, and other laws when played as a card
}
export interface StarDef extends EffectDef {
  cost: number;
  opens?: string;
  needs?: Cond; // The Ladder: E:4 ended
}
export interface PhaseDef extends EffectDef {
  shelves: number;
  loops?: number;
  cards: number;
  laws?: string[]; // 'choice' = the player picks one
  customs?: CustomId[];
  houses?: number;
  withoutKeys?: boolean;
}

export interface SystemDef {
  from: Cond;
}
export interface AchievementDef {
  /** tally or counter name and the amount to reach; special ones are granted by code */
  need: [string, number] | 'special';
}

/** One row of the run catalogue: how long, how hard, how heavy. Everything ECONOMY E-3, E-4 and E-6 say about a run. */
export interface RunDef {
  lots: number;
  pace: number;
  lotDecades: number; // each lot multiplies the shown push by 10^this
  allow: number; // expected EXTRA
  van: number;
  hard: [first: number, last: number]; // hardness m, geometric in between
  lastHard?: number; // corner house, capital
  shelves: [start: number, end: number];
  lastShelves?: number;
  floors: number;
  posts: number;
  commissions: number;
}
/** How a house outside the normal course is built and what it pays. */
export interface HouseModeDef {
  /** hardness m when weighed again; 'present' = the original weight against the push you have now */
  hard: number | 'present';
  pace: number;
  van: number; // 0 = no Van
  pays: { treat: number; stars: boolean; mastery: boolean }; // Keys, Moonlight and lots: never
}
export type HouseModeTable = Record<ReplayMode, HouseModeDef>;

export type RunTable = Partial<Record<RunKind, RunDef[]>>;

export type Table<Id extends string, Def> = Record<Id, Def>;
