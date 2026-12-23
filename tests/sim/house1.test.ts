import { expect, it } from 'vitest';
import { BOTS } from '../../sim/bots.ts';
import { simulate } from '../../sim/simulate.ts';

// Wide limits: the simulator package replaces them with the invariants of ECONOMY E-14.
it('the active bot finishes house 1 in 25 to 60 minutes and meets its unlocks', () => {
  const r = simulate(BOTS.active!(1), { seed: 1, maxHours: 2, stop: (g) => !g.houses[0] });
  expect(r.loops).toHaveLength(6);
  expect(r.houses[0]!.sec / 60).toBeGreaterThan(25);
  expect(r.houses[0]!.sec / 60).toBeLessThan(60);
  expect(r.seen.map((x) => x.id)).toContain('sy_topple');
});
