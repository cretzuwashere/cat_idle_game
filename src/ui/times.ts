// "How long until...": the only place that answers it, for the head, the goal note, the household tabs, "What next" and the lists.
// The engine plays the house to its end on a copy. Today's income says nothing: it grows by orders of magnitude in every loop.
import { estimateHouse, estimateLoop, LOOKAHEAD, type Game, type House, type HouseholdId } from '../engine/index.ts';

/** The clock of one loop: `shown` seconds at game time `at`, running down at `speed` (0 = it stands still). */
interface Kept { key: string; at: number; every: number; found: number | null; shown: number; speed: number; buys: number; sweeps: number; eta: number }
interface KeptRest { key: string; at: number; habits: number; loop: number; rest: number | null }

const LIMIT = 400_000; // game seconds; whatever takes longer gets no time
const LOOP_AGE = 10; // a loop that plays itself is counted again after so many seconds: a few ms
const HAND_AGE = 1; // played by hand: whoever does not buy like the estimate would find a clock that ran too far, and then jumps up
const SLACK = 1.2; // a sensible purchase can look up to this much worse only because the estimate is no perfect player
const HOUSE_AGE = 900; // the loops after it cost up to a quarter of a second: rarely, and never two houses in one frame
const HABIT_AGE = 120; // a new Habit changes them, but not at every Topple of a fast house

let loops = new Map<HouseholdId, Kept>();
let rests = new Map<HouseholdId, KeptRest>(); // from the next Topple to the end of the house
let of: Game | null = null;
let heavyAt = -Infinity;

/** The same stretch by the clock of the player: a Treat makes a household faster for a while. */
function byClock(g: Game, hh: HouseholdId, sec: number): number {
  const h = g.s.households[hh]!;
  const speed = h.clock.rate * g.houses[hh]!.spec.pace;
  if (!(speed > 1.001)) return sec;
  const left = Math.max(0, h.treatUntil - g.s.t);
  return sec <= left * speed ? sec / speed : sec - left * (speed - 1);
}

/** What both answers depend on. An import or a reset puts another game in place: forget everything. */
function known(g: Game, hh: HouseholdId): string {
  if (of !== g) { of = g; loops = new Map(); rests = new Map(); asked = new Map(); bases = new Map(); }
  const { spec } = g.houses[hh]!;
  return `${spec.seed} ${spec.address} ${g.s.households[hh]!.clock.rate}`;
}

const sweepsOf = (h: House): number => h.s.sweptTimes.reduce((a, b) => a + b, 0);
const itemsOf = (h: House): number => h.s.items.reduce((a, b) => a + b, 0);
/** House seconds to the Topple at today's income. Only good for one question: does this purchase delay the Topple? */
function plain(h: House, now: number): number {
  const missing = h.goalCost() - h.cashAt(now);
  return Math.max(h.vanLeft() - (now - h.s.at), missing <= 0 ? 0 : h.gross > 0 ? missing / h.gross : Infinity);
}
function count(g: Game, hh: HouseholdId, h: House, now: number): number | null {
  const { sec, finished } = estimateLoop(h, null, now, LOOKAHEAD, LIMIT);
  return finished ? byClock(g, hh, sec) : null;
}
const small = (now: number, before: number): boolean => now <= before * SLACK + 5;

/**
 * Seconds from now to the next Topple, 0 = ready; null = nobody can tell honestly: show progress instead.
 * The clock goes up only for a reason: a Sweep, another seat, or a purchase that delays the Topple. For all else it stands still
 * until the estimate has caught up: waiting never makes anything worse, and neither does a purchase that pays for itself.
 */
export function loopTime(g: Game, hh: HouseholdId): number | null {
  const house = g.houses[hh];
  if (!house || house.s.done) return null;
  const { s } = house;
  const { t } = g.s;
  if (house.whyTopple() === null) return 0;
  const key = `${known(g, hh)} ${s.loop} ${s.habits.length} ${s.posts.map((p) => p.cat + p.pos + p.posture)}`;
  const byHand = !(s.policy.stock && s.policy.top);
  const k = loops.get(hh);
  const same = k?.key === key && t >= k.at;
  const passed = same ? t - k.at : 0;
  const shown = same ? k.shown - passed * k.speed : 0;
  const [buys, sweeps] = [itemsOf(house), sweepsOf(house)];
  if (same && passed <= (byHand ? k.every : LOOP_AGE) && !(byHand && (buys !== k.buys || sweeps !== k.sweeps)) && (k.found === null || shown > 0)) {
    return k.found === null ? null : Math.max(1, shown);
  }
  const now = g.houseNow(hh);
  const from = performance.now();
  const found = count(g, hh, house, now);
  // a slow device counts less often: about one hundredth of its time
  const next: Kept = { key, at: t, every: Math.max(HAND_AGE, Math.min(LOOP_AGE, (performance.now() - from) / 10)), found, shown: found ?? 0, speed: 1, buys, sweeps, eta: plain(house, now) };
  if (same && found !== null && k.found !== null) {
    const delayed = sweeps !== k.sweeps || next.eta * house.spec.pace > Math.max(0, k.eta * house.spec.pace - passed) + 1;
    if (passed > 0) next.speed = Math.max(0, Math.min(1, (k.found - found) / passed));
    if (next.speed > 0.8) next.speed = 1;
    const held = buys !== k.buys ? !delayed : sweeps === k.sweeps;
    if (found > shown && held && small(found, shown)) {
      next.shown = shown;
      if (found > shown * 1.02 + 2) next.speed = 0;
    }
  }
  loops.set(hh, next);
  return found === null ? null : Math.max(1, next.shown);
}

