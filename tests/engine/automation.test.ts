// What the machine does with every setting of a Policy, and that its plans are legal and good enough to choose from.
import { describe, expect, it } from 'vitest';
import { goalEta, sweepGain } from '../../src/engine/house/automation.ts';
import type { HabitId, HouseEvent, HouseSpec, Policy } from '../../src/engine/types.ts';
import {
  candidatePlans, catSheets, estimateHouse, estimateLoop, House, kit, loopList, LOOKAHEAD, MANUAL, PLAN, rankPlans, rich, RULE_HOUSES, source, spec,
} from '../helpers.ts';

type Note = HouseEvent & { t: number; h: { cash: number; zoom: number; items: number[]; left: number; packed: number } };

/** Plays a house and notes every event with the state right after it. */
function run(policy: Partial<Policy>, over: Partial<HouseSpec> = {}, until = 4000): { h: House; log: Note[] } {
  const h = House.start(spec(over), { ...LOOKAHEAD, ...policy });
  h.setPlan(PLAN, true);
  const log: Note[] = [];
  h.emit = (e) => log.push({
    ...e, t: h.s.at, h: { cash: h.s.cash, zoom: h.s.zoom, items: [...h.s.items], left: goalEta(h), packed: h.s.packed.filter(Boolean).length },
  });
  while (!h.s.done && h.next <= until) h.step();
  return { h, log };
}
const of = <T extends HouseEvent['type']>(log: Note[], type: T) => log.filter((e): e is Note & Extract<HouseEvent, { type: T }> => e.type === type);

describe('stock', () => {
  it('stockGoods: only these shelves', () => {
    const { log, h } = run({ stockGoods: [true, false, true] });
    const goods = new Set(of(log, 'buy').map((e) => e.goods));
    expect(goods.has(1)).toBe(false);
    expect(goods.has(0) && goods.has(2)).toBe(true);
    expect(h.s.loop).toBeGreaterThan(0);
  });

  it('stockEvery: rounds with a pause between them, in batches', () => {
    const { log } = run({ stockEvery: 25 });
    const times = [...new Set(of(log, 'buy').map((e) => e.t))];
    for (let i = 1; i < times.length; i++) expect(times[i]! - times[i - 1]!).toBeGreaterThanOrEqual(25 - 1e-9);
    expect(Math.max(...of(log, 'buy').map((e) => e.count))).toBeGreaterThan(3);
  });

  it('saveForTop: nothing but the goal in the last seconds', () => {
    const count = (saveForTop: number) => of(run({ saveForTop, sweep: false }).log, 'buy').filter((e) => e.goods < 4 && e.t < 400).length;
    expect(count(120)).toBeLessThan(count(0));
  });

  it('stockBelowGain: a shelf that is ripe for a Sweep is left alone', () => {
    const { h, log } = run({ stockBelowGain: 1.5, sweep: false });
    expect(of(log, 'buy').length).toBeGreaterThan(5);
    const other = run({ sweep: false }).h;
    expect(h.s.log[0]!.maxItems).toBeLessThan(other.s.log[0]!.maxItems);
  });

  it('top false: waits; topple false: the goal is full and stays; stopAtLoop: goes no further', () => {
    expect(run({ top: false }).h.s.items[4]).toBe(0);
    const full = run({ topple: false }).h;
    expect([full.s.loop, full.s.items[4]]).toEqual([0, full.need]);
    expect(run({ stopAtLoop: 1 }).h.s.loop).toBe(2);
  });
});

