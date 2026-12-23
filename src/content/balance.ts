// Global numbers that belong to no single content row. ECONOMY E-1 to E-9.
// The simulator may overwrite fields of this object in its own process for sensitivity runs. The game never does.
import type { ToolId } from '../engine/types.ts';

export const BALANCE = {
  tau: 3, // push per Topple
  loopSec: 300, // nominal loop at Pace 1
  star2: { 60: 0.7, 100: 0.7, 150: 0.8, 180: 0.9 } as Record<number, number>, // share of the nominal time, by Van
  habitCorrection: 0.068, // decades per started loop above the second (E-1, TB)
  minStepDown: 0.23, // E(k+1) >= E(k) - this
  autoMoves: 200, // automated actions at one moment; the rest waits for the next event
  extraMajor: 0.7, // weight of a second and third major (E-5)
  vanMin: 0.6, // bonuses lower the Van to no less than this share
  zoomMaxRate: 1 / 20,
  need: [0, 3, 3, 3, 3, 3, 3, 2, 2, 2, 2, 2], // top order by goods index
  catLevelHours: [2, 4, 8, 14, 22],
  catLevelPower: 1.06,
  quirkLevels: [3, 5],
  extra: {
    achievement: 0.01, star: 0.01, starMax: 60, album: 0.004, night: 0.005, variety: 0.04, tower: 0.004, towerMax: 40, key: 0.01, keyMax: 40, dust: 0.05,
  },
  keys: { first: 3, house: 2, slowest: 1, star3: 1, pips4: 1, dare: 1, card: 1, ringBase: 8, ringPerRun: 6, ringMax: 56 },
  /** exam = by number of cards */
  moonlight: { house: 1, newCell: 1, exam: [0, 0, 3, 5, 8], usedCard: -1, examMin: 1, handsOff: 1, goal: 20 },
  quietPlots: 2,
  boxExponent: 0.5, // Packing without Old Dust, for sentences; equals BASE_STATS.pack (tested)
  /** Combined Ticket: two countries in one trip (GDD 11.1, E-6) */
  ticket: { stamps: 4, stops: 10, commissions: 8, hard: 0.6, keyPerStop: 1 },
  /** Moon dust: sold after all stars; its push is extra.dust */
  dust: { cost: 3, max: 10 },
  lampsPerEclipse: 4,
  ropesPerPhase: 3,
  phaseStart: 5, // shelves, whatever the kit says
  /** New Moon and finale: ALLOW x this for every tool still in use (E-6). Start values */
  toolWeight: {
    tl_keys: 1.2, tl_souvenirs: 1.2, tl_instincts: 1.2, tl_landmarks: 1.2, tl_stamps: 1.2, tl_quirks: 1.2, tl_stars: 1.2, tl_autos: 1.2,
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
