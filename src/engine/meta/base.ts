// Base values of the outer game and the small questions every meta module asks.
// Keys, landmarks, boons and stars change the base values through EffectDef.meta (kit.ts).
import { RUNS } from '../../content/index.ts';
import type { RunDef } from '../../content/schema.ts';
import type { Game } from '../game.ts';
import type { Counter, Era, HouseholdId, RunKind } from '../meta-types.ts';
import type { MetaStats, Reason, Result, SystemId } from '../types.ts';

/** GDD 5.1, 6, 8, 9.1, 10.2, 18. Capacity, slots, queue and posts grow with the layers: see kit.ts metaStats. */
export const BASE_META: MetaStats = {
  push: 1, startShelves: 2, draftCards: 3, firstDraftCards: 0, extraDrafts: 0, habitRerolls: 0, offerCards: 3, offerRerolls: 0,
  souvenirCap: 2, souvenirCapPerMastery: 0, instinctSlots: 1, posts: 4, queue: 3, runsAhead: 0, sidePush: 1, offlineCredit: 0.5, treatMinutes: 12,
  callStore: 4, sillSpeed: 1, albumEach: 0.004, quirkPower: 1, harmfulMinors: 1, towerPace: 16, examCards: 3, masterKey: 0,
};

export const OK: Result = { ok: true };
export const no = (why: Reason): Result => ({ ok: false, why });

/** Has this system appeared? (GDD 20) */
export const isOpen = (g: Game, id: SystemId): boolean => id in g.s.seen;

/** The value of the last condition in a table like { 'L:1': 2, 'V:1': 6 } that has been reached. `soon` = counters as they will be. */
export function byCounter(g: Game, table: Record<string, number>, soon: Partial<Record<Counter, number>> = {}): number {
  let value = Object.values(table)[0]!;
  for (const cond in table) {
    const [counter, amount] = cond.split(':') as [Counter, string];
    if ((Math.max(g.s.counters[counter] ?? 0, soon[counter] ?? 0)) >= Number(amount)) value = table[cond]!;
  }
  return value;
}

/** The row of a run in the catalogue; later runs of a kind use the last row. */
export function runRow(kind: RunKind, index: number): RunDef {
  const rows = RUNS[kind]!;
  return rows[Math.min(index, rows.length) - 1]!;
}
export const rowNow = (g: Game): RunDef => runRow(g.s.run.kind, g.s.run.index);

const ERAS: Record<RunKind, Era> = {
  first: 'street', litter: 'street', district: 'town', country: 'tour', eclipse: 'eclipse', moon: 'eclipse', finale: 'eclipse', endless: 'eclipse',
};
export const eraOf = (kind: RunKind): Era => ERAS[kind];

export const isSide = (hh: HouseholdId): boolean => hh === 1 || hh === 2;

/** Everything that is done to a content id once: unique, in order. */
export function addOnce<T>(list: T[], id: T): boolean {
  if (list.includes(id)) return false;
  list.push(id);
  return true;
}

export const sum = (list: readonly number[]): number => list.reduce((a, b) => a + b, 0);
