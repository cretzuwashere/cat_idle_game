// The one decision maker. Auto-Stock, the human while you are away, the Professor, the bots and the calibration all
// play through a Policy. nextMove is a pure function of the house state: it says what to do next and exactly when.
import { SHELVES } from '../../content/index.ts';
import { NEVER } from '../sheet.ts';
import type { HouseTime } from '../types.ts';
import type { House } from './house.ts';
import { POSTURES } from './postures.ts';

export type Move =
  | { kind: 'sweep'; goods: number; cost: number; at: HouseTime }
  | { kind: 'dash'; at: HouseTime }
  | { kind: 'stock'; goods: number; count: number; cost: number; at: HouseTime }
  | { kind: 'topple'; at: HouseTime };

/** Zoomies that never charge are lost at the Topple: with this many house seconds of saving left, Dash. */
const LAST_DASH = 60;

/** GDD 3.4 step 6: Sweep, then Stock, then the top shelf, then Topple. */
export function nextMove(h: House): Move | null {
  const { policy, at, loop } = h.s;
  const sweep = (policy.sweep ? nextSweep(h) : null) ?? (policy.dash ? nextDash(h) : null);
  if (sweep && sweep.at <= at) return sweep;
  const stock = policy.stock || policy.top ? nextStock(h) : null;
  if (stock && stock.at <= at) return stock;
  if (policy.topple && loop <= (policy.stopAtLoop ?? Infinity) && !h.whyTopple()) return { kind: 'topple', at };
  if (!sweep || !stock) return sweep ?? stock;
  return sweep.at <= stock.at ? sweep : stock;
}

/** House seconds until the Topple at the present income. */
export function goalEta(h: House): number {
  const missing = h.goalCost() - h.s.cash;
  return Math.max(h.vanLeft(), missing <= 0 ? 0 : h.gross > 0 ? missing / h.gross : Infinity);
}

/**
 * When the Topple is this many house seconds away. Solved from the savings needed then, never as "now + eta - sec":
 * that difference keeps a rounding rest, and the clock would creep towards it in endless tiny steps.
 */
function beforeTopple(h: House, sec: number): HouseTime {
  const { s } = h;
  const missing = h.goalCost() - h.gross * sec - s.cash;
  const van = Math.max(s.at, s.at + h.vanLeft() - sec);
  if (missing <= 0) return van;
  return h.income > 0 ? Math.max(van, s.at + missing / h.income) : NEVER; // pushing is stopped: look again when it goes on
}

/** What a Sweep does to this loop: all rubble it raises (Splash and Domino too), divided by the Knead it interrupts. */
export function sweepGain(h: House, g: number): number {
  const { s, st } = h;
  const pos = h.placeOf[g]!;
  const raise = (goods: number, share = 1) => (h.shelfCounts(goods) ? h.rubbleAfter(goods, share) / s.rubble[goods]! : 1);
  const lost = (goods: number) => {
    const cat = st.phantom ? undefined : h.catOnGoods(goods);
    return cat?.posture === 'knead' && Math.max(st.kneadKeep, h.cat(cat).kneadKeep) < 1 ? Math.max(1, h.effect(cat)) : 1;
  };
  let gain = (raise(g) / lost(g)) * makesRoom(h, g);
  if (st.splashUp && pos + 1 < h.shelves) gain *= raise(h.goodsAt[pos + 1]!, st.splashUp);
  if (pos === 0) return gain;
  const below = h.goodsAt[pos - 1]!;
  if (st.domino && !h.whySweep(below, 'chain')) gain *= raise(below) / lost(below);
  else if (st.splashDown) gain *= raise(below, st.splashDown);
  return gain;
}

