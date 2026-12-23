// One behavioural test per named rule. Numbers are the test's own, not those of the content.
import { describe, expect, it } from 'vitest';
import { SHELVES } from '../../src/content/index.ts';
import { NEVER } from '../../src/engine/sheet.ts';
import type { CatId, HouseSpec, Placement, RuleParams } from '../../src/engine/types.ts';
import { AUTO, kit, LOOKAHEAD, catSheets, explainIncome, House, houseView, loopList, PLAN, rich, RULE_HOUSES, source, spec } from '../helpers.ts';

const using = (rules: Partial<RuleParams>, over: Partial<HouseSpec> = {}) => rich({ sources: [source(rules)], ...over });
const major = (rules: Partial<RuleParams>, over: Partial<HouseSpec> = {}) => rich({ sources: [source(rules, {}, true)], ...over });
const cat = (h: House, id: CatId) => h.s.posts.find((p) => p.cat === id)!;
/** Pays the goal at once and Topples. */
const finish = (h: House) => { h.s.items[h.top] = h.need; h.refresh(); const r = h.topple(); h.s.cash = 1e60; h.refresh(); return r; };
const free = (h: House) => { h.s.zoom = 100; h.refresh(); };
const at = (h: House, t: number) => { h.runTo(t); h.settle(t); h.refresh(); };

it('every rule has a house in the exactness test', () => {
  for (const [name, over] of Object.entries(RULE_HOUSES)) expect(House.start(spec(over())).rules.map((r) => r.name)).toContain(name);
});

