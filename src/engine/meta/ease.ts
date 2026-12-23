// The Topple bonus of a loop, read from the calibrated table: E of any mix of rules, posts and shelves (ECONOMY E-5, E-5.1).
import { EASE, STAIRS, TRAITS } from '../../content/index.ts';
import type { LawId } from '../types.ts';

const nearest = (list: number[], x: number): number => list.reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a));

/** One row of the table. A missing cell takes the nearest one and moves it like the row without traits. */
function row(world: string, major: string, posts: number, k: number): number | null {
  const rows = EASE[world]?.[major];
  const exact = rows?.[posts]?.[k];
  if (exact !== undefined) return exact;
  if (!rows) return null;
  const p = nearest(Object.keys(rows).map(Number), posts);
  const q = nearest(Object.keys(rows[p]!).map(Number), k);
  const from = rows[p]![q]!;
  if (world === 'none' && major === 'none') return from;
  return from + (row('none', 'none', posts, k) ?? 0) - (row('none', 'none', p, q) ?? 0);
}

/** Pairs are written in the table in this order; the cards of a house come in any. */
const ORDER = Object.keys(TRAITS);

/**
 * The exact row if this mix has one. Else: what the world does, plus what every major changes in it, plus what each pair of
 * majors changes together. Measured (90% of loops within): a law with two majors 1.3 decades, three majors 1.9.
 * A capital, Dare or phase without a row of its own is no world here.
 */
export function easeOf(worlds: readonly string[], majors: readonly string[], posts: number, k: number): number {
  const sorted = [...new Set(majors)].sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
  const plain = row('none', 'none', posts, k) ?? 0;
  const known = worlds.filter((w) => EASE[w]);
  // two laws have a row of their own, written in the order of the table; the cards may come in the other order
  const both = [known.join('+'), [...known].reverse().join('+')].find((x) => EASE[x]);
  const [first = 'none', ...others] = both ? [both] : known;

  const exact = row(first, sorted.join('+') || 'none', posts, k);
  let e = exact ?? 0;
  if (exact === null) {
    const base = row(first, 'none', posts, k) ?? plain;
    const alone = (m: string) => row('none', m, posts, k) ?? plain;
    e = base;
    sorted.forEach((a, i) => {
      e += (row(first, a, posts, k) ?? base + alone(a) - plain) - base;
      for (const b of sorted.slice(i + 1)) e += (row('none', `${a}+${b}`, posts, k) ?? alone(a) + alone(b) - plain) - alone(a) - alone(b) + plain;
    });
  }
  for (const w of others) e += (row(w, 'none', posts, k) ?? plain) - plain;
  return e;
}

/** Decades that every loop upstairs gets on top of its row, for what comes up the stairs. Two laws: the lower one. */
export function stairsOf(laws: readonly LawId[], noPack: boolean): number {
  const none = STAIRS.none!;
  if (noPack) return STAIRS.noPack!;
  return laws.length ? Math.min(...laws.map((id) => STAIRS[id] ?? none)) : none;
}