/** Hand Luggage: a Sweep of cheap things makes room for better ones, as many as a minute of income can pay. */
function makesRoom(h: House, g: number): number {
  if (h.st.phantom) return 1; // the items stay where they are
  let gain = 1;
  for (const r of h.rules) {
    if (!r.impl.room || r.impl.room(h, r.p, h.ruleState(r)).left > 0) continue;
    const value = (goods: number) => SHELVES[goods]!.v ** h.st.vExp;
    for (let b = g + 1; b < h.top; b++) {
      if (h.s.closed[b] || !h.shelfCounts(b)) continue;
      const { r: ratio } = SHELVES[b]!;
      const items = Math.floor(Math.log1p(((h.s.cash + h.income * 60) * (ratio - 1)) / h.price(b)) / Math.log(ratio));
      gain = Math.max(gain, (value(b) / value(g)) ** Math.min(items, h.s.items[g]!));
    }
  }
  return gain;
}

/** Exactly Six: how many Sweeps the Topple still waits for. */
function sweepsOwed(h: House): number {
  let owed = 0;
  for (const r of h.rules) if (r.impl.sweepsOwed) owed = Math.max(owed, r.impl.sweepsOwed(h, r.p, h.ruleState(r)));
  return owed;
}

/**
 * Library Below: does a Sweep bring the Topple closer, although nobody pushes after it? Without this question cheap Sweeps
 * follow each other for ever: each is worth it by its gain, and nothing is ever saved. Once the Topple is nearer than
 * the silence the answer is no, so the Lean ends every loop (ECONOMY E-14.6). Stops do not add up: the second of two
 * Sweeps at the same moment costs no time.
 */
function savesTime(h: House, gain: number): boolean {
  let stop = 0;
  for (const r of h.rules) if (r.impl.sweepStops) stop = Math.max(stop, r.impl.sweepStops(h, r.p));
  const missing = h.goalCost() - h.s.cash;
  if (!stop || missing <= 0 || h.gross <= 0) return true;
  const van = h.vanLeft();
  const eta = missing / h.gross;
  return Math.max(van, stop + eta / gain) <= Math.max(van, Math.max(0, h.s.stopAt - h.s.at) + eta);
}

/** When the bank holds this much. */
function zoomTime(h: House, want: number): HouseTime {
  const { s } = h;
  if (s.zoom >= want) return s.at;
  return want > h.st.zoomBank || h.charge <= 0 ? NEVER : s.at + (want - s.zoom) / h.charge;
}

function nextSweep(h: House): Move | null {
  const { s } = h;
  const { policy } = s;
  if (policy.onlyFree && !h.sweepIsFree()) return null;
  const pack = policy.packGain !== undefined && h.packing ? nextPack(h, policy.packGain) : null;
  // the goal is paid and Sweeps are still missing: now anything that counts will do
  const anything = sweepsOwed(h) > 0 && h.goalCost() <= s.cash;
  let bestGain = anything ? 1 : policy.sweepGain;
  let best = -1;
  for (let g = 0; g < h.top; g++) {
    if (policy.sweepGoods?.[g] === false || h.whySweep(g)) continue;
    const gain = anything ? h.rubbleAfter(g) / s.rubble[g]! : sweepGain(h, g);
    if (gain > bestGain) { bestGain = gain; best = g; }
  }
  if (best < 0 || (!anything && !savesTime(h, bestGain))) return pack;
  const cost = h.sweepCost(best);
  // Zoomies are kept for a better moment, but Sweeps that the Topple waits for have none
  const want = cost === 0 || anything ? cost : Math.max(cost, policy.onlyWhenFull ? h.st.zoomBank : cost + policy.keepZoom);
  // a bank that never fills cannot be waited for
  let at = policy.onlyWhenFull && h.charge <= 0 ? zoomTime(h, cost) : zoomTime(h, want);
  let within = policy.withinTopple ?? Infinity;
  for (const r of h.rules) if (r.impl.sweepLate) within = Math.min(within, r.impl.sweepLate(h, r.p, h.ruleState(r)));
  if (within < Infinity) at = Math.max(at, beforeTopple(h, within));
  if (!(at < NEVER)) return pack;
  return pack && pack.at <= at ? pack : { kind: 'sweep', goods: best, cost, at };
}

