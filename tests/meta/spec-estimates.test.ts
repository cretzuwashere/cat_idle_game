// An estimate is one number, whoever asks, whenever, and in however many pieces it was counted. What a card does with it: spec-cards.test.ts.
import { describe, expect, it } from 'vitest';
import { listCheckpoints, openCheckpoint } from '../../src/admin/checkpoints.ts';
import { candidatePlans, estimateHouse, Game, House, rankPlans, specOf, withoutKit, type HabitId, type HouseSpec, type Offer, type Plan } from '../../src/engine/index.ts';
import { searchPlans } from '../../src/engine/house/plans.ts';
import { restOf, shiftOf } from '../../src/engine/meta/cats.ts';
import { seat, startHouse } from '../../src/engine/meta/flow.ts';
import { Estimate, estimateLater, WHOLE_HOUSE } from '../../src/engine/meta/estimates.ts';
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
  it.each(ERAS)('%s: the search for plans finds the same with and without pauses, and leaves the house alone', async (id) => {
    const g = await at(id);
    for (const spec of housesOn(g, cards(g))) {
      const h = House.start(spec);
      const before = JSON.stringify(h.s);
      for (const limit of [4, 24]) {
        const search = searchPlans(h, limit);
        let n = 0;
        let step = search.next();
        for (; !step.done; step = search.next()) n++;
        expect(n).toBeGreaterThan(3);
        expect(step.value).toEqual(candidatePlans(h, limit));
      }
      expect(JSON.stringify(h.s)).toBe(before);
    }
  });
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
