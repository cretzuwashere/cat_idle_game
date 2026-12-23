// Candidate plans for a loop: what the Professor compares, what bots and the calibration try.
// Not all legal plans, only sensible shapes. Which one is best is decided by playing them (estimateLoop).
import type { CatId, Plan, PostureId } from '../types.ts';
import type { House } from './house.ts';

/** From the top down. A longer house takes the first letters, a shorter one fewer. S shove, K knead, T stare, N nap */
const SHAPES = [
  'STSSSSSS', 'SSTSSSSS', 'STSTSSSS', 'STSNSSSS', 'STSKSSNS', 'SKTSNSKS',
  'KTKKKKKK', 'KTKNKKKK', 'KTSTKNKK', 'TKTKNKTK', 'STNSTNST', 'NSTSNSNS',
];
const LETTER: Record<string, PostureId> = { S: 'shove', K: 'knead', T: 'stare', N: 'nap' };

/** At most 36 legal plans for the present loop, best shapes first. */
export function candidatePlans(h: House): Plan[] {
  const posts = Math.min(h.loopSpec.posts, h.shelves, Object.keys(h.spec.cats).length);
  const seen = new Set<string>();
  const out: Plan[] = [];
  for (const shape of SHAPES) {
    const postures = [...shape.slice(0, posts)].map((c) => LETTER[c]!).map((m) => (h.s.loop < (h.spec.gates[m] ?? 0) ? 'shove' : m));
    for (const highest of new Set([h.shelves - 1, h.shelves - 2, posts - 1])) {
      if (highest - posts + 1 < 0) continue;
      const plan = cast(h, postures.map((posture, i) => ({ posture, pos: highest - i })));
      const key = JSON.stringify(plan);
      if (seen.has(key) || plan.some((q) => h.whyPlace(q))) continue;
      seen.add(key);
      out.push(plan);
    }
  }
  return out;
}

/** Gives every seat the free cat that is best at its posture. */
function cast(h: House, seats: { posture: PostureId; pos: number }[]): Plan {
  const free = (Object.keys(h.spec.cats) as CatId[]).filter((id) => h.s.loop >= (h.spec.gates[id] ?? 0));
  const skill = (id: CatId, m: PostureId) => {
    const c = h.spec.cats[id]!;
    return c.bonus * (m === 'shove' ? c.shove : m === 'stare' ? c.stare : m === 'nap' ? c.nap : c.kneadStep / c.kneadEvery);
  };
  const plan: Plan = [];
  for (const seat of seats) {
    if (!free.length) break;
    const best = free.reduce((a, b) => (skill(b, seat.posture) > skill(a, seat.posture) ? b : a));
    free.splice(free.indexOf(best), 1);
    plan.push({ cat: best, ...seat });
  }
  return plan;
}
