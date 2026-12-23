// "How long until...": one source, and it has to be true. The house is really played and the promise compared.
import { describe, expect, it, vi } from 'vitest';
import { BOTS } from '../../sim/bots.ts';
import { simulate } from '../../sim/simulate.ts';
import { estimateHouse, estimateLoop, Game, type HouseholdId, LOOKAHEAD, MANUAL, type Policy } from '../../src/engine/index.ts';
import { clockChange, houseEta, houseTime, loopTime } from '../../src/ui/times.ts';
import { clear, helpers, milestone, need, oldAddress, roomy, stand } from '../../e2e/meta/state.ts';

/** A late game with new houses, played by the helpers; the front one stands in loop 2, or it is the Old Address in its first. */
const load = async (id: 'litter-3' | 'town-4' | 'tour-3', old = false): Promise<Game> => Game.load(await milestone(id, (g) => {
  const kind = ({ 'litter-3': 'litter', 'town-4': 'district', 'tour-3': 'country' } as const)[id];
  helpers(g);
  if (old) oldAddress(g);
  else {
    roomy(g, kind, kind === 'litter' ? {} : { lots: 2, jobs: 2 });
    stand(g, 0, 1);
    if (kind !== 'litter') { stand(g, 1); stand(g, 2); }
  }
  for (const h of g.s.households) g.dispatch({ type: 'policy', hh: h.id, policy: null });
}));
/** The rest of a house is counted beside the page: asks again until it is there. */
async function endOf(g: Game, hh: HouseholdId): Promise<number> {
  for (let i = 0; i < 3000 && houseEta(g, hh) === 'wait'; i++) await new Promise((r) => { setTimeout(r, 5); });
  const end = houseTime(g, hh);
  need(end !== null, 'the end of this house is never counted');
  return end;
}

