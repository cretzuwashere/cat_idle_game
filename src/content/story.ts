// GDD 7.4, 20, 22 to 25: systems, first words, scenes, achievements, album, house names.
import type { AchievementId, SceneId, SystemId } from '../engine/types.ts';
import { BALANCE } from './balance.ts';
import { INSTINCTS } from './build.ts';
import { CATS } from './cats.ts';
import { STAMPS, STARS } from './places.ts';
import { RUNS } from './runs.ts';
import { DARES } from './tasks.ts';
import { TRAITS } from './traits.ts';
import type { AchievementDef, SystemDef, Table } from './schema.ts';

const DISTRICTS = RUNS.district!.length;
/** Commissions until the first page of postcards is full: those of the whole town, then the first country */
const FIRST_PAGE = RUNS.district!.reduce((n, r) => n + r.commissions, 0) + BALANCE.postcardsPerPage;

export const SYSTEMS: Table<SystemId, SystemDef> = {
  sy_shelves: { from: 'X:0' },
  sy_topple: { from: 'T:1' },
  sy_houses: { from: 'H:1' },
  sy_packing: { from: 'H:2' },
  sy_dares: { from: 'H:3' },
  sy_stars: { from: 'H:5' },
  sy_replays: { from: 'H:5' },
  sy_souvenirs: { from: 'H:7' },
  sy_litter: { from: 'L:2' },
  sy_address: { from: 'L:2' },
  sy_corner: { from: 'L:3' },
  sy_sill: { from: 'L:3' },
  sy_calls: { from: 'L:4' },
  sy_town: { from: 'V:1' },
  sy_upstairs: { from: 'V:1' },
  sy_towers: { from: 'V:2' },
  sy_levels: { from: 'W:1' },
  sy_house3: { from: 'V:4' },
  sy_table: { from: 'V:6' },
  sy_world: { from: 'G:1' },
  sy_luggage: { from: `C:${FIRST_PAGE}` },
  sy_stampuse: { from: 'K:1' },
  sy_ticket: { from: 'K:4' },
  sy_eclipse: { from: 'E:1' },
  sy_lamps: { from: 'E:1' },
  sy_log: { from: 'E:1' },
  sy_stars2: { from: 'M:4' },
  sy_exams: { from: 'EX:1' },
  sy_lawcards: { from: 'E:3' },
  sy_moon: { from: 'P:0' },
  sy_finale: { from: 'P:8' },
};

/** The parts of house 1, for one-line hints (GDD 19, 22). */
export const BASICS: Record<`ba_${string}`, SystemDef> = {
  ba_push: { from: 'X:0' },
  ba_stock: { from: 'X:0' },
  ba_shove: { from: 'X:0' },
  ba_post: { from: 'X:0' },
  ba_product: { from: 'X:2' },
  ba_panel: { from: 'X:4' },
  ba_topplecard: { from: 'X:5' },
  ba_max: { from: 'T:1' },
  ba_zoom: { from: 'T:1' },
  ba_sweep: { from: 'T:1' },
  ba_topple: { from: 'T:1' },
  ba_nap: { from: 'T:1' },
  ba_van: { from: 'T:1' },
  ba_stare: { from: 'T:2' },
  ba_knead: { from: 'T:3' },
  ba_lean: { from: 'T:3' },
  ba_advice: { from: 'H:3' },
};

export const SCENES: Table<SceneId, SystemDef> = {
  sc_1: { from: 'X:0' },
  sc_2: { from: 'T:1' },
  sc_3: { from: 'T:3' },
  sc_4: { from: 'T:5' },
  sc_5: { from: 'H:1' },
  sc_6: { from: 'H:4' },
  sc_7: { from: 'L:2' },
  sc_8: { from: 'L:4' },
  sc_9: { from: 'V:1' },
  sc_10: { from: 'B:4' },
  sc_11: { from: 'G:1' },
  sc_12: { from: 'K:3' },
  sc_13: { from: 'E:1' },
  sc_14: { from: 'E:3' },
  sc_15: { from: 'P:1' },
  sc_16: { from: 'P:8' },
};