describe('majors', () => {
  it('heat: too few Naps, almost no push', () => {
    const h = using({ heat: { napShare: 0.5, push: 0.01 } });
    const cold = h.product(null);
    expect(h.income).toBeCloseTo(cold * 0.01, 12); // 1 of 4
    h.place({ cat: 'cat_pudding', pos: 1, posture: 'nap' }); // 2 of 4
    expect(h.income).toBe(h.product(null));
    h.unplace('cat_pudding');
    h.unplace('cat_biscuit'); // 1 of 2
    expect(h.income).toBe(h.product(null));
  });

  it('sweepOrder: steps of two, then the ones left out, then again; from the top; upside down', () => {
    const order = (over: Partial<HouseSpec>, from: 'bottom' | 'top', step: number, n: number) => {
      const h = using({ sweepOrder: { from, step } }, over);
      const out: number[] = [];
      for (let i = 0; i < n; i++) {
        free(h);
        for (let g = 0; g < h.top; g++) h.stock(g, 5 + i);
        const g = h.goodsAt.find((x) => !h.whySweep(x))!;
        out.push(h.placeOf[g]!);
        expect(houseView(h, 0).shelves[h.placeOf[g]!]!.marks).toEqual(['next']);
        h.sweep(g);
      }
      return { out, rounds: h.s.rec.rounds };
    };
    const seven = { loops: loopList([7, 8], 1, () => 4) };
    expect(order(seven, 'bottom', 2, 8)).toEqual({ out: [0, 2, 4, 1, 3, 5, 0, 2], rounds: 1 });
    expect(order(seven, 'top', 1, 7)).toEqual({ out: [5, 4, 3, 2, 1, 0, 5], rounds: 1 });
    expect(order({}, 'bottom', 2, 5)).toEqual({ out: [0, 2, 1, 3, 0], rounds: 1 });
    expect(order({ reversed: true }, 'bottom', 1, 5)).toEqual({ out: [1, 2, 3, 4, 1], rounds: 1 }); // the goal is at the bottom
  });

  it('sweepStop: 15 s without income after a Sweep; a second one does not add up', () => {
    const h = using({ sweepStop: { sec: 15 } });
    free(h);
    h.stock(0, 5);
    h.stock(1, 5);
    h.sweep(0);
    expect(h.income).toBe(0);
    at(h, 10);
    h.sweep(1);
    at(h, 24.9);
    expect(h.income).toBe(0);
    h.runTo(25);
    expect(h.income).toBeGreaterThan(0);
  });

  it('idle: Shove does nothing, except for Boo', () => {
    const h = major({ idle: { posture: 'shove' } }, { cats: catSheets(['cat_pudding', 'cat_boo']) });
    h.stock(0, 10);
    h.stock(1, 10);
    h.setPlan([{ cat: 'cat_pudding', pos: 0, posture: 'shove' }, { cat: 'cat_boo', pos: 1, posture: 'shove' }]);
    expect(h.effect(cat(h, 'cat_pudding'))).toBe(1);
    expect(h.effect(cat(h, 'cat_boo'))).toBeCloseTo(1 + 0.04 * 2 * 10, 12);
    expect(h.place({ cat: 'cat_pudding', pos: 0, posture: 'knead' }).ok).toBe(true);
  });

  it('noPack: a Sweep after the first top item packs nothing, by hand or by the machine, and the view names the trait', () => {
    const play = (sources: HouseSpec['sources']) => {
      const h = rich({ sources });
      h.stock(1, 10);
      h.stock(h.top, 1);
      h.sweep(1);
      return h;
    };
    const free = play([source({ glass: { exp: 1.3 } })]);
    expect(free.s.packed[1]).toBe(true);
    expect(houseView(free, 0)).toMatchObject({ packing: true, packBlockedBy: null });
    const h = play([kit('tr_glass')]);
    expect(h.s.rubble[1]).toBeGreaterThan(1);
    expect(h.s.packed).not.toContain(true);
    expect(houseView(h, 0)).toMatchObject({ packing: false, packBlockedBy: 'tr_glass' });
    h.s.items[h.top] = h.need;
    h.topple();
    expect(h.s.rubble[1]).toBe(1);

    const auto = House.start(spec({ sources: [kit('tr_glass')] }), LOOKAHEAD);
    auto.setPlan(PLAN, true);
    while (!auto.s.done) {
      auto.step();
      expect(auto.s.packed).not.toContain(true);
      if (auto.lastLoop) expect(auto.packBlockedBy).toBe(null); // nothing to pack for
    }
  });

  it('glass: a fixed exponent whatever the kit says, and the shelf is closed until the Topple', () => {
    const h = rich({ sources: [source({ glass: { exp: 1.3 } }, { add: { sAdd: 0.2 } })] });
    h.stock(0, 10);
    h.sweep(0);
    expect(h.s.rubble[0]).toBeCloseTo(SHELVES[0]!.v ** 13, 9);
    expect(h.stock(0, 1)).toEqual({ ok: false, why: 'closed' });
    expect(h.sweep(0)).toEqual({ ok: false, why: 'closed' });
    finish(h);
    expect(h.s.log[0]!.closed).toBe(1);
    expect(h.stock(0, 1).ok).toBe(true);
  });

  it('music: everybody one up, the top cat to the bottom, Knead restarts; a new loop starts from the plan, because the plan belongs to the player (rule changed by D-030)', () => {
    const h = using({ music: { every: 45 } });
    h.runTo(44);
    expect(cat(h, 'cat_biscuit').step).toBeGreaterThan(0);
    h.runTo(45);
    expect(h.s.posts.map((p) => p.pos)).toEqual([2, 3, 4, 1]);
    expect(cat(h, 'cat_biscuit').step).toBe(0);
    h.runTo(90);
    expect(h.s.posts.map((p) => p.pos)).toEqual([3, 4, 0, 2]);
    finish(h);
    expect(h.s.posts.map((p) => p.pos)).toEqual([1, 2, 3, 0]);
    expect(h.s.plan.map((p) => p.pos)).toEqual([1, 2, 3, 0]);
  });

  it('doors and wetPaint: opposite halves of the same shelves', () => {
    const doors = using({ doors: {} });
    const paint = using({ wetPaint: {} });
    const counts = (h: House) => [0, 1, 2, 3, 4].map((g) => h.shelfCounts(g));
    expect(counts(doors)).toEqual([true, true, true, true, false]);
    expect(counts(paint)).toEqual([false, false, false, false, true]);
    doors.stock(0, 5);
    const with0 = doors.income;
    doors.unplace('cat_dumpling');
    expect(doors.income).toBeCloseTo(with0 / SHELVES[0]!.v ** 5, 9);
  });

  it('noise: 12 purchases bring the Vacuum, slow ones do not; then it rests', () => {
    const h = using({ noise: { limit: 12, decay: 3, stop: 8, rest: 30 } });
    h.s.rubble[0] = 5;
    h.runTo(20);
    at(h, 20);
    expect(cat(h, 'cat_biscuit').step).toBeGreaterThan(0);
    for (let i = 0; i < 11; i++) h.stock(0, 1);
    expect(houseView(h, 20).gauges[0]).toMatchObject({ value: 11, max: 12 });
    expect(houseView(h, 26).gauges[0]!.value).toBeCloseTo(9, 9);
    h.stock(0, 1);
    expect(h.s).toMatchObject({ rec: { vacuums: 1 } });
    expect(h.s.rubble[0]).toBe(1);
    expect(cat(h, 'cat_biscuit').step).toBe(0);
    expect(h.income).toBe(0);
    for (let i = 0; i < 20; i++) h.stock(1, 1); // it rests: no noise
    expect(h.s.rec.vacuums).toBe(1);
    h.runTo(28);
    expect(h.income).toBeGreaterThan(0);
    at(h, 50);
    h.stock(0, 1);
    expect(houseView(h, 50).gauges[0]!.value).toBe(1);
    // one purchase every 3 s: silence
    const slow = using({ noise: { limit: 3, decay: 3, stop: 8, rest: 30 } });
    for (let t = 0; t < 100; t += 3) { at(slow, t); slow.stock(0, 1); }
    expect(slow.s.rec.vacuums).toBe(0);
  });

  it('noise: the automation buys in batches and keeps the Vacuum away', () => {
    const h = House.start(spec(RULE_HOUSES.noise()), AUTO);
    h.setPlan(PLAN, true);
    while (!h.s.done) h.step();
    expect(h.s.log.map((l) => l.vacuums)).toEqual([0, 0, 0, 0]);
  });

  it('watched: only next to a Stare cat; a Stare cat only next to another one; Boo needs nobody', () => {
    const cats = catSheets(['cat_pudding', 'cat_professor', 'cat_dumpling', 'cat_boo']);
    const h = major({ watched: {} }, { cats });
    for (const g of [0, 1, 2, 3]) h.stock(g, 5);
    const works = (plan: Placement[]) => { expect(h.setPlan(plan).ok).toBe(true); return h.s.posts.map((p) => h.works(p)); };
    expect(works([{ cat: 'cat_pudding', pos: 0, posture: 'shove' }, { cat: 'cat_professor', pos: 2, posture: 'stare' }])).toEqual([false, false]);
    expect(works([
      { cat: 'cat_pudding', pos: 0, posture: 'shove' }, { cat: 'cat_professor', pos: 1, posture: 'stare' },
      { cat: 'cat_dumpling', pos: 2, posture: 'stare' }, { cat: 'cat_boo', pos: 4, posture: 'shove' },
    ])).toEqual([true, true, true, true]);
    expect(h.look(h.s.posts[0]!)).toBeCloseTo(1 + 0.5 * 1.3, 12);
  });

  it('night: by day free Sweeps, one per shelf, and no pushing; by night the reverse; three in one day are counted', () => {
    const h = using({ night: { day: 30, night: 90 } });
    for (const g of [0, 1, 2]) h.stock(g, 10);
    const { zoom } = h.s;
    expect(h.income).toBe(0);
    for (const g of [0, 1, 2]) expect(h.sweep(g).ok).toBe(true);
    expect(h.s.zoom).toBe(zoom);
    h.stock(0, 20);
    expect(h.sweep(0)).toEqual({ ok: false, why: 'limit' });
    h.runTo(30);
    expect(h.income).toBeGreaterThan(0);
    expect(h.sweep(0)).toEqual({ ok: false, why: 'night' });
    h.runTo(120);
    expect(h.sweep(0).ok).toBe(true);
    expect(h.s.rec.dawns3).toBe(1);
    const late = using({ night: { day: 30, night: 90, startNight: true } });
    late.stock(0, 5);
    expect(late.sweep(0)).toEqual({ ok: false, why: 'night' });
    late.runTo(90);
    expect(late.sweep(0).ok).toBe(true);
  });
});

