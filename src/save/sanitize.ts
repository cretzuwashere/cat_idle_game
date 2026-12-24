// Makes a decoded state safe to run: fills missing fields, drops unknown ids and duplicates, moves numbers into range.
// A healthy save comes back unchanged. Fields without a rule here are kept as they are, and tests/save/sanitize.test.ts
// fails for them, so nobody forgets a new one.
import * as C from '../content/index.ts';
import {
  BASE_CAT, BASE_STATS, Game, House, MANUAL, NEVER,
  type AutoSettings, type AwayReport, type CardId, type CatId, type CatSheet, type Draft, type GameState, type HabitId, type Household, type HouseOrder,
  type HouseSpec, type HouseState, type Kit, type LoopRecord, type LotResult, type MinorId, type Offer, type Placement, type Policy,
  type PostState, type QueuedOrder, type Recipe,
  type RuleState, type Run, type RunOrder, type StandingOrder, type Stats, type TraitId,
} from '../engine/index.ts';
import { cleanName } from '../engine/meta/names.ts';
import { bool, byKind, id, int, list, num, obj, oneOf, opt, orNull, plain, record, row, text, type Check, type Fields, type Log } from './check.ts';
import type { Owed } from './envelope.ts';
import { SaveError } from './error.ts';

// ---------------------------------------------------------------- ids and small things
const SHELF_COUNT = C.SHELVES.length;
const trait = id<TraitId>(C.TRAITS);
const minor = id<MinorId>(C.MINORS);
const habit = id<HabitId>(C.HABITS);
const cat = id<CatId>(C.CATS);
const card = id<CardId>(C.TRAITS as Record<CardId, unknown>, C.LAWS as Record<CardId, unknown>);
const bylaw = id(C.BYLAWS);
const custom = id(C.CUSTOMS);
const law = id(C.LAWS);
const key = id(C.KEYS);
const souvenir = id(C.SOUVENIRS);
const instinct = id(C.INSTINCTS);
const posture = oneOf('shove', 'knead', 'stare', 'nap');
const era = oneOf('street', 'town', 'tour', 'eclipse');
const runKind = oneOf('first', 'litter', 'district', 'country', 'eclipse', 'moon', 'finale', 'endless');

const TIME = num(0, NEVER); // game seconds
const WHEN = num(-NEVER, NEVER); // house seconds, also "never"
const AMOUNT = num(0, 1e250);
const COUNT = int(0, 1e9);
const PLACE = int(0, SHELF_COUNT - 1);
const SEED = num(0, NEVER);
const partial = <K extends string, T>(k: Check<K>, v: Check<T>) => record(k, v) as Check<Partial<Record<K, T>>>;
const allOf = <T extends object>(sheet: T, check: Check<number>) =>
  Object.fromEntries(Object.keys(sheet).map((k) => [k, check])) as Fields<T>;

// ---------------------------------------------------------------- one house
const placement: Check<Placement> = obj<Placement>({ cat, pos: PLACE, posture });
const plan = list(placement);

const policy: Check<Policy> = obj<Policy>({
  stock: bool, stockGoods: opt(list(bool)), stockEvery: TIME, saveForTop: TIME, stockBelowGain: opt(AMOUNT), top: bool, topple: bool,
  stopAtLoop: opt(int(-1, 999)), sweep: bool, sweepGain: AMOUNT, sweepGoods: opt(list(bool)), keepZoom: num(0, 1e6), onlyWhenFull: bool,
  onlyFree: bool, packGain: opt(AMOUNT), withinTopple: opt(TIME), dash: bool,
}, () => ({ ...MANUAL }));

const catSheet: Check<CatSheet> = obj<CatSheet>(allOf(BASE_CAT, num(-1e6, 1e6)), () => ({ ...BASE_CAT }));

