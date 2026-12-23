// Habits, talents and stars that are numbers: what they do to a house, and what happens when they arrive in the middle of a loop.
import { describe, expect, it } from 'vitest';
import { HABITS, SHELVES } from '../../src/content/index.ts';
import { BASE_CAT, NEVER } from '../../src/engine/sheet.ts';
import { usefulHabits } from '../../src/engine/house/needs.ts';
import { firstHouse } from '../../src/engine/meta/spec.ts';
import type { CatId, CatSheet, HabitId, HouseSpec, HouseState, Mods, Stats } from '../../src/engine/types.ts';
import { CONTENT_TEXT as TEXT } from '../../src/text/content.ts';
import { AUTO, catSheets, House, houseView, kit, loopList, PLAN, played, rich, source, spec } from '../helpers.ts';

const having = (mods: Mods<Stats>, over: Partial<HouseSpec> = {}) => rich({ sources: [source({}, mods)], ...over });
const cat = (h: House, id: CatId) => h.s.posts.find((p) => p.cat === id)!;
const at = (h: House, t: number) => { h.runTo(t); h.settle(t); h.refresh(); };
const free = (h: House) => { h.s.zoom = 100; h.refresh(); };
const finish = (h: House) => { h.s.items[h.top] = h.need; h.refresh(); expect(h.topple().ok).toBe(true); h.s.cash = 1e60; h.refresh(); };
/** Cats with exactly these talents. */
const cats = (list: Partial<Record<CatId, Partial<CatSheet>>>) =>
  Object.fromEntries(Object.entries(list).map(([id, talent]) => [id, { ...BASE_CAT, ...talent }])) as Record<CatId, CatSheet>;

describe('Sweep Habits', () => {
  it('Domino is a real Sweep of its own: it counts, closes the shelf, restarts Knead, and starts no other Domino', () => {
    const h = rich({ sources: [kit('tr_glass')], habits: ['hb_sw2'] });
    for (const g of [0, 1, 2]) h.stock(g, 10);
    h.place({ cat: 'cat_biscuit', pos: 1, posture: 'knead' });
    h.setPlan([{ cat: 'cat_biscuit', pos: 1, posture: 'knead' }]);
    at(h, 50);
    h.sweep(2);
    expect(h.s.closed.slice(0, 3)).toEqual([false, true, true]);
    expect(h.s.rec.sweeps).toBe(2);
    expect(cat(h, 'cat_biscuit').step).toBe(0);
    expect(h.s.items[0]).toBe(10);
  });

  it('Phantom Paw leaves the items, also those below with Domino', () => {
    const h = having({ max: { phantom: 1, domino: 1 } });
    h.stock(0, 10);
    h.stock(1, 10);
    h.sweep(1);
    expect(h.s.items.slice(0, 2)).toEqual([10, 10]);
    expect(h.s.rubble[0]).toBeGreaterThan(1);
  });

  it('Chain Reaction: one discount per full price; a free Sweep neither opens nor uses it', () => {
    const h = having({ max: { chainCost: 0.4, chainSec: 20 } });
    free(h);
    const pay = (g: number) => { h.stock(g, 10 + h.s.rec.sweeps * 5); const z = h.s.zoom; h.sweep(g); return +(z - h.s.zoom).toFixed(9); };
    expect([pay(0), pay(1), pay(2), pay(0)]).toEqual([1, 0.4, 1, 0.4]);
    pay(1);
    at(h, 20);
    free(h);
    expect(pay(2)).toBe(1); // too late
    const night = rich({ sources: [source({ night: { day: 30, night: 5 } }, { max: { chainCost: 0.4 } })] });
    night.stock(0, 10);
    night.sweep(0);
    expect(night.s.chainAt).toBeLessThanOrEqual(night.s.at);
  });

  it('Splash and Copycat leave rubble on the neighbours, never touch their items and pack nothing', () => {
    const h = having({ max: { splashUp: 0.5, splashDown: 0.8 } });
    for (const g of [0, 1, 2]) h.stock(g, 10);
    h.stock(h.top, 1);
    h.sweep(1);
    const { v, s } = SHELVES[2]!;
    expect(h.s.rubble[2]).toBeCloseTo(v ** (10 * s * 0.5), 9);
    expect(h.s.items.slice(0, 3)).toEqual([10, 0, 10]);
    expect(h.s.packed.slice(0, 3)).toEqual([false, true, false]);
  });

  it('Judgement and Price Check need a Stare that works', () => {
    const h = rich({ sources: [kit('cu_ferry')], habits: ['hb_st4', 'hb_st5'] });
    h.setPlan([{ cat: 'cat_professor', pos: 2, posture: 'stare' }]);
    expect(h.price(1)).toBeCloseTo(SHELVES[1]!.p, 9); // place 2 is under water first
    const x = h.rubbleExp(1);
    at(h, 60);
    expect(h.price(3)).toBeCloseTo(SHELVES[3]!.p / 4, 6);
    expect(h.rubbleExp(1)).toBeCloseTo(x + 0.08, 9);
  });
});

