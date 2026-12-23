// One suggestion for the return screen: the first thing on this list that waits for the player. Text keys `tip.<x>`.
import { BALANCE } from '../content/index.ts';
import type { Game, GameState } from '../engine/index.ts';

const TIPS: [string, (s: GameState) => boolean][] = [
  ['tip.idle', (s) => s.households.some((h) => !h.house)],
  ['tip.quirk', (s) => Object.values(s.cats).some((c) => c.quirkChoices.length > 0)],
  ['tip.sill', (s) => 'sy_sill' in s.seen && !s.sill.length && Object.values(s.cats).some((c) => c.level < BALANCE.catLevelHours.length)],
  ['tip.queue', (s) => s.households.length > 1 && s.households.some((h) => !h.queue.length)],
  ['tip.posts', (s) => s.households.some((h) => h.house && h.house.posts.length === 0)],
  ['tip.sweep', (s) => 'ba_sweep' in s.seen && !s.autos.length],
];

export const tipFor = ({ s }: Game): string | null => TIPS.find(([, waits]) => waits(s))?.[0] ?? null;
