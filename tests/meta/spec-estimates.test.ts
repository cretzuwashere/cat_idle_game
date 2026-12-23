// An estimate is one number, whoever asks, whenever, and in however many pieces it was counted.
import { describe, expect, it } from 'vitest';
import { listCheckpoints, openCheckpoint } from '../../src/admin/checkpoints.ts';
import { countEstimates, estimateHouse, Game, House, isCounted, metaViews, rankPlans, specOf, withoutKit, type HabitId, type HouseSpec, type Offer, type Plan } from '../../src/engine/index.ts';
import { restOf, shiftOf } from '../../src/engine/meta/cats.ts';
import { seat, startHouse } from '../../src/engine/meta/flow.ts';
import { Estimate, estimateLater, slowestOf, WHOLE_HOUSE } from '../../src/engine/meta/estimates.ts';
import { sanitize } from '../../src/save/sanitize.ts';

const all = await listCheckpoints();
const at = async (id: string): Promise<Game> => Game.load(sanitize(await openCheckpoint(all.find((c) => c.id === id)!)).state);
const cards = (g: Game): Offer[] => g.s.run.slots.findLast((x) => x.offers.length)!.offers.map((o) => ({ ...o, estimate: 0, keys: 3 }));
const housesOn = (g: Game, offers: readonly Offer[]): HouseSpec[] => offers.map((offer) => specOf(g, 0, { kind: 'lot', offer })!);
/** One milestone of every era. */
const ERAS = ['first-trait', 'litter-3', 'town-4', 'tour-3', 'eclipse-2', 'eclipse-3'];

/** The plain way, without pieces: seats at every Topple, the first card of a draft as soon as it is there. */
function byHand(spec: HouseSpec, seats: (h: House) => Plan, look?: (h: House) => void): number {
  const h = House.start(spec);
  h.s.policy = WHOLE_HOUSE;
  h.refresh();
  const draft = () => { while (h.s.drafts.length) if (!h.pickHabit(0).ok) h.skipDraft(); };
  while (!h.s.done) {
    const { loop } = h.s;
    draft();
    h.setPlan(shiftOf(h, seats(h)), true);
    look?.(h);
    while (h.s.loop === loop && !h.s.done) {
      h.step();
      if (h.s.loop === loop && !h.s.done) draft();
    }
  }
  return h.s.at * spec.pace;
}

