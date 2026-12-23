// Whose place is it? The plan belongs to the player (D-030): Musical Shelves moves the cats during a loop, never the plan. And whoever goes to
// another team, or to the window, goes alone: nobody else gets up in the middle of a loop, and no cat works in two places.
import { describe, expect, it } from 'vitest';
import { type CatId, finishHouseNow, type Game, type GameState, House, type HouseholdId, metaViews, type Placement, rng, type TraitId } from '../../src/engine/index.ts';
import { source } from '../helpers.ts';
import { at as reach, build, offers, OK } from './common.ts';
import { play, shortHouses, WHOLE_GAME } from './player.ts';

const [P, F, D, B] = ['cat_pudding', 'cat_professor', 'cat_dumpling', 'cat_biscuit'] as CatId[] as [CatId, CatId, CatId, CatId];
type Seats = Record<string, number>;
const seats = (plan: readonly Placement[]): Seats => Object.fromEntries(plan.map((p) => [p.cat.slice(4), p.pos]));
const front = (g: Game): House => g.houses[0]!;
const sat = (g: Game): Seats => seats(front(g).s.posts);
const PLAN: Placement[] = [P, F, D].map((cat, pos) => ({ cat, pos, posture: 'shove' }));

/** A lot of this kind for the household in front, four loops long, with three cats on the lowest shelves. */
function lot(major: TraitId | null, { posts = 3, plan = PLAN, bylaw = null as GameState['run']['bylaw'] } = {}): Game {
  const g = reach('eclipse');
  g.s.run.bylaw = bylaw;
  const [card] = offers(g);
  Object.assign(card!, { majors: major ? [major] : [], minors: [] });
  g.dispatch({ type: 'crew', hh: 1, cats: [] });
  g.dispatch({ type: 'crew', hh: 2, cats: [] });
  expect(build(g, { kind: 'lot', offer: card! })).toEqual(OK);
  expect(front(g).spec.majors).toEqual(major ? [major] : []);
  const { loops } = front(g).s.spec;
  loops.splice(0, loops.length, ...[5, 6, 7, 8].map((shelves) => ({ ...loops[0]!, shelves, posts, floor: 0 })));
  front(g).arrange();
  front(g).setPolicy({ ...front(g).s.policy, topple: false, sweep: false });
  expect(g.dispatch({ type: 'plan', hh: 0, plan })).toEqual(OK);
  return g;
}
/** Until the clock of the house shows this many seconds of the loop. */
function until(g: Game, sec: number): void {
  for (let i = 0; i < 1000 && front(g).s.at < sec; i++) g.advance(1);
  expect(front(g).s.at).toBeGreaterThanOrEqual(sec);
}
function topple(g: Game): void {
  const h = front(g);
  h.s.cash = 1e200;
  h.s.items[h.top] = h.loopSpec.need;
  h.refresh();
  const { loop } = h.s;
  expect(g.dispatch({ type: 'topple', hh: 0 })).toEqual(OK);
  expect(h.s.loop).toBe(loop + 1);
}
/** Every cat at most once in a house and in one household only, nobody on a shelf that is taken, and nobody with work at the window. */
function once(g: Game): void {
  const double = <T>(list: readonly T[]): T[] => list.filter((x, i) => list.indexOf(x) !== i);
  const ownCats = (h: House | null): boolean => h?.spec.kind === 'first' || h?.spec.kind === 'free'; // not the cats of your street
  const teams = g.s.households.map((h) => [...new Set([...h.crew, ...(ownCats(g.houses[h.id] ?? null) ? [] : h.house?.posts ?? []).map((p) => (typeof p === 'string' ? p : p.cat))])]);
  const work = g.s.households.flatMap((h) => [...h.crew, ...h.plan.map((p) => p.cat)]);
  expect({ twoTeams: double(teams.flat()), workAndWindow: g.s.sill.filter((id) => work.includes(id)) }).toEqual({ twoTeams: [], workAndWindow: [] });
  for (const { plan, house, parked } of g.s.households) for (const list of [plan, house?.plan, house?.posts, parked?.house.posts]) {
    expect({ cats: double((list ?? []).map((p) => p.cat)), places: double((list ?? []).map((p) => p.pos)) }).toEqual({ cats: [], places: [] });
  }
}
const MOVED = { pudding: 1, professor: 2, dumpling: 3 };