const spec: Check<HouseSpec> = obj<HouseSpec>({
  kind: oneOf('first', 'lot', 'corner', 'capital', 'commission', 'tower', 'dare', 'call', 'exam', 'phase', 'finale', 'rematch', 'stroll', 'oldAddress', 'free'),
  seed: SEED, address: num(0, 1e6), decades: num(-1e6, 1e6), pace: num(1e-6, 1e6), push: num(1e-200, 1e200), extra: num(1e-9, 1e100),
  loops: list(obj({ floor: int(0, 99), shelves: int(1, SHELF_COUNT), need: int(1, 10_000), posts: int(0, SHELF_COUNT), boost: num(1e-200, 1e250), weight: opt(num(1e-200, 1e200)) })),
  majors: list(trait), minors: list(minor), laws: list(law), customs: list(custom), bylaw: orNull(bylaw), reversed: bool,
  sources: list(obj({ id: id(C.SOURCES), power: num(-1e3, 1e3), kit: bool, turn: opt(obj({ of: int(1, 99), is: int(0, 98) })) })),
  base: partial(id(BASE_STATS as unknown as Record<keyof Stats, unknown>), num(-1e9, NEVER)),
  cats: record(cat, catSheet),
  gates: partial(id({ shove: 0, knead: 0, stare: 0, nap: 0, sweep: 0 } as Record<string, 0>, C.CATS), int(0, 999)),
  drafts: obj({
    pool: list(habit, true), atStart: int(0, 99), perTopple: int(0, 99), from: opt(int(0, 99)), cards: int(0, 99), firstCards: int(0, 99), picks: int(1, 99),
    keepAtMost: int(0, 999), rerolls: int(0, 999),
  }),
  tempers: opt(record(cat, catSheet)), fixedPlan: opt(plan), habits: list(habit, true),
  startZoom: (v, path, log) => (v === 'full' ? v : num(0, 1e6)(v, path, log)),
});

const loopRecord = (fresh: () => Partial<LoopRecord>): Check<LoopRecord> => obj<LoopRecord>({
  shelves: int(0, SHELF_COUNT), sec: TIME, floor: int(0, 99), firstTop: WHEN, peak: AMOUNT, sweeps: COUNT, buys: COUNT, items: COUNT, maxItems: COUNT,
  maxItemsHigh: COUNT, maxRubble: AMOUNT, closed: COUNT, maxSameSweeps: COUNT, dawns3: COUNT, rounds: COUNT, vacuums: COUNT,
  postures: partial(posture, COUNT), manyNaps: bool, emptyPost: bool, maxStanding: COUNT, maxKnead: num(0, 1e6), kneadsAtCap: COUNT, maxShove: AMOUNT,
  shoveBetween: bool, sweptAll: bool, allNap: TIME, allStare: TIME, fullZoom: TIME,
}, fresh);

/** A rule whose memory is damaged forgets everything and starts over (House.compile does that for a missing entry). */
const ruleState: Check<RuleState> = (v, path, log) => {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return undefined;
  const fine = Object.entries(v).every(([k, x]) => k !== '__proto__' && (k === 'at' ? Number.isFinite(x)
    : typeof x === 'boolean' || Number.isFinite(x) || (Array.isArray(x) && (x.every(Number.isFinite) || x.every((y) => typeof y === 'string')))));
  return fine ? (plain(v, path, log) as RuleState) : undefined;
};

