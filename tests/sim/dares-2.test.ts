// Every Dare can be won with ordinary play: when it is unlocked and in the last phase of New Moon. One third of them, so that vitest runs them side by side.
import { describe, expect, it } from 'vitest';
import { listCheckpoints, openCheckpoint } from '../../src/admin/checkpoints.ts';
import { DARES } from '../../src/content/index.ts';
import type { DareId } from '../../src/engine/index.ts';
import { verdicts } from '../../sim/winnable.ts';

const milestones = (await listCheckpoints()).map((c) => ({ id: c.id, state: () => openCheckpoint(c) }));

describe('Dares, part 2 of 3', () => {
  it.each((Object.keys(DARES) as DareId[]).filter((_, i) => i % 3 === 1))('%s can be won', async (id) => {
    const tries = await verdicts({ kind: 'dare', id }, milestones, ['moon-8']);
    expect(tries.length).toBe(2);
    expect(tries.filter((x) => !x.won)).toEqual([]);
  });
});
