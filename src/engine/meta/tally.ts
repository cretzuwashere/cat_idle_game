// What achievements count. Content says which tally an achievement reads and how much it needs (TALLIES, ACHIEVEMENTS).
import { ACHIEVEMENTS, TALLIES } from '../../content/index.ts';
import type { Tally } from '../../content/schema.ts';
import type { Game } from '../game.ts';
import type { House } from '../house/house.ts';
import type { AchievementId, HouseEvent, LoopRecord } from '../types.ts';

const WANTED = new Map<string, [need: number, id: AchievementId][]>();
for (const [id, def] of Object.entries(ACHIEVEMENTS) as [AchievementId, (typeof ACHIEVEMENTS)[AchievementId]][]) {
  const [key, need] = def.need;
  if (!WANTED.has(key)) WANTED.set(key, []);
  WANTED.get(key)!.push([need, id]);
}

/** The second number of an achievement ("houses of 7 shelves or more"), read by the code that counts. */
export const limitOf = (key: Tally): number =>
  Math.min(...(WANTED.get(key) ?? []).map(([, id]) => ACHIEVEMENTS[id]!.limit ?? 0));

/** Counts up ("sum") or keeps the highest value ("best"), as the table says. */
export function tally(g: Game, key: Tally, value = 1): void {
  const { s } = g;
  const old = s.tally[key] ?? 0;
  const now = TALLIES[key] === 'sum' ? old + value : Math.max(old, value);
  if (now === old) return;
  s.tally[key] = now;
  for (const [need, id] of WANTED.get(key) ?? []) {
    if (now < need || s.achievements.includes(id)) continue;
    s.achievements.push(id);
    g.emit({ type: 'achievement', id, t: s.t });
  }
}

/** From the house's own events. Called while the house is in the middle of a step: only counts. */
export function countEvent(g: Game, house: House, e: HouseEvent): void {
  if (e.type === 'buy') {
    tally(g, 'items', e.count);
    tally(g, 'itemsOneShelf', house.s.items[e.goods]!);
  } else if (e.type === 'sweep') {
    if (e.gain > 1) tally(g, 'sweeps');
  } else if (e.type === 'topple') {
    countLoop(g, house, e.record);
  }
}

function countLoop(g: Game, house: House, l: LoopRecord): void {
  const { pace, loops } = house.spec;
  tally(g, 'topples');
  if (l.sweptAll) tally(g, 'loopAllSwept');
  if (!l.sweeps && Math.max(...loops.map((x) => x.shelves)) >= limitOf('loopNoSweep')) tally(g, 'loopNoSweep');
  tally(g, 'itemsAtOnce', l.maxStanding);
  tally(g, 'kneadStep', l.maxKnead);
  tally(g, 'kneadsAtCap', l.kneadsAtCap);
  tally(g, 'shoveEffect', l.maxShove);
  if (l.shoveBetween) tally(g, 'stareDown');
  tally(g, 'allNapSec', l.allNap * pace);
  tally(g, 'allStareSec', l.allStare * pace);
  tally(g, 'fullBankSec', l.fullZoom * pace);
}
