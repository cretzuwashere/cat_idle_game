// Counters and what appears with them (GDD 20). Content says `from: 'H:3'`; nothing here knows any id.
import {
  BYLAWS, CALLS, CATS, CUSTOMS, DARES, HABITS, MINORS, SCENES, SHELVES, SYSTEMS, TRAITS,
} from '../../content/index.ts';
import type { Game } from '../game.ts';
import type { Cond, Counter } from '../meta-types.ts';

const TABLES: Record<string, { from: Cond }>[] = [
  SYSTEMS, Object.fromEntries(SHELVES.map((d, i) => [`sh_${i + 1}`, d])), HABITS, TRAITS, MINORS, CATS, DARES, CALLS, BYLAWS,
  CUSTOMS, SCENES,
];

/** by counter: [amount, id], smallest amount first */
const WAITING = new Map<Counter, [number, string][]>();
for (const table of TABLES) {
  for (const id in table) {
    const [counter, amount] = table[id]!.from.split(':') as [Counter, string];
    if (!WAITING.has(counter)) WAITING.set(counter, []);
    WAITING.get(counter)!.push([Number(amount), id]);
  }
}
for (const list of WAITING.values()) list.sort((a, b) => a[0] - b[0]);

/** Raise a counter to `value` and show what that unlocks. */
export function bump(g: Game, counter: Counter, value: number): void {
  const { s } = g;
  s.counters[counter] = Math.max(s.counters[counter] ?? value, value);
  for (const [amount, id] of WAITING.get(counter) ?? []) {
    if (amount > value) break;
    if (id in s.seen) continue;
    s.seen[id] = s.t;
    g.emit({ type: 'seen', id, t: s.t });
  }
}

/** The next amount of this counter at which something appears; used by timers for X. */
export function nextAmount(g: Game, counter: Counter): number | null {
  for (const [amount, id] of WAITING.get(counter) ?? []) if (!(id in g.s.seen)) return amount;
  return null;
}
