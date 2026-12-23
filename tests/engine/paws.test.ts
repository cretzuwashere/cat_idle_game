import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../src/content/index.ts';
import { Game } from '../../src/engine/index.ts';

const { step, most, hold, cool } = BALANCE.paws;
const push = (g: Game, n = 1) => { for (let i = 0; i < n; i++) expect(g.dispatch({ type: 'push', hh: 0 }).ok).toBe(true); };
const income = (g: Game) => g.view(0)!.income;

describe('warm paws', () => {
  it('every tap shows in the income, up to twice', () => {
    const g = Game.create(1);
    const cold = income(g);
    push(g);
    expect(income(g)).toBeCloseTo(cold * (1 + step), 9);
    push(g, 40);
    expect(income(g)).toBeCloseTo(cold * (1 + step * most), 9);
    expect(1 + step * most).toBe(2);
  });
  it('stay warm for a while, then cool step by step; a tap in between keeps them', () => {
    const g = Game.create(1);
    const cold = income(g);
    push(g, most);
    g.advance(hold - 0.5);
    push(g);
    g.advance(hold - 0.5);
    expect(income(g)).toBeCloseTo(cold * 2, 9);
    g.advance(0.6);
    expect(g.view(0)!.paws).toBeCloseTo(2 - step, 9);
    g.advance(cool * most);
    expect(income(g)).toBeCloseTo(cold, 9);
  });
  it('the same however the wait is cut, and through a save', () => {
    const [a, b] = [Game.create(2), Game.create(2)];
    for (const g of [a, b]) push(g, 7);
    a.advance(30);
    for (let i = 0; i < 300; i++) b.advance(0.1);
    expect(b.view(0)!.cash).toBeCloseTo(a.view(0)!.cash, 6);
    push(a, 5);
    const c = Game.load(structuredClone(a.s));
    a.advance(12);
    c.advance(12);
    expect(c.view(0)!.cash).toBe(a.view(0)!.cash);
  });
});

describe('one new thing per Topple in house 1', () => {
  it('a cat, the Sweep, the first Habit, a cat, and Knead not at all', () => {
    const { gates, loops, drafts } = Game.create(1).houses[0]!.s.spec;
    expect(gates).toEqual({ stare: 1, cat_professor: 1, sweep: 2, nap: 4, cat_dumpling: 4, knead: 9 });
    expect(drafts.from).toBe(3);
    expect(loops.map((x) => x.posts)).toEqual([1, 2, 2, 2, 3, 3]);
  });
});
