// CORE CONTRACT. Everything the packages share about one house lives here.
// Rules: types only, no code. Owner: house engine package (see ai-memory/design/ARCHITECTURE.md).
// Adding an optional field, a stat, a rule or an event is fine. Renaming or removing needs the orchestrator.
//
// Two index spaces, never mix them:
//   goods  g = 0..11  which things (saucers, mugs...). items, rubble, prices are indexed by goods.
//   place  pos = 0..k-1  where on the wall, counted from the bottom. Cats sit on places.
// They differ under Things Fall Up. House.goodsAt / House.placeOf translate.
//
// All times inside a house are HOUSE SECONDS: game seconds divided by the Pace of the house.
// The house engine does not know Pace. The orchestrator (game.ts) and the views convert.

import type { House } from './house/house.ts';

// ---------------------------------------------------------------- ids
export type ShelfId = `sh_${number}`;
export type HabitId = `hb_${string}`;
export type TraitId = `tr_${string}`;
export type MinorId = `mi_${string}`;
export type CatId = `cat_${string}`;
export type QuirkId = `qk_${string}`;
export type KeyId = `key_${string}`;
export type SouvenirId = `sv_${string}`;
export type InstinctId = `in_${string}`;
export type DareId = `da_${string}`;
export type AutoId = `au_${string}`;
export type CallId = `qc_${string}`;
export type BylawId = `by_${string}`;
export type LandmarkId = `lm_${string}`;
export type CustomId = `cu_${string}`;
export type StampId = `st_${string}`;
export type CapitalId = `cp_${string}`;
export type LawId = `law_${string}`;
export type BoonId = `bn_${string}`;
export type StarId = `ml_${string}`;
export type PhaseId = `ph_${string}`;
export type ToolId = `tl_${string}`;
export type SystemId = `sy_${string}`;
export type SceneId = `sc_${string}`;
export type AchievementId = `ac_${string}`;
/** Mastered majors, and from the third Eclipse laws, can be played as cards. */
export type CardId = TraitId | LawId;
/** Any piece of content that can carry an effect. */
export type SourceId = string;

export type PostureId = 'shove' | 'knead' | 'stare' | 'nap';

/** House seconds since the house started. "Never" is the constant NEVER (sheet.ts), finite so it survives JSON. */
export type HouseTime = number;

// ---------------------------------------------------------------- modifiers
/** Numbers a house reads. Base values: BASE_STATS in sheet.ts. */
export interface Stats {
  push: number;
  // Zoomies
  zoomSec: number;
  zoomMin: number;
  zoomBank: number; // never below sweepCost, whatever the sources say
  zoomStart: number; // extra Zoomies at each loop start (may exceed the bank by 1)
  zoomRefill: number; // >0: a Topple fills Zoomies to bank + this
  zoomPerBuy: number; // only for items above the shelf's highest count of this loop
  sweepCost: number;
  chainCost: number; // >0: a second Sweep within chainSec costs this share
  chainSec: number;
  // rubble
  sMul: number;
  sAdd: number;
  sFirst: number; // first goods only
  sHigh: number; // goods 5 and up
  sUnderTop: number; // the top-but-one goods
  sStare: number; // shelves next to a Stare
  sMax: number;
  splashUp: number;
  splashDown: number;
  domino: number;
  stacks: number; // >0: rubble multiplies instead of keeping the best (Thick Carpet)
  phantom: number; // >0: Sweeps leave the items standing
  keepRubble: number; // Topple keeps rubble^this; sources add up, at most keepMax
  keepMax: number;
  pack: number; // Packing: a shelf swept after the first top item arrived keeps rubble^this (maximum, not a sum)
  keepItems: number; // Topple keeps this share of the items
  vExp: number;
  // Shove
  shove: number;
  shoveCap: number;
  shoveShelf: number;
  shoveMemory: number;
  shoveUp: number;
  shoveTeam: number;
  // Knead
  kneadStep: number;
  kneadCap: number;
  kneadEvery: number;
  kneadStart: number;
  kneadKeep: number; // share of steps kept when swept; >= 1 also uses the highest item count
  kneadFree: number; // >0: ignores the item cap
  kneadPurr: number; // each Knead at step 10+ charges like this many Naps on an empty shelf (x napRate)
  // Stare
  stare: number;
  stareFar: number; // share of the Stare at distance 2; sources: `max`, they do not add up
  stareSelf: number; // a Stare cat pushes +this per neighbour
  stareShove: number; // added to the Stare on a Shove cat
  stareStare: number; // the Stare a cat gives is x(1 + this per Stare cat next to her)
  // Nap
  napRate: number;
  napHalf: number;
  napFull: number; // >0: ignores items
  napPush: number; // a Nap cat pushes x(1 + this x whole stored Zoomies)
  napPile: number; // a Nap next to a Nap charges x(1 + this)
  napStare: number; // a Nap stares at its neighbours with this exponent
  // whole house
  catItems: number; // every cat counts as this many more items
  alone: number; // bonus of cats without neighbours x this
  perItem: number;
  perItemSwept: number; // share of swept items that still counts for perItem
  perSweep: number;
  quartet: number;
  oneMind: number;
  dawn: number; // push x this in the first dawnSec of a loop
  dawnSec: number;
  earlySec: number; // how long CatSheet.early lasts
  lastLoop: number;
  // prices: price / cut * high
  topCut: number;
  stareCut: number;
  allCut: number;
  highCost: number;
  // clocks
  vanSec: number;
  leanAfter: number;
  /** seconds of a loop after which it no longer tires: the tower falls */
  leanFalls: number;
  leanEvery: number;
  leanMul: number; // 1 = no Lean
}

