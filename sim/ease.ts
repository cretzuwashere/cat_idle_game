// Calibration of rows of the Topple bonus table (ECONOMY E-5): the push with which the reference player needs `target`
// house seconds per loop. A row is played as one floor from bottom to top, so every loop starts with the boxes and the
// Zoomies that the loop before really left. That is why the row needs no separate allowance for Packing.
import { BALANCE } from '../src/content/index.ts';
import { estimateLoop, House, type LoopRecord } from '../src/engine/index.ts';
import { houseOf, type Case } from './cases.ts';
import { bestChoice, FULL, label, playOut, ruleName, withLoop, type Choice, type Effort } from './reference.ts';

export interface Cell {
  k: number;
  /** decades, after the step rule E(k+1) >= E(k) - 0.23 */
  e: number;
  /** what this loop alone would need */
  raw: number;
  sec: number;
  plan: string;
  rule: string;
  firstTop: number;
  sweeps: number;
  packed: number;
}

export interface RowJob {
  c: Case;
  target?: number;
  effort?: Effort;
  /** start values by k; missing = the cell before */
  guess?: Record<number, number>;
}

/** Shortest time among these choices with this Topple bonus. */
function fastest(h: House, k: number, x: number, pool: readonly Choice[], limit: number): number {
  const copy = withLoop(h, { boost: BALANCE.tau ** (k - 2) * 10 ** x });
  let best = limit;
  for (const c of pool) {
    const e = estimateLoop(copy, c.plan, copy.s.at, c.policy, best);
    if (e.finished) best = Math.min(best, e.sec);
  }
  return best;
}

/** Around the solution: time is a noisy staircase in x (cycles, whole purchases), so a straight line through many steps decides. */
const GRID = [-0.6, -0.45, -0.3, -0.15, 0, 0.15, 0.3, 0.45, 0.6];

/** E for the loop that begins in h, and how it is played. */
export function solveLoop(h: House, k: number, target: number, start: number, effort: Effort, known: Choice[]): { x: number; choice: Choice } {
  let x = start;
  let pool = known;
  let choice: Choice | null = null;
  for (let round = 0; round < 4; round++) {
    choice = bestChoice(withLoop(h, { boost: BALANCE.tau ** (k - 2) * 10 ** x }), effort, pool);
    if (choice.sec === Infinity) { x += 3; round--; if (x > 400) throw new Error(`no push is enough for ${k} shelves`); continue; }
    pool = [choice, ...pool.filter((c) => c !== choice)].slice(0, 4);
    if (Math.abs(choice.sec / target - 1) < 0.03) break;
    let step = Math.max(0.15, Math.min(2, Math.abs(Math.log10(choice.sec / target)) * 3));
    let lo: number; // too slow
    let hi: number; // fast enough
    if (choice.sec > target) {
      lo = x;
      hi = x + step;
      while (fastest(h, k, hi, pool, effort.limit) > target && hi < 400) { lo = hi; hi += step *= 2; }
    } else {
      hi = x;
      lo = x - step;
      while (fastest(h, k, lo, pool, effort.limit) <= target && lo > -40) { hi = lo; lo -= step *= 2; }
    }
    while (hi - lo > 0.05) {
      const mid = (lo + hi) / 2;
      if (fastest(h, k, mid, pool, effort.limit) <= target) hi = mid;
      else lo = mid;
    }
    x = (lo + hi) / 2;
  }
  const points = GRID.map((d) => [d, Math.log(fastest(h, k, x + d, pool, effort.limit) / target)] as const);
  const n = points.length;
  const [mx, my] = [points.reduce((a, p) => a + p[0], 0) / n, points.reduce((a, p) => a + p[1], 0) / n];
  const slope = points.reduce((a, p) => a + (p[0] - mx) * (p[1] - my), 0) / points.reduce((a, p) => a + (p[0] - mx) ** 2, 0);
  if (slope < -0.1) x += Math.max(-0.6, Math.min(0.6, mx - my / slope));
  return { x, choice: choice! };
}

export function calibrateRow({ c, target = BALANCE.loopSec, effort = FULL, guess = {} }: RowJob): Cell[] {
  const [from, to] = c.shelves;
  // one more loop: the last calibrated one still packs
  let h = House.start(houseOf({ ...c, shelves: [from, to + 1] }, () => 0));
  const out: Cell[] = [];
  let known: Choice[] = [];
  let least = -Infinity;
  for (let k = from; k <= to; k++) {
    const { x: raw, choice: found } = solveLoop(h, k, target, guess[k] ?? (out.length ? out.at(-1)!.e : 0), effort, known);
    const e = Math.max(raw, least);
    h = withLoop(h, { boost: BALANCE.tau ** (k - 2) * 10 ** e });
    const choice = bestChoice(h, { ...effort, climb: 1 }, [found]);
    known = [choice];
    least = e - BALANCE.minStepDown;
    const rec: LoopRecord | null = playOut(h, choice);
    if (!rec) throw new Error(`loop ${k} of ${JSON.stringify(c)} does not end`);
    out.push({
      k, e, raw, sec: rec.sec, plan: label(choice.plan), rule: ruleName(choice.policy), firstTop: rec.firstTop, sweeps: rec.sweeps,
      packed: h.s.rubble.filter((r) => r > 1).length,
    });
  }
  return out;
}

/** One row out of several plays of it: the mean of what each needed, then the step rule. Two decimals. */
export function combine(rows: Cell[][]): Record<number, number> {
  const all = new Map<number, number[]>();
  for (const row of rows) for (const cell of row) all.set(cell.k, [...(all.get(cell.k) ?? []), cell.raw]);
  const out: Record<number, number> = {};
  let least = -Infinity;
  for (const k of [...all.keys()].sort((a, b) => a - b)) {
    const list = all.get(k)!;
    const e = Math.max(least, list.reduce((a, b) => a + b, 0) / list.length);
    out[k] = Math.round(e * 100) / 100;
    least = e - BALANCE.minStepDown;
  }
  return out;
}
