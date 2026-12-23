// Global numbers that belong to no single content row. ECONOMY E-1 to E-9.
// The simulator may overwrite fields of this object in its own process for sensitivity runs. The game never does.
import type { ToolId } from '../engine/types.ts';

export const BALANCE = {
  tau: 3, // push per Topple
  loopSec: 300, // nominal loop at Pace 1
  /** Warm paws: every tap on Push makes the whole push stronger by `step`, at most `most` times. After `hold` s without a tap one step goes every `cool` s. */
  paws: { step: 0.1, most: 10, hold: 10, cool: 1 },
  star2First: 35 * 60, // s, house 1: a newcomer who plays along gets it (F1: 52 min at the first try, a good second try is far below)
  star2: { 60: 0.7, 100: 0.7, 150: 0.8, 180: 0.9 } as Record<number, number>, // share of the nominal time, by Van
  habitCorrection: 0.068, // decades per started loop above the second (E-1, TB)
  minBonus: 1.5, // a Topple never shows less; what is missing makes the house heavier, and the player is told so
  /** ALLOW is what a kit is worth with so many shelves... */
  allowShelves: 8,
  /** ...and so many decades more or less with every shelf, times the root of the decades it is worth (E-6) */
  allowSlope: 0.25,
  /**
   * Decades more push for the first loops of a floor: a new house has no boxes yet, and the second loop upstairs gets those of a small one.
   * First row: houses with one floor. Second row: the ground floor and the next one of all others
   */
  newFloor: [[[1, 0.7]], [[1.1, 0.6], [-0.7, 0.35]]] as readonly [number[][], number[][]],
  /** Decades more push for a house with so many big traits: together they leave less room than their rows say */
  mixed: [0, 0, -0.45, 1, 1.1],
  leanFast: 2, // seconds between two doublings after BASE_STATS.leanFalls: the tower falls
  leanRamp: 40, // the Lean starts quickly: its n-th doubling is followed by the next after n / leanRamp of leanEvery, later after all of it
  autoMoves: 200, // automated actions at one moment; the rest waits for the next event
  vanMin: 0.6, // bonuses lower the Van to no less than this share
  zoomMaxRate: 1 / 20,
  need: [0, 5, 3, 3, 3, 3, 3, 2, 2, 2, 2, 2], // top order by goods index
  catLevelHours: [2, 4, 8, 14, 22],
  catLevelPower: 1.06,
  quirkLevels: [3, 5],
  extra: {
    achievement: 0.1, star: 0.1, starMax: 60, album: 0.004, night: 0.05, variety: 0.04, tower: 0.04, towerMax: 40, key: 0.01, keyMax: 40, dust: 0.2,
  },
  keys: { first: 3, house: 2, slowest: 1, star3: 1, pips4: 1, dare: 1, card: 1, ringBase: 8, ringPerRun: 6, ringMax: 56 },
  /** exam = by number of cards */
  moonlight: { house: 1, newCell: 1, exam: [0, 0, 3, 5, 8], usedCard: -1, examMin: 1, handsOff: 1, goal: 34 },
  quietPlots: 3,
  boxExponent: 0.5, // Packing without Old Dust, for sentences; equals BASE_STATS.pack (tested)
  /** Combined Ticket: two countries in one trip (GDD 11.1, E-6) */
  ticket: { stamps: 4, stops: 16, commissions: 8, hard: 0.6, keyPerStop: 1 },
  /** Moon dust: sold after all stars; its push is extra.dust */
  dust: { cost: 3, max: 14 },
  phaseStart: 5, // shelves, whatever the kit says
  /** New Moon and finale: ALLOW x this for every tool still in use, what the tool is worth (E-6, measured with sim/farewells.ts) */
  toolWeight: {
    tl_keys: 10 ** 2.2, tl_souvenirs: 10 ** 1.7, tl_instincts: 10 ** 1.9, tl_landmarks: 10 ** 1.6, tl_stamps: 10 ** 0.5, tl_quirks: 10 ** 0.2,
    tl_stars: 10 ** 0.6, tl_autos: 1,
  } as Record<ToolId, number>,
  houseHabits: 8, // then a draft is a swap
  sidePosts: 3,
  luggageCats: 6,
  repackAtStop: 3,
  localHabitAtStop: 3,
  postcardsPerPage: 4,
  landmarkMax: 3,
  landmarkChoices: { plot: 3, quiet: 2 },
  towersPerFrame: 4, // when all landmarks are at the top level
  /** these change with the counter; MetaStats sources add to them */
  souvenirCap: { 'L:1': 2, 'L:3': 4, 'V:1': 6, 'G:1': 8 } as Record<string, number>,
  instinctSlots: { 'L:1': 1, 'V:1': 2, 'G:1': 3 } as Record<string, number>,
  queue: { 'L:1': 3, 'V:1': 4 } as Record<string, number>,
  runsAhead: { base: 1, packedBags: 3 },
  households: { 'X:0': 1, 'V:1': 2, 'V:4': 3 } as Record<string, number>,
  quirkCards: 2,
  mastery: { finishes: 3, stars: 3 },
  sidePace: 1.5,
  towerPace: 16,
  callHours: 1.5,
  treatSpeed: 2,
  offline: {
    credit: 0.5,
    creditMax: 0.8,
    capHours: 36,
    /** a silence longer than this counts as away, also with the page open */
    openGapSec: 600,
  },
};