/** Numbers of one cat (temperament x level x quirks). Base values: BASE_CAT in sheet.ts. */
export interface CatSheet {
  bonus: number; // all postures
  shove: number;
  kneadStep: number;
  kneadEvery: number;
  stare: number;
  nap: number;
  alone: number;
  topTwo: number;
  upperHalf: number;
  early: number; // in the first earlySec of a loop
  reach2: number; // share of her Stare at distance 2
  shoveShelf: number;
  kneadStart: number;
  kneadKeep: number;
  items: number;
  friends: number; // exponent if a neighbour has the same posture
  sweepCost: number;
  sweepRefund: number;
  priceCut: number;
  ignoreMajor: number; // 1 = Boo
  copyBelow: number; // 1 = Ditto: takes the temperament of the nearest cat below (HouseSpec.tempers)
}

/** Numbers of the outer game. Base values: BASE_META in meta/base.ts. */
export interface MetaStats {
  push: number; // multiplies EXTRA
  startShelves: number;
  draftCards: number;
  firstDraftCards: number; // extra cards in the first draft of a house
  extraDrafts: number;
  habitRerolls: number;
  offerCards: number;
  offerRerolls: number;
  souvenirCap: number;
  souvenirCapPerMastery: number;
  instinctSlots: number;
  posts: number;
  queue: number;
  runsAhead: number;
  sidePush: number; // side households
  offlineCredit: number;
  treatMinutes: number;
  callStore: number;
  sillSpeed: number;
  albumEach: number;
  quirkPower: number;
  harmfulMinors: number; // strength of minors with positive pips
  towerPace: number;
  examCards: number;
  /** 1 = Master Key: the first node of both closed branches may be bought too */
  masterKey?: number;
}

/**
 * How a source changes a sheet. The result never depends on the order of sources:
 *   value = min( max( (base + sum add) * product mul, ...max ), ...min )
 */
export interface Mods<T> {
  add?: Partial<T>;
  mul?: Partial<T>;
  max?: Partial<T>;
  min?: Partial<T>;
}

/**
 * Rules that a number cannot express. Key = name of the implementation in house/rules.ts, value = its numbers.
 * Content only picks a name and gives numbers; code never tests for a trait id.
 */
