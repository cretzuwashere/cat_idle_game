import { describe, expect, it } from 'vitest';
import { BALANCE, SHELVES } from '../../src/content/index.ts';
import type { HouseSpec } from '../../src/engine/types.ts';
import { explainIncome, House, houseView, kit, loopList, played, previewSweep, rich, spec } from '../helpers.ts';

describe('house 1', () => {
  it('two shelves: stock, wait for the Van, Topple', () => {
    const h = House.start(spec({ loops: loopList([2, 3], 1, () => 1), startZoom: 0 }));
    expect(h.income).toBe(1);
    expect(h.stock(0, 1)).toEqual({ ok: false, why: 'cash' });
    h.settle(5);
    expect(h.stock(0, 1).ok).toBe(true);
    expect(h.income).toBeCloseTo(SHELVES[0]!.v, 12);
    h.s.cash = 1e6;
    expect(h.stock(1, 'max').ok).toBe(true);
    expect(h.s.items[1]).toBe(1); // the Van brings one at a time
    expect(h.stock(1, 1)).toEqual({ ok: false, why: 'van' });
    expect(h.topple()).toEqual({ ok: false, why: 'needMore' });
    while (h.s.items[1]! < h.need) {
      while (h.s.at < h.s.vanAt) h.step();
      h.stock(1, 1);
    }
    expect(h.topple().ok).toBe(true);
    expect(h.s).toMatchObject({ loop: 1, cash: 0 });
    expect(h.gross).toBeCloseTo(BALANCE.tau, 12);
  });

  it('refused actions change nothing', () => {
    const h = played({}, undefined);
    const before = structuredClone(h.s);
    expect(h.stock(99, 1).ok).toBe(false);
    expect(h.sweep(7).ok).toBe(false);
    expect(h.topple().ok).toBe(false);
    expect(h.place({ cat: 'cat_nobody', pos: 0, posture: 'nap' }).ok).toBe(false);
    expect(h.s).toEqual(before);
  });
});

describe('Sweep', () => {
  it('a stat can make rubble stack', () => {
    const h = rich({ base: { stacks: 1 } });
    h.stock(0, 10);
    h.sweep(0);
    const once = h.s.rubble[0]!;
    h.stock(0, 10);
    h.sweep(0);
    expect(h.s.rubble[0]).toBeCloseTo(once ** 2, 9);
  });

  it('turns v^n into v^(s n) for one Zoomies; the preview says the same', () => {
    const h = rich();
    h.s.posts = [];
    h.refresh();
    h.stock(0, 20);
    const seen = previewSweep(h, 0, h.s.at);
    expect(h.s.items[0]).toBe(20);
    expect(h.sweep(0).ok).toBe(true);
    expect(h.s.items[0]).toBe(0);
    expect(h.s.rubble[0]).toBeCloseTo(SHELVES[0]!.v ** (20 * SHELVES[0]!.s), 9);
    expect(seen.rubbleAfter).toBe(h.s.rubble[0]);
    expect(seen.incomeAfter).toBe(h.gross);
    expect(h.s.zoom).toBe(h.st.zoomBank - 1);
  });

  it('Follow-Through ends exactly 30 s later', () => {
    const h = rich({ habits: ['hb_sh5'] });
    h.stock(1, 3);
    h.stock(0, 5);
    const shove = h.s.posts.find((p) => p.posture === 'shove')!;
    const before = h.effect(shove);
    h.sweep(0);
    expect(h.effect(shove)).toBeGreaterThan(before);
    h.runTo(29.99);
    expect(h.effect(shove)).toBeGreaterThan(before);
    h.runTo(30);
    expect(h.s.at).toBe(30);
    expect(h.effect(shove)).toBe(before);
  });
});

