// Like stuck.test.ts, by a player who builds nothing but what the runs ask for.
import { expect, it } from 'vitest';
import { play, shortHouses, WHOLE_GAME } from './player.ts';

shortHouses();

// Between the decisions of the player random buttons are pressed: leave, go home, respec, crews, queues, contracts...
it('random buttons, seed 17: the end is still reached', () => {
  const p = play(17, { chaos: 17, extras: false });
  p.until((g) => g.s.run.kind === 'endless' && g.s.run.complete);
  expect(p.g.s.finished).toBe(1);
}, WHOLE_GAME);
