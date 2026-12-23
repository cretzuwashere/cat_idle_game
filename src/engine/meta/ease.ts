// The Topple bonus of a loop, read from the calibrated table: E of any mix of rules, posts and shelves (ECONOMY E-5, E-5.1).
import { EASE, STAIRS, TRAITS } from '../../content/index.ts';
import type { LawId } from '../types.ts';

const nearest = (list: string[], x: number): number => list.map(Number).reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a));

/** Pairs are written in the table in this order; the cards of a house come in any. */
const ORDER = Object.keys(TRAITS);
/** Decades by which a mix without a row may lie outside its known parts. 99% of the measured pairs under a law stay within 1.9, 90% within 0.4. */
const BEYOND = 0.5;

/**
 * E of one world and these majors (in ORDER). A measured cell is taken as it is. Elsewhere it is what the smaller parts say, plus what the
 * nearest measured cell of this very row had besides them: rows that begin at five shelves say nothing wild about two.
 */
function mix(world: string, majors: readonly string[], posts: number, k: number): number {
  const rows = EASE[world]?.[majors.join('+') || 'none'];
  if (!rows) return parts(world, majors, posts, k);
  const exact = rows[posts]?.[k];
  if (exact !== undefined) return exact;
  const p = nearest(Object.keys(rows), posts);
  const q = nearest(Object.keys(rows[p]!), k);
  const there = rows[p]![q]!;
  return world === 'none' && !majors.length ? there : parts(world, majors, posts, k) + there - parts(world, majors, p, q);
}

/** The same without its own row: what the world does, plus what every major changes in it, plus what each pair of majors changes together. */
function parts(world: string, majors: readonly string[], posts: number, k: number): number {
  const at = (w: string, m: readonly string[]) => mix(w, m, posts, k);
  if (!majors.length) return at('none', []);
  const base = at(world, []);
  const laws = world.split('+');
  if (majors.length === 1) {
    if (world === 'none') return base;
    // under two laws a major does what it does under the milder one, as with STAIRS
    return base + (laws.length > 1 ? Math.min(...laws.map((w) => at(w, majors) - at(w, []))) : at('none', majors) - at('none', []));
  }
  let e = base;
  majors.forEach((a, i) => {
    e += at(world, [a]) - base;
    for (const b of majors.slice(i + 1)) {
      if (world === 'none' && majors.length === 2) return; // this is the pair itself
      const from = majors.length > 2 && EASE[world]?.[`${a}+${b}`] ? world : 'none';
      e += at(from, [a, b]) - at(from, [a]) - at(from, [b]) + at(from, []);
    }
  });
  return e;
}

/**
 * The exact row if this mix has one, else put together from its parts, at most BEYOND outside of them. Two laws share a row; every other
 * world adds what it changes alone. A capital, Dare or phase without a row of its own is no world here.
 */
export function easeOf(worlds: readonly string[], majors: readonly string[], posts: number, k: number): number {
  const sorted = [...new Set(majors)].sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
  const known = worlds.filter((w) => EASE[w]);
  // written in the order of the table; the cards may come in the other order
  const both = known.flatMap((a) => known.map((b) => `${a}+${b}`)).find((x) => EASE[x]);
  const [first = 'none', ...others] = both ? [both, ...known.filter((w) => !both.split('+').includes(w))] : known;

  let e = mix(first, sorted, posts, k);
  if (sorted.length && EASE[first]?.[sorted.join('+')]?.[posts]?.[k] === undefined) {
    const pairs = sorted.length > 2 ? sorted.flatMap((a, i) => sorted.slice(i + 1).map((b) => [a, b])) : [];
    const list = [...[[], ...sorted.map((a) => [a])].map((m) => mix(first, m, posts, k)), ...pairs.map((m) => easeOf([first], m, posts, k))]; // a pair keeps to the limit too
    if (sorted.length === 2) list.push(mix('none', sorted, posts, k)); // two majors may be far harder than each alone
    e = Math.min(Math.max(...list) + BEYOND, Math.max(Math.min(...list) - BEYOND, e));
  }
  for (const w of others) e += mix(w, [], posts, k) - mix('none', [], posts, k);
  return e;
}

/** Decades that every loop upstairs gets on top of its row, for what comes up the stairs. Two laws: the lower one. */
export function stairsOf(laws: readonly LawId[], noPack: boolean): number {
  const none = STAIRS.none!;
  if (noPack) return STAIRS.noPack!;
  return laws.length ? Math.min(...laws.map((id) => STAIRS[id] ?? none)) : none;
}
