// OUTER CONTRACT: the saved game, the actions and the read models of the outer layers.
// Types only. Owner: meta layers package. Optional additions are fine, renames need the orchestrator.

import type {
  AchievementId, AutoId, BoonId, BylawId, CallId, CapitalId, CardId, CatId, CustomId, DareId, Draft, HabitId, HouseEvent, HouseState,
  InstinctId, KeyId, LandmarkId, LawId, LoopRecord, MinorId, PhaseId, Plan, Policy, PostureId, QuirkId, Reason,
  SceneId, SouvenirId, StampId, StarId, SystemId, ToolId, TraitId,
} from './types.ts';

/**
 * Unlock counters (GDD 20). Content is unlocked by `from: 'H:3'` = counter H has reached 3.
 * X minutes in house 1, T Topples in house 1, H front houses, D Dares, L litter number, V districts started,
 * B districts finished, C commissions, W Towers, G countries started, K stamps, ST stop 3 of country a (as a.3),
 * E Eclipses started, EX exams, M Moonlight earned, P phases (started counts as 0), Q Quick Calls, S cat levels.
 */
export type Counter =
  | 'X' | 'T' | 'H' | 'D' | 'L' | 'V' | 'B' | 'C' | 'W' | 'G' | 'K' | 'ST' | 'E' | 'EX' | 'M' | 'P' | 'Q' | 'S';
export type Cond = `${Counter}:${number}`;

export type HouseholdId = 0 | 1 | 2;

// ---------------------------------------------------------------- choices
/**
 * A generated house on a card. generate(saveSeed, run, lot, reroll, card) always gives the same one.
 * Drawn once per lot and saved: leaving a house does not change them.
 */
export interface Offer {
  card: number;
  seed: number;
  name: [number, number, number]; // indices into the three word lists
  majors: TraitId[];
  minors: MinorId[];
  pips: number;
  estimate: number; // game seconds with the saved plan when the cards were drawn
  keys: number; // the slowest card of the lot pays one more
}

/** What a household builds next. */
export type HouseOrder =
  | { kind: 'lot'; offer: Offer }
  | { kind: 'designed'; use: 'commission' | 'corner' | 'exam'; cards: CardId[] }
  | { kind: 'commission'; major: TraitId }
  | { kind: 'tower' }
  | { kind: 'dare'; id: DareId }
  | { kind: 'call'; id: CallId; seed: number }
  | { kind: 'phase'; id: PhaseId; cards: CardId[]; tool: ToolId }
  | { kind: 'finale' }
  /** a finished lot once more; `lot` = index in GameState.history, `mode` = row of HOUSE_MODES */
  | { kind: 'again'; mode: ReplayMode; lot: number }
  | { kind: 'free'; seed: number; address: number; bylaw?: BylawId; custom?: CustomId; law?: LawId };

export type ReplayMode = 'rematch' | 'stroll' | 'oldAddress';

/** What the next run is: a street, a district, a country... Chosen by hand or in advance. */
export type RunOrder =
  | { kind: 'litter'; instincts: InstinctId[] }
  | { kind: 'district'; plot: number; instincts: InstinctId[]; uniform?: TraitId }
  | { kind: 'country'; customs: CustomId[]; kit: Kit } // two customs = Combined Ticket
  | { kind: 'eclipse'; law: LawId; instincts: InstinctId[] }
  | { kind: 'moon' } // New Moon: the eight phases
  | { kind: 'finale' }
  | { kind: 'endless'; bylaw?: BylawId; custom?: CustomId; law?: LawId };
export type RunKind = RunOrder['kind'] | 'first';

/** Everything Packed Bags can save. */
export interface Kit {
  tree: KeyId[];
  souvenirs: SouvenirId[];
  instincts: InstinctId[];
  cats: CatId[];
}

// ---------------------------------------------------------------- state
/** Stars are kept per major and era. */
export type Era = 'street' | 'town' | 'tour' | 'eclipse';

/** A finished house. Holds everything needed to build it again. */
export interface LotResult {
  kind: 'lot' | 'corner' | 'capital' | 'exam' | 'phase' | 'first';
  era: Era;
  run: { kind: RunKind; index: number; bylaw: BylawId | null; customs: CustomId[]; laws: LawId[] };
  address: number;
  cards: CardId[];
  offer: Offer | null;
  stars: number;
  sec: number;
}