describe('an estimate in pieces', () => {
  it.each(ERAS)('%s: is what the engine finds in one go', async (id) => {
    const g = await at(id);
    const { plan } = g.s.households[0]!;
    for (const spec of housesOn(g, cards(g)).slice(0, 2)) {
      const whole = byHand(spec, () => plan);
      expect(estimateHouse(House.start(spec), plan, WHOLE_HOUSE, 400_000)).toEqual({ sec: whole, finished: true });
      const pieces = new Estimate(spec, plan);
      let n = 0;
      for (; !pieces.done; n++) pieces.next();
      expect(n).toBeGreaterThan(3);
      expect(pieces.finish()).toBe(whole);
      expect(new Estimate(spec, plan).finish()).toBe(whole);
    }
  });
  it('also with chosen Habits, another limit, and without the kit', async () => {
    const g = await at('tour-3');
    const { plan } = g.s.households[0]!;
    const spec = housesOn(g, cards(g))[0]!;
    const habits = spec.drafts.pool.slice(2, 8) as HabitId[];
    for (const x of [spec, withoutKit(spec)]) {
      expect(new Estimate(x, plan, habits, 4_000_000).finish()).toBe(estimateHouse(House.start(x), plan, WHOLE_HOUSE, 4_000_000, habits).sec);
    }
    expect(new Estimate(spec, plan, null, 900).finish()).toBe(900);
  });
  it.each(['town-4', 'eclipse-2'])('%s: without a given plan the cats get new seats in every loop, about the best of a dozen', async (id) => {
    const g = await at(id);
    for (const spec of housesOn(g, cards(g)).slice(0, 2)) {
      const ratio = new Estimate(spec, null).finish() / byHand(spec, (h) => rankPlans(h, h.s.at, 12, WHOLE_HOUSE)[0]!.plan);
      expect(ratio).toBeGreaterThan(0.85);
      expect(ratio).toBeLessThan(1.25);
    }
  });
  it('is what the game itself takes, drafts in the middle of a loop included', async () => {
    const g = await at('town-4');
    const [offer] = cards(g);
    const [spec] = housesOn(g, [offer!]);
    const { plan } = g.s.households[0]!;
    expect(plan.length).toBeGreaterThan(0);
    startHouse(g, 0, spec!, { kind: 'lot', offer: offer! });
    g.dispatch({ type: 'policy', hh: 0, policy: WHOLE_HOUSE });
    seat(g, 0, plan);
    const house = g.houses[0]!;
    const middle = { drafts: 0 };
    while (!house.s.done) {
      if (house.s.drafts.length) { if (house.s.at > house.s.loopAt) middle.drafts++; if (!g.dispatch({ type: 'habit', hh: 0, card: 0 }).ok) g.dispatch({ type: 'skipDraft', hh: 0 }); } else g.advanceTo(g.s.t + 2);
    }
    expect(middle.drafts).toBeGreaterThan(0);
    const real = house.s.at * spec!.pace;
    expect(Math.abs(new Estimate(spec!, plan).finish() / real - 1)).toBeLessThan(0.02);
  });
  it('the time on a card does not depend on the saved plan', async () => {
    const g = await at('town-4');
    const count = () => { const offers = cards(g); estimateLater(g, offers, housesOn(g, offers), 1); return offers.map((o) => [o.estimate, o.keys]); };
    const with_ = count();
    g.s.households[0]!.plan = [];
    expect(count()).toEqual(with_);
  });
});

describe('a saved plan that does not fit', () => {
  const free = (g: Game) => { g.s.run.slots.at(-1)!.state = 'open'; return metaViews(g).offers()[0]!.offer; };
  it('is named with its time and seats that are faster, however the counting is cut', async () => {
    const g = await at('tour-3');
    const offer = free(g); // Closed Doors: a saved plan with one cat is hopeless
    g.s.households[0]!.plan = rankPlans(House.start(housesOn(g, [offer])[0]!), 0, 12)[0]!.plan.slice(0, 1);
    const before = JSON.stringify(g.s);
    const whole = metaViews(g).misfit(offer)!;
    expect(whole.sec).toBeGreaterThan(1.5 * offer.estimate);
    expect(whole.suggested!.sec).toBeLessThan(whole.sec / 1.2);
    expect(whole.suggested!.plan.length).toBeGreaterThan(1);
    const again = Game.load(JSON.parse(before) as typeof g.s);
    let calls = 1;
    let found = metaViews(again).misfit(offer, () => false);
    for (; found === undefined; calls++) { let one = true; found = metaViews(again).misfit(offer, () => one && !(one = false)); }
    expect(calls).toBeGreaterThan(10);
    expect(found).toEqual(whole);
    expect(JSON.stringify(g.s)).toBe(before); // looking changes nothing
    // one tap: the house begins with these seats
    expect(g.dispatch({ type: 'build', hh: 0, order: { kind: 'lot', offer }, plan: whole.suggested!.plan })).toEqual({ ok: true });
    expect(g.houses[0]!.s.posts.map((p) => p.cat).sort()).toEqual(whole.suggested!.plan.map((p) => p.cat).sort());
  });
  it('says nothing about good seats, or when there is no plan', async () => {
    const g = await at('town-4');
    const offer = free(g);
    g.s.households[0]!.plan = [];
    expect(metaViews(g).misfit(offer)).toBeNull();
  });
});