export interface RuleParams {
  // major traits
  /** Heatwave: if fewer than napShare of the cats Nap, push x this */
  heat: { napShare: number; push: number };
  /**
   * Wobbly Tower, Step by step, Long Mile: Sweeps go shelf by shelf, below the goal shelf. step 2 = every second shelf first,
   * then the ones left out; then again from the start
   */
  sweepOrder: { from: 'bottom' | 'top'; step: number };
  /** Library Below, together with idle: each Sweep stops pushing for a while */
  sweepStop: { sec: number };
  /** Library Below: cats in this posture do nothing (they may sit there) */
  idle: { posture: PostureId };
  glass: { exp: number }; // fixed rubble exponent, swept shelves close
  noPack: Record<string, never>; // Sweeps never pack boxes for the next loop (Glass House)
  music: { every: number };
  doors: Record<string, never>; // a shelf counts only with a cat
  wetPaint: Record<string, never>; // a shelf counts only without a cat
  /** Vacuum Day: noise falls by 1 per `decay` s; at `limit` the Vacuum comes: no push for `stop` s, no noise until `rest` s after it came */
  noise: { limit: number; decay: number; stop: number; rest: number };
  watched: Record<string, never>; // a cat works only next to a Stare cat
  /** Night Shift: by day no pushing, free Sweeps, each shelf once; by night no Sweeps. Loops start with a day unless startNight */
  night: { day: number; night: number; startNight?: boolean };
  // minor traits
  tom: { every: number }; // takes the biggest rubble; at half power he leaves its square root
  // laws and boons
  dash: { push: number; sec: number }; // makes Dash possible; of several sources the strongest counts
  noSweep: Record<string, never>;
  /** Always Landing: Zoomies never charge, +perTopple at a Topple, at most cap */
  landing: { perTopple: number; cap: number };
  /** Fresh Dough: the dough lies on the shelf, full at the loop start and after a Sweep, one step less every `every` s */
  dough: { every: number };
  // customs, capitals, dares, calls
  rations: { perLoop: number }; // Zoomies never charge; every loop starts with this many
  tide: { every: number }; // half of the shelves is flooded, in turns; the top stays dry
  echo: { delay: number; down: boolean }; // a Sweep travels to the next shelf, free
  itemLimit: { perShelf: number }; // in total over the house; the goal shelf may always be ordered
  /** Merry-go-round: no cat repeats her posture of the last `loops` loops on the same shelf */
  rotation: { loops: number };
  rest: Record<string, never>; // Union Rules: who worked in the last loop cannot be placed
  buyStop: { sec: number };
  buyLimit: { perLoop: number }; // purchase actions, the goal shelf is free
  buyCooldown: { sec: number };
  onePosture: Record<string, never>;
  noPosture: { posture: PostureId };
  exactSweeps: { count: number };
  timeLimit: { sec: number }; // the house is lost (HouseState.lost) when a loop takes longer
  fixedPlan: Record<string, never>; // only HouseSpec.fixedPlan may be used; it is in place from the start
  // habits and stamps
  afterSweepShove: { mul: number; sec: number };
  afterSweepCut: { cut: number; sec: number };
  changedPosture: { bonus: number }; // effect bonus of a cat with another posture than at the end of the last loop
}
export type RuleName = keyof RuleParams;

/** What a piece of content does. Every table row that has an effect extends this. */
export interface EffectDef {
  mods?: Mods<Stats>;
  rules?: Partial<RuleParams>;
  meta?: Mods<MetaStats>;
}

/** Plain data a rule keeps in the save. `at` is its timer: fire() runs when the house reaches it. */
export interface RuleState {
  at?: HouseTime;
  [key: string]: number | boolean | number[] | string[] | undefined;
}

/** A rule inside a running house. */
export interface RuleUse<P = unknown> {
  key: string; // `${source}:${name}`, also the key of its state
  source: SourceId;
  name: RuleName;
  p: P;
  major: boolean; // comes from a major trait (Boo ignores it)
  power: number; // of its source; only `tom` cares
  impl: Rule<P>;
}

/**
 * The named hooks. A rule implements only what it needs; the house loops only over rules that have a hook.
 * Hooks must be pure functions of house state, except the on... hooks and fire(), which may change it.
 */
/**
 * Something a number needs to matter: a posture, a Sweep, a price paid in Zoomies, a use for Zoomies, Zoomies that charge,
 * another Topple, the Lean, two cats, goods 5 and up, two different postures, all four; or the number itself.
 */
export type Need = PostureId | 'sweep' | 'paid' | 'spend' | 'charge' | 'topple' | 'lean' | 'pair' | 'high' | 'mixed' | 'four' | keyof Stats;

