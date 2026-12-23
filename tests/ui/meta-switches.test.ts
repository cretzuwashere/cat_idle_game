// The switches and sliders of the Helpers page, through the same action the page uses: does the house really play differently?
import { beforeAll, describe, expect, it } from 'vitest';
import { AUTOS } from '../../src/content/index.ts';
import { type Action, type AutoSettings, finishHouseNow, Game, type GameState, type HouseOrder, metaViews, type Plan } from '../../src/engine/index.ts';
import { policyOf } from '../../src/engine/meta/flow.ts';
import { pickCard } from '../../src/engine/meta/lots.ts';
import { listCheckpoints, openCheckpoint } from '../../src/admin/checkpoints.ts';

let town: GameState;
beforeAll(async () => { town = await openCheckpoint((await listCheckpoints()).find((c) => c.id === 'town-4')!); });

/** A town in play; every helper is owned, the front house waits for an order. */
function game(): Game {
  const g = Game.load(structuredClone(town));
  g.s.autos = Object.keys(AUTOS) as GameState['autos'];
  g.s.auto = { ...Game.create(1).s.auto, on: { au_house: false, au_move: false } }; // these two would choose the next house for us
  for (const h of g.s.households) { h.policy = null; h.repeatTower = false; press(g, { type: 'queue', hh: h.id, orders: [] }); }
  for (const hh of [0, 1, 2] as const) while (g.houses[hh]) if (!g.dispatch({ type: 'leave', hh }).ok) finishHouseNow(g, hh);
  return g;
}
const press = (g: Game, a: Action) => expect(g.dispatch(a)).toEqual({ ok: true });
const patch = (g: Game, p: Partial<AutoSettings>) => press(g, { type: 'auto', patch: p });
const off = (g: Game, id: string) => patch(g, { on: { ...g.s.auto.on, [id]: false } });
const slide = (g: Game, p: Partial<AutoSettings['policy']>) => patch(g, { policy: { ...g.s.auto.policy, ...p } });
const now = (g: Game) => g.houses[0]!.s.policy;
const PLAN: Plan = [{ cat: 'cat_pudding', pos: 0, posture: 'nap' }];
const seated = (g: Game) => JSON.stringify(g.houses[0]!.s.plan) === JSON.stringify(PLAN);

function inLot(g = game()): Game {
  press(g, { type: 'build', hh: 0, order: { kind: 'lot', offer: metaViews(g).offers()[0]!.offer } as HouseOrder });
  return g;
}

describe('inside a house', () => {
  it('a helper nobody touched is on; its switch reaches the running house at once', () => {
    const g = inLot();
    expect(now(g)).toMatchObject({ stock: true, top: true, topple: true, sweep: true });
    off(g, 'au_topple');
    expect(now(g)).toMatchObject({ stock: true, top: false, topple: false, sweep: true });
    off(g, 'au_stock'); off(g, 'au_sweep'); off(g, 'helper'); off(g, 'reflex');
    expect(now(g)).toMatchObject({ stock: false, topple: false, sweep: false, dash: false });
  });

  it('off means off: nothing is bought, swept or toppled in an hour; on: the loops go by', () => {
    const idle = inLot(), busy = inLot();
    for (const id of ['au_stock', 'au_topple', 'au_sweep', 'helper', 'reflex']) off(idle, id);
    const items = () => idle.houses[0]!.s.items.join();
    const before = items();
    idle.advance(3600); busy.advance(3600);
    expect(items()).toBe(before);
    expect(idle.houses[0]!.s.log).toHaveLength(0);
    expect(busy.houses[0]?.s.log.length ?? 99).toBeGreaterThan(0);
  });

  it('every slider of Auto-Stock and Auto-Sweep arrives in the house', () => {
    const g = inLot();
    const goods = Array.from({ length: 12 }, (_, i) => i > 1);
    slide(g, { stockEvery: 7, saveForTop: 25, stockBelowGain: 2.5, stockGoods: goods, sweepGain: 3.3, keepZoom: 1, onlyFree: true, withinTopple: 40, sweepGoods: goods });
    expect(now(g)).toMatchObject({ stockEvery: 7, saveForTop: 25, stockBelowGain: 2.5, stockGoods: goods, sweepGain: 3.3, keepZoom: 1, onlyFree: true, withinTopple: 40, sweepGoods: goods });
    slide(g, { packGain: undefined });
    expect(now(g).packGain).toBeUndefined();
  });

  it('"Leave the Topple to you": Auto-Topple waits in the first loop with so many shelves', () => {
    const g = inLot();
    const { loops } = g.houses[0]!.spec;
    const shelves = loops.at(-1)!.shelves;
    patch(g, { stopAtShelves: shelves });
    const first = loops.findIndex((l) => l.shelves >= shelves);
    expect(now(g).stopAtLoop).toBe(first - 1);
    g.advance(48 * 3600);
    expect(g.houses[0]!.s.loop).toBe(first);
    patch(g, { stopAtShelves: null });
    expect(now(g).stopAtLoop).toBeUndefined();
  });

  it('Taste List: takes what is on it, leaves the rest to you', () => {
    for (const mode of ['listed', 'empty', 'off'] as const) {
      const g = inLot();
      const { drafts } = g.houses[0]!.spec;
      if (mode !== 'empty') patch(g, { taste: [...drafts.pool] });
      if (mode === 'off') off(g, 'au_habits');
      const { s } = g.houses[0]!; // the state of this house, also after it is finished
      const before = s.habits.length;
      for (let sec = 0; sec < 6 * 3600 && !s.loop && !s.done; sec += 5) g.advance(5);
      expect(s.loop).toBe(1); // the Topple brings Habits to choose from
      if (mode === 'listed') { expect(s.drafts).toHaveLength(0); expect(s.habits.length).toBeGreaterThan(before); }
      else { expect(s.drafts.length).toBeGreaterThan(0); expect(s.habits).toHaveLength(before); }
    }
  });

  it('House Rules seat the plan of the trait, and only while they are on', () => {
    for (const on of [true, false]) {
      const g = game();
      const { offer } = metaViews(g).offers()[0]!;
      patch(g, { plans: [{ name: 'One', plan: PLAN }], planByTrait: { [offer.majors[0]!]: 0 } });
      g.s.households[0]!.plan = [];
      if (!on) off(g, 'au_traitplans');
      press(g, { type: 'build', hh: 0, order: { kind: 'lot', offer } as HouseOrder });
      expect(seated(g)).toBe(on);
    }
  });
});

