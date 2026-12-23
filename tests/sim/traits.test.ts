// ECONOMY E-14.9 in short: every trait must ask for another way to play. The long version, with 3 to 6 posts, customs and laws, is `npm run audit -- keep`.
import { expect, it } from 'vitest';
import { keep } from '../../sim/audit.ts';
import { MAJORS } from '../../sim/cases.ts';

it('with every trait the ordinary seats or the ordinary Sweeps and purchases cost at least a quarter more time', () => {
  const lazy = MAJORS.map((major) => {
    const cells = keep({ world: 'none', major, posts: 5, from: 6, to: 7, quick: true });
    return [major, Math.max(...cells.flatMap((c) => [c.plan, c.rule, c.both]))] as const;
  }).filter(([, worst]) => worst < 1.25);
  expect(lazy).toEqual([]);
}, 20_000);