/** Packing: when the rest of the top order is paid for, income no longer matters in this loop, so sweep for the next one. */
function nextPack(h: House, least: number): Move | null {
  const { s } = h;
  let best = -1;
  let bestRubble = least;
  for (let g = 0; g < h.top; g++) {
    if (s.packed[g] || h.whySweep(g)) continue;
    const rubble = h.rubbleAfter(g);
    if (rubble >= bestRubble) { bestRubble = rubble; best = g; }
  }
  if (best < 0) return null;
  const cost = h.sweepCost(best);
  const missing = h.goalCost() - s.cash;
  if (missing > 0 && h.income <= 0) return null;
  const at = Math.max(zoomTime(h, cost === 0 ? 0 : cost + s.policy.keepZoom), missing > 0 ? s.at + missing / h.income : 0);
  return at < NEVER ? { kind: 'sweep', goods: best, cost, at } : null;
}

/** Only asked when no Sweep is worth it: a full bank would charge for nothing. */
function nextDash(h: House): Move | null {
  const { s } = h;
  const rule = h.dashRule;
  const why = h.whyDash();
  if (!rule || h.income <= 0 || (why && why !== 'zoom')) return null;
  const missing = h.goalCost() - s.cash;
  if (missing <= 0) return null; // only the Van is missing
  const running = (h.ruleState(rule).until as number) > s.at ? (h.ruleState(rule).until as number) : s.at;
  const ready = h.charge > 0 ? zoomTime(h, h.st.zoomBank) : s.zoom >= 1 ? beforeTopple(h, LAST_DASH) : NEVER;
  const at = Math.max(running, ready);
  return at < NEVER ? { kind: 'dash', at } : null;
}

/** Factor on income of one more item on this shelf. */
export function itemGain(h: House, g: number): number {
  const { s, st } = h;
  const pos = h.placeOf[g]!;
  let gain = h.shelfCounts(g) ? SHELVES[g]!.v ** st.vExp : 1;
  if (st.perItem) gain *= 1 + st.perItem / (1 + st.perItem * h.standing());
  const cats = s.posts.filter((p) => POSTURES[p.posture].usesItems && (p.pos === pos || (st.shoveUp > 0 && p.pos === pos - 1)));
  if (!cats.length) return gain;
  const before = cats.map((p) => h.effect(p));
  const highest = s.highest[g]!;
  s.items[g]!++;
  s.highest[g] = Math.max(highest, s.items[g]!);
  cats.forEach((p, i) => { gain *= h.effect(p) / before[i]!; });
  s.items[g]!--;
  s.highest[g] = highest;
  return gain;
}

/** cost = what must be saved first: the price of one item, or of a whole batch. */
interface Offer { goods: number; price: number; cost: number; gain: number }

/**
 * ECONOMY E-10: buy the smallest max(0, cost - savings)/income + cost/(income x (gain - 1)),
 * but nothing that makes the Topple later.
 */
