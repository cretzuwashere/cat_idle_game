// Global numbers that belong to no single content row. ECONOMY E-1 to E-9.
// The simulator may overwrite fields of this object in its own process for sensitivity runs. The game never does.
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