describe('between houses', () => {
  it("House Hunter's List: ranked majors first, never more pips than allowed", () => {
    const g = game();
    const drawn = g.s.run.slots.find((x) => x.offers.length > 1)!.offers;
    // three cards that differ in both, whatever this street has drawn; the one to be taken is never the first
    const offers = drawn.map((o, i) => ({ ...o, majors: [(['tr_night', 'tr_carpet', 'tr_glass'] as const)[i]!], pips: 5 - i }));
    expect(offers).toHaveLength(3);
    g.s.auto.on.au_house = true;
    const want = offers.at(-1)!;
    patch(g, { houseList: { majors: [...want.majors], maxPips: 6 } });
    expect(pickCard(g, offers)?.majors).toEqual(want.majors);
    const least = Math.min(...offers.map((o) => o.pips));
    patch(g, { houseList: { majors: [], maxPips: least } });
    expect(pickCard(g, offers)!.pips).toBe(least);
  });

  it('Standing Orders: the first one that fits gives plan and slider; a switched off order does nothing', () => {
    for (const on of [true, false]) {
      const g = game();
      const { offer } = metaViews(g).offers()[0]!;
      g.s.households[0]!.plan = [];
      patch(g, { plans: [{ name: 'One', plan: PLAN }], orders: [{ on, if: { trait: offer.majors[0]! }, then: { plan: 0, sweepGain: 4 } }] });
      press(g, { type: 'build', hh: 0, order: { kind: 'lot', offer } as HouseOrder });
      expect(now(g).sweepGain).toBe(on ? 4 : g.s.auto.policy.sweepGain);
      expect(seated(g)).toBe(on);
    }
  });

  it('Tower after Tower: the next one starts by itself, until it is switched off', () => {
    for (const on of [true, false]) {
      const g = game();
      press(g, { type: 'build', hh: 1, order: { kind: 'tower' } });
      press(g, { type: 'repeatTower', hh: 1, on });
      const had = g.s.town.towers;
      for (let i = 0; i < 400 && g.s.town.towers === had; i++) g.advance(3600);
      expect(g.s.town.towers).toBe(had + 1);
      expect(g.s.households[1]!.order?.kind).toBe(on ? 'tower' : undefined);
    }
  });

  it('Autopilot replays the houses on its list, one after the other', () => {
    const g = game();
    const lots = g.s.history.filter((x) => x.kind === 'lot').slice(0, 2).map((x) => x.id);
    expect(lots).toHaveLength(2);
    patch(g, { autopilot: { on: true, hh: 1, lots } });
    g.advance(1);
    expect(g.s.households[1]!.order).toMatchObject({ kind: 'again', lot: lots[0] });
    expect(g.s.auto.autopilot.lots).toEqual([lots[1]]);
  });

  it('while you are away the front house goes on, whatever the switches say', () => {
    const g = inLot();
    for (const id of ['au_stock', 'au_topple', 'au_sweep', 'reflex']) off(g, id);
    press(g, { type: 'presence', away: true });
    expect(policyOf(g, 0)).toMatchObject({ stock: true, top: true, topple: true, sweep: false });
  });
});
