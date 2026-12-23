// "Go" from every checkpoint: all runs that lie ahead can be reached, none that lies behind.
import { describe, expect, test } from 'vitest';
import { listCheckpoints, openCheckpoint } from '../../src/admin/checkpoints.ts';
import { advice, goToSteps, LENGTH, ROAD } from '../../src/admin/tools.ts';
import { Game, type RunOrder } from '../../src/engine/index.ts';
import { decode, encode } from '../../src/save/envelope.ts';

const list = await listCheckpoints();
const open = async (id: string) => Game.load(decode(encode(await openCheckpoint(list.find((c) => c.id === id)!), 0)).state);

describe.each(list.map((c) => c.id))('from %s', (id) => {
  test('every later run can be reached, an earlier one is refused with advice', async () => {
    const g = await open(id);
    const at = ROAD.indexOf(g.s.run.kind as RunOrder['kind']);
    const goTo = (game: Game, kind: RunOrder['kind'], index: number) => {
      const work = goToSteps(game, kind, index);
      let step = work.next();
      while (!step.done) step = work.next();
      // the next step would ask for the Keys on the cards of this street, and for that all three times are counted: what they are does not matter here
      for (const slot of game.s.run.slots) for (const o of slot.offers) o.estimate = 0;
      return step.value;
    };
    // One game walks along the road, from run to run. From a new game straight to each of them: jumps.test.ts
    const walker = Game.load(structuredClone(g.s));
    let reached = 0;
    for (const kind of ROAD) for (const index of new Set([1, LENGTH[kind]])) {
      const r = goTo(walker, kind, index);
      if (r.ok) { reached++; expect([walker.s.run.kind, walker.s.run.index]).toEqual([kind, index]); continue; }
      expect(r.why, `${kind} ${index}`).toBe('order');
      expect(reached, `${kind} ${index} lies ahead`).toBe(0);
      expect(ROAD.indexOf(kind)).toBeLessThanOrEqual(at);
      expect(advice(walker, 'go', 'order')).toMatch(/runs only go forward/);
    }
    // and in one go over everything that lies between
    const far = Game.load(structuredClone(g.s));
    const [kind, index] = [ROAD.at(-1)!, LENGTH[ROAD.at(-1)!]];
    const r = goTo(far, kind, index);
    if (r.ok) expect([far.s.run.kind, far.s.run.index]).toEqual([kind, index]);
    else expect([r.why, reached]).toEqual(['order', 0]);
  });
});
