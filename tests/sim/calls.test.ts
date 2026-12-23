// Every Quick Call can be won with ordinary play: when it is unlocked, in the last Eclipse (the heaviest kit) and in the last phase.
// Before Lunch has a time limit and no Lean, and for a while nobody could win it.
import { describe, expect, it } from 'vitest';
import { listCheckpoints, openCheckpoint } from '../../src/admin/checkpoints.ts';
import { CALLS } from '../../src/content/index.ts';
import type { CallId, InstinctId } from '../../src/engine/index.ts';
import { tryIt, verdicts } from '../../sim/winnable.ts';

const LATE = ['eclipse-4', 'moon-8'];
/** They add to the weight of the kit, but do next to nothing in one loop with four cats. */
const NO_HELP: InstinctId[] = ['in_quartet', 'in_onemind', 'in_solo', 'in_dream'];
const milestones = (await listCheckpoints()).map((c) => ({ id: c.id, state: () => openCheckpoint(c) }));

describe('Quick Calls', () => {
  it.each(Object.keys(CALLS) as CallId[])('%s can be won', async (id) => {
    const tries = await verdicts({ kind: 'call', id }, milestones, LATE);
    expect(tries.map((x) => x.at)).toEqual(expect.arrayContaining(LATE));
    expect(tries.filter((x) => !x.won)).toEqual([]);
  });
  it('Before Lunch can be won at any time, and with Instincts that are no help there', async () => {
    const lost: string[] = [];
    let seen = 0;
    for (const m of milestones) {
      const state = await m.state();
      if (!('qc_short' in state.seen)) continue;
      seen++;
      const dull = structuredClone(state);
      dull.run.instincts = NO_HELP.slice(0, state.run.instincts.length);
      for (const [s, kit] of [[state, 'as it is'], [dull, 'no help']] as const) if (!tryIt(s, { kind: 'call', id: 'qc_short' }).won) lost.push(`${m.id}, ${kit}`);
    }
    expect(seen).toBeGreaterThan(10);
    expect(lost).toEqual([]);
  });
});