describe('minors, laws and boons', () => {
  it('tom: takes the biggest rubble; at half strength its root stays', () => {
    const src = source({ tom: { every: 75 } });
    const run = (power: number) => {
      const h = rich({ sources: [{ ...src, power }] });
      h.s.rubble[1] = 9;
      h.s.rubble[2] = 4;
      h.runTo(75);
      return h.s.rubble.slice(0, 3);
    };
    expect(run(1)).toEqual([1, 1, 4]);
    expect(run(0.5)).toEqual([1, 3, 4]);
  });

  it('dash: one Zoomies, push x4 for 30 s; a second one starts the time again; of two sources the stronger counts', () => {
    const h = rich({ sources: [source({ dash: { push: 2, sec: 30 } }), source({ dash: { push: 4, sec: 30 } })] });
    const calm = h.income;
    expect(h.dash().ok).toBe(true);
    expect(h.income).toBeCloseTo(calm * 4, 9);
    expect(h.s.zoom).toBe(1);
    expect(houseView(h, 10).dash).toEqual({ push: 4, left: 20, why: null });
    at(h, 20);
    expect(h.dash().ok).toBe(true);
    expect(h.dash()).toEqual({ ok: false, why: 'zoom' });
    at(h, 49);
    expect(explainIncome(h).find((f) => f.kind === 'rule')!.value).toBe(4);
    at(h, 50);
    expect(explainIncome(h).find((f) => f.kind === 'rule')).toBeUndefined();
    expect(h.s.rec.sweeps).toBe(0); // not a Sweep
    expect(rich().dash()).toEqual({ ok: false, why: 'locked' });
  });

  it('dash: the automation uses a full bank, but only when no Sweep is worth it', () => {
    const count = (rules: Partial<RuleParams>) => {
      const h = House.start(spec({ sources: [source(rules)] }), AUTO);
      const seen = { dash: 0, sweep: 0 };
      h.emit = (e) => { if (e.type === 'dash' || e.type === 'sweep') seen[e.type]++; };
      h.setPlan(PLAN, true);
      while (!h.s.done) h.step();
      return seen;
    };
    const law = count({ noSweep: {}, dash: { push: 4, sec: 30 } });
    expect(law.sweep).toBe(0);
    expect(law.dash).toBeGreaterThan(4);
    const boon = count({ dash: { push: 2, sec: 30 } });
    expect(boon.sweep).toBeGreaterThan(boon.dash);
  });

  it('noSweep: no Sweep by hand, by machine or by Echo', () => {
    const h = using({ noSweep: {}, echo: { delay: 15, down: false } });
    h.stock(0, 10);
    expect(h.sweep(0)).toEqual({ ok: false, why: 'rule' });
    h.chainSweep(0);
    expect(h.s.items[0]).toBe(10);
  });

  it('landing: half the items and all rubble stay, Zoomies only come from Topples, at most 6; Fresh Start does nothing', () => {
    const h = rich({ ...RULE_HOUSES.landing(), habits: ['hb_na5'], loops: loopList([4, 8], 1, () => 4) });
    expect(h.charge).toBe(0);
    h.stock(0, 11);
    h.stock(1, 10);
    h.sweep(1);
    const rubble = h.s.rubble[1]!;
    finish(h);
    expect(h.s.zoom).toBe(4); // 2 - 1 + 3
    expect(h.s.items.slice(0, 5)).toEqual([5, 0, 0, 1, 0]); // also half of the old goal; the new one is empty
    expect(h.s.rubble[1]).toBe(rubble);
    finish(h);
    expect(h.s.zoom).toBe(6);
    expect(h.s.items.slice(0, 6)).toEqual([2, 0, 0, 0, 1, 0]);
  });

  it('dough: full at the start, one step less every 10 s, a Sweep refreshes the shelf; moving away and back does not', () => {
    const h = using({ dough: { every: 10 } });
    const kneader = () => cat(h, 'cat_biscuit');
    expect(kneader().step).toBe(20);
    at(h, 35);
    expect(kneader().step).toBe(17);
    h.place({ cat: 'cat_biscuit', pos: 4, posture: 'knead' });
    h.place({ cat: 'cat_biscuit', pos: 3, posture: 'knead' });
    expect(kneader().step).toBe(17);
    h.stock(3, 5);
    h.sweep(3);
    expect(kneader().step).toBe(20);
    at(h, 44.9);
    expect(kneader().step).toBe(20);
    at(h, 45);
    expect(kneader().step).toBe(19);
    at(h, 400);
    expect(kneader().step).toBe(0);
  });

  it('dough: "starts N steps higher" raises the cap by N, from the kit, a Habit in the middle of a loop, and the cat', () => {
    const cats = catSheets(['cat_biscuit', 'cat_pudding']);
    cats.cat_biscuit = { ...cats.cat_biscuit!, kneadStart: 3 };
    const h = major({ dough: { every: 10 } }, { cats, sources: [source({ dough: { every: 10 } }), source({}, { add: { kneadStart: 6 } })] });
    h.setPlan([{ cat: 'cat_biscuit', pos: 0, posture: 'knead' }, { cat: 'cat_pudding', pos: 1, posture: 'knead' }]);
    expect([cat(h, 'cat_biscuit').step, cat(h, 'cat_pudding').step]).toEqual([29, 26]);
    expect(houseView(h, 0).cats.map((c) => c.stepCap)).toEqual([29, 26]);
    at(h, 25);
    h.takeHabit('hb_kn3');
    expect([cat(h, 'cat_biscuit').step, cat(h, 'cat_pudding').step]).toEqual([35, 32]);
    h.stock(0, 5);
    h.sweep(0);
    expect(cat(h, 'cat_biscuit').step).toBe(37);
  });
});