// ---------------------------------------------------------------- "what if I tap this?"
export type Tap = { type: 'stock'; goods: number; count: number | 'max' } | { type: 'sweep'; goods: number };
interface Asked { state: string; at: number; change: number }
let asked = new Map<string, Asked>();
let bases = new Map<HouseholdId, Asked>();
const ASK_AGE = 3; // game seconds an answer is good for, if nothing happened
const BUDGET = 8; // ms of counting per frame, for all buttons together
let frameAt = -Infinity;
let used = 0;

/**
 * How the Topple clock changes with this tap, in seconds: -9 = nine seconds earlier, 0 = no difference, +20 = later.
 * null = no answer: not possible now (no cash, no Zoomies, closed), the clock itself has none, or not counted yet: ask again next frame.
 * Nothing is changed. Cheap to call every frame for every button; an estimate near the end of a loop costs well under a millisecond.
 */
export function clockChange(g: Game, hh: HouseholdId, tap: Tap): number | null {
  const house = g.houses[hh];
  if (!house || house.s.done || house.whyTopple() === null) return null;
  const { s } = house;
  const { t } = g.s;
  const state = `${known(g, hh)} ${s.loop} ${s.items} ${sweepsOf(house)} ${s.habits.length} ${s.posts.map((p) => p.cat + p.pos + p.posture)}`;
  const id = `${hh} ${tap.type} ${tap.goods} ${tap.type === 'stock' ? tap.count : ''}`;
  const now = g.houseNow(hh);
  const good = (x: Asked | undefined): boolean => x?.state === state && Math.abs(t - x.at) <= ASK_AGE;
  const old = asked.get(id);
  if (old && good(old)) return old.change;

  const copy = house.fork();
  copy.settle(now);
  const before = plain(copy, now);
  if (!(tap.type === 'stock' ? copy.stock(tap.goods, tap.count) : copy.sweep(tap.goods)).ok) return null;
  const from = performance.now();
  if (from - frameAt > 50) { frameAt = from; used = 0; }
  if (used > BUDGET) return old?.state === state ? old.change : null;
  let base = bases.get(hh);
  if (!base || !good(base)) bases.set(hh, base = { state, at: t, change: count(g, hh, house, now) ?? Infinity });
  const then = copy.whyTopple() === null ? 0 : count(g, hh, copy, now) ?? Infinity;
  used += performance.now() - from;
  if (base.change === Infinity || then === Infinity) return null;
  const left = Math.max(0, base.change - (t - base.at));
  // the same rule as the clock itself, or the label would promise what the clock then does not do
  const noise = tap.type === 'stock' && then > left && small(then, left) && plain(copy, now) <= before + 1 / house.spec.pace;
  const change = noise ? 0 : Math.round(then - left);
  asked.set(id, { state, at: t, change });
  return change;
}

/** Seconds from now to the end of the house: never less than loopTime, and the same in the last loop. null as above. */
export function houseTime(g: Game, hh: HouseholdId): number | null {
  const loop = loopTime(g, hh);
  if (loop === null) return null;
  const house = g.houses[hh]!;
  const { s, spec } = house;
  if (s.loop === spec.loops.length - 1) return loop;
  const { t } = g.s;
  const { plan } = g.s.households[hh]!;
  const now = g.houseNow(hh);
  const key = `${known(g, hh)} ${JSON.stringify(plan)}`;
  let k = rests.get(hh);
  if (k?.key !== key || s.loop - k.loop > 1 || s.loop < k.loop) k = undefined;
  if (k && k.loop !== s.loop) { // one Topple further: the new loop was a part of the rest
    if (k.rest !== null) k.rest = Math.max(0, k.rest - byClock(g, hh, (now - s.loopAt) * spec.pace) - loop);
    k.loop = s.loop;
  }
  const age = k ? Math.abs(t - k.at) : Infinity;
  if (!k || age > HOUSE_AGE || (k.habits !== s.habits.length && age > HABIT_AGE)) {
    if (performance.now() - heavyAt < 30) return k && k.rest !== null ? loop + k.rest : null; // another house was just counted: next frame
    const { sec, finished } = estimateHouse(house, plan, LOOKAHEAD, LIMIT);
    k = { key, at: t, habits: s.habits.length, loop: s.loop, rest: finished ? Math.max(0, byClock(g, hh, sec - now * spec.pace) - loop) : null };
    rests.set(hh, k);
    heavyAt = performance.now();
  }
  return k.rest === null ? null : loop + k.rest;
}