function house(v: unknown, path: string, log: Log): HouseState | undefined {
  if (typeof v !== 'object' || v === null) return undefined;
  const design = spec((v as HouseState).spec, `${path}.spec`, log);
  if (!design?.loops.length) return undefined;
  let fresh: HouseState;
  try {
    fresh = House.start(design).s; // the same house at its start: a default for every field, future ones included
  } catch (err) {
    // every id is known and every number possible, yet the engine refuses: its bug, so the save must wait for a repaired build
    throw new SaveError('unloadable', `${path}: ${String(err)}`);
  }
  const n = SHELF_COUNT;
  const s = obj<HouseState>({
    spec: () => design, at: TIME, cash: AMOUNT, zoom: num(0, 1e6), loop: int(0, design.loops.length), loopAt: TIME,
    items: row(int(0, 1e6), n, 0), rubble: row(num(1, 1e250), n, 1), highest: row(int(0, 1e6), n, 0), packed: row(bool, n, false),
    swept: row(COUNT, n, 0), closed: row(bool, n, false), sweptTimes: row(COUNT, n, 0),
    posts: list(obj<PostState>({ cat, pos: PLACE, posture, step: num(0, 1e6), stepAt: WHEN }, () => ({ step: 0, stepAt: NEVER }))),
    plan, habits: list(habit, true), dropped: list(habit, true),
    drafts: list(obj<Draft>({ cards: list(habit, true), picks: int(1, 99), no: COUNT, loop: int(0, 999), reroll: COUNT }, () => ({ picks: 1, reroll: 0 }))),
    draftOpen: bool, draftNo: COUNT, rerolls: COUNT, lean: int(0, 1e6), leanAt: WHEN, vanAt: WHEN, dawnAt: WHEN, earlyAt: WHEN, paws: int(0, 99), pawsAt: WHEN, stopAt: WHEN,
    chainAt: WHEN, roundAt: WHEN, autoAt: WHEN, autoCount: COUNT, touched: bool, policy,
    rules: record(text, ruleState), rec: loopRecord(() => fresh.rec), log: list(loopRecord(() => fresh.rec)),
    fullAt: WHEN, poseAt: WHEN, done: bool, lost: bool,
  }, () => fresh)(v, path, log);
  if (!s) return undefined;
  if (!s.done) s.loop = Math.min(s.loop, design.loops.length - 1);
  const { shelves, posts } = design.loops[Math.min(s.loop, design.loops.length - 1)]!;
  const seats = s.posts.filter((p, i) => p.pos < shelves && design.cats[p.cat] && !s.posts.slice(0, i).some((q) => q.cat === p.cat || q.pos === p.pos));
  if (seats.length < s.posts.length) { log.repairs.push(`${path}.posts: dropped`); s.posts = seats; }
  if (s.posts.length > posts) { log.repairs.push(`${path}.posts: too many`); s.posts = s.posts.slice(0, posts); }
  const pose = s.posts[0]?.posture;
  if (!pose || s.posts.some((p) => p.posture !== pose)) s.poseAt = NEVER;
  if (s.drafts.some((d) => !d.cards.length)) { log.repairs.push(`${path}.drafts: empty`); s.drafts = s.drafts.filter((d) => d.cards.length); }
  return s;
}

// ---------------------------------------------------------------- offers, orders, results
const kit: Check<Kit> = obj<Kit>(
  { tree: list(key, true), souvenirs: list(souvenir, true), instincts: list(instinct, true), cats: list(cat, true), plan: opt(plan) },
  () => ({ tree: [], souvenirs: [], instincts: [], cats: [] }),
);
const houseName = row(int(0, 999), 3, 0) as Check<Offer['name']>;

const offer: Check<Offer> = obj<Offer>({
  lot: COUNT, card: int(0, 99), kind: oneOf('lot', 'corner', 'capital'), seed: SEED, name: houseName, majors: list(trait), turns: bool,
  minors: list(minor), pips: num(-99, 99), estimate: TIME, keys: int(0, 999),
}, () => ({ name: [0, 0, 0], turns: false, pips: 0, estimate: 0, keys: 0 }));

const kind = <K extends string>(k: K) => oneOf(k);
const order: Check<HouseOrder> = byKind<HouseOrder>({
  lot: obj({ kind: kind('lot'), offer }),
  designed: obj({ kind: kind('designed'), use: oneOf('commission', 'corner', 'exam'), cards: list(card), job: opt(COUNT) }),
  commission: obj({ kind: kind('commission'), job: COUNT }),
  tower: obj({ kind: kind('tower') }),
  dare: obj({ kind: kind('dare'), id: id(C.DARES) }),
  call: obj({ kind: kind('call'), id: id(C.CALLS) }),
  phase: obj({ kind: kind('phase'), half: opt(int(1, 1) as Check<1>) }),
  finale: obj({ kind: kind('finale') }),
  again: obj({ kind: kind('again'), mode: oneOf('rematch', 'stroll', 'oldAddress'), lot: COUNT, auto: opt(bool) }),
  free: obj({ kind: kind('free'), seed: SEED, address: num(0, 1e6), week: opt(text) }),
});
/** An order with its own plan. A plan that makes no sense is left out, the order stays. */
const queued: Check<QueuedOrder> = (v, path, log) => {
  const { plan: own, ...rest } = (v ?? {}) as QueuedOrder;
  const o = order(rest, path, log);
  const p = own && plan(own, `${path}.plan`, log);
  return o && p ? { ...o, plan: p } : o;
};

