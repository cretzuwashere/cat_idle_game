// What would the front loops of saved games take with other numbers? Every loop keeps the push it needed (fit.ts), gets what the other
// numbers would give it, and moves along the measured answer of time to push (curve.ts). It knows nothing of other choices.
import { BALANCE, RUNS } from '../src/content/index.ts';
import { STAIRS } from '../src/content/calibration.gen.ts';
import { LEAN_420, secOn } from './curve.ts';
import { colsOf, solve, type Line } from './fit.ts';
import { eases, ERAS, KIND, NUMBERS, useTable, weights, type Era, type Front, type Table } from './given.ts';
import { quantile } from './pool.ts';

export interface Plan { table: Table; stairs: Record<string, number>; floor: readonly (readonly (readonly number[])[])[]; mixed: readonly number[]; slope: number; kit: Record<Era, readonly number[]> }
export const FILES: Omit<Plan, 'table'> = {
  stairs: STAIRS, floor: NUMBERS.floor, mixed: NUMBERS.mixed, slope: NUMBERS.slope,
  kit: Object.fromEntries(ERAS.map((era) => [era, RUNS[KIND[era]]!.map((r) => Math.log10(r.allow))])) as Record<Era, number[]>,
};
/** What every loop needed, in decades; loops that only waited for the Van get what the fit says, if that is less. */
export function needs(lines: Line[]): number[] {
  const cols = colsOf(lines), best = solve(lines, cols), at = new Map(cols.map((c, i) => [c, i]));
  return lines.map((l) => { const more = l.atLeast ? Math.max(0, [...l.x].reduce((s, [c, v]) => s + v * best[at.get(c)!]!, 0) - l.y) : 0; return l.given - l.spare - more; });
}
export interface Played { l: Line; sec: number; spare: number }
export function play(lines: Line[], need: number[], p: Plan): Played[] {
  useTable(p.table);
  let last = -1;
  let given: number[] = [];
  return lines.map((l, i) => {
    if (l.house !== last) {
      last = l.house;
      const w = weights(l.h, p, p.kit[l.h.era][l.h.run - 1]!);
      given = eases(l.h).map((e, j) => e + w[j]! + l.h.m);
    }
    const spare = given[l.i]! - need[i]!;
    return { l, spare, sec: secOn(LEAN_420, spare) };
  });
}
const q = (l: number[], x: number): number => (l.length ? quantile(l, x) : NaN);
const sum = (l: number[]) => l.reduce((a, b) => a + b, 0);
/** Another Pace, and more or fewer houses of a kind, than the games had. */
export interface Other { pace: (h: Front) => number; houses: (h: Front) => number }
const SAME: Other = { pace: (h) => h.pace, houses: () => 1 };
/** Hours, evenness and slow loops of the road up to New Moon. */
export function report(label: string, played: Played[], quiet = false, other: Other = SAME): Record<string, number> {
  const out: Record<string, number> = {};
  for (const bot of [...new Set(played.map((x) => x.l.h.bot))]) {
    const own = played.filter((x) => x.l.h.bot === bot);
    const games = new Set(own.map((x) => x.l.h.seed)).size;
    const cells: string[] = [];
    let total = 0;
    for (const era of ERAS) {
      const mine = own.filter((x) => x.l.h.era === era);
      const houses = new Map<number, number[]>();
      for (const x of mine) (houses.get(x.l.house) ?? houses.set(x.l.house, []).get(x.l.house)!).push(x.sec);
      const hours = sum(mine.map((x) => x.sec * other.pace(x.l.h) * other.houses(x.l.h))) / 3600 / games;
      total += hours; out[`${bot} ${era}`] = hours;
      const even = [...houses.values()].filter((t) => Math.max(...t) <= 3 * q(t, 0.5) || Math.max(...t) <= 600).length / houses.size;
      out[`${bot} ${era} even`] = even;
      cells.push(`${era} ${hours.toFixed(1)}h even ${(100 * even).toFixed(1)} med ${(q(mine.map((x) => x.sec), 0.5) / 60).toFixed(1)} mean ${(sum(mine.map((x) => x.sec)) / mine.length / 60).toFixed(2)} fast ${Math.round((100 * mine.filter((x) => x.sec < 75).length) / mine.length)}% over25 ${(sum(mine.filter((x) => x.sec * other.pace(x.l.h) > 1500).map((x) => other.houses(x.l.h))) / games).toFixed(1)}`);
    }
    out[bot] = total;
    if (!quiet) console.log(`${label.padEnd(10)} ${bot.padEnd(9)} ${cells.join(' | ')} | road ${total.toFixed(0)}`);
  }
  return out;
}
/** What is still systematic: median decades to spare by era, kind of house, floor and shelves. */
export function byShelf(played: Played[]): void {
  const cell = new Map<string, number[]>();
  for (const x of played) { const { h, i } = x.l; const o = h.loops[i]!; const key = `${h.era.padEnd(8)}${h.kind.padEnd(11)}${o.floor}|${o.shelves}`; (cell.get(key) ?? cell.set(key, []).get(key)!).push(x.spare); }
  const ks = [3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
  console.log(' '.repeat(20), ks.map((k) => `${k}`.padStart(6)).join(' '));
  for (const h of [...new Set([...cell.keys()].map((k) => k.split('|')[0]!))].sort()) console.log(h, ks.map((k) => { const l = cell.get(`${h}|${k}`); return (l && l.length >= 15 ? q(l, 0.5).toFixed(1) : '-').padStart(6); }).join(' '));
}
/** Kits moved by one step in every run of an era until the games of `bot` need the target hours. */
export function solveKits(lines: Line[], need: number[], p: Plan, target: Partial<Record<Era, number>>, bot: string, other: Other = SAME): Plan {
  const kit = { ...p.kit };
  for (const era of ERAS) {
    if (!target[era]) continue;
    const pick = lines.map((l, i) => [l, need[i]!] as const).filter(([l]) => l.h.era === era && l.h.bot === bot);
    let [lo, hi] = [-4, 6];
    const from = p.kit[era];
    for (let i = 0; i < 14; i++) {
      const m = (lo + hi) / 2;
      kit[era] = from.map((x) => Math.max(0, x + m));
      if (report('', play(pick.map((x) => x[0]), pick.map((x) => x[1]), { ...p, kit }), true, other)[`${bot} ${era}`]! < target[era]!) lo = m; else hi = m;
    }
    kit[era] = from.map((x) => Math.round(Math.max(0, x + (lo + hi) / 2) * 10) / 10);
  }
  return { ...p, kit };
}
void BALANCE;
