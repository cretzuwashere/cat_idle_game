// Changes to a test game. Two sorts:
//   edits  write into the state; the panel then loads the state anew, so everything derived from it is right (panel.tsx `edit`)
//   deeds  run engine code on the living game (finish a house, force a run)
import * as C from '../content/index.ts';
import {
  candidatePlans, defaultRun, finishHouseNow, finishRunNow, finishRunSteps, forceRunSteps, House, metaViews, specOf, withoutKit,
  type BylawId, type CallId, type CatId, type CustomId, type Game, type GameState, type HabitId, type HouseholdId, type HouseSpec, type LawId,
  type MinorId, type Offer, type Reason, type Result, type RunKind, type RunOrder, type StampId, type Steps, type TraitId,
} from '../engine/index.ts';

const OK: Result = { ok: true };

// ---------------------------------------------------------------- resources (edits)
export interface Resource {
  id: string;
  label: string;
  /** typed and shown like on screen, with its display weight; get and set use the log10 of that */
  big?: boolean;
  get(g: Game): number;
  set(g: Game, n: number): void;
  /** where "x10" starts when there is nothing yet */
  least?(g: Game): number;
  /** why it cannot be used now */
  why?(g: Game): string | null;
}
const noHouse = (g: Game) => (g.s.households[0]!.house ? null : 'no house in front');
const whole = (n: number, max: number) => Math.max(0, Math.min(max, Math.round(n)));

export const RESOURCES: Resource[] = [
  {
    id: 'cash', label: 'Smithereens', big: true, why: noHouse,
    get: (g) => { const v = g.view(0); return v && v.cash > 0 ? Math.log10(v.cash) + v.spec.decades : 0; },
    least: (g) => g.view(0)?.spec.decades ?? 0,
    set(g, log) { const h = g.s.households[0]!.house!; h.cash = 10 ** Math.max(-3, Math.min(190, log - h.spec.decades)); },
  },
  {
    id: 'zoom', label: 'Zoomies', why: noHouse, get: (g) => Math.floor(g.view(0)?.zoom ?? 0),
    set(g, n) { g.s.households[0]!.house!.zoom = whole(n, 99); },
  },
  { id: 'keys', label: 'Keys', get: (g) => metaViews(g).keys().left, set(g, n) { g.s.run.keys += whole(n, 999) - metaViews(g).keys().left; } },
  { id: 'light', label: 'Moonlight', get: (g) => g.s.moon.light, set(g, n) { g.s.moon.light = whole(n, 9999); } },
  {
    id: 'runlight', label: 'This Eclipse', why: (g) => (g.s.run.kind === 'eclipse' ? null : 'only in an Eclipse'),
    get: (g) => g.s.run.moonlight, set(g, n) { g.s.run.moonlight = whole(n, 999); },
  },
  { id: 'treats', label: 'Treats', get: (g) => g.s.treats, set(g, n) { g.s.treats = whole(n, 999); } },
  { id: 'raises', label: 'Landmark raises', get: (g) => g.s.town.raises, set(g, n) { g.s.town.raises = whole(n, 24); } },
  { id: 'towers', label: 'Towers built', get: (g) => g.s.town.towers, set(g, n) { g.s.town.towers = whole(n, 999); } },
  { id: 'dust', label: 'Moon dust', get: (g) => g.s.moon.dust, set(g, n) { g.s.moon.dust = whole(n, C.BALANCE.dust.max); } },
  {
    id: 'levels', label: 'Level of all cats', get: (g) => Math.min(...Object.values(g.s.cats).map((c) => c.level)),
    set(g, n) { for (const c of Object.values(g.s.cats)) c.level = whole(n, C.BALANCE.catLevelHours.length); },
  },
];

// ---------------------------------------------------------------- unlocking (edits)
export interface Group { id: string; label: string; ids: string[]; has(s: GameState, id: string): boolean; give(s: GameState, id: string): void }

const see = (s: GameState, id: string) => { s.seen[id] ??= s.t; };
const add = <T>(list: T[], id: T) => { if (!list.includes(id)) list.push(id); };
const byList = (id: string, label: string, table: object, list: (s: GameState) => string[]): Group => ({
  id, label, ids: Object.keys(table), has: (s, x) => list(s).includes(x), give(s, x) { add(list(s), x); see(s, x); },
});
const bySight = (id: string, label: string, table: object, more: (s: GameState, id: string) => void = () => {}): Group => ({
  id, label, ids: Object.keys(table), has: (s, x) => x in s.seen, give(s, x) { see(s, x); more(s, x); },
});

