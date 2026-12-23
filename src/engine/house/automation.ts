// The one decision maker. Auto-Stock, the human while you are away, the Professor, the bots and the calibration all
// play through a Policy. nextMove is a pure function of the house state: it says what to do next and exactly when.
import { SHELVES } from '../../content/index.ts';
import { NEVER } from '../sheet.ts';
import type { HouseTime } from '../types.ts';
import type { House } from './house.ts';
import { POSTURES } from './postures.ts';

export type Move =
  | { kind: 'sweep'; goods: number; cost: number; at: HouseTime }
  | { kind: 'stock'; goods: number; cost: number; at: HouseTime }
  | { kind: 'topple'; at: HouseTime };

/** GDD 3.4 step 6: Sweep, then Stock, then the top shelf, then Topple. */
export function nextMove(h: House): Move | null {
  const { policy, at, loop } = h.s;
  const sweep = policy.sweep ? nextSweep(h) : null;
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

/** What a Sweep is worth to the automation: rubble gained, divided by the Knead it interrupts. */
export function sweepGain(h: House, g: number): number {
  const gain = h.rubbleAfter(g) / h.s.rubble[g]!;
  const cat = h.catOnGoods(g);
  if (cat?.posture !== 'knead' || h.st.phantom || h.st.kneadKeep >= 1) return gain;
  return gain / Math.max(1, h.effect(cat));
}

function nextSweep(h: House): Move | null {
  const { s, st } = h;
  const { policy } = s;
  if (policy.onlyFree && !h.sweepIsFree()) return null;
  if (policy.packGain !== undefined && h.packing) {
    const pack = nextPack(h, policy.packGain);
    if (pack) return pack;
  }
  let best = -1;
  let bestGain = policy.sweepGain;
  for (let g = 0; g < h.top; g++) {
    if (policy.sweepGoods?.[g] === false || h.whySweep(g)) continue;
    const gain = sweepGain(h, g);
    if (gain > bestGain) { bestGain = gain; best = g; }
  }
  if (best < 0) return null;
  const cost = h.sweepCost(best);
  const want = cost === 0 ? 0 : policy.onlyWhenFull ? st.zoomBank : cost + policy.keepZoom;
  let at = s.at;
  if (s.zoom < want) {
    if (want > st.zoomBank || h.charge <= 0) return null;
    at += (want - s.zoom) / h.charge;
  }
  if (policy.withinTopple !== undefined) at = Math.max(at, s.at + goalEta(h) - policy.withinTopple);
  return at < NEVER ? { kind: 'sweep', goods: best, cost: Math.max(cost, want), at } : null;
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
  if (cost > h.st.zoomBank) return null;
  const wait = Math.max(0, cost - s.zoom) / h.charge || 0;
  const paid = Math.max(0, h.goalCost() - s.cash) / h.income || 0;
  const at = s.at + Math.max(wait, paid);
  return at < NEVER ? { kind: 'sweep', goods: best, cost, at } : null;
}

/** Factor on income of one more item on this shelf. */
export function itemGain(h: House, g: number): number {
  const { s, st } = h;
  const pos = h.placeOf[g]!;
  let gain = h.shelfCounts(g) ? SHELVES[g]!.v ** st.vExp : 1;
  const touched = s.posts.filter((p) => POSTURES[p.posture].usesItems && (p.pos === pos || (st.shoveUp > 0 && p.pos === pos - 1)));
  const before = touched.map((p) => h.effect(p));
  s.items[g]!++;
  touched.forEach((p, i) => { gain *= h.effect(p) / before[i]!; });
  s.items[g]!--;
  return gain;
}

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
  let best = -1;
  let bestScore = Infinity;
  let bestCost = 0;
  const consider = (g: number, isTop: boolean) => {
    if (h.whyStock(g)) return;
    const cost = h.price(g);
    if (cost > h.cashCap) return;
    const gain = itemGain(h, g);
    const wait = Math.max(0, cost - s.cash) / income;
    if (!isTop) {
      const later = wait + Math.max(0, goal - Math.max(0, s.cash - cost)) / (income * gain);
      if (gain <= 1 || Math.max(van, later) >= eta) return;
      if (policy.stockBelowGain !== undefined && sweepGain(h, g) > policy.stockBelowGain) return;
    }
    const score = wait + (gain > 1 ? cost / (income * (gain - 1)) : NEVER);
    if (score < bestScore) { bestScore = score; best = g; bestCost = cost; }
  };
  if (policy.stock && eta > policy.saveForTop) for (let g = 0; g < h.top; g++) if (policy.stockGoods?.[g] !== false) consider(g, false);
  if (policy.top) consider(h.top, true);
  if (best < 0) return null;
  let at = s.at;
  if (s.cash < bestCost) {
    if (h.income <= 0) return null; // pushing is stopped: look again at the next event
    at += (bestCost - s.cash) / h.income;
  }
  if (policy.stockEvery > 0 && at !== s.roundAt) at = Math.max(at, s.roundAt + policy.stockEvery);
  return at < NEVER ? { kind: 'stock', goods: best, cost: bestCost, at } : null;
}
