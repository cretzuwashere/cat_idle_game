// How long would a whole house take? The answer costs up to half a second late in the game, far too long for one event.
// So an estimate is frozen the moment it is asked for (spec and plan are copied) and counted later, in pieces, by whoever has time.
// The number never depends on when, or in how many pieces: it is a pure function of what was frozen. Whoever reads it too early
// (a save, a bot, a test) gets it counted to the end at once. Nothing of this is in the save: a saved card holds a plain number.
import type { Game } from '../game.ts';
import { House } from '../house/house.ts';
import { candidatePlans } from '../house/plans.ts';
import { estimateLoop, LOOKAHEAD } from '../house/view.ts';
import type { Offer } from '../meta-types.ts';
import type { HabitId, HouseSpec, Plan, Policy } from '../types.ts';
import { restOf, shiftOf } from './cats.ts';

/** The nominal player, buying once a second: within 5% of buying at once, and up to ten times faster to compute late in the game. */
export const WHOLE_HOUSE: Policy = { ...LOOKAHEAD, stockEvery: 1 };
/** game seconds; a house that takes longer is shown with this */
const LIMIT = 400_000;
/** House events in one piece. Few, because one event may hold two hundred purchases: with all automations a whole house is only a hundred events. */
const PIECE = 8;
interface Answer { sec: number; finished: boolean }

/**
 * Plans tried where none is given: in the first loop, and later besides the seats of the loop before. ROUGH = how often a try buys (s).
 * Against 85 houses of the active bot: 12 plans that buy every second are right within a factor of 1.5 for 98%, these for 96%, at an eighth
 * of the work. The next cheaper step (6 plans in every second loop) comes to 87%.
 */
const PLANS = 8;
const LATER = 4;
const ROUGH = 20;

/**
 * Plays the house to its end, with a pause every PIECE events. The same moves as estimateHouse in house/view.ts, which cannot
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
  let n = 0;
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
      if (++n % PIECE === 0) yield;
    }
    if (h.s.loop === loop && !h.s.done) return { sec: limit, finished: false };
  }
  return { sec: h.s.at * spec.pace, finished: h.s.done && !h.s.lost };
}

/** The best seats for the loop that begins. A try stops as soon as it is slower than the best one. */
function* bestSeats(h: House, last: Plan | null = null): Generator<void, Plan> {
  const policy = { ...h.s.policy, stockEvery: ROUGH };
  let best: Plan | null = null;
  let least: number | undefined;
  for (const plan of [...(last ? [last] : []), ...candidatePlans(h, last ? LATER : PLANS)]) {
    const { sec, finished } = estimateLoop(h, plan, h.s.at, policy, least);
    if (!best || (finished && (least === undefined || sec < least))) {
      best = plan;
      if (finished) least = sec;
    }
    yield;
  }
  return best ?? [];
}

function* whole(spec: HouseSpec, plan: Plan | null, habits: readonly HabitId[] | null, limit: number): Generator<void, number> {
  return (yield* play(House.start(spec), plan, habits, limit, WHOLE_HOUSE)).sec;
}

/** A whole house in one go: who seats what is the same as in the game, so also half the crew under Union Rules. */
export function estimateHouse(start: House, plan: Plan, policy: Policy = LOOKAHEAD, limit = 40_000, habits: HabitId[] | null = null): Answer {
  const work = play(start, plan, habits, limit, policy);
  let step = work.next();
  while (!step.done) step = work.next();
  return step.value;
}

/**
 * Game seconds for a whole house. plan = the same seats in every loop; null = the best ones in each, as somebody who looks after his house
 * has it: 85 houses of the active bot took 1/1.07 of it (median), 96% within a factor of 1.5 (sim/estimates.ts).
 * habits = taken in this order, null = the first card of every draft.
 */
export class Estimate {
  private value: number | null = null;
  private work: Generator<void, number> | null;

  constructor(spec: HouseSpec, plan: Plan | null, habits: readonly HabitId[] | null = null, limit = LIMIT) {
    this.work = whole(spec, plan?.map((p) => ({ ...p })) ?? null, habits && [...habits], limit); // nothing runs before the first piece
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
export const isCounted = (o: Offer): boolean => LAZY.every((field) => !Object.getOwnPropertyDescriptor(o, field)?.get);

/**
 * Counts on as long as `more()` says yes, at least one piece. True = nothing is left to count.
 * For whoever watches the clock on the wall: a few milliseconds in every frame.
 */
export function countEstimates(g: Game, more: () => boolean): boolean {
  const list = waiting.get(g) ?? [];
  for (let first = true; list.length; first = false) {
    if (!first && !more()) return false;
    const { offers, estimates } = list[0]!;
    const next = estimates.find((x) => !x.done);
    if (next) { next.next(); continue; }
    for (const o of offers) for (const field of LAZY) void o[field]; // plain numbers from now on
    list.shift();
  }
  return true;
}

// ---------------------------------------------------------------- the saved plan in a house it was not made for
/** The saved plan is worth a word when it takes this much longer than good seats... */
const MISFIT = 1.5;
/** Seats are suggested when they are faster than it by this much, although they too are kept for the whole house. */
const HELPS = 1.2;
/** suggested: null = no plan does well here from the first loop to the last; the cats want new seats after every Topple */
export interface Misfit { sec: number; suggested: { plan: Plan; sec: number } | null }
interface Look { about: string; saved: Estimate; seats: Generator<void, Plan>; plan: Plan | null; other: Estimate | null }
const looks = new WeakMap<Offer, Look>();

/** null = the saved plan does well here, or there is none. undefined = still counting: `more()` said no. Not in the save, changes nothing. */
export function misfitOf(offer: Offer, spec: HouseSpec, saved: Plan, more: () => boolean): Misfit | null | undefined {
  if (!saved.length) return null;
  if (!isCounted(offer)) return undefined;
  const about = JSON.stringify([saved, spec]);
  let x = looks.get(offer);
  if (x?.about !== about) {
    const start = House.start(spec);
    start.s.policy = WHOLE_HOUSE;
    looks.set(offer, x = { about, saved: new Estimate(spec, saved), seats: bestSeats(start), plan: null, other: null });
  }
  for (; !x.saved.done; x.saved.next()) if (!more()) return undefined;
  const sec = x.saved.finish();
  if (sec <= MISFIT * offer.estimate) return null;
  while (!x.plan) {
    if (!more()) return undefined;
    const step = x.seats.next();
    if (step.done) x.plan = step.value;
  }
  x.other ??= new Estimate(spec, x.plan);
  for (; !x.other.done; x.other.next()) if (!more()) return undefined;
  const other = x.other.finish();
  return { sec, suggested: other * HELPS < sec ? { plan: x.plan, sec: other } : null };
}
