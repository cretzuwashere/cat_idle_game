// OUTER CONTRACT: the saved game, the actions and the read models of the outer layers.
// Types only. Owner: meta layers package (W2). How to use it: ai-memory/reports/W2-api.md.
// Optional additions are fine, renames need the orchestrator.

import type {
  AchievementId, AutoId, BoonId, BylawId, CallId, CapitalId, CardId, CatId, CustomId, DareId, Draft, HabitId, HouseEvent, HouseKind,
  HouseState, InstinctId, KeyId, LandmarkId, LawId, LoopRecord, MinorId, PhaseId, Plan, Policy, PostureId, QuirkId, Reason,
  SceneId, SouvenirId, StampId, StarId, SystemId, ToolId, TraitId,
} from './types.ts';

/**
 * Unlock counters (GDD 20). Content is unlocked by `from: 'H:3'` = counter H has reached 3.
 * X minutes in house 1, T Topples in house 1, H front houses and lots, D Dares, L litter number, V districts started,
 * B districts finished, C commissions (ropes too), W Towers, G countries started, K stamps, ST stop 3 of country a (as a.3, shown one by one),
 * E Eclipses started, EX exams possible, M Moonlight earned, P phases finished (New Moon started counts as 0),
 * Q number of the newest call on the board, S cat levels.
 */
export type Counter =
  | 'X' | 'T' | 'H' | 'D' | 'L' | 'V' | 'B' | 'C' | 'W' | 'G' | 'K' | 'ST' | 'E' | 'EX' | 'M' | 'P' | 'Q' | 'S';
export type Cond = `${Counter}:${number}`;

/** 0 = front, 1 and 2 = side households. 3 exists only during Fat Crescent: the other half of the front household. */
export type HouseholdId = 0 | 1 | 2 | 3;

// ---------------------------------------------------------------- choices
/** What a house is made of, without its weight and without your kit. Enough to build it again. */
export interface Recipe {
  seed: number;
  majors: TraitId[];
  /** Duplex: the majors take turns, loop by loop */
  turns: boolean;
  minors: MinorId[];
  laws: LawId[];
  customs: CustomId[];
  /** capitals bring the rule of their custom with their own numbers */
  capitals: CapitalId[];
  bylaw: BylawId | null;
  phase: PhaseId | null;
  /** last loop number of a floor (GDD 7.6) */
  end: number;
}

/**
 * A generated house on a card. generate(saveSeed, run, lot, reroll, card) always gives the same one.
 * Drawn once per lot and saved: leaving a house does not change them.
 */
export interface Offer {
  /** which lot of the run the card belongs to = index in run.slots */
  lot: number;
  card: number;
  kind: 'lot' | 'corner' | 'capital';
  seed: number;
  name: [number, number, number]; // indices into the three word lists
  majors: TraitId[];
  turns: boolean; // Duplex
  minors: MinorId[];
  pips: number;
  estimate: number; // game seconds with the saved plan when the cards were drawn
  keys: number; // Keys for finishing; the third star pays one more. The slowest card is already included
}

/** What a household builds next. */
export type HouseOrder =
  /** one of MetaViews.offers(): lots, stops, Corner Houses, capitals */
  | { kind: 'lot'; offer: Offer }
  /** Drafting Table. commission: job = index in run.jobs, missing = the first open one */
  | { kind: 'designed'; use: 'commission' | 'corner' | 'exam'; cards: CardId[]; job?: number }
  /** index in run.jobs. In New Moon this is a rope */
  | { kind: 'commission'; job: number }
  | { kind: 'tower' }
  | { kind: 'dare'; id: DareId }
  | { kind: 'call'; id: CallId }
  /** the phase of moon.contract */
  | { kind: 'phase'; half?: 1 }
  | { kind: 'finale' }
  /** a finished lot once more; `lot` = LotResult.id, `mode` = row of HOUSE_MODES. auto: started by Autopilot */
  | { kind: 'again'; mode: ReplayMode; lot: number; auto?: boolean }
  /** Seed box and House of the week. The engine knows no calendar: the UI names the week, e.g. '2026-52' */
  | { kind: 'free'; seed: number; address: number; week?: string };