const instincts = list(instinct, true);
const runOrder: Check<RunOrder> = byKind<RunOrder>({
  litter: obj({ kind: kind('litter'), instincts }),
  district: obj({ kind: kind('district'), plot: int(0, 99), instincts, uniform: opt(trait) }),
  country: obj({ kind: kind('country'), customs: list(custom, true), kit }),
  eclipse: obj({ kind: kind('eclipse'), law, instincts }),
  moon: obj({ kind: kind('moon'), instincts }),
  finale: obj({ kind: kind('finale') }),
  endless: obj({ kind: kind('endless'), instincts, bylaw: opt(bylaw), custom: opt(custom), law: opt(law) }),
});

const recipe: Check<Recipe> = obj<Recipe>({
  seed: SEED, majors: list(trait), turns: bool, minors: list(minor), laws: list(law, true), customs: list(custom, true),
  capitals: list(id(C.CAPITALS), true), bylaw: orNull(bylaw), phase: orNull(id(C.PHASES)), end: int(1, 99),
}, () => ({ turns: false, laws: [], customs: [], capitals: [], bylaw: null, phase: null }));

const lotResult: Check<LotResult> = obj<LotResult>({
  id: int(0, 5e8), kind: oneOf('first', 'lot', 'corner', 'capital', 'exam', 'phase'), era,
  run: obj<LotResult['run']>({ kind: runKind, index: COUNT, no: COUNT }), address: num(0, 1e6), name: orNull(houseName), recipe, stars: int(0, 3), sec: TIME,
}, () => ({ stars: 0, sec: 0 }));

// ---------------------------------------------------------------- the outer game
const building = oneOf('open', 'queued', 'building', 'done');
const run = (fresh?: Run): Check<Run> => obj<Run>({
  kind: runKind, index: int(1, 1e6), no: COUNT, firstAddress: num(0, 1e6), total: orNull(COUNT),
  slots: list(obj<Run['slots'][number]>({ offers: list(offer), rerolls: COUNT, state: building, no: COUNT, paid: COUNT, result: orNull(COUNT) },
    () => ({ offers: [], rerolls: 0, no: 0, paid: 0 }))),
  jobs: list(obj<Run['jobs'][number]>({ major: orNull(trait), page: int(0, 99), state: building }, () => ({ page: 0 }))),
  complete: bool, bylaw: orNull(bylaw), plot: orNull(int(0, 99)), customs: list(custom, true), law: orNull(law), uniform: orNull(trait), instincts,
  keys: num(-1e9, 1e9, true), tree: list(key, true), cardsUsed: list(card), moonlight: num(0, 1e9), moonlightGoal: num(0, 1e9),
  lamps: obj<Run['lamps']>({ won: COUNT, lit: COUNT }, () => ({ won: 0, lit: 0 })), packed: orNull(kit), repacks: COUNT,
  oldAddress: oneOf('none', 'open', 'done'),
}, () => ({ ...fresh, moonlightGoal: 20 })); // what every Eclipse asked for before the number was kept

const household = (index: number, fresh: GameState, now: number): Check<Household> => (v, path, log) => {
  const blank = (): Household => ({
    id: index as Household['id'], house: null, order: null, parked: null, clock: { t: 0, h: 0, rate: 1 }, treatUntil: 0, queue: [], crew: [],
    plan: [], policy: null, sweepGain: null, cupboard: { habits: [], houses: 0 }, repeatTower: false,
  });
  const h = obj<Household>({
    id: int(index, index) as Check<Household['id']>, house: orNull(house), order: orNull(order),
    parked: orNull(obj<NonNullable<Household['parked']>>({ house, order: orNull(order), plan }, () => ({ plan: [] }))),
    clock: obj<Household['clock']>({ t: TIME, h: TIME, rate: num(1e-6, 1e6) }), treatUntil: TIME, queue: list(queued), crew: list(cat, true), plan,
    policy: orNull(policy), sweepGain: orNull(AMOUNT), repeatTower: bool,
    cupboard: obj<Household['cupboard']>({ habits: list(habit, true), houses: COUNT }, () => ({ habits: [], houses: 0 })),
  }, blank)(v, path, log);
  if (!h) return undefined;
  const was = v as Partial<Household>;
  if (h.house && JSON.stringify(h.clock) !== JSON.stringify(was.clock)) h.clock = { t: now, h: h.house.at, rate: 1 / h.house.spec.pace };
  // house 1 is only ever started by a new game; without it such a save would have no way on
  const first = fresh.households[index];
  if (index === 0 && was.house && !h.house && first?.house) Object.assign(h, { house: first.house, order: first.order, clock: { ...first.clock, t: now } });
  return h;
};

