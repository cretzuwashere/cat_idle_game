// Every row of the Topple bonus table (ECONOMY E-5.1): which houses stand behind it and how they are played.
import { CALLS, CAPITALS, CATS, CUSTOMS, DARES, LAWS } from '../src/content/index.ts';
import type { CatId, TraitId } from '../src/engine/index.ts';
import { fits, MAJORS, type Case } from './cases.ts';

export interface Row {
  group: string;
  /** keys in EASE; two majors: 'tr_a+tr_b' */
  world: string;
  major: string;
  posts: number;
  /** played as one floor each; what a loop needs is averaged over them */
  cases: Case[];
  /** seconds for a loop, when the usual 300 s would make the house a gamble */
  target?: number;
}

const majorsOf = (key: string): TraitId[] => (key === 'none' ? [] : key.split('+') as TraitId[]);

/** One row, played from several first shelves, because real houses start with 2 to 6. */
function row(group: string, world: string, major: string, posts: number, to: number, starts: number[], over: Partial<Case> = {}): Row {
  return { group, world, major, posts, cases: starts.map((from) => ({ world, majors: majorsOf(major), posts, shelves: [from, to], ...over })) };
}
const withMajors = (world: string): string[] => ['none', ...MAJORS.filter((m) => fits([world, m]))];

export const PAIRS: string[] = MAJORS.flatMap((a, i) => MAJORS.slice(i + 1).filter((b) => fits([a, b])).map((b) => `${a}+${b}`));

export function allRows(): Row[] {
  const out: Row[] = [];
  // C-1 to C-3. One and two posts: One Cat, One Cat Job, side crews under Union Rules
  for (const posts of [3, 4, 5, 6]) for (const major of ['none', ...MAJORS]) out.push(row('base', 'none', major, posts, 12, [2, 5, 6]));
  for (const posts of [1, 2]) out.push(row('base', 'none', 'none', posts, 8, [2, 4]));
  // C-4: front houses to 12 shelves, lamps to 8
  for (const law of Object.keys(LAWS)) {
    for (const major of withMajors(law)) out.push(row('laws', law, major, 6, 12, [5, 6]), row('laws', law, major, 3, 8, [5]));
  }
  // C-5: stops to 9 shelves, Commissions to 8
  for (const custom of Object.keys(CUSTOMS) as (keyof typeof CUSTOMS)[]) {
    if (!CUSTOMS[custom]!.rules && !CUSTOMS[custom]!.shelves) continue; // Old Quarter: only two majors
    for (const major of withMajors(custom)) out.push(row('customs', custom, major, 6, 9, [5, 6]), row('customs', custom, major, 3, 8, [5]));
    // C-6
    const capital = CUSTOMS[custom]!.capital as keyof typeof CAPITALS;
    const def = CAPITALS[capital]!;
    for (const major of withMajors(custom)) out.push(row('capitals', capital, major, 6, def.loops ?? def.shelves, [5, 6]));
  }
  // C-10. The others have no rule of their own: One Cat and Vertigo use the rows without a trait, Double Trouble and Old Law their majors
  for (const [id, def] of Object.entries(DARES)) {
    if (def.rules) out.push(row('dares', id, 'none', def.setup.posts ?? 4, def.setup.end, [def.setup.start]));
  }
  // C-16: a single loop with a full bank
  for (const [id, def] of Object.entries(CALLS)) {
    if (id === 'qc_mirror') continue; // a random good plan: the row without a trait
    const major = def.ease ?? (def.major && def.major !== 'random' ? def.major : 'none');
    const { timeLimit } = def.rules ?? {};
    out.push({
      group: 'calls', world: id, major, posts: def.posts ?? 4, cases: [{ world: id, majors: [], posts: def.posts ?? 4, shelves: [def.shelves, def.shelves] }],
      ...(timeLimit ? { target: 0.6 * timeLimit.sec } : {}),
    });
  }
  return out;
}
/** C-8: Corner Houses, Old Quarter, lamps, exams. The rule for two majors was off by more than a decade in 67 of 112 rows, so pairs have their own. */
export const pairRows = (): Row[] => PAIRS.flatMap((pair) => [row('pairs', 'none', pair, 3, 8, [5]), row('pairs', 'none', pair, 5, 10, [5]), row('pairs', 'none', pair, 6, 11, [5])]);

/** Lamps and exams with two cards. Predicted from the other rows they were off by more than 1.3 decades in a tenth of the loops. */
export const lawPairRows = (): Row[] => Object.keys(LAWS).flatMap((law) => PAIRS.filter((pair) => fits([law, ...pair.split('+')]))
  .flatMap((pair) => [row('lawpairs', law, pair, 6, 12, [5]), row('lawpairs', law, pair, 3, 8, [5])]));

/** C-7. Under Union Rules half of the team rests, so a row for 5 posts is played with 4 cats of 8. The other bylaws have no rule for the loop. */
export function bylawRows(): Row[] {
  const eight = Object.keys(CATS).slice(0, 8) as CatId[];
  return ['none', ...MAJORS].flatMap((major) => [
    row('bylaws', 'by_union', major, 5, 10, [5, 6], { posts: 4, cats: eight }), row('bylaws', 'by_union', major, 3, 8, [5], { posts: 2, cats: eight.slice(0, 4) }),
    row('bylaws', 'by_guest', major, 6, 10, [5, 6]), row('bylaws', 'by_guest', major, 4, 8, [5]),
  ]);
}
/** C-9: Law Cards. */
export const twoLaws = (): Row[] => {
  const laws = Object.keys(LAWS);
  return laws.flatMap((a, i) => laws.slice(i + 1).filter((b) => fits([a, b])).map((b) => row('twolaws', `${a}+${b}`, 'none', 6, 12, [5, 6])));
};

/** C-11: contracts whose own rules or laws come together. Phases without them use the rows of their majors. */
export function phaseRows(): Row[] {
  const out: Row[] = [];
  const add = (id: string, major: string, posts: number, to: number, rope: boolean) =>
    out.push(row('phases', id, major, rope ? 3 : posts, rope ? 8 : to, [5], major === 'none' ? {} : { majors: majorsOf(major) }));
  for (const rope of [false, true]) {
    add('ph_3', 'none', 6, 10, rope);
    add('ph_5', 'none', 6, 10, rope);
    if (!rope) for (const card of withMajors('ph_6')) add('ph_6', card, 4, 11, rope); // no Lean
    if (!rope) add('ph_7', 'tr_studio', 6, 12, rope);
  }
  return out;
}