describe('Knead, Stare and Nap Habits', () => {
  it('Stubborn: a Sweep neither lowers the steps nor delays the next one; the cap is the highest count', () => {
    const h = rich({ habits: ['hb_kn1'] });
    h.stock(3, 10);
    at(h, 36);
    const { step, stepAt } = { ...cat(h, 'cat_biscuit') };
    const before = h.effect(cat(h, 'cat_biscuit'));
    h.sweep(3);
    expect(cat(h, 'cat_biscuit')).toMatchObject({ step, stepAt });
    expect(h.effect(cat(h, 'cat_biscuit'))).toBe(before);
  });

  it('Eye Star: a Stare cat next to another gives x1.25, her own push stays', () => {
    const team = cats({ cat_a: {}, cat_b: {}, cat_c: {} });
    const h = having({ max: { stareStare: 0.25 }, add: { stareSelf: 0.2 } }, { cats: team });
    h.setPlan([{ cat: 'cat_a', pos: 0, posture: 'shove' }, { cat: 'cat_b', pos: 1, posture: 'stare' }, { cat: 'cat_c', pos: 2, posture: 'stare' }]);
    expect(h.look(cat(h, 'cat_a'))).toBeCloseTo(1 + 0.5 * 1.25, 12);
    expect(h.effect(cat(h, 'cat_b'))).toBeCloseTo(1.4, 12);
  });

  it('Purr Engine: from step 10 on like half a Nap on an empty shelf', () => {
    const h = rich({ habits: ['hb_kn5', 'hb_kn3'] });
    h.setPlan([{ cat: 'cat_biscuit', pos: 3, posture: 'knead' }]);
    const base = 1 / h.st.zoomSec;
    expect(h.charge).toBeCloseTo(base, 12);
    at(h, 14); // Biscuit needs 7 s per step
    expect(cat(h, 'cat_biscuit').step).toBe(10);
    expect(h.charge).toBeCloseTo(base * (1 + 0.5 * h.st.napRate), 12);
  });

  it('Dream Pushing counts whole Zoomies, exactly when one is full', () => {
    const h = rich({ habits: ['hb_na2'] });
    h.sweep(0);
    h.s.zoom = 0;
    h.refresh();
    const nap = () => h.effect(cat(h, 'cat_dumpling'));
    expect(nap()).toBe(1);
    h.step();
    while (h.s.zoom < 1) h.step();
    expect(h.s.zoom).toBe(1);
    expect(nap()).toBe(2);
  });
});

