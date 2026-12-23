// The numbers on the cards decide what is built next. The game must not notice who counts them, or when, nor saves and loads.
import { describe, expect, it } from 'vitest';
import { listCheckpoints, openCheckpoint } from '../../src/admin/checkpoints.ts';
import { countEstimates, defaultRun, Game, isCounted, LOOKAHEAD, metaViews, type GameState } from '../../src/engine/index.ts';
import { sanitize } from '../../src/save/sanitize.ts';

const all = await listCheckpoints();
/** Takes the quickest card whenever the front household has nothing to do, so the numbers on the cards decide what happens next. */
async function play(id: string, hours: number, cut: number, between: (g: Game) => Game | void): Promise<{ state: GameState; dealt: number }> {
  let g = Game.load(sanitize(await openCheckpoint(all.find((c) => c.id === id)!)).state);
  for (const h of g.s.households) g.dispatch({ type: 'policy', hh: h.id, policy: LOOKAHEAD });
  const end = g.s.t + hours * 3600;
  let dealt = 0;
  const decide = () => {
    for (const { draft, hh } of g.s.households.map((h) => ({ hh: h.id, draft: h.house?.drafts[0] }))) if (draft) g.dispatch({ type: 'habit', hh, card: 0 });
    if (g.s.run.complete) { const order = defaultRun(g); if (order) g.dispatch({ type: 'startRun', order }); }
    // the quickest card is reserved, so the next lot is dealt at once: its numbers decide too
    for (let i = 0; i < 2; i++) {
      const [best] = metaViews(g).offers().sort((a, b) => a.offer.estimate - b.offer.estimate || b.offer.keys - a.offer.keys);
      const order = best && { kind: 'lot', offer: best.offer } as const;
      if (order && (g.dispatch({ type: 'build', hh: 0, order }).ok 
        || g.dispatch({ type: 'queue', hh: 0, orders: [...g.s.households[0]!.queue, order] }).ok)) dealt++;
    }
  };
  for (let t = g.s.t; t < end;) { // decisions at fixed moments, any number of cuts between them
    decide();
    const next = Math.min(end, t + 300);
    for (let i = 1; i <= cut; i++) { g.advanceTo(i === cut ? next : t + ((next - t) * i) / cut); g = between(g) ?? g; }
    t = next;
  }
  return { state: JSON.parse(JSON.stringify(g.s)) as GameState, dealt };
}

describe.each([['litter-3', 6], ['tour-3', 10], ['eclipse-2', 10]] as const)('%s, %i h', (id, hours) => {
  it('the same game, whether estimates are counted at once, in pieces, by a save, or only when somebody needs them', async () => {
    const lazy = await play(id, hours, 1, () => {});
    expect(lazy.dealt).toBeGreaterThan(0);
    expect((await play(id, hours, 3, (g) => { countEstimates(g, () => true); })).state).toEqual(lazy.state);
    expect((await play(id, hours, 2, (g) => { countEstimates(g, () => false); })).state).toEqual(lazy.state);
    expect((await play(id, hours, 5, (g) => Game.load(structuredClone(g.s)))).state).toEqual(lazy.state);
  }, 120_000);
});

it('dealing cards counts nothing: that is left to whoever has time', async () => {
  const g = Game.load(sanitize(await openCheckpoint(all.find((c) => c.id === 'litter-3')!)).state);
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
  countEstimates(g, () => true);
  const ready = metaViews(g).offers(true);
  expect(ready.every((x) => x.ready && x.offer.estimate > 0)).toBe(true);
  expect(ready.filter((x) => x.slowest).length).toBe(1);
}, 60_000);
