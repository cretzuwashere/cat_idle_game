// ECONOMY E-14.6 and 7 on houses with the Topple bonus of the table: with any legal plan, clever or not, every loop ends, because the Lean
// doubles the push every minute; and no loop is shorter than its Van.
import { describe, expect, it } from 'vitest';
import { fits, MAJORS, type Case } from '../../sim/cases.ts';
import { weigh } from '../../sim/houses.ts';
import { median } from '../../sim/pool.ts';
import { hash, House, LOOKAHEAD, rng, type CatId, type Plan, type Policy, type PostureId } from '../../src/engine/index.ts';
import { LAWS } from '../../src/content/index.ts';

const POSTURES: PostureId[] = ['shove', 'knead', 'stare', 'nap'];
/** The weak players of E-10 and an ordinary one. */
const HANDS: Record<string, Partial<Policy>> = {
  ordinary: {}, 'never sweeps': { sweep: false, packGain: Infinity }, 'buys the goal only': { stock: false }, 'buys every 15 s': { stockEvery: 15 },
};
type Random = ReturnType<typeof rng>;

function anyCase(r: Random): Case {
  for (;;) {
    const posts = 3 + r.int(4);
    const k = 5 + r.int(posts < 5 ? 4 : 6);
    const majors = r.sample(MAJORS, 1 + r.int(2));
    const world = r.int(3) ? 'none' : Object.keys(LAWS)[r.int(4)]!;
    if (fits([...majors, ...(world === 'none' ? [] : [world])])) return { world, majors, posts, shelves: [k - 1, k], drafts: true, floors: 1, seed: r.int(1e6) };
  }
}
/** Cats anywhere the rules allow, all in one posture now and then. */
function anyPlan(h: House, r: Random): Plan {
  const one = r.int(4) ? null : POSTURES[r.int(4)]!;
  const plan: Plan = [];
  for (const cat of r.sample(Object.keys(h.spec.cats) as CatId[], h.loopSpec.posts)) {
    for (let i = 0; i < 40; i++) {
      const next = [...plan, { cat, pos: r.int(h.shelves), posture: one ?? POSTURES[r.int(4)]! }];
      if (!h.whyPlan(next)) { plan.push(next.at(-1)!); break; }
    }
  }
  return plan;
}

/** Plays one house with plans, Habits and hands drawn at random; says what breaks a limit. */
function wild(i: number): { problems: string[]; longest: number } {
  const r = rng(hash('loops', i));
  const c = anyCase(r);
  const h = House.start(weigh(c, r.int(3) - 1));
  const [name, hand] = Object.entries(HANDS)[r.int(4)]!;
  h.s.policy = { ...LOOKAHEAD, ...hand };
  const problems: string[] = [];
  let longest = 0;
  while (!h.s.done) {
    const { loop, loopAt } = h.s;
    while (h.s.drafts.length) h.pickHabit(r.int(h.s.drafts[0]!.cards.length));
    h.setPlan(anyPlan(h, r));
    h.refresh();
    const where = `case ${i} ${c.world} ${c.majors.join('+')} ${c.posts} posts loop ${loop + 1}, ${name}`;
    const { vanSec } = h.st;
    let stopped = 0;
    while (h.s.loop === loop && !h.s.done && h.s.at < loopAt + 100_000) {
      const { at } = h.s;
      const still = h.income === 0;
      h.step();
      stopped = still ? stopped + h.s.at - at : 0;
      if (stopped > 60) { problems.push(`${where}: no income for ${stopped.toFixed(0)} s`); break; }
    }
    if (h.s.loop === loop && !h.s.done) { problems.push(`${where}: does not end`); break; }
    const done = h.s.log.at(-1)!;
    // who never buys below the goal waits for the Lean alone: it ends, but nobody promises when
    if (hand.stock !== false) longest = Math.max(longest, done.sec);
    if (done.sec - done.firstTop < vanSec - 0.001) problems.push(`${where}: ${(done.sec - done.firstTop).toFixed(1)} s after the first top item, Van ${vanSec}`);
  }
  return { problems, longest };
}

describe('any legal plan', () => {
  const played = Array.from({ length: 60 }, (_, i) => wild(i));
  it('ends every loop, never stops the income for more than a minute, and never beats the Van', () => {
    expect(played.flatMap((x) => x.problems)).toEqual([]);
  });
  it('makes no loop hopeless: worst loop of a house under 3 h of house time, in most houses under half an hour', () => {
    expect(Math.max(...played.map((x) => x.longest))).toBeLessThan(3 * 3600);
    expect(median(played.map((x) => x.longest))).toBeLessThan(1800);
  });
});