describe('by hand, after the music', () => {
  it('a cat on the shelf another one has in the plan: nobody loses her place in the next loop', () => {
    const g = lot('tr_restless');
    until(g, 50);
    expect(sat(g)).toEqual(MOVED);
    expect(g.dispatch({ type: 'place', hh: 0, cat: D, pos: 0, posture: 'shove' })).toEqual(OK); // Pudding's in the plan
    expect(sat(g)).toEqual({ ...MOVED, dumpling: 0 });
    once(g);
    topple(g);
    expect(sat(g)).toEqual({ pudding: 1, professor: 2, dumpling: 0 });
    expect(seats(g.s.households[0]!.plan)).toEqual(sat(g));
  });

  it('a cat on a shelf nobody has in the plan: the others keep theirs', () => {
    const g = lot('tr_restless');
    until(g, 50);
    expect(g.dispatch({ type: 'place', hh: 0, cat: D, pos: 4, posture: 'shove' })).toEqual(OK);
    topple(g);
    expect(sat(g)).toEqual({ pudding: 0, professor: 1, dumpling: 4 });
  });

  it('sending one to rest moves nobody, and the others keep their plan', () => {
    const g = lot('tr_restless');
    until(g, 50);
    expect(g.dispatch({ type: 'unplace', hh: 0, cat: F })).toEqual(OK);
    expect(sat(g)).toEqual({ pudding: 1, dumpling: 3 });
    once(g);
    topple(g);
    expect(sat(g)).toEqual({ pudding: 0, dumpling: 2 });
  });

  it('two cats swap, one after the other: both stay swapped, the third keeps her place', () => {
    const g = lot('tr_restless');
    until(g, 50);
    expect(g.dispatch({ type: 'unplace', hh: 0, cat: P })).toEqual(OK);
    expect(g.dispatch({ type: 'place', hh: 0, cat: F, pos: 1, posture: 'shove' })).toEqual(OK);
    expect(g.dispatch({ type: 'place', hh: 0, cat: P, pos: 2, posture: 'shove' })).toEqual(OK);
    expect(sat(g)).toEqual({ pudding: 2, professor: 1, dumpling: 3 });
    once(g);
    topple(g);
    expect(Object.keys(sat(g)).sort()).toEqual(['dumpling', 'professor', 'pudding']);
    expect(sat(g)).toMatchObject({ professor: 1, pudding: 2 });
    once(g);
  });

  it('two cats swap in one go: the plan of the third stays, and swapping back restores everything', () => {
    const g = lot('tr_restless');
    until(g, 50);
    expect(g.dispatch({ type: 'place', hh: 0, cat: P, pos: 2, posture: 'knead' })).toEqual(OK);
    expect(sat(g)).toEqual({ pudding: 2, professor: 1, dumpling: 3 });
    expect(seats(g.s.households[0]!.plan)).toEqual({ pudding: 1, professor: 0, dumpling: 2 });
    once(g);
    expect(g.dispatch({ type: 'place', hh: 0, cat: P, pos: 1, posture: 'shove' })).toEqual(OK);
    expect(g.s.households[0]!.plan).toEqual(PLAN);
    expect(g.dispatch({ type: 'place', hh: 0, cat: P, pos: 2, posture: 'knead' })).toEqual(OK);
    topple(g);
    expect(sat(g)).toEqual({ pudding: 1, professor: 0, dumpling: 2 });
  });

  it('a cat from the window takes the shelf of another one: that one goes to the window', () => {
    const g = lot('tr_restless');
    until(g, 50);
    expect(g.dispatch({ type: 'place', hh: 0, cat: B, pos: 1, posture: 'shove' })).toEqual(OK);
    expect(sat(g)).toEqual({ biscuit: 1, professor: 2, dumpling: 3 });
    expect(seats(g.s.households[0]!.plan)).toEqual({ biscuit: 0, professor: 1, dumpling: 2 });
    expect(g.s.sill).toContain(P);
    once(g);
  });

  it('cats that wait for a shelf or a post stay in the plan whatever is done to the others', () => {
    const g = lot(null, { plan: [{ cat: P, pos: 7, posture: 'shove' }, { cat: F, pos: 0, posture: 'shove' }, { cat: D, pos: 1, posture: 'shove' }] });
    expect(sat(g)).toEqual({ pudding: 4, professor: 0, dumpling: 1 });
    expect(g.dispatch({ type: 'place', hh: 0, cat: F, pos: 1, posture: 'shove' })).toEqual(OK);
    expect(g.dispatch({ type: 'place', hh: 0, cat: D, pos: 2, posture: 'nap' })).toEqual(OK);
    expect(g.dispatch({ type: 'place', hh: 0, cat: P, pos: 4, posture: 'knead' })).toEqual(OK);
    expect(seats(g.s.households[0]!.plan)).toEqual({ pudding: 7, professor: 1, dumpling: 2 });
    for (let i = 0; i < 3; i++) topple(g);
    expect(sat(g)).toEqual({ pudding: 7, professor: 1, dumpling: 2 });
  });

  it('One Trick: the posture of the cat placed last is still there after the Topple', () => {
    const g = lot(null);
    front(g).s.spec.sources.push(source({ onePosture: {} }));
    const h = new House(front(g).s);
    g.attach(0, h);
    expect(g.dispatch({ type: 'place', hh: 0, cat: D, pos: 2, posture: 'knead' })).toEqual(OK);
    expect(h.s.posts.map((p) => p.posture)).toEqual(['knead', 'knead', 'knead']);
    topple(g);
    expect(h.s.posts.map((p) => p.posture)).toEqual(['knead', 'knead', 'knead']);
    expect(g.s.households[0]!.plan.filter((p) => p.posture === 'knead').map((p) => p.cat)).toEqual([D]);
  });

  it('a whole arrangement at once (a saved plan, the advice) counts as it was given', () => {
    const g = lot('tr_restless');
    until(g, 50);
    expect(g.dispatch({ type: 'plan', hh: 0, plan: [{ cat: P, pos: 2, posture: 'shove' }, { cat: F, pos: 1, posture: 'shove' }, { cat: D, pos: 3, posture: 'shove' }] })).toEqual(OK);
    once(g);
    topple(g);
    expect(sat(g)).toEqual({ pudding: 2, professor: 1, dumpling: 3 });
  });

  it('Union Rules: whoever has to rest keeps her place in the plan when the player puts another cat somewhere', () => {
    const g = lot(null, { plan: PLAN.slice(0, 2), bylaw: 'by_union' });
    until(g, 50);
    topple(g);
    expect(Object.values(sat(g)).sort()).toEqual([0, 1]);
    expect(sat(g)).not.toHaveProperty('pudding'); // somebody stands in for her
    const free = Object.keys(front(g).spec.cats).find((id) => ![P, F].includes(id as CatId) && !front(g).s.posts.some((p) => p.cat === id)) as CatId;
    expect(g.dispatch({ type: 'place', hh: 0, cat: free, pos: 4, posture: 'shove' })).toEqual(OK);
    expect(seats(g.s.households[0]!.plan)).toEqual({ pudding: 0, professor: 1, [free.slice(4)]: 4 });
    once(g);
  });

  it('Union Rules: a cat of a side team never stands in for a tired one', () => {
    const g = lot(null, { plan: PLAN.slice(0, 2), bylaw: 'by_union' });
    until(g, 50);
    expect(g.dispatch({ type: 'crew', hh: 1, cats: Object.keys(g.s.cats).filter((id) => ![P, F, D].includes(id as CatId)).slice(0, 2) as CatId[] })).toEqual(OK);
    topple(g);
    once(g);
    const [standIn] = front(g).s.posts;
    expect(g.dispatch({ type: 'crew', hh: 2, cats: [standIn!.cat] })).toEqual(OK); // she is in no plan, but at work
    once(g);
  });
});

