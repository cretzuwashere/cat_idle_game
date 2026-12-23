// Candidate plans for a loop: what the Professor compares, what bots and the calibration try.
// Not all legal plans, only sensible shapes. Which one is best is decided by playing them (estimateLoop); here they are only
// thinned out: every mix of postures keeps its best arrangement, judged by a still picture of the middle of the loop.
import { SHELVES } from '../../content/index.ts';
import type { CatId, Placement, Plan, PostureId } from '../types.ts';
import type { House } from './house.ts';

type Seat = Omit<Placement, 'cat'>;

/** Repeated from the bottom up over the cats that do not Nap. S shove, K knead, T stare */
const MOTIFS = ['ST', 'S', 'SSTS', 'SKT', 'KT', 'K', 'SK', 'STT', 'TTS', 'TTK', 'KTT', 'SSK'];
/** Every second shelf: for cats who want to be alone. */
const APART = ['S', 'K', 'SK'];
const LETTER: Record<string, PostureId> = { S: 'shove', K: 'knead', T: 'stare' };
const SHAPES = new Map<string, Seat[][]>();

/** All shapes for this many cats and shelves. The same for every house, so they are kept. */
function shapes(cats: number, shelves: number): Seat[][] {
  const key = `${cats} ${shelves}`;
  const known = SHAPES.get(key);
  if (known) return known;
  const seen = new Set<string>();
  const out: Seat[][] = [];
  const add = (seats: Seat[]) => {
    const id = seats.map((q) => `${q.pos}${q.posture}`).sort().join();
    if (seats.length < cats || seen.has(id)) return;
    seen.add(id);
    out.push(seats);
  };
  const build = (motif: string, naps: number, first: number, step: number, napsOnTop: boolean) => {
    const awake = cats - naps;
    if (first < 0 || first + (awake - 1) * step >= shelves) return;
    const seats: Seat[] = Array.from({ length: awake }, (_, i) => ({ pos: first + i * step, posture: LETTER[motif[i % motif.length]!]! }));
    const free = Array.from({ length: shelves }, (_, i) => (napsOnTop ? shelves - 1 - i : (first + awake + i) % shelves));
    for (const pos of free) if (seats.length < cats && !seats.some((q) => q.pos === pos)) seats.push({ pos, posture: 'nap' });
    add(seats);
  };
  for (let naps = 0; naps <= Math.min(cats, 4); naps++) {
    for (const motif of MOTIFS) {
      for (const first of [0, 1, 2, shelves - cats]) for (const onTop of [true, false]) build(motif, naps, first, 1, onTop);
    }
    if (naps < cats) for (const motif of APART) for (const first of [0, 1]) build(motif, naps, first, 2, true);
  }
  SHAPES.set(key, out);
  return out;
}

/** At most `limit` legal plans for the present loop, the most promising first. */
export function candidatePlans(h: House, limit = 36): Plan[] {
  const search = searchPlans(h, limit);
  let step = search.next();
  while (!step.done) step = search.next();
  return step.value;
}

/** Shapes looked at between two pauses: about a millisecond. */
const PAUSE = 12;
/** The same search with pauses, for whoever counts beside a running page. The house must stand still until it is over. */
export function* searchPlans(h: House, limit = 36): Generator<void, Plan[]> {
  if (h.s.done) return [];
  const { fixedPlan } = h.spec;
  if (fixedPlan && h.rules.some((r) => r.name === 'fixedPlan')) return [fixedPlan];
  // where cats cost something (Wet Paint), fewer can be better
  const fewer = h.rules.some((r) => r.name === 'wetPaint');
  const scenes = [scene(h, 1000, 5), scene(h, 10, 12)];
  const best: Best = new Map();
  for (let cats = h.seats; cats > 0 && (fewer || !best.size); cats--) { // or too many cats have to rest
    const all = shapes(cats, h.shelves);
    for (let i = 0; i < all.length; i += PAUSE) {
      yield;
      judge(h, scenes, all, i, best);
    }
  }
  const mixes = [...best.values()];
  for (const list of mixes) list.sort((a, b) => b.score - a.score);
  mixes.sort((a, b) => b[0]!.score - a[0]!.score);
  // the winners of all mixes first, then everybody else by score
  return [...mixes.map((list) => list[0]!), ...mixes.flatMap((list) => list.slice(1)).sort((a, b) => b.score - a.score)]
    .slice(0, limit).map((x) => x.plan);
}

