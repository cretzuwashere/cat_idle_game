// Like spec-later.test.ts, in the later runs, with side households, bylaws, customs and laws. A file of its own, so that both run at once.
import { expect, it } from 'vitest';
import { LONG } from '../long.ts';
import { inTurn, play } from './later.ts';

// The first minutes, while the queue fills up: every card that is chosen takes three estimates of half a second.
it.each([['town-4', 10, 4], ['tour-3', 5, 2], ['eclipse-2', 10, 4]] as const)('%s, %i min: the same game, whoever counts the times on the cards, or only when somebody needs them', async (id, minutes, choices) => {
  const hours = LONG ? 10 : minutes / 60;
  const lazy = await play(id, hours, 1, () => {});
  expect(lazy.dealt).toBeGreaterThanOrEqual(choices);
  expect((await play(id, hours, ...inTurn())).state).toEqual(lazy.state);
}, LONG ? 900_000 : 120_000);
