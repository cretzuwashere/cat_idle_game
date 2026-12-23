import { beforeAll, describe, expect, it } from 'vitest';
import { listCheckpoints, openCheckpoint, type Checkpoint } from '../../src/admin/checkpoints.ts';
import { Game, metaViews } from '../../src/engine/index.ts';
import { sanitize } from '../../src/save/sanitize.ts';
import { MILESTONES } from '../../sim/checkpoints.ts';

describe('checkpoints of the admin panel', () => {
  let list: Checkpoint[] = [];
  beforeAll(async () => { list = await listCheckpoints(); });

  it('has one for every milestone, in the order of the game', () => {
    expect(list.map((c) => c.id).sort()).toEqual(MILESTONES.map((m) => m.id).sort());
    expect(list.map((c) => c.hours)).toEqual(list.map((c) => c.hours).sort((a, b) => a - b));
  });
  it('is a save this version accepts without a repair, and the game goes on from it', async () => {
    for (const c of list) {
      const { state, repairs, unknown } = sanitize(await openCheckpoint(c));
      expect({ id: c.id, repairs, unknown }).toEqual({ id: c.id, repairs: [], unknown: [] });
      const g = Game.load(state);
      const from = g.s.t;
      g.advanceTo(from + 600);
      expect(g.s.t).toBeCloseTo(from + 600, 3);
      expect(() => { metaViews(g).goals(); metaViews(g).pending(); }).not.toThrow();
    }
  });
});
