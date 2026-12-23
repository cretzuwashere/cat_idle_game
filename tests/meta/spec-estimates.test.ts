// An estimate is one number, whoever asks, whenever, and in however many pieces it was counted.
import { describe, expect, it } from 'vitest';
import { listCheckpoints, openCheckpoint } from '../../src/admin/checkpoints.ts';
import { countEstimates, estimateHouse, Game, House, isCounted, rankPlans, specOf, withoutKit, type HabitId, type HouseSpec, type Offer } from '../../src/engine/index.ts';
import { estimateHouse as reference } from '../../src/engine/house/view.ts';
import { restOf, shiftOf } from '../../src/engine/meta/cats.ts';
import { Estimate, estimateLater, slowestOf, WHOLE_HOUSE } from '../../src/engine/meta/estimates.ts';
import { estimateOffer } from '../../src/engine/meta/spec.ts';
import { sanitize } from '../../src/save/sanitize.ts';

const all = await listCheckpoints();
const at = async (id: string): Promise<Game> => Game.load(sanitize(await openCheckpoint(all.find((c) => c.id === id)!)).state);
const cards = (g: Game): Offer[] => g.s.run.slots.findLast((x) => x.offers.length)!.offers.map((o) => ({ ...o, estimate: 0, keys: 3 }));
const housesOn = (g: Game, offers: readonly Offer[]): HouseSpec[] => offers.map((offer) => specOf(g, 0, { kind: 'lot', offer })!);
/** One milestone of every era. */
const ERAS = ['first-trait', 'litter-3', 'town-4', 'tour-3', 'eclipse-2', 'eclipse-3'];

describe('an estimate in pieces', () => {
  it.each(ERAS)('%s: is what the engine finds in one go', async (id) => {
    const g = await at(id);
    const { plan } = g.s.households[0]!;
    for (const spec of housesOn(g, cards(g)).slice(0, 2)) {
      const answer = reference(House.start(spec), plan, WHOLE_HOUSE, 400_000);
      const whole = answer.sec;
      if (!spec.bylaw) expect(estimateHouse(House.start(spec), plan, WHOLE_HOUSE, 400_000)).toEqual(answer);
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
  it('without a saved plan it takes the best of a dozen, not the first', async () => {
    const g = await at('town-4');
    g.s.households[0]!.plan = [];
    const [offer] = cards(g);
    const [spec] = housesOn(g, [offer!]);
    const best = rankPlans(House.start(spec!), 0, 12)[0]!.plan;
    expect(estimateOffer(g, offer!)).toBe(estimateHouse(House.start(spec!), best, WHOLE_HOUSE, 400_000).sec);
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
    // the game's own way, loop by loop: afterHouseStep seats shiftOf(plan) after every Topple
    const h = House.start(spec);
    h.setPolicy(WHOLE_HOUSE);
    let most = 0;
    while (!h.s.done) {
      const { loop } = h.s;
      while (h.s.drafts.length) if (!h.pickHabit(0).ok) h.skipDraft();
      h.setPlan(shiftOf(h, plan), true);
      const rest = restOf(h);
      if (rest) { most = Math.max(most, h.s.posts.length); expect(h.s.posts.length).toBeLessThanOrEqual(rest.most); }
      while (h.s.loop === loop && !h.s.done) h.step();
    }
    expect(most).toBeGreaterThan(0);
    const sec = h.s.at * spec.pace;
    expect(estimateHouse(House.start(spec), plan, WHOLE_HOUSE, 4_000_000).sec).toBeCloseTo(sec, 6);
    expect(new Estimate(spec, plan, null, 4_000_000).finish()).toBeCloseTo(sec, 6);
  });
});

describe('cards that are counted later', () => {
  /** What the cards say when everything is counted at once. */
  const now = (g: Game): { estimate: number; keys: number }[] => {
    const offers = cards(g);
    for (const o of offers) o.estimate = estimateOffer(g, o);
    slowestOf(offers).keys += 1;
    return offers.map(({ estimate, keys }) => ({ estimate, keys }));
  };
  const later = (g: Game): Offer[] => {
    const offers = cards(g);
    estimateLater(g, offers, housesOn(g, offers), g.s.households[0]!.plan, 1);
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