type Best = Map<string, { plan: Plan; score: number }[]>;
/** The next PAUSE shapes: cast, judged and sorted by their mix of postures. */
function judge(h: House, scenes: House[], all: Seat[][], from: number, best: Best): void {
  for (let i = from; i < all.length && i < from + PAUSE; i++) {
    const plan = cast(h, all[i]!);
    if (!plan) continue;
    const mix = plan.map((q) => q.posture).sort().join();
    const list = best.get(mix) ?? [];
    list.push({ plan, score: scenes.reduce((sum, copy) => sum + score(copy, plan), 0) });
    best.set(mix, list);
  }
}

/** Gives every seat the free cat that is best at it. null = a rule forbids this shape to everybody. */
function cast(h: House, shape: Seat[]): Plan | null {
  const free = (Object.keys(h.spec.cats) as CatId[]).filter((id) => h.s.loop >= (h.spec.gates[id] ?? 0));
  const plan: Plan = [];
  for (const seat of shape) {
    let best: Placement | null = null;
    let bestSkill = -1;
    const alone = !shape.some((q) => Math.abs(q.pos - seat.pos) === 1);
    for (const cat of free) {
      const q = { cat, ...seat };
      const value = skill(h, q, alone);
      if (value > bestSkill && !h.whyPlace(q, [...plan, q])) { best = q; bestSkill = value; }
    }
    if (!best) return null;
    free.splice(free.indexOf(best.cat), 1);
    plan.push(best);
  }
  return plan;
}

/** How good a cat is at a posture on this place, compared with a cat without any talent. */
export function skill(h: House, q: Placement, alone = false): number {
  const c = h.spec.cats[q.cat]!;
  const high = q.pos + 1 + h.st.shoveShelf;
  let own: number;
  if (q.posture === 'shove') own = c.shove * ((high + c.shoveShelf) / high) * (1 + c.items / 30);
  else if (q.posture === 'knead') own = (c.kneadStep / Math.sqrt(c.kneadEvery)) * (1 + c.kneadStart / 40 + c.kneadKeep / 4);
  else if (q.posture === 'stare') return c.stare * (1 + c.reach2 / 2);
  else return c.nap;
  return own * c.bonus * (alone ? c.alone : 1) * (q.pos >= h.shelves - 2 ? c.topTwo : 1) * (q.pos * 2 >= h.shelves ? c.upperHalf : 1);
}

/** A copy in the course of its loop: every shelf filled up to one price, a share of the goal, Kneads risen, no clocks running. */
function scene(house: House, share: number, steps: number): House {
  const h = house.fork();
  const { s, st } = h;
  const level = Math.max(h.goalCost() / share, SHELVES[0]!.p * 100);
  for (let g = 0; g < h.shelves; g++) {
    const { p, r } = SHELVES[g]!;
    if (!s.closed[g]) s.items[g] = g === h.top ? 1 : Math.max(1, Math.floor(Math.log(level / p) / Math.log(r)));
    s.highest[g] = s.items[g]!;
  }
  s.stopAt = s.dawnAt = s.earlyAt = s.at;
  s.paws = 0;
  st.kneadStart = Math.max(st.kneadStart, Math.min(steps, st.kneadCap));
  return h;
}

/** Income x charge of a still picture, in both halves of every cycle. */
function score(h: House, plan: Plan): number {
  h.s.posts = plan.map((q) => ({ ...q, step: h.st.kneadStart, stepAt: 0 }));
  const look = () => Math.log(h.product(null)) + Math.log(h.chargeRate() * h.st.zoomSec + 0.1) + pushFactor(h);
  let sum = look();
  for (const r of h.rules) {
    if (!r.impl.flip) continue;
    r.impl.flip(h, r.p, h.ruleState(r));
    sum = (sum + look()) / 2;
    r.impl.flip(h, r.p, h.ruleState(r));
  }
  return sum;
}

function pushFactor(h: House): number {
  let sum = 0;
  for (const r of h.rules) {
    const f = r.impl.push?.(h, r.p, h.ruleState(r)) ?? 1;
    if (f > 0) sum += Math.log(f);
  }
  return sum;
}
