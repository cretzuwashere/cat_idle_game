import { describe, expect, it } from 'vitest';
import { BOTS } from '../../sim/bots.ts';
import { simulate } from '../../sim/simulate.ts';
import { Game, MANUAL } from '../../src/engine/index.ts';

const at = (minutes: number, seed = 3): Game => {
  const from = Game.create(seed);
  simulate(BOTS.casual!(seed), { seed, maxHours: minutes / 60, from });
  from.dispatch({ type: 'policy', hh: 0, policy: MANUAL });
  return from;
};

describe('Buy all', () => {
  it.each([6, 13, 21, 34])('buys what it counted, never more than the money, and leaves nothing that can be paid (minute %i)', (minutes) => {
    const g = at(minutes);
    const h = g.houses[0]!;
    h.s.cash = h.income * 90;
    const before = { items: [...h.s.items], state: JSON.stringify(h.s) };
    const counts = h.allCounts();
    expect(JSON.stringify(h.s)).toBe(before.state); // counting changes nothing
    expect(g.dispatch({ type: 'stockAll', hh: 0 }).ok).toBe(true);
    expect(h.s.items.map((n, i) => n - before.items[i]!)).toEqual(counts);
    expect(h.s.cash).toBeGreaterThanOrEqual(0);
    for (const goods of h.goodsAt) expect(!h.whyStock(goods) && h.pays(h.price(goods))).toBe(false);
  });
  it('orders for the top shelf before anything else', () => {
    const g = at(13);
    const h = g.houses[0]!;
    h.s.items[h.top] = 0;
    h.s.vanAt = 0;
    h.refresh();
    h.s.cash = h.price(h.top) * 1.0001;
    expect(h.allCounts()[h.top]).toBe(1);
  });
  it('says what is wrong when nothing can be paid', () => {
    const g = at(13);
    g.houses[0]!.s.cash = 0;
    expect(g.dispatch({ type: 'stockAll', hh: 0 })).toEqual({ ok: false, why: 'cash' });
  });
});

it('house 1 offers no Habit before the furniture falls', () => {
  const g = Game.create(5);
  const h = g.houses[0]!;
  h.s.cash = 1e6;
  h.refresh();
  g.dispatch({ type: 'stock', hh: 0, goods: h.top, count: 1 });
  expect(h.s.items[h.top]).toBe(1);
  expect(h.s.drafts).toHaveLength(0);
});
