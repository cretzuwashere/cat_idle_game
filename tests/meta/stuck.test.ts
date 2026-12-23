// Whatever is pressed, the way to the end stays open. A whole game with Dares, calls, Towers and Treats; without them: stuck-plain.test.ts.
// Two files, so that they run at the same time.
import { expect, it } from 'vitest';
import { play, shortHouses, WHOLE_GAME } from './player.ts';

shortHouses();

// Between the decisions of the player random buttons are pressed: leave, go home, respec, crews, queues, contracts...
it('random buttons and all the extras, seed 6: the end is still reached', () => {
  const p = play(6, { chaos: 6, extras: true });
  p.until((g) => g.s.run.kind === 'endless' && g.s.run.complete);
  expect(p.g.s.finished).toBe(1);
}, WHOLE_GAME);
