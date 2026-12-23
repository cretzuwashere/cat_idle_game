// The second half of traits.test.ts, in a file of its own so that both run at the same time.
import { expect, it } from 'vitest';
import { keep } from '../../sim/audit.ts';
import { MAJORS } from '../../sim/cases.ts';

it.each(MAJORS.slice(6))('%s: the ordinary seats or the ordinary Sweeps and purchases cost at least a quarter more time', (major) => {
  const cells = keep({ world: 'none', major, posts: 5, from: 7, to: 7, quick: true });
  expect(Math.max(...cells.flatMap((c) => [c.plan, c.rule, c.both]))).toBeGreaterThanOrEqual(1.25);
});