describe('talents', () => {
  it('Ditto copies the temperament of the nearest cat below, without her quirks', () => {
    const team = cats({ cat_ditto: { copyBelow: 1, items: 3 }, cat_a: { shove: 1.3, items: 9 }, cat_b: { alone: 1.6 } });
    const tempers = cats({ cat_ditto: { copyBelow: 1 }, cat_a: { shove: 1.3 }, cat_b: { alone: 1.6 } });
    const h = rich({ cats: team, tempers });
    const sheet = (plan: [CatId, number][]) => {
      h.setPlan(plan.map(([id, pos]) => ({ cat: id, pos, posture: 'shove' })));
      return h.cat(cat(h, 'cat_ditto'));
    };
    expect(sheet([['cat_ditto', 0], ['cat_a', 1]])).toMatchObject({ shove: 1, alone: 1, items: 3 });
    expect(sheet([['cat_ditto', 3], ['cat_a', 1]])).toMatchObject({ shove: 1.3, items: 3 });
    expect(sheet([['cat_ditto', 4], ['cat_a', 1], ['cat_b', 2]])).toMatchObject({ shove: 1, alone: 1.6 });
  });

  it('places, neighbours, the early hours and items', () => {
    const one = (talent: Partial<CatSheet>, pos: number, items = 10) => {
      const h = rich({ cats: cats({ cat_a: talent }) });
      h.setPlan([{ cat: 'cat_a', pos, posture: 'shove' }]);
      h.stock(pos, items);
      return h;
    };
    const bonus = (h: House) => +((h.effect(h.s.posts[0]!) - 1) / (0.04 * (h.s.posts[0]!.pos + 1) * h.s.items[h.goodsAt[h.s.posts[0]!.pos]!]!)).toFixed(9);
    expect([2, 3].map((p) => bonus(one({ topTwo: 2 }, p)))).toEqual([1, 2]);
    expect([2, 3].map((p) => bonus(one({ upperHalf: 1.3 }, p)))).toEqual([1, 1.3]);
    expect(bonus(one({ alone: 1.6 }, 1))).toBe(1.6);
    expect(h2(one({ items: 6 }, 1, 4))).toBeCloseTo(1 + 0.04 * 2 * 10, 12);
    const early = one({ early: 1.5 }, 1);
    expect(bonus(early)).toBe(1.5);
    early.runTo(120);
    expect(bonus(early)).toBe(1);
    const tidy = one({ sweepRefund: 0.25, sweepCost: 0.7 }, 1);
    tidy.sweep(1);
    expect(tidy.s.zoom).toBeCloseTo(2 - 0.7 + 0.25, 12);
    function h2(h: House) { return h.effect(h.s.posts[0]!); }
  });
});

describe('a Habit in the middle of a loop', () => {
  it('Side Door shortens a running wait, Lean On Me starts the Lean that is overdue, a higher cap wakes the Knead', () => {
    const h = rich();
    h.stock(h.top, 1);
    expect(h.s.vanAt).toBe(50);
    h.takeHabit('hb_mx9');
    expect(h.s.vanAt).toBeCloseTo(35, 9);
    at(h, 330);
    expect(h.s.lean).toBe(0);
    expect(cat(h, 'cat_biscuit')).toMatchObject({ step: 20, stepAt: NEVER });
    h.takeHabit('hb_mx11');
    expect(h.s.lean).toBe(2); // since 240 and 300
    expect(h.s.leanAt).toBe(360);
    h.takeHabit('hb_kn2');
    at(h, 400);
    expect(cat(h, 'cat_biscuit').step).toBe(28);
  });

  it('a dropped Habit does not come back', () => {
    const h = rich({ drafts: { ...spec().drafts, pool: ['hb_sh1', 'hb_sh3', 'hb_sw3'], keepAtMost: 1 }, habits: ['hb_sh5'] });
    h.stock(h.top, 1);
    expect(h.pickHabit(0, 'hb_sh5').ok).toBe(true);
    const [kept] = h.s.habits;
    finish(h);
    h.stock(h.top, 1);
    expect(h.s.drafts[0]!.cards).toHaveLength(2);
    expect(h.s.drafts[0]!.cards).not.toContain(kept);
    h.pickHabit(0, kept);
    finish(h);
    h.stock(h.top, 1);
    expect(h.s.drafts[0]!.cards).toHaveLength(1);
    expect(h.s.drafts[0]!.cards).not.toContain(kept);
  });

  it('Air Kneading is only offered with five posts', () => {
    const cards = (posts: number) => {
      const h = House.start(spec({ loops: loopList([5, 6], 1, () => posts), drafts: { ...spec().drafts, atStart: 1, cards: 99 } }));
      return h.s.drafts[0]!.cards;
    };
    expect(cards(4)).not.toContain('hb_kn6');
    expect(cards(5)).toContain('hb_kn6');
  });
});

