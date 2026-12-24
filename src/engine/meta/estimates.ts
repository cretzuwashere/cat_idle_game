// How long would a whole house take? The answer costs up to half a second late in the game, far too long for one event.
// So an estimate is frozen the moment it is asked for (spec and plan are copied) and counted later, in pieces, by whoever has time.
// The number never depends on when, or in how many pieces: it is a pure function of what was frozen. Whoever reads it too early
// (a save, a bot, a test) gets it counted to the end at once. Nothing of this is in the save: a saved card holds a plain number.
import type { Game } from '../game.ts';
import { House } from '../house/house.ts';
import { searchPlans } from '../house/plans.ts';
import { LOOKAHEAD } from '../house/view.ts';
import type { Offer } from '../meta-types.ts';
import type { HabitId, HouseSpec, Plan, Policy } from '../types.ts';
import { restOf, shiftOf } from './cats.ts';

/** The nominal player, buying once a second: within 5% of buying at once, and up to ten times faster to compute late in the game. */
export const WHOLE_HOUSE: Policy = { ...LOOKAHEAD, stockEvery: 1 };
const { packGain: _, ...plainly } = LOOKAHEAD;
/** The same player without a single Sweep. */
export const WITHOUT_SWEEPS: Policy = { ...plainly, sweep: false };
/** game seconds; a house that takes longer is shown with this */
const LIMIT = 400_000;
interface Answer { sec: number; finished: boolean }

/**
 * Plans tried where none is given: in the first loop, and later besides the seats of the loop before. A try buys as often as the house itself:
 * with a coarser step the wrong seats win. Against the best of 12 in every loop, 224 cards of all milestones (sim/card-times.ts): one is
 * outside 0.85-1.25 (1.28). With 8 and 4 plans that bought every 20 s it was 17, up to 1.83, at under half of the work; with 12 and 6 plans four.
 */
const PLANS = 12;
const LATER = 8;

/**
 * Plays the house to its end, with a pause after every event: late in the game one event may hold two hundred purchases. The same moves as estimateHouse in house/view.ts, which cannot
 * pause and does not know who rests under Union Rules; tests/meta/spec-estimates.test.ts holds the two together elsewhere.
 */
function* play(start: House, given: Plan | null, habits: readonly HabitId[] | null, limit: number, policy: Policy): Generator<void, Answer> {
  const { spec } = start;
  const h = start.fork();
  h.s.policy = policy;
  h.refresh();
  const end = limit / spec.pace;
  const wanted = habits?.filter((id) => !h.s.habits.includes(id));
  const answer = () => {
    while (h.s.drafts.length) {
      const id = wanted?.shift();
      if (id) h.takeHabit(id);
      if (wanted || !h.pickHabit(0).ok) h.skipDraft();
    }
  };
  let seats = given;
  while (!h.s.done && h.s.at <= end) {
    const { loop } = h.s;
    answer();
    // as flow.ts seats a saved plan; whoever already sits in a running house stays until its next loop
    if (!(h.s.loop === start.s.loop && h.s.posts.length && restOf(h))) {
      if (!given) seats = yield* bestSeats(h, seats);
      h.setPlan(shiftOf(h, seats!), true);
    }
    while (h.s.loop === loop && !h.s.done && h.next <= end) {
      h.step();
      if (h.s.loop === loop && !h.s.done) answer(); // drafts come in the middle of a loop too, and nobody lets them lie
      yield;
    }
    if (h.s.loop === loop && !h.s.done) return { sec: limit, finished: false };
  }
  return { sec: h.s.at * spec.pace, finished: h.s.done && !h.s.lost };
}

/** estimateLoop of house/view.ts with pauses. */
function* tryLoop(h: House, plan: Plan, policy: Policy, limit = 6000): Generator<void, Answer> {
  const copy = h.fork();
  copy.settle(h.s.at);
  copy.s.policy = policy;
  if (!copy.setPlan(plan).ok) return { sec: Infinity, finished: false };
  copy.refresh();
  const { loop } = copy.s;
  const from = h.s.at;
  const end = from + limit / h.spec.pace;
  while (copy.s.loop === loop && !copy.s.done && copy.next <= end) {
    copy.step();
    yield;
  }
  const finished = copy.s.loop !== loop && !copy.s.lost;
  return { sec: ((finished ? copy.s.at : end) - from) * h.spec.pace, finished };
}

/** The best seats for the loop that begins. A try stops as soon as it is slower than the best one. */
function* bestSeats(h: House, last: Plan | null = null): Generator<void, Plan> {
  let best: Plan | null = null;
  let least: number | undefined;
  const found = yield* searchPlans(h, last ? LATER : PLANS);
  const before = JSON.stringify(last);
  for (const plan of [...(last ? [last] : []), ...found.filter((p) => JSON.stringify(p) !== before)]) {
    const { sec, finished } = yield* tryLoop(h, plan, h.s.policy, least);
    if (!best || (finished && (least === undefined || sec < least))) {
      best = plan;
      if (finished) least = sec;
    }
    yield;
  }
  return best ?? [];
}

