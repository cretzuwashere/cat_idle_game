// Implementations of the named rules in RuleParams. Content chooses a name and gives numbers.
// A rule missing here makes any house that uses it throw at once, so nothing is silently ignored.
//
// State belongs to the rule (`st`, saved). Timers: set st.at; fire() must move it on. onLoopStart must be safe to call twice.
// These are the reference rules, one per mechanism: a deadline (afterSweepShove), a periodic timer (music), a shelf that is
// out of play (tide), delayed free Sweeps (echo), an order (sweepOrder), a counter per loop (rations).
import { NEVER } from '../sheet.ts';
import type { Rule, RuleName, RuleParams, RuleState } from '../types.ts';
import type { House } from './house.ts';

export const RULES: { [K in RuleName]?: Rule<RuleParams[K]> } = {
  // Follow-Through: Shove effects are stronger for a while after a Sweep.
  afterSweepShove: {
    onLoopStart(_h, _p, st) { st.until = 0; st.at = NEVER; },
    onSweep(h, p, st) { st.until = h.s.at + p.sec; st.at = st.until; },
    fire(_h, _p, st) { st.at = NEVER; }, // the deadline has passed; the house recomputes after every event
    effect: (h, p, st, post) => (post.posture === 'shove' && h.s.at < (st.until as number) ? p.mul : 1),
  },

  // Musical Shelves: every 45 s all cats move up one shelf; Knead restarts.
  music: {
    onLoopStart(h, p, st) { st.at = h.s.at + p.every; },
    fire(h, p, st) {
      st.at! += p.every;
      for (const post of h.s.posts) {
        post.pos = (post.pos + 1) % h.shelves;
        h.restartKnead(post);
      }
      h.arrange();
    },
  },

  // Ferry Coast: half of the shelves is under water, first the upper half. The top shelf stays dry.
  tide: {
    onLoopStart(h, p, st) { st.at = h.s.at + p.every; st.upper = true; },
    fire(_h, p, st) { st.at! += p.every; st.upper = !st.upper; },
    shelfCounts: (h, _p, st, g) => !flooded(h, st, g),
    catWorks: (h, _p, st, post) => !flooded(h, st, h.goodsAt[post.pos]!),
    blockBuy: (h, _p, st, g) => (flooded(h, st, g) ? 'flooded' : null),
    blockSweep: (h, _p, st, g) => (flooded(h, st, g) ? 'flooded' : null),
    mark: (h, _p, st, g) => (flooded(h, st, g) ? 'flooded' : null),
  },

  // Echo Valley: a Sweep travels to the next shelf after a while. It keeps its direction. Several can be under way:
  // echo i reaches place to[i] at when[i] and goes on by dir[i]. All delays are equal, so the lists stay in order.
  echo: {
    onLoopStart(_h, _p, st) { st.at = NEVER; st.when = []; st.to = []; st.dir = []; },
    onSweep(h, p, st, g, _items, how) {
      if (how === 'chain') return;
      send(h, st, h.placeOf[g]!, 1, p.delay);
      if (p.down) send(h, st, h.placeOf[g]!, -1, p.delay);
    },
    fire(h, p, st) {
      const pos = (st.to as number[]).shift()!;
      const dir = (st.dir as number[]).shift()!;
      (st.when as number[]).shift();
      h.chainSweep(h.goodsAt[pos]!); // an empty shelf only passes it on
      send(h, st, pos, dir, p.delay);
      st.at = (st.when as number[])[0] ?? NEVER;
    },
  },

  // Wobbly Tower (from the top), Step by step (from the bottom): Sweeps go in order, then again from the start.
  sweepOrder: {
    onLoopStart(h, p, st) { st.next = turnStart(h, p.from); },
    blockSweep: (h, _p, st, g) => (h.placeOf[g] === st.next ? null : 'turn'),
    onSweep(h, p, st, _g, _items, how) {
      if (how === 'chain') return;
      const next = (st.next as number) + (p.from === 'top' ? -p.step : p.step);
      const inside = next >= 0 && next < h.shelves && h.goodsAt[next] !== h.top;
      st.next = inside ? next : turnStart(h, p.from);
      if (!inside) h.s.rec.rounds++;
    },
    mark: (h, _p, st, g) => (h.placeOf[g] === st.next ? 'next' : null),
  },

  // Winterland, Early Night: Zoomies never charge, each loop starts with some.
  rations: {
    onLoopStart(h, p) { h.s.zoom = Math.max(h.s.zoom, p.perLoop + h.st.zoomStart); },
    charge: () => 0,
  },
};

/** Tide: is this shelf in the half that is under water? */
function flooded(h: House, st: RuleState, g: number): boolean {
  return g !== h.top && (h.placeOf[g]! * 2 >= h.shelves) === st.upper;
}

/** Echo: from this place to the next one. It ends at the goal shelf and at the edges. */
function send(h: House, st: RuleState, from: number, dir: number, delay: number): void {
  const pos = from + dir;
  if (pos < 0 || pos >= h.shelves || h.goodsAt[pos] === h.top) return;
  (st.when as number[]).push(h.s.at + delay);
  (st.to as number[]).push(pos);
  (st.dir as number[]).push(dir);
  st.at = (st.when as number[])[0];
}

/** Ordered Sweeps: the first place that is not the goal shelf. */
function turnStart(h: House, from: 'bottom' | 'top'): number {
  const first = from === 'bottom' ? 0 : h.shelves - 1;
  return h.goodsAt[first] === h.top ? first + (from === 'bottom' ? 1 : -1) : first;
}