describe('Habits that could do nothing here are not offered (D-016)', () => {
  const ALL = Object.keys(HABITS) as HabitId[];
  const dead = (over: Partial<HouseSpec>, loop = 0) => {
    const h = House.start(spec({ loops: loopList([5, 7], 1, () => 5), ...over }));
    h.s.loop = loop;
    const useful = usefulHabits(h, ALL);
    return ALL.filter((id) => !useful.includes(id)).sort();
  };
  const sources = (...ids: string[]) => ({ sources: ids.map(kit) });
  const CHARGE = ['hb_kn5', 'hb_mx10', 'hb_na1', 'hb_na3', 'hb_na4', 'hb_na5'];
  const SWEEP = ['hb_kn1', 'hb_mx2', 'hb_mx6', 'hb_sh1', 'hb_sh5', 'hb_st5', 'hb_sw1', 'hb_sw2', 'hb_sw3', 'hb_sw4', 'hb_sw5', 'hb_sw6'];
  const SHOVE = ['hb_sh1', 'hb_sh2', 'hb_sh3', 'hb_sh4', 'hb_sh5', 'hb_sh6', 'hb_sh7', 'hb_sh8', 'hb_sh9'];

  it.each<[string, Partial<HouseSpec>, string[]]>([
    ['a plain house offers all', {}, []],
    ['Library Below', sources('tr_library'), SHOVE],
    ['Library Below with Boo, who may Shove there', { ...sources('tr_library'), cats: catSheets(['cat_pudding', 'cat_boo']) }, []],
    ['Nothing Breaks: Zoomies still pay for Dashes', sources('law_nobreak'), SWEEP],
    ['no Sweeps and no Dash: nothing to spend Zoomies on', { sources: [source({ noSweep: {} })] }, [...SWEEP, ...CHARGE].sort()],
    ['Winterland', sources('cu_frost'), CHARGE],
    ['Always Landing', sources('law_landing'), CHARGE],
    ['Night Shift: Sweeps are free', sources('tr_night'), [...CHARGE, 'hb_sw4'].sort()],
    ['Night Shift with Dream Pushing', { ...sources('tr_night'), habits: ['hb_na2'] }, ['hb_sw4']],
    ['Glass House: a fixed exponent', sources('tr_glass'), ['hb_mx6', 'hb_st5', 'hb_sw3', 'hb_sw5', 'hb_sw6']],
    ['Fresh Dough', sources('law_dough'), ['hb_kn4']],
    ['Stage Fright, Reversed: nobody works alone', sources('tr_watched'), ['hb_mx4']],
    ['everybody in one posture', { sources: [source({ onePosture: {} })] }, ['hb_mx3', 'hb_sh6']],
    ['no Stare', { sources: [source({ noPosture: { posture: 'stare' } })] }, ['hb_mx3', 'hb_sh6', 'hb_st1', 'hb_st2', 'hb_st3', 'hb_st4', 'hb_st5']],
    ['no Lean', { sources: [source({}, { min: { leanMul: 1 } })] }, ['hb_mx11']],
    ['no Van', { base: { vanSec: 0 } }, ['hb_mx9']],
    ['Studio Flat: no fifth shelf to sweep', { loops: loopList([5, 7], 1, () => 5).map((l) => ({ ...l, shelves: 4 })) }, ['hb_sw6']],
  ])('%s', (_name, over, expected) => {
    expect(dead(over)).toEqual(expected);
  });

  it('one post: nobody to stare at, no team; the last loop: no box to pack', () => {
    const one = dead({ loops: loopList([5, 7], 1, () => 1) });
    for (const id of ['hb_sh4', 'hb_st1', 'hb_st2', 'hb_st3', 'hb_sh6', 'hb_na4', 'hb_mx3']) expect(one).toContain(id);
    expect(one).not.toContain('hb_mx4');
    expect(dead({}, 2)).toEqual(['hb_mx6']);
  });

  it('Duplex: a trait that comes back every second loop voids nothing before the last loop', () => {
    const over = { sources: [{ ...kit('tr_library'), turn: { of: 2, is: 0 } }] };
    expect(dead(over)).toEqual([]);
    expect(dead(over, 2)).toEqual(expect.arrayContaining(SHOVE));
  });

  it('a draft shows fewer cards, or dull ones, but never none', () => {
    const cards = (pool: HabitId[]) => House.start(spec({ ...sources('tr_library'), drafts: { ...spec().drafts, pool, atStart: 1, cards: 3 } })).s.drafts[0]!.cards;
    expect(cards(['hb_sh1', 'hb_sh2', 'hb_kn3'])).toEqual(['hb_kn3']);
    expect(cards(['hb_sh1', 'hb_sh2']).sort()).toEqual(['hb_sh1', 'hb_sh2']);
  });
});