describe('customs, capitals, Dares and Quick Calls', () => {
  it('rations: nothing charges, each loop starts with 3, unused ones are kept but not added', () => {
    const h = using({ rations: { perLoop: 3 } }, { habits: ['hb_na5'] });
    expect(h.s.zoom).toBe(3);
    at(h, 300);
    expect(h.s.zoom).toBe(3);
    h.stock(0, 5);
    h.sweep(0);
    finish(h);
    expect(h.s.zoom).toBe(3);
  });

  it('tide: a flooded shelf keeps everything and gives nothing; the Stare on it is blind', () => {
    const h = using({ tide: { every: 60 } });
    at(h, 60);
    h.stock(2, 5);
    const stare = h.look(cat(h, 'cat_biscuit'));
    at(h, 120); // now place 2 is under water
    expect(h.stock(2, 1)).toEqual({ ok: false, why: 'flooded' });
    expect(h.s.items[2]).toBe(5);
    expect(explainIncome(h).some((f) => f.goods === 2)).toBe(false);
    expect(stare).toBeGreaterThan(1);
    expect(h.look(cat(h, 'cat_biscuit'))).toBe(1);
  });

  it('echo: both ways, passes empty shelves, ends below the goal, never starts another echo', () => {
    const h = using({ echo: { delay: 15, down: true } }, { loops: loopList([6, 8], 1, () => 4) });
    for (const g of [0, 2, 4]) h.stock(g, 5);
    h.sweep(2);
    const items = () => h.s.items.slice(0, 5);
    at(h, 15);
    expect(items()).toEqual([5, 0, 0, 0, 5]);
    at(h, 30);
    expect(items()).toEqual([0, 0, 0, 0, 0]);
    expect(h.s.rec.sweeps).toBe(3);
    expect(h.rules.map((r) => h.ruleState(r).at)).toEqual([NEVER]);
  });

  it('itemLimit: 13 per open shelf in total, the goal shelf may always be ordered', () => {
    const h = using({ itemLimit: { perShelf: 13 } });
    h.stock(0, 40);
    h.stock(1, 40);
    expect(h.s.items[1]).toBe(25);
    expect(h.stock(2, 1)).toEqual({ ok: false, why: 'limit' });
    expect(h.stock(h.top, 1).ok).toBe(true);
    h.sweep(0);
    expect(h.stock(2, 1).ok).toBe(true);
  });

  it('rotation: no cat repeats posture and shelf; the plan falls back in order and comes back when it may', () => {
    const h = using({ rotation: { loops: 1 } });
    const postures = () => Object.fromEntries(h.s.posts.map((p) => [p.cat, p.posture]));
    const first = postures();
    finish(h);
    expect(h.whyPlace({ cat: 'cat_pudding', pos: 1, posture: 'shove' })).toBe('rule');
    expect(h.whyPlace({ cat: 'cat_pudding', pos: 2, posture: 'shove' })).toBe(null);
    expect(h.whyPlace({ cat: 'cat_biscuit', pos: 1, posture: 'shove' })).toBe(null);
    expect(postures()).toEqual({ cat_pudding: 'knead', cat_professor: 'shove', cat_biscuit: 'shove', cat_dumpling: 'shove' });
    finish(h);
    expect(postures()).toEqual(first);
    const two = using({ rotation: { loops: 2 } });
    finish(two);
    finish(two);
    expect(cat(two, 'cat_pudding').posture).toBe('stare');
    finish(two);
    expect(cat(two, 'cat_pudding').posture).toBe('shove');
  });

  it('rest: whoever worked sits out the next loop, a rested cat takes the place, then they change back', () => {
    const h = rich(RULE_HOUSES.rest());
    expect(h.place({ cat: 'cat_tank', pos: 4, posture: 'nap' })).toEqual({ ok: false, why: 'noPost' });
    h.unplace('cat_dumpling');
    h.place({ cat: 'cat_tank', pos: 0, posture: 'nap' }); // Dumpling was there for no time at all: he has not worked
    at(h, 10);
    finish(h);
    const team = h.s.posts.map((p) => p.cat);
    expect(team).toContain('cat_dumpling');
    for (const id of ['cat_pudding', 'cat_professor', 'cat_biscuit', 'cat_tank'] as CatId[]) {
      expect(team).not.toContain(id);
      expect(h.whyPlace({ cat: id, pos: 4, posture: 'nap' })).toBe('rule');
    }
    expect(team).toHaveLength(3); // seven cats, four tired
    expect(houseView(h, h.s.at).resting.sort()).toEqual(['cat_biscuit', 'cat_professor', 'cat_pudding', 'cat_tank']);
    at(h, 20);
    finish(h);
    expect(h.s.posts.map((p) => p.cat).sort()).toEqual(['cat_biscuit', 'cat_professor', 'cat_pudding', 'cat_tank']);
  });

  it('buyStop, buyLimit, buyCooldown: what a purchase costs besides money', () => {
    const stop = using({ buyStop: { sec: 4 } });
    stop.stock(0, 50);
    expect(stop.income).toBe(0);
    stop.runTo(4);
    expect(stop.income).toBeGreaterThan(0);

    const limit = using({ buyLimit: { perLoop: 3 } });
    for (let i = 0; i < 3; i++) expect(limit.stock(0, 5).ok).toBe(true);
    expect(limit.stock(0, 5)).toEqual({ ok: false, why: 'limit' });
    expect(limit.stock(limit.top, 1).ok).toBe(true);
    finish(limit);
    expect(limit.stock(0, 5).ok).toBe(true);

    const slow = using({ buyCooldown: { sec: 20 } });
    slow.stock(0, 5);
    expect(slow.stock(1, 1)).toEqual({ ok: false, why: 'cooldown' });
    slow.runTo(20);
    expect(slow.stock(1, 1).ok).toBe(true);
  });

  it('onePosture: one cat changes, all change', () => {
    const h = using({ onePosture: {} });
    expect(new Set(h.s.posts.map((p) => p.posture))).toEqual(new Set(['shove']));
    expect(h.place({ cat: 'cat_dumpling', pos: 4, posture: 'knead' }).ok).toBe(true);
    expect(new Set(h.s.posts.map((p) => p.posture))).toEqual(new Set(['knead']));
    expect(h.setPlan(PLAN)).toEqual({ ok: false, why: 'rule' });
  });

  it('noPosture: refused, replaced in a saved plan, and its Habits are not offered', () => {
    const h = using({ noPosture: { posture: 'stare' } }, { drafts: { ...spec().drafts, atStart: 3, cards: 12 } });
    expect(h.place({ cat: 'cat_professor', pos: 2, posture: 'stare' })).toEqual({ ok: false, why: 'rule' });
    expect(cat(h, 'cat_professor').posture).toBe('shove');
    expect(h.s.drafts.flatMap((d) => d.cards).filter((id) => id.startsWith('hb_st'))).toEqual([]);
  });

  it('exactSweeps: the Topple waits for the last one, one more is not possible, Domino included', () => {
    const h = using({ exactSweeps: { count: 3 } }, { habits: ['hb_sw2'] });
    free(h);
    const sweep = (g: number) => { h.stock(g, 10); h.stock(g - 1, 10); return h.sweep(g); };
    h.s.items[h.top] = h.need;
    sweep(1);
    expect(h.s.rec.sweeps).toBe(2);
    expect(h.topple()).toEqual({ ok: false, why: 'order' });
    sweep(3);
    expect(h.s.rec.sweeps).toBe(3); // Domino had to stop
    expect(h.sweep(2)).toEqual({ ok: false, why: 'limit' });
    expect(h.topple().ok).toBe(true);
  });

  it('exactSweeps: the automation finds its six Sweeps', () => {
    const h = House.start(spec(RULE_HOUSES.exactSweeps()), AUTO);
    h.setPlan(PLAN);
    while (!h.s.done) h.step();
    expect(h.s.log.map((l) => l.sweeps)).toEqual([6, 6, 6, 6]);
  });

  it('timeLimit: the house ends without being finished', () => {
    const h = using({ timeLimit: { sec: 300 } });
    const seen: unknown[] = [];
    h.emit = (e) => { if (e.type === 'houseDone') seen.push(e); };
    h.runTo(299);
    expect(h.s.done).toBe(false);
    h.runTo(5000);
    expect(h.s).toMatchObject({ done: true, lost: true, at: 300, loop: 0 });
    expect(seen).toEqual([{ type: 'houseDone', lost: true }]);
    expect(h.next).toBe(NEVER);
    expect(h.stock(0, 1)).toEqual({ ok: false, why: 'finished' });
  });

  it('fixedPlan: exactly these places, there from the start', () => {
    const h = House.start(spec(RULE_HOUSES.fixedPlan()));
    expect(h.s.posts).toMatchObject(PLAN);
    expect(h.place({ cat: 'cat_pudding', pos: 4, posture: 'shove' })).toEqual({ ok: false, why: 'rule' });
    h.unplace('cat_pudding');
    expect(h.place(PLAN[0]!).ok).toBe(true);
  });
});

