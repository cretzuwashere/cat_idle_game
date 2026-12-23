// The same game twice, once with the wait cut into pieces, saved and loaded in between.
import { describe, expect, it } from 'vitest';
import { Game, type GameState } from '../../src/engine/index.ts';
import { play, shortHouses, WHOLE_GAME } from './player.ts';

shortHouses();

describe('determinism', () => {
  it('the same presses at the same times give the same game, however the wait is cut and saved', () => {
    const a = play(28, { chaos: 28, extras: true });
    a.until((g) => g.s.run.kind === 'country' && g.s.run.index === 2);
    let b = Game.create(28);
    let n = 0;
    for (const { t, a: press } of a.log) {
      while (b.s.t < t) b.advanceTo(Math.min(t, b.s.t + 7 + ((n++ * 613) % 2000)));
      if (n % 5 === 0) b = Game.load(JSON.parse(JSON.stringify(b.s)) as GameState);
      b.hurry = a.g.hurry; // how the game is played, not a part of its state. With the times of the cards: spec-later.test.ts
      b.dispatch(press);
    }
    // both the same last step: something may be due at this very moment
    a.g.advance(5000);
    b.advance(1234);
    b.advanceTo(a.g.s.t);
    // the clock pieces (online, away) are sums of the cuts: equal up to rounding
    const plain = (s: GameState) => ({ ...s, tOnline: 0, tAway: 0 });
    expect(b.s.tAway).toBeCloseTo(a.g.s.tAway, 3);
    expect(plain(b.s)).toEqual(plain(a.g.s));
  }, WHOLE_GAME);
});