describe.each([['tr_restless', MOVED], [null, { pudding: 0, professor: 1, dumpling: 2 }]] as const)('one cat leaves in the middle of a loop, %s', (major, here) => {
  const { professor: _, ...others } = here;
  const leave: [string, (g: Game) => object][] = [
    ['to the window', (g) => g.dispatch({ type: 'sill', cats: [F] })],
    ['to a side team', (g) => g.dispatch({ type: 'crew', hh: 1, cats: [F] })],
  ];
  it.each(leave)('%s: the others stay where they are, Knead goes on, and the next loop starts from the plan', (_name, go) => {
    const g = lot(major, { plan: PLAN.map((p) => (p.cat === P ? { ...p, posture: 'knead' } : p)) });
    until(g, 80);
    expect(sat(g)).toEqual(here);
    const before = structuredClone(front(g).s.posts.filter((p) => p.cat !== F));
    expect(go(g)).toEqual(OK);
    expect(sat(g)).toEqual(others);
    expect(front(g).s.posts).toEqual(before);
    once(g);
    topple(g);
    expect(sat(g)).toEqual({ pudding: 0, dumpling: 2 });
    once(g);
  });

  it('back from a side team: nobody gets up for her', () => {
    const g = lot(major, { plan: PLAN.filter((p) => p.cat !== F) });
    expect(g.dispatch({ type: 'crew', hh: 1, cats: [F] })).toEqual(OK);
    until(g, 80);
    const before = sat(g);
    expect(g.dispatch({ type: 'crew', hh: 1, cats: [] })).toEqual(OK);
    expect(sat(g)).toEqual(before);
    once(g);
  });
});

