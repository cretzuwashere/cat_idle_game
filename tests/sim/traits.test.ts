// ECONOMY E-14.9 in short: every trait must ask for another way to play. The loop is weighed so that the best way takes the nominal time, as in
// the game. The long version, with 3 to 6 posts, customs and laws, is `npm run audit -- keep`. The other half: traits-2.test.ts.
import { expect, it } from 'vitest';
import { keep } from '../../sim/audit.ts';
import { MAJORS } from '../../sim/cases.ts';

it.each(MAJORS.slice(0, 6))('%s: the ordinary seats or the ordinary Sweeps and purchases cost at least a quarter more time', (major) => {
  const cells = keep({ world: 'none', major, posts: 5, from: 7, to: 7, quick: true });
  expect(Math.max(...cells.flatMap((c) => [c.plan, c.rule, c.both]))).toBeGreaterThanOrEqual(1.25);
});