export interface Rule<P = unknown> {
  /** what can do nothing in a house with this rule: Habits that only change such things are not offered */
  voids?(h: House, p: P): readonly Need[];
  /** what this rule needs itself, when a Habit brings it */
  needs?: readonly Need[];
  onLoopStart?(h: House, p: P, st: RuleState): void; // also at the start of the house
  fire?(h: House, p: P, st: RuleState, power: number): void; // timer st.at has come; set the next st.at or delete it
  onBuy?(h: House, p: P, st: RuleState, goods: number, count: number): void; // once per purchase action
  /** every Sweep, free and chained ones too; gain > 1 = it raised the rubble of its shelf, so it counts */
  onSweep?(h: House, p: P, st: RuleState, goods: number, items: number, how: SweepHow, gain: number): void;
  onDash?(h: House, p: P, st: RuleState): void; // having this hook (and p.push) is what makes Dash available
  onTopple?(h: House, p: P, st: RuleState): void; // before the reset
  onPlace?(h: House, p: P, st: RuleState): void;
  /** factor on income; exactly 0 = pushing is stopped for now (the automation looks past it) */
  push?(h: House, p: P, st: RuleState): number;
  /** does this shelf's factor count? */
  shelfCounts?(h: House, p: P, st: RuleState, goods: number): boolean;
  /** does this cat work? */
  catWorks?(h: House, p: P, st: RuleState, post: PostState): boolean;
  /** factor on the effect of a cat, before the Stare exponent */
  effect?(h: House, p: P, st: RuleState, post: PostState): number;
  /** factor on the bonus (effect - 1) of a cat */
  bonus?(h: House, p: P, st: RuleState, post: PostState): number;
  priceCut?(h: House, p: P, st: RuleState, goods: number): number;
  itemCap?(h: House, p: P, st: RuleState, goods: number): number;
  rubbleExp?(h: House, p: P, st: RuleState, goods: number, exp: number): number;
  /** factor on every gain of Zoomies except loop starts; 0 = they never charge */
  charge?(h: House, p: P, st: RuleState): number;
  /** savings above this are lost */
  cashCap?(h: House, p: P, st: RuleState, income: number): number;
  blockBuy?(h: House, p: P, st: RuleState, goods: number): Reason | null;
  /** how = 'chain': only what stops Sweeps caused by rules as well (water, no Sweeps at all), not turns and nights */
  blockSweep?(h: House, p: P, st: RuleState, goods: number, how: SweepHow): Reason | null;
  /** `plan` = the whole arrangement this placement is part of */
  blockPlace?(h: House, p: P, st: RuleState, post: Placement, plan: Plan): Reason | null;
  blockTopple?(h: House, p: P, st: RuleState): Reason | null;
  sweepIsFree?(h: House, p: P, st: RuleState): boolean;
  /** Zoomies this rule can fill, above the bank (Always Landing) */
  zoomCap?(h: House, p: P, st: RuleState): number;
  /**
   * Knead starts full and loses steps by the shelf, not by the cat: how many it has lost here (Fresh Dough).
   * With this hook every "starts N steps higher" raises the cap by N instead.
   */
  kneadLost?(h: House, p: P, st: RuleState, goods: number): number;
  // Advice for the automation. A rule that makes a machine play badly tells it how a sensible player behaves.
  /** purchase actions cost something here: buy in batches, not before `from` (goal shelf excepted); left = actions that remain, if few */
  buyCare?(h: House, p: P, st: RuleState): { from: HouseTime; left?: number };
  /** a Sweep closes something for good: only in the last seconds before the Topple */
  sweepLate?(h: House, p: P, st: RuleState): number;
  /** seconds without pushing after a Sweep of your own: the Sweep must save more than that */
  sweepStops?(h: House, p: P): number;
  /** true = no Packing in this house */
  blockPack?(h: House, p: P): boolean;
  /** how many more items may stand in the house, and how many in total */
  room?(h: House, p: P, st: RuleState): { left: number; all: number };
  /** Sweeps that are still missing before a Topple is allowed (Exactly Six) */
  sweepsOwed?(h: House, p: P, st: RuleState): number;
  /** a level the player should watch: the noise of Vacuum Day */
  gauge?(h: House, p: P, st: RuleState, now: HouseTime): { value: number; max: number };
  /** the other half of a cycle, so that plans are judged in both (tide, music). Only called on copies */
  flip?(h: House, p: P, st: RuleState): void;
  /** what the UI draws on a shelf: 'flooded', 'next'... (text key `mark.<x>`) */
  mark?(h: House, p: P, st: RuleState, goods: number): string | null;
}

// ---------------------------------------------------------------- house
export type HouseKind =
  | 'first'
  | 'lot'
  | 'corner'
  | 'capital'
  | 'commission'
  | 'tower'
  | 'dare'
  | 'call'
  | 'exam'
  | 'phase'
  | 'finale'
  | 'rematch'
  | 'stroll'
  | 'oldAddress'
  | 'free'; // endless, seed box, admin, calibration