function nextStock(h: House): Move | null {
  const { s } = h;
  const { policy } = s;
  const income = h.gross;
  if (income <= 0) return null;
  const goal = h.goalCost();
  const van = h.vanLeft();
  const eta = Math.max(van, Math.max(0, goal - s.cash) / income);
  const owed = sweepsOwed(h) > 0; // then a shelf is worth filling even when the goal is paid
  const affordable = (cost: number): HouseTime => (h.pays(cost) ? s.at : h.income > 0 ? s.at + (cost - s.cash) / h.income : NEVER);

  const offers: Offer[] = [];
  if (policy.stock && (owed || eta > policy.saveForTop)) {
    for (let g = 0; g < h.top; g++) {
      if (policy.stockGoods?.[g] === false || h.whyStock(g)) continue;
      const cost = h.price(g);
      if (cost > h.cashCap) continue;
      const gain = itemGain(h, g);
      if (gain <= 1) continue;
      const later = Math.max(0, cost - s.cash) / income + Math.max(0, goal - Math.max(0, s.cash - cost)) / (income * gain);
      if (!owed && Math.max(van, later) >= eta) continue;
      if (policy.stockBelowGain !== undefined && sweepGain(h, g) > policy.stockBelowGain) continue;
      offers.push({ goods: g, price: cost, cost, gain });
    }
  }
  const score = (o: Offer) => Math.max(0, o.cost - s.cash) / income + (o.gain > 1 ? o.cost / (income * (o.gain - 1)) : NEVER);
  const cheapest = (list: Offer[]) => list.reduce<Offer | null>((a, b) => (!a || score(b) < score(a) ? b : a), null);

  let from = -Infinity; // where a purchase has a price of its own: in batches, with pauses
  let left = -1; // and where only few are possible: actions that remain, Infinity = one at a time
  let batch = policy.stockEvery > 0;
  let tight = false;
  for (const r of h.rules) {
    const care = r.impl.buyCare?.(h, r.p, h.ruleState(r));
    if (care) { batch = true; from = Math.max(from, care.from); left = care.left ?? left; }
    const room = r.impl.room?.(h, r.p, h.ruleState(r));
    if (room && room.left < room.all / 3) tight = true;
  }

  let best = left >= 0 ? biggest(h, offers, left, goal) : tight ? cheapest(worthy(h, offers)) : cheapest(offers);
  let at = best ? Math.max(affordable(best.cost), from) : NEVER;
  if (policy.top && !h.whyStock(h.top)) {
    const cost = h.price(h.top);
    const top: Offer = { goods: h.top, price: cost, cost, gain: itemGain(h, h.top) };
    const when = affordable(top.cost);
    // the goal shelf need not wait for a pause to end
    if (!best || score(top) < score(best) || (when < at && from > s.at)) { best = top; at = when; }
  }
  if (!best) return null;
  if (policy.stockEvery > 0 && at !== s.roundAt) at = Math.max(at, s.roundAt + policy.stockEvery);
  if (!(at < NEVER)) return null; // pushing is stopped: look again at the next event
  const count = batch && best.goods !== h.top ? batchSize(best, s.cash + h.income * (at - s.at), goal) : 1;
  return { kind: 'stock', goods: best.goods, count, cost: best.cost, at };
}

/** Hand Luggage, almost full: of what can be paid soon only the best deserves the place. */
function worthy(h: House, offers: Offer[]): Offer[] {
  const soon = offers.filter((o) => o.cost <= h.s.cash + h.income * 20);
  const most = soon.reduce((x, o) => Math.max(x, o.gain), 0);
  return soon.length ? soon.filter((o) => o.gain === most) : offers;
}

/**
 * Few purchases, so each must be big. With a fixed number left: the batch that brings an equal share of what is missing
 * for the Topple, whichever shelf offers it first. One at a time: the shelf where the savings do most.
 */
function biggest(h: House, offers: Offer[], left: number, goal: number): Offer | null {
  const share = left < Infinity ? Math.max(1.2, (goal / (h.gross * 60)) ** (1 / Math.max(1, left))) : 1;
  let best: Offer | null = null;
  let bestValue = -Infinity;
  for (const o of offers) {
    const n = share > 1 ? Math.ceil(Math.log(share) / Math.log(o.gain)) : batchSize(o, h.s.cash, goal);
    let cost = o.price;
    for (let i = 1, next = o.price; i < n; i++) cost += next *= SHELVES[o.goods]!.r;
    const value = share > 1 || cost > h.s.cash ? -Math.max(0, cost - h.s.cash) : n * Math.log(o.gain);
    if (value > bestValue) { bestValue = value; best = { ...o, cost }; }
  }
  return best;
}

/** How many items at once: as many as still bring the goal closer. */
function batchSize(o: Offer, cash: number, goal: number): number {
  const { r } = SHELVES[o.goods]!;
  let n = 1;
  let spent = o.price;
  let factor = o.gain;
  let eta = (goal - cash + spent) / factor;
  for (let next = o.price * r; spent + next <= cash; next *= r) {
    spent += next;
    factor *= o.gain;
    const then = Math.max(0, goal - cash + spent) / factor;
    if (then > eta) break;
    eta = then;
    n++;
  }
  return n;
}