describe('Habits and stamps with rules', () => {
  it('afterSweepShove and afterSweepCut: 30 s, a new Sweep starts them again', () => {
    const h = rich({ sources: [source({ afterSweepShove: { mul: 1.5, sec: 30 }, afterSweepCut: { cut: 2, sec: 30 } })] });
    free(h);
    h.stock(1, 10);
    const effect = h.effect(cat(h, 'cat_pudding'));
    const price = h.price(2);
    const topPrice = h.price(h.top);
    h.stock(0, 5);
    h.sweep(0);
    expect(h.price(2)).toBe(price / 2);
    expect(h.price(h.top)).toBe(topPrice / 2);
    expect(h.effect(cat(h, 'cat_pudding'))).toBeGreaterThan(effect);
    at(h, 20);
    h.stock(0, 9);
    h.sweep(0);
    at(h, 49);
    expect(h.price(2)).toBe(price / 2);
    at(h, 50);
    expect(h.price(2)).toBe(price);
    expect(h.effect(cat(h, 'cat_pudding'))).toBe(effect);
  });

  it('changedPosture: another posture than at the last Topple, not another shelf', () => {
    const h = using({ changedPosture: { bonus: 1.5 } });
    finish(h);
    for (const g of [1, 3, 4]) h.stock(g, 10);
    h.unplace('cat_professor');
    const plain = 1 + 0.04 * 1.3 * 2 * 10;
    expect(h.effect(cat(h, 'cat_pudding'))).toBeCloseTo(plain, 12);
    h.place({ cat: 'cat_biscuit', pos: 3, posture: 'shove' });
    expect(h.effect(cat(h, 'cat_biscuit'))).toBeCloseTo(1 + 0.04 * 4 * 10 * 1.5, 12);
  });
});
