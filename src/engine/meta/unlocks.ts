// Counters and what appears with them (GDD 20). Content says `from: 'H:3'`; nothing here knows any id.
import {
  BASICS, BYLAWS, CALLS, CATS, CUSTOMS, DARES, HABITS, MINORS, RUNS, SCENES, SHELVES, SYSTEMS, TRAITS,
} from '../../content/index.ts';
import type { Game } from '../game.ts';
import type { Cond, Counter, GameState, RunKind } from '../meta-types.ts';
import type { AutoId, CatId, DareId } from '../types.ts';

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

/** These count only while house 1 stands. When it is over, all they could open has been passed, however fast it went. */
const HOUSE_ONE: Counter[] = ['X', 'T'];

/** Raise a counter to `value` and show what that unlocks. Local Habits (ST) are shown by id, not by counter. */
export function bump(g: Game, counter: Counter, value: number): void {
  const { s } = g;
  s.counters[counter] = Math.max(s.counters[counter] ?? value, value);
  if (counter === 'ST') return;
  if (counter === 'H') for (const c of HOUSE_ONE) for (const [, id] of WAITING.get(c) ?? []) show(g, id);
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

// ---------------------------------------------------------------- a save from before an update
const ROAD: RunKind[] = ['first', 'litter', 'district', 'country', 'eclipse', 'moon', 'finale'];
/** Houses in front of the n-th run of a kind: where on the road it lies. Later runs of a kind are as long as its last row. */
function before(kind: RunKind, n: number): number {
  let houses = 0;
  for (const k of ROAD) {
    const rows = RUNS[k]!;
    if (k !== kind) { for (const row of rows) houses += row.lots; continue; }
    for (let i = 1; i < n; i++) houses += rows[Math.min(i, rows.length) - 1]!.lots;
    break;
  }
  return houses;
}
/** Roughly the house at which a counter gets there. Counters beside the road (Towers, calls, levels...) have no fixed place: they come last. */
const PLACE: Partial<Record<Counter, (n: number) => number>> = {
  X: (n) => n / 1000,
  T: (n) => n / 100,
  H: (n) => n,
  L: (n) => before('litter', n) + 0.5,
  V: (n) => before('district', n) + 0.5,
  B: (n) => before('district', n + 1) + 0.2,
  G: (n) => before('country', n) + 0.5,
  K: (n) => before('country', n + 1) + 0.2,
  E: (n) => before('eclipse', n) + 0.5,
  M: () => before('eclipse', 1) + 1,
  EX: () => before('eclipse', 2) + 0.2,
  P: (n) => before('moon', 1) + n + 0.5,
};
/** Everything a counter opens, in the order of the game. ST:a.3 names a country, not an amount: see `earned`. */
const IN_ORDER = [...WAITING]
  .filter(([counter]) => counter !== 'ST')
  .flatMap(([counter, list]) => list.map(([amount, id]) => ({ counter, amount, id, place: PLACE[counter]?.(amount) ?? Infinity })))
  .sort((a, b) => (a.place === b.place ? 0 : a.place - b.place));

function passed(s: GameState, counter: Counter, amount: number): boolean {
  if ((s.counters[counter] ?? -1) >= amount) return true;
  if (HOUSE_ONE.includes(counter) && s.counters.H) return true;
  return counter === 'X' && amount * 60 < s.t; // due at this very moment = the timer has not rung yet
}

/** Rewards for things done long ago: the automation of a Dare, the Habit of a country. */
function earned(g: Game): void {
  const { s } = g;
  for (const id in DARES) {
    const { reward } = DARES[id as DareId]!;
    if (!reward || !s.dares.includes(id as DareId) || s.autos.includes(reward as AutoId)) continue;
    s.autos.push(reward);
    show(g, reward);
  }
  for (const { stamp, habit } of Object.values(CUSTOMS)) {
    if (!(stamp in s.stamps) || habit in s.seen) continue;
    show(g, habit);
    bump(g, 'ST', count(g, 'ST') + 1);
  }
}

/**
 * For a state that was saved by an older version: what lies behind the player by now and was never shown is his. Returns the ids, in the
 * order of the game. Only adds: what has been seen or won stays, also when its place moved further away. Decides nothing for the player.
 * A state that is in step is not touched at all.
 */
export function catchUp(g: Game): string[] {
  const { s } = g;
  const known = new Set(Object.keys(s.seen));
  for (const { counter, amount, id } of IN_ORDER) if (!(id in s.seen) && passed(s, counter, amount)) show(g, id);
  earned(g);
  return Object.keys(s.seen).filter((id) => !known.has(id));
}
