// "Go" in the test panel, from a new game to the first and the last run of every kind. A file of its own: it is half the work of tools.test.ts.
import { expect, test } from 'vitest';
import * as stats from '../../src/admin/stats.ts';
import { goTo, LENGTH, ROAD } from '../../src/admin/tools.ts';
import { Game } from '../../src/engine/index.ts';
import { decode, encode } from '../../src/save/envelope.ts';

// how long a jump may take is checked in e2e/admin.spec.ts
test.each(ROAD.flatMap((kind) => [...new Set([1, LENGTH[kind]])].map((index) => [kind, index] as const)))('%s %i can be reached and plays on', (kind, index) => {
  const fresh = Game.create(1);
  expect(goTo(fresh, kind, index)).toEqual({ ok: true });
  const { state, repairs } = decode(encode(fresh.s, 0)); // what the panel does after an edit: through the save format and its checks
  expect(repairs).toEqual([]);
  const g = Game.load(state);
  expect([g.s.run.kind, g.s.run.index]).toEqual([kind, index]);
  g.advance(600);
  expect(g.s.t).toBeGreaterThan(599);
  for (const view of [stats.info, stats.soon, stats.extra]) for (const row of view(g)) expect(row.join(' ')).not.toMatch(/undefined|NaN/);
});
