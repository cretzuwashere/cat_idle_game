// A fresh save. The meta package fills in the parts that later systems need.
import type { Game } from '../game.ts';
import { MANUAL } from '../house/house.ts';
import type { GameState, Household, HouseholdId } from '../meta-types.ts';
import { startHouse } from './flow.ts';
import { firstHouse } from './spec.ts';
import { bump } from './unlocks.ts';

const household = (id: HouseholdId): Household => ({
  id, house: null, order: null, parked: null, clock: { t: 0, h: 0, rate: 1 }, treatUntil: 0, queue: [], crew: [], plan: [],
  policy: MANUAL, repeatTower: false,
});

export function newGame(seed: number): GameState {
  return {
    seed, t: 0, tOnline: 0, tAway: 0, away: false, counters: {}, seen: {}, bestAddress: 1, history: [], peakLog10: 0,
    run: {
      kind: 'first', index: 1, no: 0, firstAddress: 1, lots: [], bylaw: null, plot: null, customs: [], capital: null, law: null,
      instincts: [], instinctChoices: [], keys: 0, tree: [], offers: [], offerRerolls: 0, commissions: 0, majorsPlayed: [],
      cardsUsed: [], moonlight: 0, keptHabits: [], packed: null, repacks: 0, oldAddress: true, uniform: null,
    },
    nextRuns: [],
    households: [household(0)],
    cats: { cat_pudding: { hours: 0, level: 0, quirks: [], quirkChoices: [] } },
    sill: [], sillAt: 0, majors: {}, souvenirs: { owned: [], worn: [], lighter: [] }, dares: [], autos: [],
    auto: {
      on: {}, policy: MANUAL, plans: [], planByTrait: {}, taste: [], houseList: { majors: [], maxPips: 6 }, kits: [], orders: [],
      autopilot: { on: false, address: 0 },
    },
    calls: { stored: [], nextAt: 0, answered: 0, best: {} }, treats: 0, town: { plots: [], towers: 0 }, stamps: {}, boons: [],
    moon: { light: 0, stars: [], dust: 0, phases: [], toolsAway: [], ropes: 0 },
    album: [], achievements: [], tally: {}, records: { weekly: {}, seeds: {} }, finished: 0,
  };
}

newGame.start = (g: Game): void => {
  bump(g, 'X', 0);
  bump(g, 'T', 0);
  startHouse(g, 0, firstHouse(g.s.seed), null);
};