/** What achievements count. sum = goes up by one (or by the amount) each time; best = the highest value reached so far. */
export const TALLIES = {
  items: 'sum', // items bought
  topples: 'sum',
  house1: 'sum', // house 1 finished
  house1Fast: 'sum', // ... in under `limit` minutes, Rematches count
  sweeps: 'sum', // only those that raised the rubble
  loopAllSwept: 'sum', // loops in which every shelf below the top was swept
  loopNoSweep: 'sum', // loops without a Sweep, in a house whose last loop has `limit` shelves or more
  itemsOneShelf: 'best',
  itemsAtOnce: 'best', // standing in one house
  kneadStep: 'best',
  kneadsAtCap: 'best', // at the same time
  stareDown: 'sum', // a Shove cat with a Stare on both sides
  allNapSec: 'best', // game seconds in a row with every post on Nap
  allStareSec: 'best',
  shoveEffect: 'best',
  fullBankSec: 'best', // game seconds in a row with a full Zoomies bank
  lots: 'sum',
  majorsOnStreet: 'best', // different ones in one run
  majorsFinished: 'best', // different ones ever
  threeStarHouses: 'sum',
  sheetStars: 'best',
  perfectStreets: 'sum', // every lot of one street at 3 stars
  dares: 'best',
  keysSpent: 'best', // in the tree at one time
  fullBranches: 'best', // Hoarder, Hooligan, Homebody, Wanderer complete at one time
  respecs: 'sum',
  litters: 'sum', // New Litters started; street 1 does not count
  cats: 'best',
  instinctsUsed: 'best', // different ones
  catLevels: 'best', // all cats together
  quirks: 'best',
  calls: 'sum',
  districtsStarted: 'sum',
  districts: 'sum', // finished
  favouritePairs: 'best', // landmarks touching their favourite on the map; lamps do not help
  towers: 'sum',
  landmarkLevel: 'best',
  favours: 'best',
  designed: 'sum', // houses from the Drafting Table
  stamps: 'best',
  tickets: 'sum', // Combined Tickets finished
  postcards: 'best',
  lightCountries: 'sum', // countries finished with `limit` posts of the front household empty all the time
  eclipses: 'sum', // started
  lawsFinished: 'best', // different laws under which a house was finished
  boons: 'best',
  exams3: 'sum', // exams with `limit` cards or more
  exams4Stars: 'sum', // exams with `limit` cards and 3 stars
  landmarksLit: 'best',
  moonStars: 'best',
  letters: 'best',
  phases: 'best',
  barePhases: 'sum', // phases finished with `limit` tools or more away
  moonFalls: 'sum',
  restarts: 'sum', // a new game or Endless started after the Moon fell
  awayTowers: 'sum', // Towers finished during an absence
  autopilotRow: 'best', // Rematches in a row by Autopilot
} as const;

/** "All of them" follows the tables. */
const all = (table: object): number => Object.keys(table).length;