describe('times', () => {
  // the Old Address has its own seats: the end was once counted with those of the street, 260 of 700 s too early
  for (const [id, hh, old] of [['litter-3', 0], ['litter-3', 0, true], ['town-4', 0, true], ['town-4', 1], ['town-4', 2], ['tour-3', 2]] as ['litter-3', HouseholdId, boolean?][]) {
    it(`${id}, household ${hh}${old ? ', Old Address' : ''}: Topple and end come when they were promised`, async () => {
      const g = await load(id, old);
      const house = g.houses[hh]!;
      const [loop, end] = [loopTime(g, hh)!, await endOf(g, hh)];
      expect(end).toBeGreaterThanOrEqual(loop);
      const { t } = g.s;
      const from = house.s.loop;
      const step = end < 1000 ? 0.1 : 2; // loops of a second: a Habit two seconds late would be another house
      let toppled = 0;
      let done = 0;
      while (!done && g.s.t - t < end * 2) {
        for (let i = 0; i < 9 && house.s.drafts.length; i++) g.dispatch({ type: 'habit', hh, card: 0 }); // at once, as the helpers do
        g.advance(step);
        if (!toppled && (house.s.loop > from || house.s.done)) toppled = g.s.t - t;
        if (house.s.done || g.houses[hh] !== house) done = g.s.t - t;
      }
      expect(Math.abs(toppled - loop)).toBeLessThan(20 + loop * 0.15);
      expect(Math.abs(done - end)).toBeLessThan(60 + end * 0.15);
    });
  }

  it('the time to the end runs down evenly, over a Topple too', async () => {
    const g = await load('town-4');
    const house = g.houses[1]!;
    const { t } = g.s;
    const end = await endOf(g, 1);
    const from = house.s.loop;
    const steps = Math.ceil(loopTime(g, 1)! / 10) * 1.2 + 5; // past the next Topple
    need(from + 1 < house.spec.loops.length - 1, 'the Topple in this test should not be the last');
    for (let i = 0; i < steps && house.s.loop < from + 1; i++) {
      for (let n = 0; n < 9 && house.s.drafts.length; n++) g.dispatch({ type: 'habit', hh: 1, card: 0 }); // the clock counts on them
      g.advance(10);
      expect(Math.abs(await endOf(g, 1) - (end - (g.s.t - t)))).toBeLessThan(end * 0.1);
    }
    expect(house.s.loop).toBe(from + 1);
  });

  it('the end counted in pieces is the one counted in one go; until then there is a place for it, and asking changes nothing', async () => {
    const g = await load('town-4');
    const saved = JSON.stringify(g.s);
    for (const hh of [1, 2] as const) {
      const house = g.houses[hh]!;
      const { sec, finished } = estimateHouse(house, house.s.plan, LOOKAHEAD, 400_000);
      need(finished && g.s.households[hh]!.treatUntil <= g.s.t, 'this house should come to its end, without a Treat');
      expect(houseTime(g, hh)).toBeNull();
      expect(houseEta(g, hh)).toBe('wait');
      expect(await endOf(g, hh)).toBeCloseTo((sec - g.houseNow(hh) * house.spec.pace) / g.s.households[hh]!.clock.rate / house.spec.pace, 3);
    }
    expect(JSON.stringify(g.s)).toBe(saved);
  });

  it('a Topple while it is counted: the half is forgotten, the next answer is about now', async () => {
    const g = await load('town-4');
    const house = g.houses[1]!;
    const { loop } = house.s;
    expect(houseEta(g, 1)).toBe('wait');
    for (let i = 0; i < 4000 && house.s.loop === loop; i++) g.advance(2);
    expect(house.s.loop).toBe(loop + 1);
    const end = await endOf(g, 1);
    const { t } = g.s;
    while (!house.s.done && g.s.t - t < end * 2) { for (let i = 0; i < 9 && house.s.drafts.length; i++) g.dispatch({ type: 'habit', hh: 1, card: 0 }); g.advance(2); }
    expect(Math.abs(g.s.t - t - end)).toBeLessThan(60 + end * 0.15);
  });

  it('says nothing where nobody can tell', async () => {
    const g = Game.load(await milestone('town-4', (x) => clear(x)));
    for (const hh of [0, 1, 2, 3] as const) expect([loopTime(g, hh), houseTime(g, hh)]).toEqual([null, null]);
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
  need(from.houses[0], `no house stands in minute ${minutes}`);
  for (let i = 0; i < 9 && from.houses[0].s.drafts.length; i++) from.dispatch({ type: 'habit', hh: 0, card: 0 });
  if (from.houses[0].whyTopple() === null) { // nothing left to wait for: the clock of the next loop
    from.dispatch({ type: 'topple', hh: 0 });
    need(from.houses[0], `the house of minute ${minutes} ends here`);
    for (let i = 0; i < 9 && from.houses[0].s.drafts.length; i++) from.dispatch({ type: 'habit', hh: 0, card: 0 });
    from.advance(10);
  }
  need(from.houses[0].whyTopple() !== null, `the house of minute ${minutes} is ready to Topple`);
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

/** The earliest Topple that any of these hands finds: what the clock says has to be true, not only like its own estimate. */
const HANDS: Partial<Policy>[] = [{}, { stockEvery: 1 }, { stockEvery: 3 }, { packGain: 1 }, { packGain: 3 }, { sweepGain: 1.1 }, { sweepGain: 2 }, { sweep: false }];
const earliest = (g: Game): number => Math.min(...HANDS.map((hand) => estimateLoop(g.houses[0]!, null, g.houseNow(0), { ...LOOKAHEAD, ...hand }, 4e5).sec));
/** What the button says before the tap; only so many are counted per frame. */
async function label(g: Game, goods: number): Promise<number | null> {
  for (let i = 0; i < 5; i++) {
    const change = clockChange(g, 0, { type: 'stock', goods, count: 1 });
    if (change !== null) return change;
    await new Promise((r) => { setTimeout(r, 60); });
  }
  return null;
}

describe('the Topple clock, played by hand', () => {
  let purchases = 0;
  let delays = 0;
  for (const minutes of [2, 12, 16, 25, 40, 65]) {
    for (const pause of [1, 24]) {
      it(`minute ${minutes}, a purchase every ${pause} s: it never goes up without a reason`, async () => {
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
              const said = await label(g, goods);
              const before = earliest(g);
              g.dispatch({ type: 'stock', hh: 0, goods, count: 1 });
              bought++;
              const then = loopTime(g, 0)!;
              const why = `purchase of ${goods}, step ${i}: ${at} to ${then}`;
              if (then > at + 1) { // the only reason: the Sweep that is due needed the money. Then nobody topples earlier, and the button said it
                const now = earliest(g);
                expect(now, why).toBeGreaterThan(before * 1.2);
                expect(then, why).toBeLessThanOrEqual(now + 1);
                expect(said, why).toBeGreaterThan(5);
                delays++;
              }
              at = then;
            }
          }
          last = at;
        }
        purchases += bought;
      });
    }
  }

  it('a slow device: near the Topple the clock is asked often enough all the same', () => {
    const g = byHand(40);
    let ms = 0;
    const slow = vi.spyOn(performance, 'now').mockImplementation(() => (ms += 400)); // every count seems to take that long
    try {
      const { loop } = g.houses[0]!.s;
      let last = loopTime(g, 0)!;
      for (let i = 0; i < 4000 && g.houses[0]!.s.loop === loop && last > 0; i++) {
        g.advance(0.25);
        const at = loopTime(g, 0)!;
        expect(at, `step ${i}`).toBeLessThanOrEqual(last + 1);
        if (i % 96 === 0) {
          const [goods] = sensible(g);
          if (goods !== undefined) g.dispatch({ type: 'stock', hh: 0, goods, count: 1 });
        }
        last = loopTime(g, 0)!;
      }
    } finally { slow.mockRestore(); }
  });

  it('the runs above really bought things', () => { expect(purchases).toBeGreaterThan(100); expect(delays).toBeLessThan(purchases / 50); });

  it('answers a purchase at once, and a bad Sweep makes it go up', () => {
    // a moment with something sensible to buy, and a Sweep that the engine says costs half a minute
    const bad = (g: Game): number | undefined => {
      const [h, now] = [g.houses[0]!, g.houseNow(0)];
      const left = estimateLoop(h, null, now, LOOKAHEAD, 4e5).sec;
      return h.goodsAt.find((x) => {
        const swept = h.fork();
        swept.settle(now);
        return x !== h.top && swept.sweep(x).ok && estimateLoop(swept, null, now, LOOKAHEAD, 4e5).sec > left + 30;
      });
    };
    /** by then the bot has often spent its Zoomies; the test needs one Sweep */
    const withZoomies = (m: number) => { const g = byHand(m); const h = g.houses[0]!; h.s.zoom = Math.max(h.s.zoom, h.st.zoomBank); h.refresh(); return g; };
    const minute = Array.from({ length: 14 }, (_, i) => 20 + i * 2).find((m) => { const g = withZoomies(m); return sensible(g).length > 0 && bad(g) !== undefined; });
    need(minute, 'in no minute of house 1 a Sweep hurts');
    const g = withZoomies(minute);
    const before = loopTime(g, 0)!;
    const [good] = sensible(g);
    g.dispatch({ type: 'stock', hh: 0, goods: good!, count: 1 });
    expect(loopTime(g, 0)!).toBeLessThanOrEqual(before);
    const now = loopTime(g, 0)!;
    const goods = bad(g);
    need(goods !== undefined, 'after the purchase no Sweep hurts any more');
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