describe('Topples', () => {
  it('Studio Flat: the goal shelf starts empty every time, also when things are kept', () => {
    const loops = [3, 4, 5].map((need) => ({ floor: 0, shelves: 4, need, posts: 4, boost: 1 }));
    const h = rich({ loops, sources: [kit('law_landing')] });
    h.s.rubble[3] = 7;
    finish(h);
    expect([h.top, h.need, h.s.items[3], h.s.rubble[3]]).toEqual([3, 4, 0, 1]);
  });

  it('Fresh Start fills to bank + 1, Warm Welcome adds nothing above that', () => {
    const h = having({ max: { zoomRefill: 1 }, add: { zoomStart: 1 } });
    h.sweep(0);
    finish(h);
    expect(h.s.zoom).toBe(3);
  });

  it('upstairs with fewer shelves than cats: the rest waits and comes back', () => {
    const loops = [5, 2, 3, 4].map((shelves, i) => ({ floor: i ? 1 : 0, shelves, need: 1, posts: 4, boost: 1 }));
    const h = rich({ loops });
    finish(h);
    expect(h.s.posts).toHaveLength(2);
    expect(houseView(h, h.s.at).waiting).toHaveLength(2);
    finish(h);
    expect(h.s.posts).toHaveLength(3);
    finish(h);
    expect(h.s.posts.map((p) => p.pos).sort()).toEqual([0, 1, 2, 3]);
    expect(h.s.posts.map((p) => p.cat).sort()).toEqual(PLAN.map((p) => p.cat).sort());
  });
});

describe('facts for stars and achievements', () => {
  it('counts what happens in time', () => {
    const h = rich();
    expect(h.s.rec.emptyPost).toBe(false);
    h.unplace('cat_pudding');
    h.place({ cat: 'cat_pudding', pos: 1, posture: 'nap' });
    expect(h.s.rec.emptyPost).toBe(false); // for no time at all
    h.setPlan(h.s.posts.map((p) => ({ cat: p.cat, pos: p.pos, posture: 'nap' })));
    expect(h.s.rec.manyNaps).toBe(true);
    at(h, 70);
    expect(h.s.rec).toMatchObject({ allNap: 70, allStare: 0, fullZoom: 70, emptyPost: false });
    h.stock(0, 10);
    h.sweep(0);
    at(h, 80);
    expect(h.s.rec.fullZoom).toBe(70);
    h.place({ cat: 'cat_pudding', pos: 1, posture: 'shove' });
    h.place({ cat: 'cat_dumpling', pos: 0, posture: 'stare' });
    h.place({ cat: 'cat_professor', pos: 2, posture: 'stare' });
    at(h, 200);
    expect(h.s.rec).toMatchObject({ allNap: 80, shoveBetween: true });
    h.stock(1, 30);
    expect(h.s.rec.maxShove).toBe(h.effect(cat(h, 'cat_pudding')));
    expect(h.s.rec.maxStanding).toBe(30);
    free(h);
    for (const g of [1, 2, 3]) { h.stock(g, 5); h.sweep(g); }
    expect(h.s.rec.sweptAll).toBe(true);
    h.unplace('cat_pudding');
    at(h, 201);
    expect(h.s.rec.emptyPost).toBe(true);
  });
});