describe('rules that must not break the economy', () => {
  it('a Sweep never pays for itself: rebuying charges nothing', () => {
    const h = rich({ sources: [kit('in_busy')] });
    h.stock(0, 40);
    for (let i = 0; i < 100; i++) { h.sweep(0); h.stock(0, 40); }
    expect(h.s.zoom).toBeLessThan(1);
    expect(h.s.at).toBe(0);
  });

  it('a Sweep that raises nothing does not count', () => {
    const h = rich();
    h.s.zoom = 50;
    h.stock(0, 10);
    h.sweep(0);
    h.stock(0, 1);
    h.sweep(0);
    expect(h.s.rec.sweeps).toBe(1);
  });

  it('the bank always holds one Sweep', () => {
    expect(House.start(spec({ sources: [kit('mi_basket'), kit('in_copy')] })).st.zoomBank).toBe(1);
  });

  it('at most autoMoves automated actions at one moment, then on at the next event, wherever the wait is cut', () => {
    const usual = BALANCE.autoMoves;
    BALANCE.autoMoves = 5;
    try {
      const run = (cuts: number[]) => {
        const h = played();
        h.s.cash = h.goalCost() / 3;
        h.refresh();
        h.runTo(0);
        expect(h.s.autoCount).toBe(5);
        expect(h.next).toBeGreaterThan(0);
        expect(h.next).toBeLessThanOrEqual(1);
        for (const t of cuts) h.runTo(t);
        return h;
      };
      const a = run([300]);
      expect(a.s.rec.buys + a.s.loop).toBeGreaterThan(5);
      expect(run([0.25, 0.5, 1, 1.5, 100, 300]).s).toEqual(a.s);
    } finally {
      BALANCE.autoMoves = usual;
    }
  });

  it('what carries over a Topple: exponents add up to at most 0.7; a packed shelf keeps at least 0.5', () => {
    const top = (h: House) => { h.s.items[h.top] = h.need; h.refresh(); };
    const packed = rich();
    packed.stock(1, 10);
    top(packed);
    expect(houseView(packed, 0).packing).toBe(true);
    packed.sweep(1);
    const r = packed.s.rubble[1]!;
    packed.topple();
    expect(packed.s.rubble[1]).toBeCloseTo(r ** 0.5, 12);
    expect(packed.s.packed).not.toContain(true);

    const both = House.start(spec({ sources: [{ ...kit('in_keepsake'), power: 3 }] }));
    expect(both.st.keepRubble).toBe(0.7);
  });
});

describe('houses with odd shapes', () => {
  it('two floors: the shelves start again, Habits stay, cats move down, a full house swaps Habits', () => {
    const h = rich({ loops: loopList([5, 6], 2, () => 4), habits: ['hb_sh3'] });
    h.place({ cat: 'cat_pudding', pos: 4, posture: 'shove' });
    const events: boolean[] = [];
    h.emit = (e) => { if (e.type === 'topple') events.push(e.upstairs); };
    const finish = () => { h.s.items[h.top] = h.need; h.refresh(); expect(h.topple().ok).toBe(true); };
    finish();
    expect(h.shelves).toBe(6);
    h.place({ cat: 'cat_pudding', pos: 5, posture: 'shove' });
    finish();
    expect(h.shelves).toBe(5);
    expect(h.loopSpec.floor).toBe(1);
    expect(h.s.posts.map((p) => p.pos).sort()).toEqual([0, 2, 3, 4]);
    expect(h.s.habits).toEqual(['hb_sh3']);
    finish();
    finish();
    expect(h.s.done).toBe(true);
    expect(events).toEqual([false, true, false, false]);
  });

  it('with 8 Habits a pick needs a drop, and a draft can be refused', () => {
    const h = rich({ drafts: { ...spec().drafts, atStart: 2, cards: 1, keepAtMost: 1 } });
    h.pickHabit(0);
    const [old] = h.s.habits;
    expect(h.pickHabit(0)).toEqual({ ok: false, why: 'full' });
    expect(h.pickHabit(0, old).ok).toBe(true);
    expect(h.s.habits).toHaveLength(1);
    expect(h.s.habits[0]).not.toBe(old);
    expect(h.skipDraft().ok).toBe(false);
  });

  it('the draft of the next loop opens with the first top item', () => {
    const h = rich();
    h.stock(h.top, 1);
    expect(h.s.drafts).toHaveLength(1);
    h.s.items[h.top] = h.need;
    h.refresh();
    h.topple();
    expect(h.s.drafts).toHaveLength(1);
  });

  it('Duplex: two majors take turns', () => {
    const h = rich({ sources: [{ ...kit('tr_restless'), turn: { of: 2, is: 0 } }, { ...kit('tr_topheavy'), turn: { of: 2, is: 1 } }] });
    const majors = () => h.rules.map((r) => r.name);
    expect(majors()).toEqual(['music']);
    h.s.items[h.top] = h.need;
    h.refresh();
    h.topple();
    expect(majors()).toEqual(['sweepOrder']);
  });

  it('no Van: the whole order at once', () => {
    const h = rich({ base: { vanSec: 0 } });
    h.stock(h.top, 'max');
    expect(h.topple().ok).toBe(true);
  });

  it('Things Fall Up: the goal is at the bottom', () => {
    const h = rich({ reversed: true });
    expect(h.placeOf[h.top]).toBe(0);
    expect(houseView(h, 0).shelves[0]!.need).toBe(h.need);
  });
});

