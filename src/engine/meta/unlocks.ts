// Counters and what appears with them (GDD 20). Content says `from: 'H:3'`; nothing here knows any id.
import {
  BASICS, BYLAWS, CALLS, CATS, CUSTOMS, DARES, HABITS, MINORS, SCENES, SHELVES, SYSTEMS, TRAITS,
} from '../../content/index.ts';
import type { Game } from '../game.ts';
import type { Cond, Counter } from '../meta-types.ts';
import type { CatId } from '../types.ts';

const TABLES: Record<string, { from: Cond }>[] = [
  SYSTEMS, BASICS, Object.fromEntries(SHELVES.map((d, i) => [`sh_${i + 1}`, d])), HABITS, TRAITS, MINORS, CATS, DARES, CALLS, BYLAWS,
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

/** Something appears for the first time: content with a condition, or a reward (souvenir, automation, stamp...). */
export function show(g: Game, id: string): void {
  const { s } = g;
  if (id in s.seen) return;
  s.seen[id] = s.t;
  if (id in CATS) s.cats[id as CatId] ??= { hours: 0, level: 0, quirks: [], quirkChoices: [] };
  g.emit({ type: 'seen', id, t: s.t });
}

/** Something you own from now on; its own `gain` event has told the player. */
export function own(g: Game, id: string): void {
  g.s.seen[id] ??= g.s.t;
}

/** Raise a counter to `value` and show what that unlocks. Local Habits (ST) are shown by id, not by counter. */
export function bump(g: Game, counter: Counter, value: number): void {
  const { s } = g;
  s.counters[counter] = Math.max(s.counters[counter] ?? value, value);
  if (counter === 'ST') return;
  for (const [amount, id] of WAITING.get(counter) ?? []) {
    if (amount > value) break;
    show(g, id);
  }
}

export const count = (g: Game, counter: Counter): number => g.s.counters[counter] ?? 0;

/** The next amount of this counter at which something appears; used by timers for X and by the goals. */
export function nextAmount(g: Game, counter: Counter): number | null {
  return nextUnlock(g, counter)?.[0] ?? null;
}
export function nextUnlock(g: Game, counter: Counter): [amount: number, id: string] | null {
  for (const entry of WAITING.get(counter) ?? []) if (!(entry[1] in g.s.seen)) return entry;
  return null;
}
