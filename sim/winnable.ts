// Can every Quick Call and Dare be won by somebody who plays well, but not perfectly: when it is unlocked, and at the end of the game?
// Used by tests/sim. Before Lunch once could not: calls were weighed with the whole kit, but have four cats and dealt Habits.
import type { GameState, HouseOrder } from '../src/engine/index.ts';
import { Game, House, specOf } from '../src/engine/index.ts';
import { playLoop, STYLES, type Style } from './house-player.ts';

/** One of the three best of 16 simple plans, no search, any Habit, buys every four seconds. */
const ORDINARY: Style = { ...STYLES.active, effort: { ...STYLES.active.effort, plans: 16 }, moves: 0, lookahead: false };
/** House minutes a single loop may take. The Van alone asks for one. */
const LONGEST = 16;

export interface Milestone { id: string; state: () => Promise<GameState> }
export interface Verdict { at: string; won: boolean; minutes: number[] }
export function tryIt(state: GameState, order: HouseOrder): { won: boolean; minutes: number[] } {
  const h = House.start(specOf(Game.load(state), 0, order)!);
  while (!h.s.done && playLoop(h, ORDINARY, LONGEST * 60, []));
  return { won: h.s.done && !h.s.lost, minutes: h.s.log.map((l) => Math.round(l.sec / 6) / 10) };
}
/** At the first milestone that knows it, and at those of `late`. */
export async function verdicts(order: HouseOrder & { id: string }, milestones: Milestone[], late: readonly string[]): Promise<Verdict[]> {
  const out: Verdict[] = [];
  let unlocked = false;
  for (const m of milestones) {
    if (unlocked && !late.includes(m.id)) continue;
    const state = await m.state();
    if (!(order.id in state.seen)) continue;
    unlocked = true;
    out.push({ at: m.id, ...tryIt(state, order) });
  }
  return out;
}