describe('Sweep', () => {
  it('sweepGain: never below the slider', () => {
    for (const least of [1.1, 2.5]) {
      const seen = of(run({ sweepGain: least, packGain: undefined }).log, 'sweep').map((e) => e.gain);
      expect(seen.length).toBeGreaterThan(0);
      expect(Math.min(...seen)).toBeGreaterThan(least);
    }
  });

  it('sweepGoods and keepZoom', () => {
    const { log } = run({ sweepGoods: [true, false, true, true, true, true, true, true], packGain: undefined, keepZoom: 1 });
    const sweeps = of(log, 'sweep');
    expect(sweeps.length).toBeGreaterThan(0);
    expect(sweeps.map((e) => e.goods)).not.toContain(1);
    expect(Math.min(...sweeps.map((e) => e.h.zoom))).toBeGreaterThan(1 - 1e-9);
  });

  it('onlyWhenFull: Reflex waits for a full bank', () => {
    const { log } = run({ onlyWhenFull: true, packGain: undefined });
    const sweeps = of(log, 'sweep');
    expect(sweeps.length).toBeGreaterThan(0);
    for (const e of sweeps) expect(e.h.zoom).toBeCloseTo(1, 9); // 2 - 1
  });

  it('onlyFree: only at dawn; withinTopple: only just before the Topple', () => {
    expect(of(run({ onlyFree: true }).log, 'sweep')).toEqual([]);
    const dawn = run({ onlyFree: true }, { sources: [source({ night: { day: 30, night: 90 } })] });
    expect(of(dawn.log, 'sweep').length).toBeGreaterThan(0);
    expect(dawn.h.s.zoom).toBeGreaterThanOrEqual(2);
    const late = of(run({ withinTopple: 60, packGain: undefined, sweepGain: 1.1 }).log, 'sweep');
    expect(late.length).toBeGreaterThan(0);
    expect(of(run({ packGain: undefined, sweepGain: 1.1 }).log, 'sweep').length).toBeGreaterThan(late.length);
  });

  it('packGain: boxes once the goal is paid for, each shelf once, not in the last loop', () => {
    const { log, h } = run({ sweepGain: 1e9 });
    const sweeps = of(log, 'sweep');
    expect(sweeps.length).toBeGreaterThan(3);
    expect(h.s.done).toBe(true);
    expect(h.s.log.at(-1)!.sweeps).toBe(0);
    for (const e of sweeps) expect(e.h.packed).toBeGreaterThan(0);
    expect(of(run({ sweepGain: 1e9, packGain: undefined }).log, 'sweep')).toEqual([]);
    expect(of(run({ sweepGain: 1e9 }, { base: { pack: 0 } }).log, 'sweep')).toEqual([]);
  });

  it('packing does not hold back an ordinary Sweep that is ready earlier', () => {
    const h = rich();
    h.s.cash = 0;
    h.s.items[h.top] = 1;
    h.s.vanAt = 50;
    h.stock(0, 1);
    h.s.items[0] = 60;
    h.setPolicy({ ...MANUAL, sweep: true, packGain: 1.5 });
    expect(h.move).toMatchObject({ kind: 'sweep', goods: 0, at: 0 });
  });

  it('the gain counts Splash and Domino, the Knead it interrupts, and nothing on a shelf that does not count', () => {
    const h = rich({ habits: ['hb_sw2'] });
    h.stock(1, 20);
    const alone = sweepGain(h, 1);
    h.stock(0, 20);
    expect(sweepGain(h, 1)).toBeGreaterThan(alone * 1.5);
    const before = sweepGain(h, 3);
    h.stock(3, 20);
    h.runTo(100);
    expect(sweepGain(h, 3)).toBeLessThan(h.rubbleAfter(3));
    expect(before).toBeGreaterThan(0);
    const doors = rich({ sources: [kit('tr_doors')] });
    doors.stock(4 - 1, 20);
    doors.unplace('cat_biscuit');
    expect(sweepGain(doors, 3)).toBeLessThanOrEqual(1);
  });
});

describe('rules that a machine would play badly', () => {
  it('Glass: a Sweep closes the shelf, so it comes in the last minute', () => {
    const { log } = run({}, RULE_HOUSES.glass());
    const sweeps = of(log, 'sweep').filter((e) => e.how === 'auto');
    expect(sweeps.length).toBeGreaterThan(0);
    for (const e of sweeps) expect(e.h.left).toBeLessThanOrEqual(60 + 1e-6);
  });

  it('few purchases: in batches, and enough of them left for the Topple', () => {
    const { h, log } = run({}, { ...RULE_HOUSES.buyLimit(), ...{ loops: loopList([5, 5], 1, () => 4, () => 0.5) } }, 20_000);
    expect(h.s.done).toBe(true);
    expect(of(log, 'buy').some((e) => e.count > 1)).toBe(true);
  });

  it('a pause after every purchase: the biggest batch the savings allow', () => {
    const { log } = run({}, RULE_HOUSES.buyCooldown());
    const buys = of(log, 'buy').filter((e) => e.goods < 4);
    expect(buys.reduce((sum, e) => sum + e.count, 0) / buys.length).toBeGreaterThan(1.5);
  });

  it('Hand Luggage: with a full house, sweeping cheap things is worth more than their rubble', () => {
    const h = rich(RULE_HOUSES.itemLimit());
    h.stock(0, 40);
    const before = sweepGain(h, 0);
    h.stock(1, 'max');
    expect(h.whyStock(2)).toBe('limit');
    expect(sweepGain(h, 0)).toBeGreaterThan(before * 2);
  });

  it('a refund is at most the price', () => {
    const cats = catSheets(['cat_pudding']);
    cats.cat_pudding = { ...cats.cat_pudding!, sweepCost: 0.1, sweepRefund: 0.9 };
    const h = rich({ cats, sources: [source({}, { mul: { sweepCost: 0.1 } })] });
    h.setPlan([{ cat: 'cat_pudding', pos: 0, posture: 'shove' }]);
    h.stock(0, 30);
    const { zoom } = h.s;
    expect(h.sweep(0).ok).toBe(true);
    expect(h.s.zoom).toBeLessThanOrEqual(zoom);
  });
});

