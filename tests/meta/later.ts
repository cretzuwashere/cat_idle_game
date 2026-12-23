// A game in which the numbers on the cards decide what is built next, for the tests of who counts them, and when.
import { listCheckpoints, openCheckpoint } from '../../src/admin/checkpoints.ts';
import { countEstimates, defaultRun, Game, LOOKAHEAD, metaViews, type GameState } from '../../src/engine/index.ts';
import { sanitize } from '../../src/save/sanitize.ts';

const all = await listCheckpoints();
export const open = async (id: string): Promise<Game> => Game.load(sanitize(await openCheckpoint(all.find((c) => c.id === id)!)).state);

/** Takes the quickest card whenever the front household has nothing to do, so the numbers on the cards decide what happens next. */
export async function play(id: string, hours: number, cut: number, between: (g: Game) => Game | void): Promise<{ state: GameState; dealt: number }> {
  let g = await open(id);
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

/** Who counts between two decisions, and how often the wait is cut for it. */
export const WAYS = {
  'at once': [3, (g) => { countEstimates(g, () => true); }],
  'in pieces': [2, (g) => { countEstimates(g, () => false); }],
  'by a save': [5, (g) => Game.load(structuredClone(g.s))],
} satisfies Record<string, [cut: number, between: (g: Game) => Game | void]>;
/** All of them in turn: a piece, then a save of what is half counted, then everything. Four cuts for three ways, so every wait begins with another one. */
export function inTurn(): [cut: number, between: (g: Game) => Game | void] {
  const ways = [WAYS['in pieces'][1], WAYS['by a save'][1], WAYS['at once'][1]] as const;
  let n = 0;
  return [4, (g) => ways[n++ % 3]!(g)];
}