export const GROUPS: Group[] = [
  bySight('systems', 'Systems', C.SYSTEMS, (s, id) => { if (id === 'sy_calls' && !s.calls.arrived && !s.calls.nextAt) s.calls.nextAt = s.t || 1; }),
  bySight('cats', 'Cats', C.CATS, (s, id) => { s.cats[id as CatId] ??= { hours: 0, level: 0, quirks: [], quirkChoices: [] }; }),
  // also for the drafts of the houses that stand
  bySight('habits', 'Habits', C.HABITS, (s, id) => { for (const h of s.households) if (h.house) add(h.house.spec.drafts.pool, id as HabitId); }),
  byList('autos', 'Automations', C.AUTOS, (s) => s.autos),
  bySight('traits', 'Traits', C.TRAITS),
  {
    id: 'mastered', label: 'Mastered traits', ids: Object.keys(C.TRAITS), has: (s, id) => !!s.majors[id as TraitId]?.mastered,
    give(s, id) { see(s, id); (s.majors[id as TraitId] ??= { stars: {}, finished: 0, mastered: false, underLaw: [], lawStars: {} }).mastered = true; },
  },
  bySight('minors', 'Small traits', C.MINORS),
  byList('souvenirs', 'Souvenirs', C.SOUVENIRS, (s) => s.souvenirs.owned),
  bySight('dares', 'Dares', C.DARES),
  bySight('bylaws', 'Bylaws', C.BYLAWS),
  bySight('customs', 'Customs', C.CUSTOMS),
  { id: 'stamps', label: 'Stamps', ids: Object.keys(C.STAMPS), has: (s, id) => id in s.stamps, give(s, id) { s.stamps[id as StampId] = { lit: true }; see(s, id); } },
  byList('boons', 'Boons', C.BOONS, (s) => s.boons),
  byList('stars', 'Moonlight stars', C.STARS, (s) => s.moon.stars),
  {
    id: 'calls', label: 'Quick Calls on the board', ids: Object.keys(C.CALLS), has: (s, id) => s.calls.stored.includes(id as CallId),
    give(s, id) { see(s, 'sy_calls'); see(s, id); add(s.calls.stored, id as CallId); },
  },
  byList('achievements', 'Achievements', C.ACHIEVEMENTS, (s) => s.achievements),
];

// ---------------------------------------------------------------- Habits
/** Edit: these cards lie on the table now, in place of the open draft if there is one. */
export function dealDraft(s: GameState, hh: HouseholdId, cards: HabitId[]): Result {
  const h = s.households[hh]?.house;
  if (!h || h.done) return { ok: false, why: 'noHouse' };
  if (!cards.length) return { ok: false, why: 'needMore' };
  if (h.drafts[0]) h.drafts[0] = { ...h.drafts[0], cards: [...cards] };
  else h.drafts.push({ cards: [...cards], picks: 1, no: h.draftNo++, reroll: 0, loop: h.loop });
  return OK;
}
/** Deed: the Habit at once, without a draft. In a full house the oldest one goes. */
export const takeHabit = (g: Game, hh: HouseholdId, id: HabitId): Result => g.withHouse(hh, (h) => {
  if (h.s.done) return { ok: false, why: 'finished' };
  if (h.s.habits.includes(id)) return { ok: false, why: 'taken' };
  h.takeHabit(id, h.dropNeeded ? h.s.habits[0]! : null);
  return OK;
});

// ---------------------------------------------------------------- the house that stands (deeds)
/** Fills the top shelf and topples. */
export const finishLoop = (g: Game, hh: HouseholdId = 0): Result => g.withHouse(hh, (h) => {
  if (h.s.done) return { ok: false, why: 'finished' };
  h.s.items[h.top] = Math.max(h.s.items[h.top]!, h.need);
  h.refresh();
  return h.topple();
});
export { finishHouseNow, finishRunNow };