export type OrderKind = HouseOrder['kind'];

/** In the moving queue an order may bring its own plan. */
export type QueuedOrder = HouseOrder & { plan?: Plan };

export type ReplayMode = 'rematch' | 'stroll' | 'oldAddress';

/** What the next run is: a street, a district, a country... Chosen by hand or in advance. */
export type RunOrder =
  | { kind: 'litter'; instincts: InstinctId[] }
  | { kind: 'district'; plot: number; instincts: InstinctId[]; uniform?: TraitId }
  | { kind: 'country'; customs: CustomId[]; kit: Kit } // two customs = Combined Ticket
  | { kind: 'eclipse'; law: LawId; instincts: InstinctId[] }
  | { kind: 'moon'; instincts: InstinctId[] } // New Moon: the eight phases, see action `contract`
  | { kind: 'finale' }
  | { kind: 'endless'; instincts: InstinctId[]; bylaw?: BylawId; custom?: CustomId; law?: LawId };
export type RunKind = RunOrder['kind'] | 'first';

/** Everything Packed Bags can save, and what a country locks. */
export interface Kit {
  tree: KeyId[];
  souvenirs: SouvenirId[];
  instincts: InstinctId[];
  cats: CatId[]; // on tour: who travels
  plan?: Plan;
}

// ---------------------------------------------------------------- state
/** Stars are kept per major and era. */
export type Era = 'street' | 'town' | 'tour' | 'eclipse';

/** A finished lot, exam or phase. Holds everything needed to build it again. */
export interface LotResult {
  /** stays the same for ever; the list may lose old Endless entries */
  id: number;
  kind: 'first' | 'lot' | 'corner' | 'capital' | 'exam' | 'phase';
  era: Era;
  run: { kind: RunKind; index: number; no: number };
  address: number;
  name: [number, number, number] | null;
  recipe: Recipe;
  stars: number; // best, Rematches included
  sec: number; // best first-hand time, game seconds
}

/** One place on the street. Slots appear when their cards are drawn. */
export interface LotSlot {
  /** drawn once; a reroll replaces them */
  offers: Offer[];
  rerolls: number; // used
  state: 'open' | 'queued' | 'building' | 'done';
  /** 1, 2, 3... in the order of starting: address and weight follow it. 0 = not started */
  no: number;
  /** Keys already paid for leaving this lot half built */
  paid: number;
  /** LotResult.id */
  result: number | null;
}

/** A Commission of the run: district, country, lamp or rope. */
export interface Job {
  /** the major asked for; null = the cards are yours (lamps) or none (ropes) */
  major: TraitId | null;
  /** which country of a Combined Ticket: index in run.customs */
  page: number;
  state: 'open' | 'queued' | 'building' | 'done';
}

export interface Run {
  kind: RunKind;
  /** 1 for the first litter, district, country... picks the row in content/runs.ts */
  index: number;
  /** how many runs came before; part of the RNG key */
  no: number;
  firstAddress: number;
  /** number of lots; null = open end (Eclipse) */
  total: number | null;
  slots: LotSlot[];
  jobs: Job[];
  /** everything the run asks for is done, its reward is paid. An Eclipse stays open for more houses */
  complete: boolean;
  bylaw: BylawId | null;
  plot: number | null;
  customs: CustomId[];
  law: LawId | null;
  uniform: TraitId | null;
  instincts: InstinctId[];
  /** key ring + earned in this run - spent on permanent nodes, which cost nothing any more once they are bought */
  keys: number;
  tree: KeyId[];
  cardsUsed: CardId[]; // exams of this Eclipse
  moonlight: number; // earned in this Eclipse
  moonlightGoal: number; // as it was when the run began; 0 = not an Eclipse
  lamps: { won: number; lit: number }; // in this Eclipse; won > lit = a choice is waiting. It asks for as many as it has jobs
  /** the packed kit is locked (tour) */
  packed: Kit | null;
  repacks: number; // free changes of the packed kit left (one at stop 3)
  oldAddress: 'none' | 'open' | 'done'; // the opening house of this run
}