function* whole(spec: HouseSpec, plan: Plan | null, habits: readonly HabitId[] | null, limit: number, policy: Policy): Generator<void, number> {
  return (yield* play(House.start(spec), plan, habits, limit, policy)).sec;
}

/** A whole house in one go: who seats what is the same as in the game, so also half the crew under Union Rules. */
export function estimateHouse(start: House, plan: Plan, policy: Policy = LOOKAHEAD, limit = 40_000, habits: HabitId[] | null = null): Answer {
  const work = play(start, plan, habits, limit, policy);
  let step = work.next();
  while (!step.done) step = work.next();
  return step.value;
}

/** The same in pieces, for the house as it is at this moment: every call counts one further. undefined = not there yet. plan null = the best seats in every loop. */
export function houseInPieces(house: House, plan: Plan | null, policy: Policy, limit: number): () => Answer | undefined {
  const work = play(house.fork(), plan && plan.map((p) => ({ ...p })), null, limit, policy);
  return () => { const step = work.next(); return step.done ? step.value : undefined; };
}

/** The seats that end the running loop soonest, in pieces: every call counts one further, undefined = not there yet. The seats of now win a tie. */
export function seatsInPieces(house: House, policy: Policy = LOOKAHEAD): () => Plan | undefined {
  const h = house.fork();
  h.s.policy = policy;
  h.refresh();
  const work = bestSeats(h, h.s.plan.length ? h.s.plan.map((p) => ({ ...p })) : null);
  return () => { const step = work.next(); return step.done ? step.value : undefined; };
}

/**
 * Game seconds for a whole house. plan = the same seats in every loop; null = the best ones in each, as somebody who looks after his house
 * has it: 85 houses of the active bot took 1/1.07 of it (median), 96% within a factor of 1.5 (sim/estimates.ts).
 * habits = taken in this order, null = the first card of every draft.
 */
export class Estimate {
  private value: number | null = null;
  private work: Generator<void, number> | null;

  constructor(spec: HouseSpec, plan: Plan | null, habits: readonly HabitId[] | null = null, limit = LIMIT, policy = WHOLE_HOUSE) {
    this.work = whole(spec, plan?.map((p) => ({ ...p })) ?? null, habits && [...habits], limit, policy); // nothing runs before the first piece
  }
  get done(): boolean { return this.value !== null; }
  /** One piece further. */
  next(): void {
    const step = this.work?.next();
    if (!step?.done) return;
    this.value = step.value;
    this.work = null; // the house on trial is not needed any more
  }
  /** The answer, whatever it still costs. */
  finish(): number {
    while (this.value === null) this.next();
    return this.value;
  }
}
// ---------------------------------------------------------------- cards of a lot
/** The cards of one lot and their estimates, same index. */
interface Deal { offers: readonly Offer[]; estimates: Estimate[] }
/** What is still to be counted, by game. Not state: a loaded game has nothing here, its cards hold their numbers. */
const waiting = new WeakMap<Game, Deal[]>();
const LAZY = ['estimate', 'keys'] as const;

/** A field that is a number for everybody (JSON, structuredClone, spread), found out when it is first read. */
function lazy(o: Offer, field: (typeof LAZY)[number], find: () => number): void {
  const become = (value: number) => Object.defineProperty(o, field, { configurable: true, enumerable: true, writable: true, value });
  Object.defineProperty(o, field, {
    configurable: true, enumerable: true,
    get: () => { const value = find(); become(value); return value; },
    set: become,
  });
}

/** The first of the slowest cards. */
export const slowestOf = (offers: readonly Offer[]): Offer => offers.reduce((a, b) => (b.estimate > a.estimate ? b : a));

/**
 * Puts estimates on the cards of a lot and `extra` Keys on the slowest one, all of it counted later.
 * `specs`: the houses on the cards as they are at this moment. The saved plan does not count: it may not fit the traits of a card, and then
 * the time would say something about the plan and nothing about the house.
 */
export function estimateLater(g: Game, offers: readonly Offer[], specs: readonly HouseSpec[], extra: number): void {
  const estimates = specs.map((spec) => new Estimate(spec, null));
  offers.forEach((o, i) => {
    const { keys } = o;
    lazy(o, 'estimate', () => estimates[i]!.finish());
    if (extra) lazy(o, 'keys', () => keys + (slowestOf(offers) === o ? extra : 0));
  });
  const old = waiting.get(g) ?? [];
  waiting.set(g, [...old.filter((x) => x.offers[0]?.lot !== offers[0]?.lot), { offers, estimates }]); // new cards for the same place: forget the old ones
}