const HH = int(0, 3) as Check<Household['id']>;
const autoSettings = (fresh: AutoSettings): Check<AutoSettings> => obj<AutoSettings>({
  on: partial(id(C.AUTOS as Record<string, unknown>, { helper: 0, reflex: 0 }), bool), policy,
  stopAtShelves: orNull(int(0, 99)),
  plans: list(obj<AutoSettings['plans'][number]>({ name: text, plan })), planByTrait: partial(trait, COUNT), taste: list(habit, true),
  houseList: obj<AutoSettings['houseList']>({ majors: list(trait, true), maxPips: num(-99, 99) }, () => ({ majors: [], maxPips: 6 })),
  kits: list(obj<AutoSettings['kits'][number]>({ name: text, kit })),
  orders: list(obj<StandingOrder>({
    on: bool,
    if: obj<StandingOrder['if']>({ trait: opt(trait), law: opt(law), custom: opt(custom), loopFrom: opt(COUNT), secFrom: opt(TIME) }),
    then: obj<StandingOrder['then']>({ kit: opt(COUNT), plan: opt(COUNT), sweepGain: opt(AMOUNT) }),
  })),
  autopilot: obj<AutoSettings['autopilot']>({ on: bool, hh: HH, lots: list(COUNT) }, () => ({ on: false, hh: 0, lots: [] })),
}, () => fresh);

const COUNTERS = ['X', 'T', 'H', 'D', 'L', 'V', 'B', 'C', 'W', 'G', 'K', 'ST', 'E', 'EX', 'M', 'P', 'Q', 'S'] as const;

const catName: Check<string> = (v, path, log) => {
  if (typeof v !== 'string') return undefined;
  const name = cleanName(v);
  if (name && name !== v) log.repairs.push(`${path}: name`);
  return name || undefined;
};

/** Exported for the test that compares these names with a fresh game. */
export const fieldsOf = (fresh: GameState, now = 0): Fields<GameState> => ({
  seed: num(-NEVER, NEVER), t: TIME, tOnline: TIME, tAway: TIME, away: bool, counters: partial(oneOf(...COUNTERS), num(0, 1e9)),
  seen: record(text, TIME), // unknown ids stay: "nothing is ever removed", and nobody runs them
  bestAddress: num(0, 1e6), weights: list(num(0, 1e9)), history: list(lotResult), nextLotId: COUNT, peakLog10: num(-1e6, 1e9), run: run(fresh.run),
  nextRuns: list(runOrder), trips: list(run()), runsDone: COUNT, recentMajors: list(trait), recentInstincts: instincts, instinctsUsed: instincts,
  permanentKeys: list(key, true), lastPush: int(-1, 1e6),
  households: (v, path, log) => {
    if (!Array.isArray(v) || !v.length) return undefined;
    return v.slice(0, 4).map((h, i) => household(i, fresh, now)(h, `${path}.${i}`, log) ?? household(i, fresh, now)({}, path, log)!);
  },
  cats: record(cat, obj<GameState['cats'][CatId]>({
    hours: num(0, 1e6), level: int(0, 99), quirks: list(id(C.QUIRKS), true), quirkChoices: list(list(id(C.QUIRKS), true)),
  }, () => ({ hours: 0, level: 0, quirks: [], quirkChoices: [] }))),
  catNames: opt(partial(cat, catName)), catsMet: opt(list(cat, true)),
  sill: list(cat, true), sillAt: TIME,
  majors: record(trait, obj<GameState['majors'][TraitId]>({ stars: partial(era, int(0, 3)), finished: COUNT, mastered: bool, underLaw: list(law, true), lawStars: partial(law, int(0, 3)) },
    () => ({ stars: {}, finished: 0, mastered: false, underLaw: [], lawStars: {} }))),
  souvenirs: obj<GameState['souvenirs']>({ owned: list(souvenir, true), worn: list(souvenir, true), lighter: list(souvenir, true) },
    () => ({ owned: [], worn: [], lighter: [] })),
  dares: list(id(C.DARES), true), autos: list(id(C.AUTOS), true), auto: autoSettings(fresh.auto),
  calls: obj<GameState['calls']>({ stored: list(id(C.CALLS)), lost: list(id(C.CALLS), true), nextAt: TIME, arrived: COUNT, answered: COUNT, best: partial(id(C.CALLS), TIME) }, () => fresh.calls),
  treats: COUNT,
  town: obj<GameState['town']>({
    plots: list(obj<GameState['town']['plots'][number]>({ bylaw: orNull(bylaw), done: bool, landmark: orNull(id(C.LANDMARKS)), level: COUNT, lit: bool, shines: bool },
      () => ({ bylaw: null, done: false, landmark: null, level: 0, lit: false, shines: false }))),
    towers: COUNT, raises: COUNT,
  }, () => fresh.town),
  stamps: partial(id(C.STAMPS), obj({ lit: bool }, () => ({ lit: false }))), boons: list(id(C.BOONS), true),
  moon: obj<GameState['moon']>({
    light: num(0, 1e9), stars: list(id(C.STARS), true), dust: COUNT, phases: list(id(C.PHASES), true), toolsAway: list(id(C.TOOLS), true), ropes: COUNT,
    contract: orNull(obj<NonNullable<GameState['moon']['contract']>>({ id: id(C.PHASES), cards: list(trait), law: orNull(law), tool: id(C.TOOLS), instincts })),
  }, () => fresh.moon),
  album: list(text, true), achievements: list(id(C.ACHIEVEMENTS), true), tally: record(text, num(-1e300, 1e300)),
  records: obj<GameState['records']>({ weekly: record(text, num(-1e300, 1e300)), seeds: record(text, num(-1e300, 1e300)), tower: orNull(num(0, 1e300)) },
    () => ({ weekly: {}, seeds: {} })),
  finished: COUNT,
});

