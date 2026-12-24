// What the cards of a lot say about time: counted later, in pieces, and what they say about the seats the player has saved.
import { describe, expect, it } from 'vitest';
import { countEstimates, Game, House, isCounted, metaViews, rankPlans, specOf, type HouseSpec, type Offer, type TraitId } from '../../src/engine/index.ts';
import { Estimate, estimateLater, slowestOf } from '../../src/engine/meta/estimates.ts';
import { open as at } from './later.ts';

const cards = (g: Game): Offer[] => g.s.run.slots.findLast((x) => x.offers.length)!.offers.map((o) => ({ ...o, estimate: 0, keys: 3 }));
const housesOn = (g: Game, offers: readonly Offer[]): HouseSpec[] => offers.map((offer) => specOf(g, 0, { kind: 'lot', offer })!);

describe('the saved plan in the house on a card', () => {
  const free = (g: Game) => { g.s.run.slots.at(-1)!.state = 'open'; return metaViews(g).offers()[0]!.offer; };
  /** The first card, but with this trait: which ones a milestone has dealt is chance. */
  const withTrait = (g: Game, major: TraitId): Offer => {
    const card = { ...free(g), majors: [major] };
    card.estimate = new Estimate(housesOn(g, [card])[0]!, null).finish();
    return g.s.run.slots[card.lot]!.offers[card.card] = card;
  };
  it('one that does not fit: its time and seats that are faster, however the counting is cut', async () => {
    const g = await at('tour-3');
    const offer = withTrait(g, 'tr_doors'); // Closed Doors: a saved plan with one cat is hopeless
    g.s.households[0]!.plan = rankPlans(House.start(housesOn(g, [offer])[0]!), 0, 12)[0]!.plan.slice(0, 1);
    const before = JSON.stringify(g.s);
    const whole = metaViews(g).misfit(offer)!;
    expect(whole.fits).toBe(false);
    expect(whole.sec).toBeGreaterThan(1.5 * offer.estimate);
    expect(whole.suggested!.sec).toBeLessThan(whole.sec / 1.1);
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
  it('says how long it takes without a single Sweep: never faster, the same in pieces, and looking changes nothing', async () => {
    const g = await at('litter-1');
    const { offer } = metaViews(g).offers()[0]!;
    void offer.estimate;
    const again = Game.load(JSON.parse(JSON.stringify(g.s)) as typeof g.s);
    const before = JSON.stringify(g.s);
    const whole = metaViews(g).withoutSweeps(offer)!;
    expect(whole).toBeGreaterThan(1.1 * offer.estimate); // Zoomies are worth something
    let calls = 1;
    let found = metaViews(again).withoutSweeps(offer, () => false);
    for (; found === undefined; calls++) { let one = true; found = metaViews(again).withoutSweeps(offer, () => one && !(one = false)); }
    expect(calls).toBeGreaterThan(10);
    expect(found).toBe(whole);
    expect(JSON.stringify(g.s)).toBe(before);
  });
  it('always has its own time; a second one only when that is faster by a tenth or more', async () => {
    const kinds = new Set<string>();
    for (const id of ['first-keys', 'litter-1', 'first-tower', 'tour-1']) {
      const g = await at(id);
      const { plan } = g.s.households[0]!;
      const slot = g.s.run.slots.findLast((x) => x.offers.length)!;
      for (const offer of slot.offers) {
        const v = metaViews(g).misfit(offer)!;
        expect(v.sec).toBe(new Estimate(specOf(g, 0, { kind: 'lot', offer })!, plan).finish());
        expect(v.fits).toBe(v.sec <= 1.5 * offer.estimate);
        if (v.suggested) expect(v.suggested.sec).toBeLessThan(v.sec / 1.1);
        if (v.sec <= 1.1 * offer.estimate) expect(v.suggested).toBeNull();
        kinds.add(v.suggested ? 'two times' : 'one time');
      }
    }
    expect([...kinds].sort()).toEqual(['one time', 'two times']);
  });
  it('is not mentioned when there is none', async () => {
    const g = await at('town-4');
    const offer = free(g);
    g.s.households[0]!.plan = [];
    expect(metaViews(g).misfit(offer)).toBeNull();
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
