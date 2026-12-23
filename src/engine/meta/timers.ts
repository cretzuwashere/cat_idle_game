// Everything outside the houses that happens at a point in time. Each entry says when it is due and what it does.
import { BALANCE, CALLS } from '../../content/index.ts';
import type { Game } from '../game.ts';
import { rng } from '../rng.ts';
import { NEVER } from '../sheet.ts';
import type { CallId } from '../types.ts';
import { isOpen } from './base.ts';
import { levelUp, nextLevelAt } from './cats.ts';
import { rateOf } from './flow.ts';
import { metaStats } from './kit.ts';
import { bump, nextAmount } from './unlocks.ts';

export interface OuterTimer {
  /** game time, NEVER = not running. Must be a pure function of the state. */
  next(g: Game): number;
  fire(g: Game): void;
}

/** A new call: one that has just been unlocked, else any but the last one (GDD 9.1). */
function nextCall(g: Game): CallId {
  const { calls, seed, seen } = g.s;
  const open = (Object.keys(CALLS) as CallId[]).filter((id) => id in seen);
  const fresh = open.find((id) => CALLS[id]!.from === `Q:${calls.arrived}`);
  const pool = open.filter((id) => id !== calls.stored.at(-1));
  return fresh ?? rng(seed, 'call', calls.arrived).sample(pool.length ? pool : open, 1)[0]!;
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
    next(g) {
      let at = NEVER;
      for (const h of g.s.households) if (h.treatUntil && h.treatUntil < at) at = h.treatUntil;
      return at;
    },
    fire(g) {
      for (const h of g.s.households) {
        if (!h.treatUntil || h.treatUntil > g.s.t) continue;
        h.treatUntil = 0;
        g.setRate(h.id, rateOf(g, h.id));
      }
    },
  },
  { // the call board
    next: (g) => (g.s.calls.nextAt && g.s.run.kind !== 'finale' && isOpen(g, 'sy_calls') ? g.s.calls.nextAt : NEVER),
    fire(g) {
      const { calls, t } = g.s;
      calls.arrived++;
      bump(g, 'Q', calls.arrived);
      const id = nextCall(g);
      calls.stored.push(id);
      calls.nextAt = calls.stored.length < metaStats(g).callStore ? t + BALANCE.callHours * 3600 : 0; // 0 = full
      g.emit({ type: 'gain', t, what: 'call', id, n: 0 });
    },
  },
  { next: nextLevelAt, fire: levelUp }, // lessons at the window
];