export interface Run {
  kind: RunKind;
  /** 1 for the first litter, district, country... picks the row in content/runs.ts */
  index: number;
  /** how many runs came before; part of the RNG key */
  no: number;
  firstAddress: number;
  lots: LotResult[];
  bylaw: BylawId | null;
  plot: number | null;
  customs: CustomId[];
  capital: CapitalId | null;
  law: LawId | null;
  instincts: InstinctId[];
  instinctChoices: InstinctId[];
  keys: number; // earned this run, key ring included
  tree: KeyId[];
  offers: Offer[]; // cards for the next lot
  offerRerolls: number;
  commissions: number; // finished for this run (favours, postcards, lamps, ropes)
  majorsPlayed: TraitId[];
  cardsUsed: CardId[]; // exams of this Eclipse
  moonlight: number; // earned in this Eclipse
  keptHabits: HabitId[]; // Shared Cupboard
  packed: Kit | null; // locked while travelling
  repacks: number; // free changes of the packed kit left (one at stop 3)
  oldAddress: boolean; // the opening house of this run is done or skipped
  uniform: TraitId | null;
}

export interface Household {
  id: HouseholdId;
  house: HouseState | null;
  order: HouseOrder | null; // what `house` is
  /** the front house, waiting during a Dare or a Quick Call */
  parked: { house: HouseState; order: HouseOrder } | null;
  /** house time h happens at game time t; house time runs `rate` times as fast as game time */
  clock: { t: number; h: number; rate: number };
  treatUntil: number; // game time, 0 = none
  queue: HouseOrder[];
  crew: CatId[]; // side households: who works here
  plan: Plan;
  policy: Policy;
  repeatTower: boolean;
}

export interface CatProgress {
  hours: number; // learned at the window, game hours, anchored at sillAt
  level: number;
  quirks: QuirkId[];
  quirkChoices: QuirkId[][]; // waiting
}

export interface MajorProgress {
  stars: Partial<Record<Era, number>>; // best
  finished: number;
  mastered: boolean;
  underLaw: LawId[]; // Night Log
}

export interface Plot {
  bylaw: BylawId | null;
  done: boolean;
  landmark: LandmarkId | null;
  level: number;
  lit: boolean;
}

/** Standing Orders: first match wins. */
export interface StandingOrder {
  on: boolean;
  if: { trait?: TraitId; law?: LawId; custom?: CustomId; loopFrom?: number; secFrom?: number };
  then: { kit?: number; plan?: number; sweepGain?: number };
}

/** Settings of everything that plays by itself. Whether a part is owned is `autos`. */
export interface AutoSettings {
  on: Partial<Record<AutoId | 'helper' | 'reflex', boolean>>;
  policy: Policy;
  plans: { name: string; plan: Plan }[]; // Plan Book
  planByTrait: Partial<Record<TraitId, number>>; // House Rules
  taste: HabitId[]; // Taste List, best first
  houseList: { majors: TraitId[]; maxPips: number };
  kits: { name: string; kit: Kit }[];
  orders: StandingOrder[];
  autopilot: { on: boolean; address: number };
}

export interface GameState {
  seed: number;
  t: number; // game seconds since the start: online + credited away time
  tOnline: number;
  tAway: number;
  /** the player is not here: the human stocks and Topples, unanswered drafts take their first card */
  away: boolean;
  counters: Partial<Record<Counter, number>>;
  /** content id -> game time it appeared. Nothing is ever removed. */
  seen: Record<string, number>;
  bestAddress: number;
  history: LotResult[]; // all finished lots, oldest first
  peakLog10: number; // highest shown amount
  run: Run;
  nextRuns: RunOrder[]; // chosen in advance
  households: Household[];
  cats: Record<CatId, CatProgress>;
  sill: CatId[]; // learning right now
  sillAt: number; // game time their hours were last added
  majors: Record<TraitId, MajorProgress>;
  souvenirs: { owned: SouvenirId[]; worn: SouvenirId[]; lighter: SouvenirId[] }; // lighter: weigh 1 less
  dares: DareId[];
  autos: AutoId[];
  auto: AutoSettings;
  calls: { stored: CallId[]; nextAt: number; answered: number; best: Partial<Record<CallId, number>> };
  treats: number;
  town: { plots: Plot[]; towers: number };
  stamps: Partial<Record<StampId, { lit: boolean }>>;
  boons: BoonId[];
  moon: { light: number; stars: StarId[]; dust: number; phases: PhaseId[]; toolsAway: ToolId[]; ropes: number };
  album: string[];
  achievements: AchievementId[];
  tally: Record<string, number>; // sweeps, items pushed, respecs... for achievements
  records: { weekly: Record<string, number>; seeds: Record<string, number> };
  finished: number; // times the Moon fell
}