/**
 * One loop. A house is a list of loops: a second floor, Studio Flat, The Plateau, Vertigo and the phases are only other
 * lists. Shelves may go down again from one loop to the next (that is what "going upstairs" is).
 */
export interface LoopSpec {
  floor: number; // 0, 1...; for the UI and star conditions
  shelves: number;
  need: number; // items that finish the top shelf
  posts: number;
  boost: number; // 3^tp x Topple bonus of this loop, already multiplied out
  /** a kit is worth more with more shelves, so every shelf makes the house heavier for you; missing = 1 */
  weight?: number;
}

/** Something that carries mods or rules into a house. */
export interface SourceUse {
  id: SourceId;
  /** landmark level (x2 beside its favourite), half minors, quirk power...; 1 = as written */
  power: number;
  /** part of the player's kit: left out of the "without your kit" run */
  kit: boolean;
  /** only in loops with loop % of === is (Duplex: two majors take turns) */
  turn?: { of: number; is: number };
}

/**
 * Everything a house needs, frozen when it starts. The outer game writes it once (meta/spec.ts); afterwards a house
 * is a pure function of (spec, decisions), so households never influence each other between two outer events.
 */
export interface HouseSpec {
  kind: HouseKind;
  seed: number;
  address: number;
  /** display weight: shown value = engine value x 10^decades */
  decades: number;
  /** game seconds per house second */
  pace: number;
  /** push per house second before loops: hardness / ALLOW (ECONOMY E-6), without EXTRA */
  push: number;
  /** EXTRA: achievements, stars, album... Part of the kit */
  extra: number;
  loops: LoopSpec[];
  majors: TraitId[];
  minors: MinorId[];
  laws: LawId[];
  customs: CustomId[];
  bylaw: BylawId | null;
  /** Things Fall Up */
  reversed: boolean;
  sources: SourceUse[];
  /** replaces base values, e.g. vanSec of this era */
  base: Partial<Stats>;
  /** cats that may work here, already with level and quirks */
  cats: Record<CatId, CatSheet>;
  /** temperament x level alone, without quirks: what Ditto copies. Missing = `cats` */
  tempers?: Record<CatId, CatSheet>;
  /** Copy the Neighbour: the arrangement the rule fixedPlan allows, in place from the start */
  fixedPlan?: Plan;
  /** index of the loop from which a posture, the Sweep (with Zoomies) or a cat is available; missing = from the start */
  gates: Partial<Record<PostureId | 'sweep' | CatId, number>>;
  drafts: {
    pool: HabitId[];
    atStart: number;
    perTopple: number;
    /** the first Topple that brings cards, counted from 1; missing = every one */
    from?: number;
    cards: number;
    firstCards: number;
    picks: number;
    /** with this many Habits a pick must drop another one */
    keepAtMost: number;
    rerolls: number;
  };
  /** Habits brought in from outside (Shared Cupboard, Pilgrim Road, Quick Calls) */
  habits: HabitId[];
  startZoom: number | 'full';
}

export interface Placement {
  cat: CatId;
  pos: number;
  posture: PostureId;
}
export type Plan = Placement[];

export interface PostState extends Placement {
  step: number; // Knead
  stepAt: HouseTime;
}

/** What automation may do. The same object drives Auto-Stock, the human while you are away, the Professor, bots and calibration. */
export interface Policy {
  stock: boolean;
  /** goods it may buy; missing = all below the top */
  stockGoods?: boolean[];
  /** at most one round of buying per this many house seconds; 0 = at once */
  stockEvery: number;
  /** stop stocking when the rest of the top order is affordable within this many house seconds */
  saveForTop: number;
  /** do not stock a shelf whose next Sweep already gains more than this */
  stockBelowGain?: number;
  top: boolean;
  topple: boolean;
  /** do not Topple beyond this loop index */
  stopAtLoop?: number;
  sweep: boolean;
  sweepGain: number;
  sweepGoods?: boolean[];
  keepZoom: number;
  onlyWhenFull: boolean; // Reflex
  onlyFree: boolean; // only at dawn
  /** Packing: once the rest of the top order is paid for, sweep every shelf whose rubble gets at least this high */
  packGain?: number;
  withinTopple?: number; // only when the Topple is at most this far away
  /** Dash when the bank is full, none is running and no Sweep reaches sweepGain */
  dash: boolean;
}

