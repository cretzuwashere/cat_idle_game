// Everything outside the houses that happens at a point in time. Each entry says when it is due and what it does.
// The meta package adds: call board (2 h), window lessons, end of a weekly house...
import type { Game } from '../game.ts';
import { NEVER } from '../sheet.ts';
import { rateOf } from './flow.ts';
import { bump, nextAmount } from './unlocks.ts';

export interface OuterTimer {
  /** game time, NEVER = not running. Must be a pure function of the state. */
  next(g: Game): number;
  fire(g: Game): void;
}

export const OUTER_TIMERS: OuterTimer[] = [
  { // counter X: minutes in house 1
    next(g) {
      if (g.s.run.kind !== 'first') return NEVER;
      const amount = nextAmount(g, 'X');
      return amount === null ? NEVER : Math.max(g.s.t, amount * 60);
    },
    fire(g) { bump(g, 'X', nextAmount(g, 'X')!); },
  },
  { // a Treat ends
    next: (g) => Math.min(...g.s.households.map((h) => h.treatUntil || NEVER)),
    fire(g) {
      for (const h of g.s.households) {
        if (!h.treatUntil || h.treatUntil > g.s.t) continue;
        h.treatUntil = 0;
        g.setRate(h.id, rateOf(g, h.id));
      }
    },
  },
];