/** Are the numbers on this card there already? Reading them before that costs time. */
export const isCounted = (o: Offer): boolean => LAZY.every((field) => isPlain(o, field));
/** Is its time there? The Keys may still wait for the other cards of the lot. */
export const isTimed = (o: Offer): boolean => isPlain(o, 'estimate');
const isPlain = (o: Offer, field: (typeof LAZY)[number]): boolean => !Object.getOwnPropertyDescriptor(o, field)?.get;

/** Are there cards whose times are not counted yet? */
export const isCounting = (g: Game): boolean => !!waiting.get(g)?.length;

/**
 * Counts on as long as `more()` says yes, at least one piece. True = nothing is left to count.
 * For whoever watches the clock on the wall: a few milliseconds in every frame. `first` = these cards before all others; it changes no number.
 */
export function countEstimates(g: Game, more: () => boolean, first: (o: Offer) => boolean = () => false): boolean {
  const list = waiting.get(g) ?? [];
  const open = (d: Deal, wanted: (o: Offer) => boolean = () => true) => d.offers.findIndex((o, i) => !d.estimates[i]!.done && wanted(o));
  for (let begun = false; list.length; begun = true) {
    if (begun && !more()) return false;
    const deal = list.find((d) => open(d, first) >= 0) ?? list[0]!;
    const { offers, estimates } = deal;
    const wanted = open(deal, first);
    const i = wanted >= 0 ? wanted : open(deal);
    if (i >= 0) {
      estimates[i]!.next();
      if (estimates[i]!.done) void offers[i]!.estimate; // a plain number from now on, however long the others still take
    }
    if (open(deal) >= 0) continue;
    for (const o of offers) for (const field of LAZY) void o[field];
    list.splice(list.indexOf(deal), 1);
  }
  return true;
}

// ---------------------------------------------------------------- a house without Sweeps
const calmLooks = new WeakMap<Offer, { about: string; time: Estimate }>();
/** The time of a card for somebody who never Sweeps, with the best seats for that. undefined = still counting. Not in the save, changes nothing. */
export function withoutSweeps(offer: Offer, spec: HouseSpec, more: () => boolean): number | undefined {
  const about = JSON.stringify(spec);
  let x = calmLooks.get(offer);
  if (x?.about !== about) calmLooks.set(offer, x = { about, time: new Estimate(spec, null, null, LIMIT, { ...WITHOUT_SWEEPS, stockEvery: WHOLE_HOUSE.stockEvery }) });
  for (; !x.time.done; x.time.next()) if (!more()) return undefined;
  return x.time.finish();
}

// ---------------------------------------------------------------- the saved plan in a house it was not made for
/** The saved plan does well as long as it takes no longer than this times good seats in every loop. */
const MISFIT = 1.5;
/** Two times that differ by less than this are one: only beyond it other seats are looked for, and suggested. They too are kept for the whole house. */
const HELPS = 1.1;
/** sec = with the saved plan in every loop. suggested null = nothing to gain, or (fits false) no plan does well from the first loop to the last */
export interface Misfit { sec: number; fits: boolean; suggested: { plan: Plan; sec: number } | null }
interface Look { about: string; saved: Estimate; seats: Generator<void, Plan>; plan: Plan | null; other: Estimate | null }
const looks = new WeakMap<Offer, Look>();

/** null = there is no saved plan. undefined = still counting: `more()` said no. Not in the save, changes nothing. */
export function misfitOf(offer: Offer, spec: HouseSpec, saved: Plan, more: () => boolean): Misfit | null | undefined {
  if (!saved.length) return null;
  if (!isTimed(offer)) return undefined;
  const about = JSON.stringify([saved, spec]);
  let x = looks.get(offer);
  if (x?.about !== about) {
    const start = House.start(spec);
    start.s.policy = WHOLE_HOUSE;
    looks.set(offer, x = { about, saved: new Estimate(spec, saved), seats: bestSeats(start), plan: null, other: null });
  }
  for (; !x.saved.done; x.saved.next()) if (!more()) return undefined;
  const sec = x.saved.finish();
  const fits = sec <= MISFIT * offer.estimate;
  if (sec <= HELPS * offer.estimate) return { sec, fits, suggested: null };
  while (!x.plan) {
    if (!more()) return undefined;
    const step = x.seats.next();
    if (step.done) x.plan = step.value;
  }
  x.other ??= new Estimate(spec, x.plan);
  for (; !x.other.done; x.other.next()) if (!more()) return undefined;
  const other = x.other.finish();
  return { sec, fits, suggested: other * HELPS < sec ? { plan: x.plan, sec: other } : null };
}
