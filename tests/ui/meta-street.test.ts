// The row of houses on the Street: every house has one state, the numbers follow the order in which they will start, and what waits, waits.
import { describe, expect, it, vi } from 'vitest';
import type { Session } from '../../src/app/session.ts';
import { finishHouseNow, Game, metaViews } from '../../src/engine/index.ts';
import { firstKeys, stand } from '../../e2e/meta/state.ts';
import { connect } from '../../src/ui/bridge.ts';
import { helpersOpen, lotStates, nextStreetNear, queueOpen } from '../../src/ui/meta/street.ts';

vi.hoisted(() => {
  const nothing = () => undefined;
  Object.assign(globalThis, {
    addEventListener: nothing, matchMedia: () => ({ matches: false, addEventListener: nothing }),
    document: { hidden: false, addEventListener: nothing, documentElement: { dataset: {}, style: { setProperty: nothing }, getAnimations: () => [] } },
  });
});
const load = (edit?: (g: Game) => void): Game => { const g = Game.load(firstKeys(edit)); connect({ game: g } as unknown as Session); return g; };
const queue = (g: Game, n: number) => { for (let i = 0; i < n; i++) expect(g.dispatch({ type: 'queue', hh: 0, orders: [...g.s.households[0]!.queue, { kind: 'lot', offer: metaViews(g).offers()[0]!.offer }] }).ok).toBe(true); };
const words = (choose: boolean) => lotStates(choose).map((x) => `${x.address} ${x.state}${x.n ?? ''}`);

describe('the houses of a street', () => {
  it('house 1 is part of the first street, and the next one can be chosen', () => {
    load();
    expect(words(true).slice(0, 3)).toEqual(['1 done', '2 choose', '3 later']);
    expect(words(false).slice(0, 3)).toEqual(['1 done', '2 later', '3 later']);
  });
  it('here, queued in order, choose, later; every number once', () => {
    const g = load((x) => stand(x, 0, 2));
    queue(g, 2);
    expect(words(true).slice(0, 6)).toEqual(['1 done', '2 here', '3 queued1', '4 queued2', '5 choose', '6 later']);
    const { queue: [a, b] } = g.s.households[0]!;
    expect(g.dispatch({ type: 'queue', hh: 0, orders: [b!, a!] }).ok).toBe(true); // the other way round
    const lots = lotStates(true);
    expect(lots.map((x) => x.address)).toEqual(lots.map((_, i) => i + 1));
    expect(lots.filter((x) => x.state === 'queued').map((x) => x.lot)).toEqual([b, a].map((o) => (o!.kind === 'lot' ? o!.offer.lot : -1)));
  });
  it('a queued house gets the number that was promised', () => {
    const g = load((x) => stand(x, 0, 2));
    queue(g, 2);
    const promised = lotStates(false).filter((x) => x.state === 'queued').map((x) => [x.lot, x.address]);
    finishHouseNow(g, 0);
    const now = lotStates(false);
    for (const [lot, address] of promised) expect(now.find((x) => x.lot === lot)!.address).toBe(address);
    expect(now.find((x) => x.lot === promised[0]![0])!.state).toBe('here');
  });
});
describe('what waits in the first street', () => {
  it('the queue comes with the second Topple of house 2, and stays while something is in it', () => {
    load((g) => stand(g, 0, 1));
    expect(queueOpen()).toBe(false);
    load((g) => stand(g, 0, 2));
    expect(queueOpen()).toBe(true);
    queue(load((g) => stand(g, 0, 1)), 1); // an old save
    expect(queueOpen()).toBe(true);
  });
  it('Instincts and planned runs come when the last house is chosen; the helpers with the first one won', () => {
    const g = load();
    expect([nextStreetNear(), helpersOpen()]).toEqual([false, false]);
    g.hurry = true;
    while (g.s.run.slots.filter((x) => x.state === 'done').length < g.s.run.total! - 1) { expect(nextStreetNear()).toBe(false); stand(g, 0); finishHouseNow(g, 0); }
    stand(g, 0);
    expect([g.s.run.index, nextStreetNear()]).toEqual([1, true]);
    g.s.autos.push('au_stock');
    expect(helpersOpen()).toBe(true);
  });
});