export interface Household {
  id: HouseholdId;
  house: HouseState | null;
  order: HouseOrder | null; // what `house` is
  /** the house that waits during a Dare, a Quick Call or a replay */
  parked: { house: HouseState; order: HouseOrder | null; plan: Plan } | null;
  /** house time h happens at game time t; house time runs `rate` times as fast as game time */
  clock: { t: number; h: number; rate: number };
  treatUntil: number; // game time, 0 = none
  queue: QueuedOrder[];
  crew: CatId[]; // side households: who works here
  /** the saved plan: applied at every loop start as far as it is allowed */
  plan: Plan;
  /** null = your automations. Otherwise somebody plays by this policy instead: bots, tests, admin */
  policy: Policy | null;
  /** set by a Standing Order for this loop */
  sweepGain: number | null;
  /** Shared Cupboard: Habits of this household in this district, and houses built with them */
  cupboard: { habits: HabitId[]; houses: number };
  repeatTower: boolean;
}

export interface CatProgress {
  hours: number; // learned at the window towards the next level, game hours, anchored at sillAt
  level: number;
  quirks: QuirkId[];
  quirkChoices: QuirkId[][]; // waiting
}

export interface MajorProgress {
  stars: Partial<Record<Era, number>>; // best
  finished: number;
  mastered: boolean;
  underLaw: LawId[]; // Night Log
  lawStars: Partial<Record<LawId, number>>; // trait album (GDD 16)
}

export interface Plot {
  bylaw: BylawId | null; // null = Quiet Plot
  done: boolean;
  landmark: LandmarkId | null; // done and null = the choice is waiting
  level: number;
  lit: boolean;
  /** relit in an Eclipse: always counts as touching its favourite */
  shines: boolean;
}

/** Standing Orders: first match wins. Looked at when a loop starts; `kit` when a house starts. */
export interface StandingOrder {
  on: boolean;
  /** secFrom: game seconds since the house began */
  if: { trait?: TraitId; law?: LawId; custom?: CustomId; loopFrom?: number; secFrom?: number };
  /** indices into kits and plans */
  then: { kit?: number; plan?: number; sweepGain?: number };
}

/** Settings of everything that plays by itself. Whether a part is owned is `autos`, for helper and reflex the Keys nodes. */
export interface AutoSettings {
  /** false = switched off by hand, missing = on */
  on: Partial<Record<AutoId | 'helper' | 'reflex', boolean>>;
  /** the sliders. Only parts you own have an effect */
  policy: Policy;
  /** Auto-Topple stops when this many shelves are open; null = never */
  stopAtShelves: number | null;
  plans: { name: string; plan: Plan }[]; // Plan Book
  planByTrait: Partial<Record<TraitId, number>>; // House Rules
  taste: HabitId[]; // Taste List, best first
  houseList: { majors: TraitId[]; maxPips: number };
  kits: { name: string; kit: Kit }[];
  orders: StandingOrder[];
  /** list of LotResult.id, played from the front */
  autopilot: { on: boolean; hh: HouseholdId; lots: number[] };
}

