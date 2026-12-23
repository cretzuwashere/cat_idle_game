// How a house of any mix gets its Topple bonus from the table (ECONOMY E-5). Proposed for src/engine/meta/spec.ts in place of the
// 0.7 rule: `row` is the function of that name there. Lives here until it is taken over, so that the audits can use it.
import { EASE } from '../src/content/index.ts';
import { MAJORS } from './cases.ts';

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

/**
 * The exact row if this mix has one. Else: what the world does, plus what every major changes in it, plus what each pair of
 * majors changes together. Measured (90% of loops within): a law with two majors 1.3 decades, three majors 1.9.
 */
export function easeOf(worlds: readonly string[], majors: readonly string[], posts: number, k: number): number {
  const sorted = [...new Set(majors)].sort((a, b) => MAJORS.indexOf(a as never) - MAJORS.indexOf(b as never));
  const plain = row('none', 'none', posts, k) ?? 0;
  const known = worlds.filter((w) => EASE[w]);
  const both = known.length > 1 ? known.join('+') : '';
  const [first = 'none', ...others] = EASE[both] ? [both] : known;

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