describe('plans', () => {
  it('rankPlans: played to the Topple, fastest first, and nothing changes in the house', () => {
    const h = House.start(spec({}), LOOKAHEAD);
    const before = structuredClone(h.s);
    const list = rankPlans(h, 0, 12);
    expect(h.s).toEqual(before);
    expect(list).toHaveLength(12);
    for (let i = 1; i < list.length; i++) expect(list[i]!.sec).toBeGreaterThanOrEqual(list[i - 1]!.sec);
    expect(list[0]!.sec).toBe(estimateLoop(h, list[0]!.plan, 0).sec);
  });

  const cats = catSheets(['cat_pudding', 'cat_professor', 'cat_dumpling', 'cat_biscuit', 'cat_noodle', 'cat_duchess', 'cat_tank']);
  const shape = (posts: number, over: Partial<HouseSpec> = {}) => House.start(spec({ cats, loops: loopList([6, 8], 1, () => posts), ...over }));

  it.each(Object.keys(RULE_HOUSES))('legal and different under %s, also in the second loop', (name) => {
    const over = RULE_HOUSES[name as keyof typeof RULE_HOUSES]();
    const h = House.start(spec({ cats, ...over }), LOOKAHEAD);
    for (let loop = 0; loop < 2 && !h.s.done; loop++) {
      const plans = candidatePlans(h);
      expect(plans.length).toBeGreaterThan(0);
      expect(plans.length).toBeLessThanOrEqual(36);
      for (const plan of plans) expect(h.whyPlan(plan)).toBe(null);
      expect(new Set(plans.map((p) => JSON.stringify([...p].sort((a, b) => a.pos - b.pos)))).size).toBe(plans.length);
      expect(h.setPlan(plans[0]!).ok).toBe(true);
      while (!h.s.done && h.s.loop === loop) h.step();
    }
  });

  it('one to six posts; the limit is a limit; the first ones differ in their postures', () => {
    for (const posts of [1, 2, 3, 4, 5, 6]) {
      const plans = candidatePlans(shape(posts), 24);
      expect(plans.length).toBeGreaterThan(3);
      expect(plans.length).toBeLessThanOrEqual(24);
      for (const p of plans) expect(p).toHaveLength(posts);
    }
    const mix = candidatePlans(shape(5)).slice(0, 8).map((p) => p.map((q) => q.posture).sort().join());
    expect(new Set(mix).size).toBe(8);
  });

  it('nothing changes in the house that is asked', () => {
    const h = shape(5);
    h.setPlan(PLAN);
    h.runTo(100);
    const before = structuredClone(h.s);
    candidatePlans(h);
    estimateLoop(h, PLAN, 100);
    expect(h.s).toEqual(before);
  });
});

describe('estimates', () => {
  it('a house with a kit is faster than without; the Habits can be given; a lost house is not finished', () => {
    const start = (sources: HouseSpec['sources']) => House.start(spec({ sources }));
    const habits: HabitId[] = ['hb_sh3', 'hb_st2', 'hb_sw3'];
    const bare = estimateHouse(start([]), PLAN, LOOKAHEAD, 40_000, habits);
    const strong = estimateHouse(start([kit('key_a2'), kit('in_quartet')]), PLAN, LOOKAHEAD, 40_000, habits);
    expect(bare.finished && strong.finished).toBe(true);
    expect(strong.sec).toBeLessThan(bare.sec);
    expect(estimateHouse(start([source({ timeLimit: { sec: 60 } })]), PLAN)).toMatchObject({ finished: false });
    expect(estimateHouse(start([]), PLAN, MANUAL, 1000)).toEqual({ sec: 1000, finished: false });
  });

  it('a plan that a rule forbids is played as far as it goes', () => {
    const e = estimateHouse(House.start(spec(RULE_HOUSES.rotation())), PLAN);
    expect(e.finished).toBe(true);
  });
});