/** Throws SaveError when there is no game in it at all. */
export function sanitize(raw: unknown): { state: GameState } & Log {
  const seed = (raw as { seed?: unknown } | null)?.seed;
  if (typeof seed !== 'number' || !Number.isFinite(seed)) throw new SaveError('invalid', 'no game');
  const fresh = Game.create(seed).s;
  const log: Log = { repairs: [], unknown: [] };
  const now = TIME((raw as GameState).t, 'state.t', { repairs: [], unknown: [] }) ?? 0;
  const s = obj<GameState>(fieldsOf(fresh, now), () => fresh)(raw, 'state', log)!;

  // what one field alone cannot tell
  const keep = <T>(what: string, all: T[], ok: (x: T) => boolean) => {
    const rest = all.filter(ok);
    if (rest.length < all.length) log.repairs.push(`${what}: ${all.length - rest.length} dropped`);
    return rest;
  };
  for (const c of Object.keys(fresh.cats) as CatId[]) if (!s.cats[c]) s.cats[c] = fresh.cats[c]!;
  s.sill = keep('sill', s.sill, (c) => c in s.cats);
  s.souvenirs.worn = keep('worn', s.souvenirs.worn, (x) => s.souvenirs.owned.includes(x));
  s.souvenirs.lighter = keep('lighter', s.souvenirs.lighter, (x) => s.souvenirs.owned.includes(x));
  s.nextLotId = Math.max(s.nextLotId, ...s.history.map((x) => x.id + 1)); // ids must stay unique
  const latest = s.t + 48 * 3600;
  for (const h of s.households) {
    h.crew = keep('crew', h.crew, (c) => c in s.cats);
    if (h.treatUntil > latest) { log.repairs.push('treatUntil'); h.treatUntil = latest; }
  }
  return { state: s, ...log };
}

const owedCheck = obj<Owed>({ until: TIME, from: TIME, real: TIME, credited: TIME, houses: COUNT, gains: record(text, num(0, 1e9)) });
export const sanitizeOwed = (v: unknown): Owed | null => owedCheck(v, 'owed', { repairs: [], unknown: [] }) ?? null;

const reportCheck = obj<AwayReport>({
  real: TIME, credited: TIME, houses: COUNT, seen: list(text), gains: list(obj({ what: text, n: num(0, 1e9) })), tip: orNull(text),
});
export const sanitizeReport = (v: unknown): AwayReport | null => reportCheck(v, 'report', { repairs: [], unknown: [] }) ?? null;