/** Facts about one finished loop. Star conditions and achievements read only this. */
export interface LoopRecord {
  shelves: number;
  sec: number; // house seconds
  floor: number;
  firstTop: number; // house seconds until the first top item; from then on Sweeps pack
  peak: number;
  sweeps: number; // only those that raised the rubble of their shelf
  buys: number; // purchase actions
  items: number; // bought
  maxItems: number; // on one shelf
  maxItemsHigh: number; // on goods 3 and up, the top excluded
  maxRubble: number;
  closed: number;
  maxSameSweeps: number;
  dawns3: number; // free-Sweep windows with 3+ Sweeps
  rounds: number; // full rounds of an ordered Sweep
  vacuums: number;
  postures: Partial<Record<PostureId, number>>; // most cats at once
  manyNaps: boolean; // at some time more Naps than half of the posts, rounded up
  emptyPost: boolean; // time has passed with an empty post
  // for achievements
  maxStanding: number; // items on all shelves at once
  maxKnead: number; // highest Knead step
  kneadsAtCap: number; // most Kneads at their cap at once
  maxShove: number; // strongest effect of a Shove cat
  shoveBetween: boolean; // a Shove cat between two Stares
  sweptAll: boolean; // every shelf below the top was swept at least once
  allNap: number; // house seconds, longest stretch with all posts on Nap
  allStare: number;
  fullZoom: number; // house seconds, longest stretch with a full bank
}

export interface Draft {
  cards: HabitId[];
  picks: number;
  no: number; // which draft of this house, part of the RNG key
  loop: number; // the loop it belongs to; opens during the Van wait of the one before
  reroll: number;
}

/**
 * The saved state of a running house. Amounts are ANCHORED: cash and zoom are the values at time `at`, the last moment
 * anything happened. Between events nothing is written, so splitting a wait changes nothing, bit for bit.
 * Every `...At` is a deadline and every deadline is an event, so a comparison made at `at` stays true until the next event.
 */
export interface HouseState {
  spec: HouseSpec;
  at: HouseTime;
  cash: number;
  zoom: number;
  loop: number; // index into spec.loops
  loopAt: HouseTime;
  items: number[];
  rubble: number[];
  highest: number[];
  packed: boolean[]; // Packing
  swept: number[];
  closed: boolean[];
  posts: PostState[];
  /** what the player asked for. `posts` is what is possible of it in this loop; the rest waits (GDD 17, plan not allowed) */
  plan: Plan;
  habits: HabitId[];
  dropped: HabitId[]; // do not come back
  drafts: Draft[]; // waiting for a choice, oldest first; the house keeps running
  draftOpen: boolean; // the draft of the next Topple is already there (since the first top item)
  draftNo: number;
  rerolls: number;
  lean: number;
  leanAt: HouseTime;
  vanAt: HouseTime; // the next top item may be bought from here
  dawnAt: HouseTime; // end of the first-minute bonus
  earlyAt: HouseTime; // end of CatSheet.early
  paws: number; // warm paws: steps from tapping Push
  pawsAt: HouseTime; // the next step that goes
  stopAt: HouseTime; // pushing is stopped until here
  chainAt: HouseTime; // until here the next Sweep is discounted
  roundAt: HouseTime; // last buying round of the automation
  autoAt: HouseTime; // automation has made autoCount moves at this moment, see MAX_AUTO_MOVES
  autoCount: number;
  touched: boolean; // the player did something after the start (exam bonus)
  policy: Policy;
  rules: Record<string, RuleState>;
  rec: LoopRecord; // current loop, open
  log: LoopRecord[];
  sweptTimes: number[]; // Sweeps per goods this loop
  fullAt: HouseTime; // since when the bank is full, NEVER = it is not
  poseAt: HouseTime; // since when all cats share the posture they share
  done: boolean;
  lost: boolean; // done, but the time limit ran out: no reward
}

// ---------------------------------------------------------------- results and events
/** Why something is not possible. Text: `why.<reason>` in src/text. */
export type Reason =
  | 'notImplemented'
  | 'noHouse'
  | 'finished'
  | 'badTarget'
  | 'cash'
  | 'zoom'
  | 'empty'
  | 'topShelf'
  | 'closed'
  | 'van'
  | 'full'
  | 'needMore'
  | 'noPost'
  | 'taken'
  | 'locked'
  | 'cardGone'
  | 'rule' // a trait, custom or law forbids it
  | 'night'
  | 'flooded'
  | 'turn' // another shelf is next
  | 'cooldown'
  | 'limit'
  | 'cost' // Keys, Moonlight...
  | 'exclusive'
  | 'order'
  | 'notNow'
  | 'away';

