// How long would a whole house take? The answer costs up to half a second late in the game, far too long for one event.
// So an estimate is frozen the moment it is asked for (spec and plan are copied) and counted later, in pieces, by whoever has time.
// The number never depends on when, or in how many pieces: it is a pure function of what was frozen. Whoever reads it too early
// (a save, a bot, a test) gets it counted to the end at once. Nothing of this is in the save: a saved card holds a plain number.
import type { Game } from '../game.ts';
import { House } from '../house/house.ts';
import { LOOKAHEAD, rankPlans } from '../house/view.ts';
import type { Offer } from '../meta-types.ts';
import type { HabitId, HouseSpec, Plan, Policy } from '../types.ts';
import { restOf, shiftOf } from './cats.ts';

/** The nominal player, buying once a second: within 5% of buying at once, and up to ten times faster to compute late in the game. */
export const WHOLE_HOUSE: Policy = { ...LOOKAHEAD, stockEvery: 1 };
/** game seconds; a house that takes longer is shown with this */
const LIMIT = 400_000;
/** House events in one piece: 1 to 3 ms on the computer this was written on */
const PIECE = 60;
interface Answer { sec: number; finished: boolean }

/** Plans tried where nobody has a saved one (W1: best of 12 is 1.6% slower than the best of all) */
const PLANS = 12;

/**
 * Plays the house to its end, with a pause every PIECE events. The same moves as estimateHouse in house/view.ts, which cannot
 * pause and does not know who rests under Union Rules; tests/meta/spec-estimates.test.ts holds the two together elsewhere.
 */
function* play(start: House, given: Plan | null, habits: readonly HabitId[] | null, limit: number, policy: Policy): Generator<void, Answer> {
  const { spec } = start;
  const plan = given ?? rankPlans(start, 0, PLANS)[0]?.plan ?? [];
  yield;
  const h = start.fork();
  h.s.policy = policy;
  h.refresh();
  const end = limit / spec.pace;
  const wanted = habits?.filter((id) => !h.s.habits.includes(id));
  let n = 0;
  while (!h.s.done && h.s.at <= end) {
    const { loop } = h.s;
    while (h.s.drafts.length) {
      const id = wanted?.shift();
      if (id) h.takeHabit(id);
      if (wanted || !h.pickHabit(0).ok) h.skipDraft();
    }
    // as flow.ts seats a saved plan; whoever already sits in a running house stays until its next loop
    if (!(h.s.loop === start.s.loop && h.s.posts.length && restOf(h))) h.setPlan(shiftOf(h, plan), true);
    while (h.s.loop === loop && !h.s.done && h.next <= end) {
      h.step();
      if (++n % PIECE === 0) yield;
    }
    if (h.s.loop === loop && !h.s.done) return { sec: limit, finished: false };
  }
  return { sec: h.s.at * spec.pace, finished: h.s.done && !h.s.lost };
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

/** Game seconds for a whole house. plan null = find a good one. habits = taken in this order, null = the first card of every draft. */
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
/** The plan of a household as an estimate takes it. */
export const savedOrBest = (plan: Plan): Plan | null => (plan.length ? plan : null);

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
 * `specs`: the houses on the cards, `plan`: who sits where; both as they are at this moment.
 */
export function estimateLater(g: Game, offers: readonly Offer[], specs: readonly HouseSpec[], plan: Plan, extra: number): void {
  const estimates = specs.map((spec) => new Estimate(spec, savedOrBest(plan)));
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