describe('Union Rules', () => {
  /** A house of town-8 under Union Rules, with a plan for every post. */
  async function union(): Promise<{ spec: HouseSpec; plan: ReturnType<typeof rankPlans>[number]['plan'] }> {
    const g = await at('town-8');
    g.s.run.bylaw = 'by_union';
    const spec = housesOn(g, cards(g))[0]!;
    return { spec, plan: rankPlans(House.start(spec), 0, 12)[0]!.plan };
  }
  it('an estimate seats at most half of the crew per loop, the rested ones first, like the game', async () => {
    const { spec, plan } = await union();
    expect(restOf(House.start(spec))).not.toBeNull();
    let most = 0;
    const sec = byHand(spec, () => plan, (h) => { // shiftOf is what flow.ts seats after every Topple
      const rest = restOf(h)!;
      most = Math.max(most, h.s.posts.length);
      expect(h.s.posts.length).toBeLessThanOrEqual(rest.most);
    });
    expect(most).toBeGreaterThan(0);
    expect(estimateHouse(House.start(spec), plan, WHOLE_HOUSE, 4_000_000).sec).toBe(sec);
    expect(new Estimate(spec, plan, null, 4_000_000).finish()).toBe(sec);
  });
});

describe('cards that are counted later', () => {
  /** What the cards say when everything is counted at once. */
  const now = (g: Game): { estimate: number; keys: number }[] => {
    const offers = cards(g);
    housesOn(g, offers).forEach((spec, i) => { offers[i]!.estimate = new Estimate(spec, null).finish(); });
    slowestOf(offers).keys += 1;
    return offers.map(({ estimate, keys }) => ({ estimate, keys }));
  };
  const later = (g: Game): Offer[] => {
    const offers = cards(g);
    estimateLater(g, offers, housesOn(g, offers), 1);
    return offers;
  };
  const numbers = (offers: readonly Offer[]) => offers.map(({ estimate, keys }) => ({ estimate, keys }));

  it.each(['town-4', 'eclipse-2'])('%s: the numbers are the same whoever reads first, and after any number of pieces', async (id) => {
    const g = await at(id);
    const want = now(g);
    expect(numbers(later(g))).toEqual(want); // read at once
    expect((JSON.parse(JSON.stringify(later(g))) as Offer[]).map(({ estimate, keys }) => ({ estimate, keys }))).toEqual(want); // saved at once
    expect(numbers(structuredClone(later(g)))).toEqual(want);
    expect(later(g).map((o) => o.keys)).toEqual(want.map((o) => o.keys)); // the Keys asked for first
    for (const pieces of [1, 7, 40]) {
      const offers = later(g);
      let left = pieces;
      countEstimates(g, () => --left > 0);
      expect(numbers(offers)).toEqual(want);
    }
  });
  it('count with the house, the kit and the plan of the moment they were dealt', async () => {
    const g = await at('town-4');
    const want = now(g);
    const offers = later(g);
    g.s.run.tree = [];
    g.s.souvenirs.worn = [];
    g.s.households[0]!.plan.length = 1;
    g.advance(600);
    expect(numbers(offers)).toEqual(want);
  });
  it('say whether they are ready, and leave plain fields behind', async () => {
    const g = await at('town-4');
    const offers = later(g);
    expect(offers.some(isCounted)).toBe(false);
    expect(countEstimates(g, () => false)).toBe(false); // one piece
    expect(offers.some(isCounted)).toBe(false);
    expect(countEstimates(g, () => true)).toBe(true);
    expect(offers.every(isCounted)).toBe(true);
    expect(Object.getOwnPropertyDescriptor(offers[0]!, 'keys')).toMatchObject({ writable: true, enumerable: true });
    expect(countEstimates(g, () => false)).toBe(true); // nothing left
  });
  it('new cards for the same lot take the place of the old ones', async () => {
    const g = await at('town-4');
    const old = later(g);
    const fresh = later(g);
    countEstimates(g, () => true);
    expect(fresh.every(isCounted)).toBe(true);
    expect(old.some(isCounted)).toBe(false);
    expect(numbers(old)).toEqual(numbers(fresh)); // still right for whoever holds them
  });
});