/** 72, each BALANCE.extra.achievement of push. */
export const ACHIEVEMENTS: Table<AchievementId, AchievementDef> = {
  ac_1: { need: ['items', 1] },
  ac_2: { need: ['topples', 1] },
  ac_3: { need: ['topples', 3] },
  ac_4: { need: ['house1', 1] },
  ac_5: { need: ['house1Fast', 1], limit: 40 },
  ac_6: { need: ['sweeps', 25] },
  ac_7: { need: ['sweeps', 250] },
  ac_8: { need: ['sweeps', 2500] },
  ac_9: { need: ['loopAllSwept', 1] },
  ac_10: { need: ['loopNoSweep', 1], limit: 7 },
  ac_11: { need: ['itemsOneShelf', 100] },
  ac_12: { need: ['itemsAtOnce', 300] },
  ac_13: { need: ['itemsAtOnce', 600] },
  ac_14: { need: ['kneadStep', 20] },
  ac_15: { need: ['kneadsAtCap', 3] },
  ac_16: { need: ['stareDown', 1] },
  ac_17: { need: ['allNapSec', 60], hidden: true },
  ac_18: { need: ['allStareSec', 60], hidden: true },
  ac_19: { need: ['shoveEffect', 1000] },
  ac_20: { need: ['fullBankSec', 300] },
  ac_21: { need: ['lots', 3] },
  ac_22: { need: ['lots', 9] },
  ac_23: { need: ['majorsOnStreet', 6] },
  ac_24: { need: ['majorsFinished', all(TRAITS)] },
  ac_25: { need: ['threeStarHouses', 1] },
  ac_26: { need: ['sheetStars', 25] },
  ac_27: { need: ['sheetStars', 60] },
  ac_28: { need: ['perfectStreets', 1] },
  ac_29: { need: ['dares', 1] },
  ac_30: { need: ['dares', 10] },
  ac_31: { need: ['dares', all(DARES)] },
  ac_32: { need: ['keysSpent', 20] },
  ac_33: { need: ['fullBranches', 1] },
  ac_34: { need: ['respecs', 5] },
  ac_35: { need: ['litters', 1] },
  ac_36: { need: ['cats', 9] },
  ac_37: { need: ['cats', all(CATS)] },
  ac_38: { need: ['instinctsUsed', 6] },
  ac_39: { need: ['instinctsUsed', all(INSTINCTS)] },
  ac_40: { need: ['catLevels', 1] },
  ac_41: { need: ['catLevels', 30] },
  ac_42: { need: ['catLevels', 70] },
  ac_43: { need: ['quirks', 10] },
  ac_44: { need: ['calls', 5] },
  ac_45: { need: ['calls', 50] },
  ac_46: { need: ['districtsStarted', 1] },
  ac_47: { need: ['favouritePairs', 2] },
  ac_48: { need: ['districts', DISTRICTS] },
  ac_49: { need: ['towers', 1] },
  ac_50: { need: ['towers', 20] },
  ac_51: { need: ['landmarkLevel', 3] },
  ac_52: { need: ['favours', 24] },
  ac_53: { need: ['designed', 1] },
  ac_54: { need: ['stamps', 1] },
  ac_55: { need: ['stamps', all(STAMPS)] },
  ac_56: { need: ['tickets', 1] },
  ac_57: { need: ['postcards', 24] },
  ac_58: { need: ['lightCountries', 1], limit: 2, hidden: true },
  ac_59: { need: ['eclipses', 1] },
  ac_60: { need: ['lawsFinished', 4] },
  ac_61: { need: ['boons', 4] },
  ac_62: { need: ['exams3', 1], limit: 3 },
  ac_63: { need: ['exams4Stars', 1], limit: 4 },
  ac_64: { need: ['landmarksLit', DISTRICTS] },
  ac_65: { need: ['moonStars', all(STARS)] },
  ac_66: { need: ['letters', 16] },
  ac_67: { need: ['phases', 4] },
  ac_68: { need: ['barePhases', 1], limit: 6 },
  ac_69: { need: ['moonFalls', 1] },
  ac_70: { need: ['restarts', 1], hidden: true },
  ac_71: { need: ['awayTowers', 1] },
  ac_72: { need: ['autopilotRow', 6], hidden: true },
};

/** Favours fv_1.., postcards pc_1.., letters lt_1..: how many exist. Found in this order; the lines are in src/text. */
export const ALBUM = { fv: 40, pc: 32, lt: 24 };
/** Extra frames fr_1..: one per BALANCE.towersPerFrame Towers once every landmark is at the top. They are not part of the 96. */
export const FRAMES = 12;
/** Word lists A, B, C of house names have these lengths; the words are in src/text (HOUSE_WORDS). */
export const NAME_WORDS: [number, number, number] = [12, 12, 8];
