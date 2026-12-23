// What the tests of the outer game share: a game in front of any run, short commands, and the forbidden pairs of GDD 7.5.
import { expect } from 'vitest';
import { forceRun, Game, type GameState, type HouseOrder, metaViews, type Offer, type RunOrder } from '../../src/engine/index.ts';

export const OK = { ok: true };
export const offers = (g: Game): Offer[] => metaViews(g).offers().map((x) => x.offer);
export const build = (g: Game, order: HouseOrder, hh: 0 | 1 | 2 = 0) => g.dispatch({ type: 'build', hh, order });
export function fresh(kind: RunOrder['kind'], seed = 5, more: object = {}): Game {
  const g = Game.create(seed);
  expect(forceRun(g, { kind, instincts: [], plot: 0, customs: ['cu_frost'], law: 'law_up', kit: metaViews(g).kit(), ...more } as never)).toEqual(OK);
  while (g.houses[0] && g.dispatch({ type: 'leave', hh: 0 }).ok); // the Old Address house; nobody leaves the finale
  return g;
}
const made = new Map<string, GameState>();
/** The same as a copy: the way there, and the times on its cards, cost up to a second and are needed only once per file. */
export function at(kind: RunOrder['kind'], seed = 5, more: object = {}): Game {
  const key = JSON.stringify([kind, seed, more]);
  if (!made.has(key)) made.set(key, structuredClone(fresh(kind, seed, more).s));
  return Game.load(structuredClone(made.get(key)!));
}

/** GDD 7.5, written down once more by hand: the test must not ask the code that it tests. */
export const NEVER_TOGETHER = [
  'tr_glass tr_carpet', 'tr_glass tr_night', 'tr_clingy tr_doors', 'tr_library tr_night', 'tr_library tr_carpet', 'tr_restless tr_doors', 'tr_studio tr_doors', 'tr_topheavy tr_glass',
  'tr_restless tr_watched', 'tr_topheavy tr_clingy', 'tr_night tr_carpet', 'tr_topheavy cu_pilgrim', 'mi_basket tr_heatwave', 'mi_tom tr_glass',
  'law_nobreak tr_glass', 'law_nobreak tr_carpet', 'law_nobreak tr_night', 'law_nobreak tr_topheavy',
  'law_landing tr_heatwave', 'law_landing tr_carpet', 'law_landing tr_topheavy', 'law_landing tr_glass', 'law_dough tr_glass', 'law_nobreak law_landing',
  'law_nobreak cu_echo', 'law_nobreak cu_pilgrim', 'cu_border cu_plateau', 'cu_frost cu_ferry', 'cu_frost law_landing',
].map((x) => x.split(' '));
export const clashes = (ids: string[]): string[] => NEVER_TOGETHER.filter(([a, b]) => ids.includes(a!) && ids.includes(b!)).map((x) => x.join(' + '));