describe('whoever is in the plan and joins in the middle of a loop', () => {
  /** The Professor is in the plan, on shelf 2, but works for household 1. */
  function away(major: TraitId | null): Game {
    const g = lot(major, { plan: [{ cat: P, pos: 0, posture: 'shove' }, { cat: D, pos: 1, posture: 'shove' }] });
    expect(g.dispatch({ type: 'crew', hh: 1, cats: [F] })).toEqual(OK);
    for (const plan of [g.s.households[0]!.plan, front(g).s.plan]) plan.push({ cat: F, pos: 2, posture: 'shove' }); // as a Standing Order leaves it
    until(g, 50);
    return g;
  }
  it('she goes to her own shelf if it is free', () => {
    const g = away(null);
    expect(g.dispatch({ type: 'crew', hh: 1, cats: [] })).toEqual(OK);
    expect(sat(g)).toEqual({ pudding: 0, dumpling: 1, professor: 2 });
    once(g);
  });
  it('else to the nearest free one, and nobody gets up; the next loop starts from the plan', () => {
    const g = away('tr_restless');
    expect(sat(g)).toEqual({ pudding: 1, dumpling: 2 }); // on hers
    expect(g.dispatch({ type: 'crew', hh: 1, cats: [] })).toEqual(OK);
    expect(sat(g)).toEqual({ pudding: 1, dumpling: 2, professor: 3 });
    once(g);
    topple(g);
    expect(sat(g)).toEqual({ pudding: 0, dumpling: 1, professor: 2 });
  });
});

describe('a side household whose team changes in the middle of a loop', () => {
  function side(): { g: Game; team: CatId[]; spare: CatId[] } {
    const g = reach('eclipse');
    expect(build(g, { kind: 'commission', job: 0 }, 1)).toEqual(OK);
    g.advance(100);
    expect(g.houses[1]!.s.posts).toHaveLength(3);
    return { g, team: [...g.s.households[1]!.crew], spare: [...g.s.sill] };
  }
  const working = (g: Game) => g.houses[1]!.s.posts.map((p) => p.cat).sort();

  it('one is exchanged: the others stay, the new one takes the free place, also in the next house', () => {
    const { g, team: [a, b, c], spare } = side();
    const stay = structuredClone(g.houses[1]!.s.posts.filter((p) => p.cat !== b));
    const place = g.houses[1]!.s.posts.find((p) => p.cat === b)!.pos;
    expect(g.dispatch({ type: 'crew', hh: 1, cats: [a!, spare[0]!, c!] })).toEqual(OK);
    expect(g.houses[1]!.s.posts.filter((p) => p.cat !== spare[0])).toEqual(stay);
    expect(g.houses[1]!.s.posts.find((p) => p.cat === spare[0])!.pos).toBe(place);
    once(g);
    finishHouseNow(g, 1);
    expect(build(g, { kind: 'commission', job: 1 }, 1)).toEqual(OK);
    expect(working(g)).toEqual([a, c, spare[0]].sort());
  });
  it('all are exchanged: the house does not stand empty', () => {
    const { g, spare } = side();
    expect(g.dispatch({ type: 'crew', hh: 1, cats: spare.slice(0, 3) })).toEqual(OK);
    expect(working(g)).toEqual(spare.slice(0, 3).sort());
    once(g);
  });
  it('a cat comes from the other side household: she works in one house only', () => {
    const { g, team: [a, b] } = side();
    const guest = g.s.households[2]!.crew[0]!;
    expect(build(g, { kind: 'commission', job: 1 }, 2)).toEqual(OK);
    expect(g.dispatch({ type: 'crew', hh: 1, cats: [a!, b!, guest] })).toEqual(OK);
    expect(working(g)).toContain(guest);
    expect(g.houses[2]!.s.posts.map((p) => p.cat)).not.toContain(guest);
    once(g);
  });
});