// ---------------------------------------------------------------- actions
/** Every way the player, a bot or an automation setting can change the game. `hh` = household. */
export type Action =
  // one house
  | { type: 'push'; hh: HouseholdId }
  | { type: 'stock'; hh: HouseholdId; goods: number; count: number | 'max' }
  | { type: 'sweep'; hh: HouseholdId; goods: number }
  | { type: 'dash'; hh: HouseholdId }
  | { type: 'place'; hh: HouseholdId; cat: CatId; pos: number; posture: PostureId }
  | { type: 'unplace'; hh: HouseholdId; cat: CatId }
  | { type: 'plan'; hh: HouseholdId; plan: Plan }
  | { type: 'topple'; hh: HouseholdId }
  | { type: 'habit'; hh: HouseholdId; card: number; drop?: HabitId } // drop: when the house is full of Habits
  | { type: 'skipDraft'; hh: HouseholdId }
  | { type: 'rerollDraft'; hh: HouseholdId }
  | { type: 'leave'; hh: HouseholdId }
  | { type: 'policy'; hh: HouseholdId; policy: Policy }
  // next house, next run
  | { type: 'build'; hh: HouseholdId; order: HouseOrder }
  | { type: 'queue'; hh: HouseholdId; orders: HouseOrder[] }
  | { type: 'crew'; hh: HouseholdId; cats: CatId[] }
  | { type: 'rerollOffers' }
  | { type: 'startRun'; order: RunOrder }
  | { type: 'planRuns'; orders: RunOrder[] }
  // builds
  | { type: 'buyKey'; id: KeyId }
  | { type: 'respec' }
  | { type: 'wear'; souvenirs: SouvenirId[] }
  | { type: 'lighten'; souvenir: SouvenirId }
  | { type: 'sill'; cats: CatId[] }
  | { type: 'quirk'; cat: CatId; quirk: QuirkId }
  | { type: 'landmark'; plot: number; id: LandmarkId }
  | { type: 'raise'; plot: number }
  | { type: 'relight'; id: LandmarkId | StampId }
  | { type: 'buyStar'; id: StarId }
  | { type: 'buyDust' }
  // small things
  | { type: 'treat'; hh: HouseholdId }
  | { type: 'auto'; patch: Partial<AutoSettings> }
  | { type: 'presence'; away: boolean }
  | { type: 'pushMoon' };

export type ActionType = Action['type'];

export type GameEvent =
  | (HouseEvent & { hh: HouseholdId; t: number })
  | { type: 'seen'; id: string; t: number }
  | { type: 'houseStart'; hh: HouseholdId; t: number }
  | {
      type: 'houseEnd'; hh: HouseholdId; t: number; stars: number; keys: number; sec: number; log: LoopRecord[]; left: boolean;
      handsOff: boolean;
    }
  | { type: 'idle'; hh: HouseholdId; t: number }
  | { type: 'runStart'; t: number; kind: RunKind; index: number }
  | { type: 'runEnd'; t: number; kind: RunKind; index: number }
  | { type: 'gain'; t: number; what: 'keys' | 'moonlight' | 'treat' | 'album' | 'landmark' | 'stamp' | 'boon' | 'rope'; id?: string; n: number }
  | { type: 'level'; t: number; cat: CatId; level: number }
  | { type: 'achievement'; t: number; id: AchievementId }
  | { type: 'moonFalls'; t: number };

// ---------------------------------------------------------------- read models of the outer game
/** The next thing worth waiting for. The UI shows at most three. */
export interface Goal {
  id: string;
  have: number;
  need: number;
  eta: number | null; // game seconds
}

export interface OfferView {
  offer: Offer;
  bestStars: number;
  why: Reason | null;
}

export interface RunView {
  kind: RunKind;
  index: number;
  lots: { stars: number; address: number; done: boolean; current: boolean }[];
  commissions: { done: number; need: number };
  moonlight: { have: number; need: number } | null;
  next: { orders: RunOrder[]; why: Reason | null }; // what may start and what is missing
}

export interface NodeView {
  id: KeyId | StarId;
  cost: number;
  owned: boolean;
  why: Reason | null;
}

export interface CatCard {
  id: CatId;
  level: number;
  hours: number;
  nextLevelHours: number | null;
  where: 'front' | 'side1' | 'side2' | 'sill' | 'free';
  quirks: QuirkId[];
  choices: QuirkId[] | null;
}

export interface AwayReport {
  real: number;
  credited: number;
  houses: number;
  seen: string[];
  gains: { what: string; n: number }[];
  tip: string | null; // text key
}

/** The functions the UI may call to read the outer game. Implemented in meta/views.ts. */
export interface MetaViews {
  goals(): Goal[];
  offers(): OfferView[];
  run(): RunView;
  keys(): { left: number; ring: number; nodes: NodeView[] };
  stars(): { light: number; nodes: NodeView[] };
  cats(): CatCard[];
  extra(): { id: string; value: number }[]; // breakdown of EXTRA
  estimatePlan(hh: HouseholdId, plan: Plan): number | null;
  /** "Without your kit: 3 h 10. You: 1 h 50." game seconds */
  strength(hh: HouseholdId): { without: number; you: number } | null;
  /** Ask the Professor: the three best of about 24 legal plans */
  advice(hh: HouseholdId): { plan: Plan; sec: number }[];
  legalCats(hh: HouseholdId): CatId[];
  pendingDraft(hh: HouseholdId): Draft | null;
  systems(): SystemId[];
  scene(): SceneId;
}
