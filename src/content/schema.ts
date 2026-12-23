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
  /** only offered in houses with at least this many posts */
  minPosts?: number;
}

export interface TraitDef extends EffectDef {
  from: Cond;
  pips: number;
  excludes?: string[]; // majors, minors, laws; checked both ways
  star3: (log: LoopRecord[]) => boolean;
  /** the number inside star3, for its sentence */
  starNeed: number;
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
  onlyIn?: HouseKind[]; // Night Owl
  /** only in side households (Homebody) */
  side?: true;
  /** Morning Person, for her sentence: equals BASE_STATS.earlySec (tested) */
  earlySec?: number;
}

export type Branch = 'trunk' | 'hoarder' | 'hooligan' | 'homebody' | 'wanderer';
export interface KeyDef extends EffectDef {
  branch: Branch;
  cost: number;
  /** once bought it survives every reset and costs nothing in later runs; no tool takes it away */
  permanent?: true;
  /** key of AutoSettings.on that this node opens; the helper stocks this many shelves from the bottom */
  helper?: 'helper' | 'reflex';
  helperShelves?: number;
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
  /** the automation it teaches; when all are given away a Dare pays Treats instead */
  reward?: AutoId;
  treats?: number;
  setup: SetupDef;
  majors?: number; // random majors
  randomLaw?: boolean;
  noHabits?: boolean;
}
export interface AutoDef {
  from: Cond | null; // null = by its Dare
  slots?: number; // Plan Book plans, Standing Orders rules
}
export interface CallDef extends EffectDef {
  from: Cond;
  shelves: number;
  posts?: number; // default 4
  startZoom?: number;
  habits?: number; // random fixed Habits
  /** a major whose row of ECONOMY E-5 fits, when the call brings that major's rule in a variant of its own (Up Already) */
  ease?: TraitId;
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
  /** atStart missing = the door drafts of GDD 3.7 */
  drafts?: { atStart?: number; perTopple: number; cards?: number; picks?: number; keepAtMost?: number; keepForRun?: boolean };
}
export interface LandmarkDef extends EffectDef {
  favourite: LandmarkId;
}
export interface CustomDef extends EffectDef {
  from: Cond;
  stamp: StampId;
  habit: string; // local Habit
  capital: string;
  excludes?: string[]; // customs, majors, laws; checked both ways
  majors?: number;
  shelves?: number; // houses have exactly this many; later loops need more top items
}
export interface CapitalDef extends EffectDef {
  shelves: number;
  majors: number;
  minors?: number;
  /** the last loop number of a floor when the shelves stop before it; each loop above `shelves` needs one more top item */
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
  needs?: Cond; // 'E:n' = n Eclipses have ENDED (The Ladder), 'M:n' = Moonlight earned in all; n at most the sum of the Eclipse goals (D-031)
  masteredAbove?: number; // Sixth Sense: counts mastered majors above this
}
export interface PhaseDef extends EffectDef {
  shelves: number;
  hard?: number; // push of its houses and ropes against the row of New Moon. Default 1
  loops?: number; // as in CapitalDef
  posts?: number;
  majors?: TraitId[]; // fixed, besides the cards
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
  need: [Tally, number];
  /** the second number of the condition */
  limit?: number;
  /** shows "?" until half done */
  hidden?: true;
}

/**
 * Keys of GameState.tally that achievements read. sum = counts up, best = highest value so far.
 * An achievement is won when the tally reaches its number.
 */
export type Tally = keyof typeof import('./story.ts').TALLIES;

/** One row of the run catalogue: how long, how hard, how heavy. Everything ECONOMY E-3, E-4 and E-6 say about a run. */
export interface RunDef {
  lots: number;
  pace: number;
  lotDecades: number; // each lot multiplies the shown push by 10^this
  allow: number; // expected EXTRA
  /** push of the houses that households 1 and 2 build, against the front household: their kit is worth less. Default 1 */
  side?: number;
  van: number;
  hard: [first: number, last: number]; // hardness m, geometric in between
  lastHard?: number; // corner house, capital
  shelves: [start: number, end: number];
  lastShelves?: number;
  floors: number;
  posts: number;
  /** jobs of the run: Commissions, in an Eclipse the lamps it takes, in New Moon the ropes of every phase */
  commissions: number;
  /** Moonlight an Eclipse asks for. Default: BALANCE.moonlight.goal */
  moonlight?: number;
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

export type JobKind = 'commission' | 'rope' | 'exam' | 'tower' | 'dare' | 'call' | 'free';
export interface JobDef {
  hard: number;
  floors: number;
  shelves?: [start: number, end: number];
  pace?: number;
  posts?: number;
  van?: number;
  /** share of the run's kit, in decades, that such a house is weighed with; 1 if missing */
  kit?: number;
}
export type JobTable = Record<JobKind, JobDef>;

export type RunTable = Partial<Record<RunKind, RunDef[]>>;

export type Table<Id extends string, Def> = Record<Id, Def>;