describe('a lot that waits while the front tries a Dare', () => {
  const dare = (g: Game) => expect(build(g, { kind: 'dare', id: metaViews(g).dares()[0]!.id })).toEqual(OK);
  const back = (g: Game) => { expect(g.dispatch({ type: 'leave', hh: 0 })).toEqual(OK); expect(front(g).spec.majors).toEqual(['tr_restless']); };
  const knead = PLAN.map((p) => ({ ...p, posture: 'knead' as const }));

  it('goes on as it was: everybody on the same shelf, with the same Knead', () => {
    const g = lot('tr_restless', { plan: knead });
    until(g, 80);
    const before = structuredClone(front(g).s.posts);
    expect(before.every((p) => p.step > 0)).toBe(true);
    dare(g);
    back(g);
    expect(front(g).s.posts).toEqual(before);
    topple(g);
    expect(sat(g)).toEqual({ pudding: 0, professor: 1, dumpling: 2 });
  });
  it('one cat went to a side team meanwhile: only she is missing, whoever waited has her post', () => {
    const g = lot('tr_restless', { plan: [...knead, { cat: B, pos: 4, posture: 'knead' }] });
    until(g, 80);
    dare(g);
    expect(g.dispatch({ type: 'crew', hh: 1, cats: [F] })).toEqual(OK);
    once(g);
    back(g);
    expect(sat(g)).toEqual({ pudding: 1, dumpling: 3, biscuit: 4 });
    once(g);
    topple(g);
    expect(sat(g)).toEqual({ pudding: 0, dumpling: 2, biscuit: 4 });
  });
  it('one cat left and came back meanwhile: she has no place in the plan any more, and nobody sits twice', () => {
    const g = lot('tr_restless', { plan: knead });
    until(g, 80);
    dare(g);
    g.dispatch({ type: 'crew', hh: 1, cats: [F] });
    g.dispatch({ type: 'crew', hh: 1, cats: [] });
    back(g);
    expect(sat(g)).toEqual({ pudding: 1, dumpling: 3 });
    once(g);
  });
});

it('whoever waited for a post takes the one that is free now', () => {
  const g = lot('tr_restless', { plan: [...PLAN, { cat: B, pos: 4, posture: 'shove' }] });
  until(g, 50);
  expect(sat(g)).toEqual(MOVED);
  expect(g.dispatch({ type: 'sill', cats: [F] })).toEqual(OK);
  expect(sat(g)).toEqual({ pudding: 1, dumpling: 3, biscuit: 4 });
  once(g);
});

it('a whole game with random buttons, teams and hand placement: no cat sits twice or works for two', () => {
  shortHouses();
  let turn = 0;
  let placed = 0;
  const p = play(11, { chaos: 11, extras: true, watch: (g) => {
    once(g);
    const r = rng('seats', 11, turn++);
    const cats = Object.keys(g.s.cats) as CatId[];
    const one = <T>(list: readonly T[]): T => list[r.int(list.length)]!;
    for (let i = 0; i < 2; i++) {
      const hh = r.int(g.s.households.length) as HouseholdId;
      const house = g.houses[hh];
      if (house && g.dispatch({ type: 'place', hh, cat: one(cats), pos: r.int(house.shelves), posture: one(['shove', 'knead', 'nap', 'stare'] as const) }).ok) placed++;
      once(g);
      g.dispatch({ type: 'crew', hh: 1 + r.int(2) as HouseholdId, cats: r.sample(cats, 3) });
      once(g);
    }
  } });
  p.until((g) => g.s.run.kind === 'moon' || turn > 3000);
  expect(p.g.s.run.kind).toBe('moon');
  expect(placed).toBeGreaterThan(100);
}, WHOLE_GAME);