describe('robustness', () => {
  it('a save from before a field existed is completed, a complete one is not touched', () => {
    const h = played();
    h.runTo(500);
    const whole = JSON.parse(JSON.stringify(h.s)) as HouseState;
    expect(new House(structuredClone(whole)).s).toEqual(whole);
    const old = structuredClone(whole) as unknown as Record<string, unknown>;
    for (const key of ['plan', 'dropped', 'fullAt', 'poseAt', 'lost']) delete old[key];
    delete (old.rec as Record<string, unknown>).maxKnead;
    const loaded = new House(old as unknown as HouseState);
    expect(loaded.s).toBe(old);
    expect(loaded.s.plan).toEqual(loaded.s.posts.map(({ cat: c, pos, posture }) => ({ cat: c, pos, posture })));
    loaded.runTo(3000);
    expect(loaded.s.loop).toBeGreaterThan(whole.loop);
  });

  it('a house that nobody ever finishes stays finite for a year', () => {
    const h = House.start(spec({ sources: [kit('tr_carpet')], habits: ['hb_mx2'] }), { ...AUTO, topple: false, top: false });
    h.setPlan(PLAN);
    h.runTo(3e6);
    expect(Number.isFinite(h.income)).toBe(true);
    expect(Number.isFinite(h.s.cash)).toBe(true);
    const idle = rich();
    idle.runTo(3e7);
    expect(Number.isFinite(idle.cashAt(3e7))).toBe(true);
    expect(idle.next).toBe(NEVER);
  });
});

describe('the first house of a new game deals only Habits about things the player has met (D-024)', () => {
  /** Every draft of house 1, in order; picks a card by seed so that later drafts differ. */
  function dealt(house: HouseSpec, seed: number): HabitId[][] {
    const h = House.start(house);
    const out: HabitId[][] = [];
    while (!h.s.done) {
      h.s.cash = 1e150;
      h.stock(h.top, 1);
      if (h.s.drafts.length) {
        out.push([...h.s.drafts[0]!.cards]);
        h.pickHabit(seed % h.s.drafts[0]!.cards.length);
      }
      if (h.s.items[h.top]! >= h.need) h.topple(); else h.step();
    }
    return out;
  }
  /** What the sentence on the card talks about, as the player reads it. */
  const WORDS = { sweep: /sweep|swept|rubble/i, zoom: /zoomies/i, nap: /\bnaps?\b/i, stare: /\bstares?\b/i, knead: /\bkneads?\b/i };
  type Word = keyof typeof WORDS;
  const about = (id: HabitId): Word[] => (Object.keys(WORDS) as Word[]).filter((x) => WORDS[x].test(TEXT[id]!.rule!));

  it('pushing, items and Shove first, then Sweep and Zoomies, each other posture after a whole loop with it; always three cards', () => {
    const allowed: Word[][] = [[], ['sweep', 'zoom'], ['sweep', 'zoom', 'nap'], ['sweep', 'zoom', 'nap', 'stare'], ['sweep', 'zoom', 'nap', 'stare', 'knead']];
    const met = allowed.map(() => new Set<Word>());
    const first = new Set<string>();
    for (let seed = 1; seed <= 300; seed++) {
      const drafts = dealt(firstHouse(seed), seed);
      expect(drafts).toHaveLength(5);
      first.add([...drafts[0]!].sort().join());
      drafts.forEach((cards, i) => {
        expect(new Set(cards).size).toBe(3);
        for (const id of cards) for (const x of about(id)) { met[i]!.add(x); expect(allowed[i], `seed ${seed}, draft ${i + 1}: ${id}`).toContain(x); }
      });
    }
    expect(met.map((x) => x.size)).toEqual(allowed.map((x) => x.length)); // and nothing is held back for longer
    expect(first.size).toBeGreaterThan(5); // the first choice of a new game is not always the same one
  });

  it('the same seed deals the same cards; any other kind of house deals as before', () => {
    expect(dealt(firstHouse(7), 7)).toEqual(dealt(firstHouse(7), 7));
    const later = new Set(Array.from({ length: 40 }, (_, seed) => dealt({ ...firstHouse(seed), kind: 'lot' }, seed)[0]!).flat().flatMap(about));
    expect(later.has('sweep')).toBe(true);
  });

  it('a draft that is already open keeps its cards', () => {
    const h = House.start(firstHouse(3));
    h.s.cash = 1e150;
    h.stock(h.top, 1);
    h.s.drafts[0]!.cards = ['hb_sw3', 'hb_na3', 'hb_sw4'];
    const back = new House(JSON.parse(JSON.stringify(h.s)) as HouseState, true);
    back.runTo(back.s.at + 200);
    expect(back.s.drafts[0]!.cards).toEqual(['hb_sw3', 'hb_na3', 'hb_sw4']);
  });
});