// ---------------------------------------------------------------- runs (deed)
export const ROAD: RunOrder['kind'][] = ['litter', 'district', 'country', 'eclipse', 'moon', 'finale', 'endless'];
export const LENGTH: Record<RunOrder['kind'], number> = {
  litter: C.RUNS.litter!.length, district: C.RUNS.district!.length, country: Object.keys(C.CUSTOMS).length, eclipse: Object.keys(C.LAWS).length,
  moon: 1, finale: 1, endless: 1,
};
export interface RunChoice { bylaw?: BylawId | null; custom?: CustomId | null; law?: LawId | null }

const COUNTERS = { litter: 'L', district: 'V', country: 'G', eclipse: 'E' } as const;
const reached = (s: GameState, kind: RunKind): number =>
  (kind in COUNTERS ? s.counters[COUNTERS[kind as keyof typeof COUNTERS]] ?? 0 : s.run.kind === kind ? s.run.index : 0);

/** The default order with the player's wish in it. forceRun falls back to a default order when the wish is not legal. */
function wish(g: Game, o: RunOrder, c: RunChoice): RunOrder {
  switch (o.kind) {
    case 'district': {
      const plot = g.s.town.plots[o.plot];
      if (!c.bylaw || !plot) return o; // the first district draws the map as it begins: no wish there
      plot.bylaw = c.bylaw;
      const again = defaultRun(g); // Uniform Street wants a trait
      return again.kind === 'district' && again.plot === o.plot ? again : o;
    }
    case 'country': return c.custom ? { ...o, customs: [c.custom] } : o;
    case 'eclipse': return c.law ? { ...o, law: c.law } : o;
    case 'endless': return { ...o, ...(c.bylaw && { bylaw: c.bylaw }), ...(c.custom && { custom: c.custom }), ...(c.law && { law: c.law }) };
    default: return o;
  }
}

/**
 * Goes on (houses are over at once, choices are defaults) until this run has just begun. There is no way back:
 * for an earlier run take a checkpoint or a new game.
 */
export function* goToSteps(g: Game, kind: RunOrder['kind'], index = 1, choice: RunChoice = {}): Steps {
  if (reached(g.s, kind) >= index) return { ok: false, why: 'order' };
  for (let i = 0; i < 40; i++) {
    const next = defaultRun(g);
    const here = next.kind === kind && reached(g.s, kind) + 1 >= index;
    if (!here && ROAD.indexOf(next.kind as RunOrder['kind']) > ROAD.indexOf(kind)) return { ok: false, why: 'order' };
    const done = yield* forceRunSteps(g, here ? wish(g, next, choice) : next, here);
    if (!done.ok || here) return done;
  }
  return { ok: false, why: 'notNow' };
}
/** The same in one go. */
export function goTo(g: Game, kind: RunOrder['kind'], index = 1, choice: RunChoice = {}): Result {
  const work = goToSteps(g, kind, index, choice);
  let step = work.next();
  while (!step.done) step = work.next();
  return step.value;
}

/** The running run to its end. A run that is over has nothing left to finish: said here, not shown as done. */
export function* finishRun(g: Game): Steps {
  return g.s.run.complete ? { ok: false, why: 'finished' } : yield* finishRunSteps(g);
}

export const RUN_NAMES: Record<RunKind, string> = {
  first: 'House 1', litter: 'Street', district: 'District', country: 'Country', eclipse: 'Eclipse', moon: 'New Moon', finale: 'Finale', endless: 'Endless',
};
export const runName = (s: GameState): string => (s.run.kind in COUNTERS ? `${RUN_NAMES[s.run.kind]} ${s.run.index}` : RUN_NAMES[s.run.kind]);

/** Why one of the big buttons did nothing, and what to press instead. */
export function advice(g: Game, what: 'loop' | 'house' | 'run' | 'go', why: Reason): string | null {
  const { run } = g.s;
  if (what === 'run') {
    if (run.complete) return `${runName(g.s)} is finished already. "Go" starts a later run, or choose one in the game.`;
    const open = (list: { state: string }[]) => list.filter((x) => x.state !== 'done').length;
    return `${runName(g.s)} cannot be finished from here: ${open(run.slots)} lots and ${open(run.jobs)} jobs are open and none of them can be built. Take a checkpoint, or copy the state under "State" for a bug report.`;
  }
  if (what === 'go') {
    return why === 'order' ? `This game is at ${runName(g.s)} already, and runs only go forward. Take an earlier checkpoint or a new game (under "Checkpoints") and press Go there.`
      : `The way there stops at ${runName(g.s)}. Take a checkpoint closer to it.`;
  }
  if (why === 'noHouse') return 'No house stands in front. Choose one in the game first, or press "Finish the run".';
  if (why === 'finished') return 'This house is finished already. Choose the next one in the game.';
  return null;
}