/** The next phase as signed: ropes first, then the phase. Can be signed anew until the phase has begun. */
export interface Contract {
  id: PhaseId;
  cards: TraitId[];
  law: LawId | null; // Dark Moon: your choice
  tool: ToolId; // stays away from now on
  instincts: InstinctId[];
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
  /** display weight in decades by address: weights[a] = D(a), ECONOMY E-6. weights[0] and [1] are 0 */
  weights: number[];
  history: LotResult[]; // finished lots, oldest first
  nextLotId: number;
  peakLog10: number; // highest shown amount
  run: Run;
  nextRuns: RunOrder[]; // chosen in advance
  trips: Run[]; // countries you left early; choosing them again goes on
  runsDone: number; // finished runs, house 1 not counted: the key ring
  recentMajors: TraitId[]; // the last two majors chosen, newest last
  recentInstincts: InstinctId[]; // of the run before
  households: Household[];
  cats: Record<CatId, CatProgress>;
  /** names the player gave; missing = the name from the texts */
  catNames?: Partial<Record<CatId, string>>;
  /** cats that were introduced. Missing = the page has not looked at this game yet: then it knows everybody who is there */
  catsMet?: CatId[];
  sill: CatId[]; // learning right now
  sillAt: number; // game time their hours were last added
  majors: Record<TraitId, MajorProgress>;
  souvenirs: { owned: SouvenirId[]; worn: SouvenirId[]; lighter: SouvenirId[] }; // lighter: weigh 1 less
  permanentKeys: KeyId[]; // bought once, kept for good
  dares: DareId[]; // cleared
  autos: AutoId[];
  auto: AutoSettings;
  /**
   * nextAt 0 = the board is full or closed. arrived counts all calls ever.
   * lost: tried and lost. They lie beside the board, take no place on it, and can be tried again or sent away. Each at most once.
   */
  calls: { stored: CallId[]; lost: CallId[]; nextAt: number; arrived: number; answered: number; best: Partial<Record<CallId, number>> };
  treats: number;
  /** plots 0..11, four in a row. raises: landmark levels waiting to be placed */
  town: { plots: Plot[]; towers: number; raises: number };
  stamps: Partial<Record<StampId, { lit: boolean }>>;
  boons: BoonId[];
  moon: { light: number; stars: StarId[]; dust: number; phases: PhaseId[]; toolsAway: ToolId[]; contract: Contract | null; ropes: number };
  album: string[]; // fv_1, pc_1, lt_1, fr_1 (extra frames)
  achievements: AchievementId[];
  tally: Record<string, number>; // sweeps, items pushed, respecs... for achievements (TALLIES)
  instinctsUsed: InstinctId[];
  records: { weekly: Record<string, number>; seeds: Record<string, number>; tower: number | null };
  /** the last scene: how many cats have pushed the Moon; -1 = not there yet */
  lastPush: number;
  finished: number; // times the Moon fell
}

