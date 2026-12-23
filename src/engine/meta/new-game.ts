// A fresh save.
import type { Game } from '../game.ts';
import { MANUAL } from '../house/house.ts';
import type { GameState, Household, HouseholdId } from '../meta-types.ts';
import { startHouse } from './flow.ts';
import { firstHouse } from './spec.ts';
import { bump } from './unlocks.ts';

export const blankHousehold = (id: HouseholdId): Household => ({
  id, house: null, order: null, parked: null, clock: { t: 0, h: 0, rate: 1 }, treatUntil: 0, queue: [], crew: [], plan: [],
  policy: null, sweepGain: null, cupboard: { habits: [], houses: 0 }, repeatTower: false,
});

export function newGame(seed: number): GameState {
  return {
    seed, t: 0, tOnline: 0, tAway: 0, away: false, counters: {}, seen: {}, bestAddress: 1, weights: [0, 0], history: [], nextLotId: 1, peakLog10: 0,
    run: {
      kind: 'first', index: 1, no: 0, firstAddress: 1, total: 1, slots: [], jobs: [], complete: false, bylaw: null, plot: null, customs: [],
      law: null, uniform: null, instincts: [], keys: 0, tree: [], cardsUsed: [], moonlight: 0, moonlightGoal: 0, lamps: { won: 0, lit: 0 }, packed: null, repacks: 0,
      oldAddress: 'none',
    },
    nextRuns: [], trips: [], runsDone: 0, recentMajors: [], recentInstincts: [],
    households: [blankHousehold(0)],
    cats: { cat_pudding: { hours: 0, level: 0, quirks: [], quirkChoices: [] } },
    sill: [], sillAt: 0, majors: {}, souvenirs: { owned: [], worn: [], lighter: [] }, permanentKeys: [], dares: [], autos: [],
    auto: {
      on: {}, policy: { ...MANUAL, sweepGain: 1.4, packGain: 1.5 }, stopAtShelves: null, plans: [], planByTrait: {}, taste: [],
      houseList: { majors: [], maxPips: 6 }, kits: [], orders: [], autopilot: { on: false, hh: 0, lots: [] },
    },
    calls: { stored: [], lost: [], nextAt: 0, arrived: 0, answered: 0, best: {} }, treats: 0, town: { plots: [], towers: 0, raises: 0 }, stamps: {}, boons: [],
    moon: { light: 0, stars: [], dust: 0, phases: [], toolsAway: [], contract: null, ropes: 0 },
    album: [], achievements: [], tally: {}, instinctsUsed: [], records: { weekly: {}, seeds: {}, tower: null }, lastPush: -1, finished: 0,
  };
}

newGame.start = (g: Game): void => {
  bump(g, 'X', 0);
  bump(g, 'T', 0);
  startHouse(g, 0, firstHouse(g.s.seed), null);
};