// ---------------------------------------------------------------- any house (edit)
export interface HouseWish {
  /** the row of the run table that gives length, floors, posts, Van and weight */
  kind: Exclude<RunKind, 'first' | 'moon' | 'finale'>;
  index: number;
  /** the last lot of its street: a Corner House, on tour the capital */
  last: boolean;
  seed: number;
  address: number;
  majors: TraitId[];
  /** Duplex: the traits take turns */
  turns: boolean;
  minors: MinorId[];
  laws: LawId[];
  customs: CustomId[];
  bylaw: BylawId | null;
  /** false = plain cats, no Keys, souvenirs... */
  kit: boolean;
}

/** The house a lot of such a run would be, made by the engine's own spec builder. Leaves the game as it was. */
export function wishSpec(g: Game, w: HouseWish): HouseSpec | null {
  const { s } = g;
  const { run } = s;
  const rows = C.RUNS[w.kind]!;
  const no = w.last ? rows[Math.min(w.index, rows.length) - 1]!.lots : 1;
  const offer: Offer = {
    lot: 0, card: 0, kind: !w.last ? 'lot' : w.customs.length ? 'capital' : 'corner', seed: w.seed, name: [0, 0, 0], majors: [...w.majors],
    turns: w.turns && w.majors.length > 1, minors: [...w.minors], pips: 0, estimate: 0, keys: 0,
  };
  s.run = {
    ...run, kind: w.kind, index: w.index, total: null, firstAddress: w.address - no + 1, bylaw: w.bylaw, customs: [...w.customs], law: w.laws[0] ?? null, packed: null,
    slots: [{ offers: [], rerolls: 0, state: 'building', no, paid: 0, result: null }],
  };
  try {
    // a second law only exists as a card, and houses made of cards have no small traits: those come back by hand
    const two = w.laws.length > 1;
    const spec = two ? specOf(g, 0, { kind: 'designed', use: 'corner', cards: [...w.majors, ...w.laws.slice(1)], job: 0 }) : specOf(g, 0, { kind: 'lot', offer });
    if (!spec) return null;
    if (two) {
      spec.minors = [...w.minors];
      spec.sources.push(...w.minors.map((id) => ({ id, power: 1, kit: false })));
    }
    return { ...(w.kit ? spec : withoutKit(spec)), kind: 'free', seed: w.seed, address: w.address };
  } finally {
    s.run = run;
  }
}

/** This house stands in front now. The house of the run waits, as during a Dare. It pays nothing. */
export function buildWish(g: Game, w: HouseWish): Result {
  const spec = wishSpec(g, w);
  if (!spec) return { ok: false, why: 'badTarget' };
  const house = House.start(spec); // throws for a mix the engine cannot build, before anything has changed
  const plan = candidatePlans(house, 1)[0];
  if (plan) house.setPlan(plan, true);
  const front = g.s.households[0]!;
  if (front.house && !front.parked && front.order?.kind !== 'free') {
    g.houses[0]!.settle(g.houseNow(0));
    front.parked = { house: front.house, order: front.order, plan: front.plan };
  }
  front.house = house.s;
  front.order = { kind: 'free', seed: w.seed, address: w.address };
  front.sweepGain = null;
  front.clock = { t: g.s.t, h: 0, rate: 1 / spec.pace };
  return OK;
}

/** Pairs of this mix that no street would offer (GDD 7.5). They can be built, but may play badly. */
export function clashes(ids: readonly string[]): [string, string][] {
  const out = (id: string): readonly string[] =>
    C.TRAITS[id as TraitId]?.excludes ?? C.MINORS[id as MinorId]?.excludes ?? C.LAWS[id as LawId]?.excludes ?? C.CUSTOMS[id as CustomId]?.excludes ?? [];
  return ids.flatMap((a, i) => ids.slice(i + 1).filter((b) => out(a).includes(b) || out(b).includes(a)).map((b): [string, string] => [a, b]));
}