describe('customs with new rules', () => {
  it('Tide: the upper half first, the goal stays dry', () => {
    const h = rich({ sources: [kit('cu_ferry')] }); // 5 shelves
    const wet = () => houseView(h, h.s.at).shelves.map((x) => x.marks.includes('flooded'));
    expect(wet()).toEqual([false, false, true, true, false]);
    expect(h.stock(3, 1)).toEqual({ ok: false, why: 'flooded' });
    h.runTo(60);
    expect(wet()).toEqual([true, true, false, false, false]);
    expect(h.works(h.s.posts.find((p) => p.pos === 1)!)).toBe(false);
  });

  it('Echo: the Sweep travels up, one shelf per 15 s, free', () => {
    const h = rich({ sources: [kit('cu_echo')] });
    for (const g of [0, 1, 3]) h.stock(g, 2); // shelf 3 is empty: the echo passes it
    h.sweep(0);
    const zoom = h.s.zoom;
    h.runTo(15);
    expect(h.s.items.slice(0, 4)).toEqual([0, 0, 0, 2]);
    h.runTo(45);
    expect(h.s.items.slice(0, 4)).toEqual([0, 0, 0, 0]);
    expect(h.zoomAt(45)).toBeGreaterThanOrEqual(zoom);
  });

  it('Step by step and Wobbly Tower: Sweeps go in order, rounds are counted', () => {
    const h = rich({ sources: [kit('cu_pilgrim')] });
    const order: number[] = [];
    for (let i = 0; i < 9; i++) {
      h.s.zoom = 2;
      for (let g = 0; g < h.top; g++) h.stock(g, 2);
      const g = [0, 1, 2, 3].find((x) => h.whySweep(x) === null)!;
      expect(h.sweep(g).ok).toBe(true);
      order.push(g);
    }
    expect(order).toEqual([0, 1, 2, 3, 0, 1, 2, 3, 0]);
    expect(h.s.rec.rounds).toBe(2);
    const tower = rich({ sources: [kit('tr_topheavy')] });
    tower.stock(0, 5);
    expect(tower.whySweep(0)).toBe('turn');
  });
});

describe('explanations', () => {
  const cases: Partial<HouseSpec>[] = [{}, { sources: [kit('tr_restless'), kit('key_a1')], extra: 1.5 }, { sources: [kit('cu_ferry')] }];
  it.each(cases)('the factors multiply to the income, at any time (%#)', (over) => {
    const h = played(over);
    for (let t = 0; t < 2500 && !h.s.done; t += 97) {
      h.runTo(t);
      if (h.s.done) break;
      const product = explainIncome(h).reduce((x, f) => x * f.value, 1);
      if (h.income) expect(product / h.income).toBeCloseTo(1, 9);
      else expect(product).toBe(0);
    }
  });
});