/** 'chain' = caused by a rule (Echo): free, needs no turn and no permission */
export type SweepHow = 'player' | 'auto' | 'chain';

export type Result = { ok: true } | { ok: false; why: Reason };

/** Things worth showing, hearing or logging. Not saved. `hh` = household. */
export type HouseEvent =
  | { type: 'buy'; goods: number; count: number; auto: boolean }
  | { type: 'sweep'; goods: number; items: number; gain: number; how: SweepHow }
  | { type: 'dash'; auto: boolean }
  | { type: 'place'; post: Placement }
  | { type: 'topple'; loop: number; record: LoopRecord; upstairs: boolean }
  | { type: 'draft'; draft: Draft }
  | { type: 'habit'; habit: HabitId; dropped: HabitId | null }
  | { type: 'rule'; source: SourceId; name: RuleName; what: string } // the Vacuum came, night fell...
  | { type: 'houseDone'; lost: boolean };

// ---------------------------------------------------------------- read models of one house
/**
 * One line of "Why this number". The product of all values is the income.
 * The panel shows four groups: House (push, loop, shelf, rubble, lean), Cats (cat), Habits (bonus, rule), You (extra).
 */
export interface Factor {
  kind: 'push' | 'extra' | 'loop' | 'shelf' | 'rubble' | 'cat' | 'bonus' | 'lean' | 'rule';
  id: string; // text key or content id
  goods?: number;
  cat?: CatId;
  value: number;
}

export interface SweepPreview {
  why: Reason | null;
  items: number;
  cost: number;
  rubbleBefore: number;
  rubbleAfter: number;
  incomeBefore: number;
  incomeAfter: number;
}

export interface ShelfView {
  goods: number;
  pos: number;
  items: number;
  need: number | null; // top shelf only
  price: number;
  why: Reason | null; // why one more item cannot be bought right now
  eta: number; // game seconds until one more item is affordable; Infinity = never at this income
  factor: number;
  gain: number; // income factor of one more item
  rubble: number;
  sweepWhy: Reason | null; // everything except the Zoomies
  closed: boolean;
  counts: boolean;
  packed: boolean;
  marks: string[]; // from rules
}

export interface CatView extends Placement {
  effect: number;
  works: boolean;
  step: number;
  stepCap: number;
  charge: number; // share of the Zoomies rate
}

export interface HouseView {
  spec: HouseSpec;
  loop: number;
  loops: number;
  floor: number;
  floors: number;
  cash: number;
  income: number; // per game second
  zoom: number;
  zoomBank: number;
  zoomEta: number; // game seconds to the next whole one
  paws: number; // warm paws: factor on the push, 1 = cold
  shelves: ShelfView[]; // bottom first
  cats: CatView[];
  posts: number;
  habits: HabitId[];
  draft: Draft | null;
  dropNeeded: boolean; // taking a card means giving up a Habit
  toppleWhy: Reason | null;
  packing: boolean; // Sweeps now pack boxes for the next loop
  packBlockedBy: SourceId | null; // what forbids Packing here; null also where there is nothing to pack for (locked, last loop)
  clocks: { source: SourceId; left: number }[]; // rule timers, game seconds
  gauges: { source: SourceId; value: number; max: number }[]; // noise of the Vacuum
  dash: { push: number; left: number; why: Reason | null } | null; // null = no Dash in this house; left in game seconds
  waiting: CatId[]; // asked for, but without a place in this loop
  resting: CatId[]; // cats that may not be placed in this loop at all (Union Rules)
  /** what the next Topple brings; null in the last loop. push = Topple bonus, 1 at the stairs is not worth showing */
  reward: { shelf: number | null; need: number; posts: number; push: number; upstairs: boolean } | null;
  goalEta: number; // game seconds to the Topple at this income, the Van included
  vanLeft: number;
  leanIn: number;
  lean: number;
  loopTime: number;
}

export interface Estimate {
  sec: number; // game seconds
  finished: boolean; // false = gave up at the time limit
}