// ---------------------------------------------------------------- actions
/** Every way the player, a bot or an automation setting can change the game. `hh` = household. */
export type Action =
  // one house
  | { type: 'push'; hh: HouseholdId }
  | { type: 'stock'; hh: HouseholdId; goods: number; count: number | 'max' }
  | { type: 'stockAll'; hh: HouseholdId } // the top order, then always the cheapest next item
  | { type: 'sweep'; hh: HouseholdId; goods: number }
  | { type: 'dash'; hh: HouseholdId }
  | { type: 'place'; hh: HouseholdId; cat: CatId; pos: number; posture: PostureId }
  | { type: 'unplace'; hh: HouseholdId; cat: CatId }
  | { type: 'plan'; hh: HouseholdId; plan: Plan } // saved as a whole, applied as far as this loop allows
  | { type: 'topple'; hh: HouseholdId }
  | { type: 'habit'; hh: HouseholdId; card: number; drop?: HabitId } // drop: when the house is full of Habits
  | { type: 'skipDraft'; hh: HouseholdId }
  | { type: 'rerollDraft'; hh: HouseholdId }
  | { type: 'leave'; hh: HouseholdId }
  | { type: 'policy'; hh: HouseholdId; policy: Policy | null } // bots, tests, admin. Players use `auto`
  // next house, next run
  | { type: 'build'; hh: HouseholdId; order: HouseOrder; plan?: Plan } // now; Dares, calls and replays make the house wait
  | { type: 'queue'; hh: HouseholdId; orders: QueuedOrder[] } // replaces the whole queue
  | { type: 'crew'; hh: HouseholdId; cats: CatId[] }
  | { type: 'rerollOffers' }
  | { type: 'startRun'; order: RunOrder }
  | { type: 'planRuns'; orders: RunOrder[] }
  | { type: 'goHome' } // leaves a country, its stops are kept
  | { type: 'contract'; id: PhaseId; cards: TraitId[]; tool: ToolId; law?: LawId; instincts?: InstinctId[] }
  // builds
  | { type: 'buyKey'; id: KeyId }
  | { type: 'respec' }
  | { type: 'wear'; souvenirs: SouvenirId[] }
  | { type: 'kit'; kit: Kit } // tree and souvenirs at once (Packed Bags); on tour this is the free repack
  | { type: 'lighten'; souvenir: SouvenirId }
  | { type: 'sill'; cats: CatId[] } // these cats go to the window, wherever they are
  | { type: 'quirk'; cat: CatId; quirk: QuirkId }
  | { type: 'landmark'; plot: number; id: LandmarkId }
  | { type: 'raise'; plot: number }
  | { type: 'relight'; id: LandmarkId | StampId }
  | { type: 'buyStar'; id: StarId }
  | { type: 'buyDust' }
  // small things
  | { type: 'treat'; hh: HouseholdId }
  | { type: 'dismissCall'; id: CallId } // sends a lost call away
  | { type: 'repeatTower'; hh: HouseholdId; on: boolean }
  | { type: 'auto'; patch: Partial<AutoSettings> }
  | { type: 'presence'; away: boolean }
  | { type: 'nameCat'; cat: CatId; name: string } // cleaned by names.ts; '' = the old name again
  | { type: 'meetCats'; cats: CatId[] } // they were introduced: no card for them any more
  | { type: 'pushMoon' }; // once per cat, then once for you

export type ActionType = Action['type'];

export type GameEvent =
  | (HouseEvent & { hh: HouseholdId; t: number })
  | { type: 'seen'; id: string; t: number }
  | { type: 'houseStart'; hh: HouseholdId; t: number; kind?: HouseKind }
  | {
      type: 'houseEnd'; hh: HouseholdId; t: number; stars: number; keys: number; sec: number; log: LoopRecord[]; left: boolean;
      handsOff: boolean;
      order?: HouseOrder | null;
      kind?: HouseKind;
      address?: number;
      par?: number; // game seconds for the second star
      moonlight?: number;
      treats?: number;
      lost?: true; // the time limit ran out: nothing is paid
    }
  | { type: 'idle'; hh: HouseholdId; t: number }
  | { type: 'runStart'; t: number; kind: RunKind; index: number }
  | { type: 'runEnd'; t: number; kind: RunKind; index: number }
  | {
      type: 'gain'; t: number; id?: string; n: number;
      what: 'keys' | 'moonlight' | 'treat' | 'album' | 'landmark' | 'stamp' | 'boon' | 'rope' | 'raise' | 'lamp' | 'mastered' | 'auto' | 'call';
    }
  /** something waits for a decision, see MetaViews.pending() */
  | { type: 'choice'; t: number; what: PendingChoice['what'] }
  | { type: 'level'; t: number; cat: CatId; level: number }
  | { type: 'achievement'; t: number; id: AchievementId }
  | { type: 'moonPush'; t: number; cat: CatId }
  | { type: 'moonFalls'; t: number };

// ---------------------------------------------------------------- read models of the outer game
/** The next thing worth waiting for. The UI shows at most three. */
export interface Goal {
  id: string; // content id of what comes, or 'run', 'moonlight', 'lamps', 'call', 'level'
  have: number;
  need: number;
  eta: number | null; // game seconds
}

