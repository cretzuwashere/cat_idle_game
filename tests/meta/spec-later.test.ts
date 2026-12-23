// The numbers on the cards decide what is built next. The game must not notice who counts them, or when, nor saves and loads.
import { describe, expect, it } from 'vitest';
import { countEstimates, isCounted, LOOKAHEAD, metaViews } from '../../src/engine/index.ts';
import { LONG } from '../long.ts';
import { open, play, WAYS } from './later.ts';

// Later runs: spec-later-runs.test.ts. The work is in the cards: five are chosen in 1.5 h here, eleven in 6 h.
describe('the same game as when they are only counted when somebody needs them', () => {
  const HOURS = LONG ? 6 : 1.5;
  let lazy: ReturnType<typeof play> | null = null;
  it.each(Object.entries(WAYS))('counted %s', async (_, [cut, between]) => {
    const want = await (lazy ??= play('litter-3', HOURS, 1, () => {}));
    expect(want.dealt).toBeGreaterThan(3);
    expect(want.state.history.length).toBeGreaterThan((await open('litter-3')).s.history.length); // a house has ended in between
    expect((await play('litter-3', HOURS, cut, between)).state).toEqual(want.state);
  }, LONG ? 600_000 : 120_000);
});

it('dealing cards counts nothing: that is left to whoever has time', async () => {
  const g = await open('litter-3');
  g.dispatch({ type: 'policy', hh: 0, policy: LOOKAHEAD });
  const dealt = () => g.s.run.slots.some((x) => x.offers.some((o) => !isCounted(o)));
  for (let i = 0; i < 1000 && !dealt(); i++) {
    g.advance(60);
    const [card] = g.houses[0] ? [] : metaViews(g).offers();
    if (card) g.dispatch({ type: 'build', hh: 0, order: { kind: 'lot', offer: card.offer } });
  }
  expect(dealt()).toBe(true);
  const peek = metaViews(g).offers(true);
  expect(peek.length).toBeGreaterThan(0);
  expect(peek.every((x) => !x.ready && !x.slowest && x.offer.estimate === 0)).toBe(true);
  expect(dealt()).toBe(true); // looking has not counted them
  // the card on the screen first: its time is there while the others are still being counted
  const last = peek.at(-1)!.offer.seed;
  const timed = () => metaViews(g).offers(true).filter((x) => x.timed);
  for (let i = 0; i < 1e6 && !timed().length; i++) countEstimates(g, () => false, (o) => o.seed === last);
  expect(timed().map((x) => x.offer.seed)).toEqual([last]);
  const early = timed()[0]!;
  expect(early.offer.estimate).toBeGreaterThan(0);
  expect([early.ready, early.slowest]).toEqual([false, false]);
  countEstimates(g, () => true);
  const ready = metaViews(g).offers(true);
  expect(ready.at(-1)!.offer.estimate).toBe(early.offer.estimate);
  expect(ready.every((x) => x.ready && x.offer.estimate > 0)).toBe(true);
  expect(ready.filter((x) => x.slowest).length).toBe(1);
}, 60_000);
