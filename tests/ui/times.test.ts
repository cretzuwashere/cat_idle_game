// "How long until...": one source, and it has to be true. The house is really played and the promise compared.
import { describe, expect, it } from 'vitest';
import { listCheckpoints, openCheckpoint } from '../../src/admin/checkpoints.ts';
import { BOTS } from '../../sim/bots.ts';
import { simulate } from '../../sim/simulate.ts';
import { Game, type HouseholdId, MANUAL } from '../../src/engine/index.ts';
import { clockChange, houseTime, loopTime } from '../../src/ui/times.ts';

const load = async (id: string) => Game.load(await openCheckpoint((await listCheckpoints()).find((c) => c.id === id)!));
const pause = () => new Promise((r) => { setTimeout(r, 35); }); // one house per frame is counted

describe('times', () => {
  for (const [id, hh] of [['litter-3', 0], ['town-4', 1], ['town-4', 2], ['tour-3', 2]] as [string, HouseholdId][]) {
    it(`${id}, household ${hh}: Topple and end come when they were promised`, async () => {
      const g = await load(id);
      await pause();
      const house = g.houses[hh]!;
      const [loop, end] = [loopTime(g, hh)!, houseTime(g, hh)!];
      expect(end).toBeGreaterThanOrEqual(loop);
      const { t } = g.s;
      const from = house.s.loop;
      let toppled = 0;
      let done = 0;
      while (!done && g.s.t - t < end * 2) {
        g.advance(5);
        if (house.s.drafts.length) g.dispatch({ type: 'habit', hh, card: 0 });
        if (!toppled && (house.s.loop > from || house.s.done)) toppled = g.s.t - t;
        if (house.s.done || g.houses[hh] !== house) done = g.s.t - t;
      }
      expect(Math.abs(toppled - loop)).toBeLessThan(20 + loop * 0.15);
      expect(Math.abs(done - end)).toBeLessThan(60 + end * 0.15);
    });
  }

  it('the time to the end runs down evenly, over a Topple too', async () => {
    const g = await load('town-4');
    await pause();
    const house = g.houses[1]!;
    const { t } = g.s;
    const end = houseTime(g, 1)!;
    const from = house.s.loop;
    for (let i = 0; i < 80 && house.s.loop < from + 1; i++) {
      g.advance(10);
      expect(Math.abs(houseTime(g, 1)! - (end - (g.s.t - t)))).toBeLessThan(end * 0.1);
    }
    expect(house.s.loop).toBe(from + 1);
  });

  it('says nothing where nobody can tell', async () => {
    const g = await load('town-4');
    const hh = ([0, 1, 2] as const).find((i) => !g.houses[i]) ?? 3;
    expect([loopTime(g, hh), houseTime(g, hh)]).toEqual([null, null]);
  });
});

/** The first house after some minutes, from now on played by hand. */
const played = new Map<number, Game['s']>();
function byHand(minutes: number): Game {
  const state = played.get(minutes);
  if (state) return Game.load(structuredClone(state));
  const from = Game.create(5);
  simulate(BOTS.casual!(5), { seed: 5, maxHours: minutes / 60, from });
  from.dispatch({ type: 'policy', hh: 0, policy: MANUAL });
  while (from.houses[0]!.s.drafts.length) from.dispatch({ type: 'habit', hh: 0, card: 0 });
  played.set(minutes, structuredClone(from.s));
  return from;
}
/** Every shelf below the top, where one more item does not delay the Topple at today's income. */
function sensible(g: Game): number[] {
  const h = g.houses[0]!;
  const eta = (x: typeof h) => Math.max(0, x.goalCost() - x.s.cash) / x.gross;
  const now = h.fork();
  now.settle(g.houseNow(0));
  return h.goodsAt.filter((goods) => { const c = now.fork(); return goods !== c.top && c.stock(goods, 1).ok && eta(c) <= eta(now); });
}

describe('the Topple clock, played by hand', () => {
  let purchases = 0;
  for (const minutes of [2, 12, 16, 25, 40, 65]) {
    for (const pause of [1, 24]) {
      it(`minute ${minutes}, a purchase every ${pause} s: it never goes up`, () => {
        const g = byHand(minutes);
        const loop = g.houses[0]!.s.loop;
        let last = loopTime(g, 0)!;
        let bought = 0;
        for (let i = 0; i < 600 && g.houses[0]!.s.loop === loop && last > 0; i++) {
          g.advance(0.25);
          let at = loopTime(g, 0)!;
          expect(at, `waiting, step ${i}`).toBeLessThanOrEqual(last + 1);
          if (i % (pause * 4) === 0) {
            const [goods] = sensible(g);
            if (goods !== undefined) {
              g.dispatch({ type: 'stock', hh: 0, goods, count: 1 });
              bought++;
              const then = loopTime(g, 0)!;
              expect(then, `purchase of ${goods}, step ${i}`).toBeLessThanOrEqual(at + 1);
              at = then;
            }
          }
          last = at;
        }
        purchases += bought;
      });
    }
  }

  it('the runs above really bought things', () => { expect(purchases).toBeGreaterThan(100); });

  it('answers a purchase at once, and a bad Sweep makes it go up', () => {
    const g = byHand(32);
    const before = loopTime(g, 0)!;
    const [good] = sensible(g);
    g.dispatch({ type: 'stock', hh: 0, goods: good!, count: 1 });
    expect(loopTime(g, 0)!).toBeLessThanOrEqual(before);
    const now = loopTime(g, 0)!;
    // the highest shelf below the top: its sweep hurts most
    const goods = g.houses[0]!.goodsAt.filter((x) => x !== g.houses[0]!.top && !g.houses[0]!.whySweep(x)).at(-1)!;
    expect(clockChange(g, 0, { type: 'sweep', goods })).toBeGreaterThan(20);
    expect(g.dispatch({ type: 'sweep', hh: 0, goods })).toEqual({ ok: true });
    expect(loopTime(g, 0)!).toBeGreaterThan(now + 20);
  });

  it('a button says what the clock does then, and asking changes nothing', async () => {
    let asked = 0;
    for (const minutes of [2, 6, 12, 16, 25, 40, 55, 70]) {
      const goods = byHand(minutes).houses[0]!.goodsAt;
      for (const type of ['stock', 'sweep'] as const) for (const x of goods) {
        const g = byHand(minutes);
        const saved = JSON.stringify(g.s);
        const before = loopTime(g, 0)!;
        const ask = () => clockChange(g, 0, type === 'stock' ? { type, goods: x, count: 1 } : { type, goods: x });
        let change = ask();
        if (change === null) { await new Promise((r) => { setTimeout(r, 60); }); change = ask(); } // only so many are counted per frame
        expect(JSON.stringify(g.s)).toBe(saved);
        const done = g.dispatch(type === 'stock' ? { type, hh: 0, goods: x, count: 1 } : { type, hh: 0, goods: x });
        expect(change === null).toBe(!done.ok);
        if (change === null) continue;
        asked++;
        expect(Math.abs(loopTime(g, 0)! - before - change), `minute ${minutes}, ${type} ${x}`).toBeLessThan(2);
      }
    }
    expect(asked).toBeGreaterThan(8);
  });
});