export interface OfferView {
  offer: Offer;
  address: number;
  recipe: Recipe;
  /** best stars of the majors on this card in this era, the lowest of them */
  bestStars: number;
  par: number; // game seconds for the second star
  slowest: boolean; // pays one Key more
  /** false = its estimate is still being counted and says nothing yet. Only with offers(true) */
  timed: boolean;
  /** false = estimate, keys or slowest wait for a card of this lot that is still being counted. Only with offers(true) */
  ready: boolean;
  why: Reason | null;
}

export interface JobView {
  job: number;
  major: TraitId | null;
  state: Job['state'];
  hh: HouseholdId | null; // who builds it
}

export interface RunOption {
  kind: RunKind;
  why: Reason | null;
  /** cards to choose from, and how many */
  instincts: { cards: InstinctId[]; slots: number };
  plots?: { plot: number; why: Reason | null }[];
  uniform?: TraitId[]; // majors to choose from on a Uniform Street
  customs?: { id: CustomId; why: Reason | null; resume: boolean }[];
  ticket?: boolean; // Combined Tickets are possible
  laws?: LawId[];
  bylaws?: BylawId[]; // Endless
}

export interface RunView {
  kind: RunKind;
  index: number;
  complete: boolean;
  lots: { stars: number; address: number; done: boolean; current: boolean; queued?: boolean; name?: [number, number, number] | null; corner?: boolean }[];
  total: number | null;
  jobs: JobView[];
  commissions: { done: number; need: number };
  moonlight: { have: number; need: number } | null;
  lamps: { lit: number; need: number } | null;
  oldAddress: { lot: LotResult; why: Reason | null } | null;
  next: { options: RunOption[]; why: Reason | null; planned: RunOrder[]; ahead: number }; // what may start and what is missing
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

export interface SouvenirView {
  id: SouvenirId;
  weight: number;
  worn: boolean;
  lighter: boolean;
  canLighten: boolean;
}

export interface PlotView extends Plot {
  plot: number;
  current: boolean;
  why: Reason | null; // why the next district cannot be here
  choices: LandmarkId[]; // landmarks to choose from, if one is waiting
  touching: boolean; // its favourite is a neighbour, or it shines
  power: number; // level x 2 beside the favourite
  raise: Reason | null; // why it cannot be raised now
}

export interface CountryView {
  id: CustomId;
  capital: CapitalId;
  stamp: StampId;
  habit: string;
  state: 'closed' | 'open' | 'here' | 'left' | 'done';
  postcards: number; // of 4
}

export interface SkyView {
  laws: { id: LawId; boon: BoonId; state: 'open' | 'now' | 'done' }[];
  /** everything that is dark and can be lit, and how many lamps wait */
  dark: (LandmarkId | StampId)[];
  lamps: number;
  exam: { why: Reason | null; maxCards: number; cards: { id: CardId; used: boolean; counts: number }[] };
  /** Night Log: null = closed for good (GDD 7.5) */
  log: { major: TraitId; law: LawId; filled: boolean | null; stars: number }[];
  dust: { bought: number; max: number; cost: number; why: Reason | null };
}

export interface MoonView {
  phases: { id: PhaseId; done: boolean; cards: number; lawChoice: boolean }[];
  tools: { id: ToolId; away: boolean }[];
  contract: Contract | null;
  cards: TraitId[]; // majors that may be used as cards
  /** may be chosen anew with every contract */
  instincts?: { cards: InstinctId[]; slots: number };
  ropes: { done: number; need: number };
  why: Reason | null; // why the phase cannot start now
  finale: Reason | null; // why the last push cannot start now
}

export interface ReplayView {
  lot: LotResult;
  rematch: Reason | null;
  stroll: Reason | null;
}

export interface PendingChoice {
  what: 'draft' | 'quirk' | 'landmark' | 'raise' | 'relight' | 'lighten' | 'contract' | 'run' | 'house' | 'repack';
  hh?: HouseholdId;
  id?: string; // cat, plot number...
}

export interface AchievementView {
  id: AchievementId;
  have: number;
  need: number;
  done: boolean;
  hidden: boolean; // show "?"
}

export interface HouseholdView {
  id: HouseholdId;
  building: HouseKind | null;
  order: HouseOrder | null;
  parked: HouseOrder | null;
  queue: QueuedOrder[];
  queueSize: number;
  treatLeft: number; // game seconds
  treat: Reason | null; // why no Treat can be given now
  posts: number;
  /**
   * Only in a house under Union Rules: who has to rest in this loop, who may work, and how many cats a saved plan or an automation seats
   * at most (half of them, rounded up). By hand every post can be filled; who works now rests in the next loop.
   */
  rest?: { tired: CatId[]; rested: CatId[]; most: number };
}

export interface AwayReport {
  real: number;
  credited: number;
  houses: number;
  seen: string[];
  gains: { what: string; n: number }[];
  tip: string | null; // text key
}

/** The functions the UI may call to read the outer game: `metaViews(game)`, implemented in meta/views.ts. */
export interface MetaViews {
  goals(): Goal[];
  /** peek = do not wait for numbers that are still being counted: for screens, asked again and again */
  offers(peek?: boolean): OfferView[];
  run(): RunView;
  keys(): { left: number; ring: number; spare: number; nodes: NodeView[]; why: Reason | null };
  stars(): { light: number; nodes: NodeView[] };
  souvenirs(): { capacity: number; used: number; pages: number; list: SouvenirView[]; why: Reason | null };
  cats(): CatCard[];
  households(): HouseholdView[];
  town(): PlotView[];
  tour(): CountryView[];
  sky(): SkyView;
  moon(): MoonView;
  dares(): { id: DareId; done: boolean; why: Reason | null }[];
  /** `why` = why no call can be answered now, the same for stored and lost ones */
  calls(): { stored: CallId[]; lost: CallId[]; max: number; nextIn: number | null; treats: number; why: Reason | null };
  replays(): ReplayView[];
  achievements(): AchievementView[];
  pending(): PendingChoice[];
  extra(): { id: string; value: number }[]; // breakdown of EXTRA
  reputation(): number; // GDD 8.6
  offlineCredit(): number; // 0.5 to 0.8
  estimatePlan(hh: HouseholdId, plan: Plan): number | null;
  /** "Without your kit: 3 h 10. You: 1 h 50." game seconds. Of the running house, else of the last finished one */
  /** The time of this house with the saved plan. fits = not far from good seats in every loop. suggested = one other plan that is faster by a tenth or more. null = no plan is saved. With `more` it counts only as long as that says yes, undefined = ask again */
  misfit(offer: Offer, more?: () => boolean): { sec: number; fits: boolean; suggested: { plan: Plan; sec: number } | null } | null | undefined;
  /** The time of this house for somebody who never Sweeps. `more` as above */
  withoutSweeps(offer: Offer, more?: () => boolean): number | undefined;
  /** null = nothing to compare. Two whole houses, up to a second: with `more` it counts only as long as that says yes, and undefined = ask again */
  strength(hh: HouseholdId, more?: () => boolean): { without: number; you: number } | null | undefined;
  /** Ask the Professor: the three best of about 24 legal plans */
  advice(hh: HouseholdId): { plan: Plan; sec: number }[];
  /** the kit as it is now, for Packed Bags and the luggage screen */
  kit(): Kit;
  /** why this kit is not possible for this run order, null = fine */
  whyKit(kit: Kit, order: RunOrder | null): Reason | null;
  /** may this household build this now? */
  whyBuild(hh: HouseholdId, order: HouseOrder): Reason | null;
  whyRun(order: RunOrder): Reason | null;
  legalCats(hh: HouseholdId): CatId[];
  pendingDraft(hh: HouseholdId): Draft | null;
  systems(): SystemId[];
  scene(): SceneId;
}
