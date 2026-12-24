// A state with something in every corner: every kind of order, run and choice, with ids that exist. Not a game anybody could have
// played, only a shape: sanitize() must leave it alone. The compiler keeps it complete.
import * as C from '../../src/content/index.ts';
import { Game, type GameState, type HouseOrder, type Kit, type LotResult, type Offer, type Plan, type Recipe, type RunOrder } from '../../src/engine/index.ts';
import { running } from './harness.ts';

const first = <Id extends string>(table: Record<Id, unknown>, n = 1): Id[] => (Object.keys(table) as Id[]).slice(0, n);
const one = <Id extends string>(table: Record<Id, unknown>): Id => first(table)[0]!;

const plan: Plan = [{ cat: 'cat_pudding', pos: 0, posture: 'nap' }];
const majors = first(C.TRAITS, 2);
const minors = first(C.MINORS, 2);
const [law, bylaw, custom] = [one(C.LAWS), one(C.BYLAWS), one(C.CUSTOMS)];
const instincts = first(C.INSTINCTS, 2);
const kit: Kit = { tree: first(C.KEYS, 3), souvenirs: first(C.SOUVENIRS, 2), instincts, cats: ['cat_pudding'], plan };
const recipe: Recipe = {
  seed: 5, majors, turns: true, minors, laws: [law], customs: [custom], capitals: [one(C.CAPITALS)], bylaw, phase: one(C.PHASES), end: 8,
};
const offer: Offer = { lot: 0, card: 1, kind: 'corner', seed: 9, name: [1, 2, 3], majors, turns: false, minors, pips: -2, estimate: 812.5, keys: 3 };
const lot = (id: number): LotResult => ({
  id, kind: 'lot', era: 'town', run: { kind: 'district', index: 2, no: 8 }, address: 41, name: [0, 1, 2], recipe, stars: 3, sec: 4000.25,
});
const orders: HouseOrder[] = [
  { kind: 'lot', offer }, { kind: 'designed', use: 'corner', cards: [majors[0]!, law], job: 1 }, { kind: 'commission', job: 0 }, { kind: 'tower' },
  { kind: 'dare', id: one(C.DARES) }, { kind: 'call', id: one(C.CALLS) }, { kind: 'phase', half: 1 }, { kind: 'finale' },
  { kind: 'again', mode: 'stroll', lot: 3, auto: true }, { kind: 'free', seed: 1, address: 9, week: '2026-52' },
];
const runs: RunOrder[] = [
  { kind: 'litter', instincts }, { kind: 'district', plot: 3, instincts, uniform: majors[0]! }, { kind: 'country', customs: [custom], kit },
  { kind: 'eclipse', law, instincts }, { kind: 'moon', instincts }, { kind: 'finale' }, { kind: 'endless', instincts, bylaw, custom, law },
];

export function rich(): GameState {
  const s = structuredClone(running().s);
  const front = s.households[0]!;
  const spare = Game.create(3).s.households[0]!.house!;
  s.counters = { ...s.counters, H: 60, E: 1 };
  s.weights = [0, 0, 0.5, 1.25];
  s.history = [lot(0), { ...lot(3), kind: 'first', name: null }];
  s.nextLotId = 4;
  s.run = {
    ...s.run, kind: 'country', index: 2, no: 15, total: null, bylaw, plot: 4, customs: [custom], law, uniform: majors[0]!, instincts, keys: 14, tree: kit.tree,
    cardsUsed: [majors[0]!, law], moonlight: 7, lamps: { won: 2, lit: 1 }, packed: kit, repacks: 1, oldAddress: 'open',
    slots: [{ offers: [offer], rerolls: 1, state: 'done', no: 1, paid: 2, result: 3 }, { offers: [], rerolls: 0, state: 'open', no: 0, paid: 0, result: null }],
    jobs: [{ major: majors[0]!, page: 1, state: 'queued' }, { major: null, page: 0, state: 'open' }],
  };
  s.trips = [structuredClone(s.run)];
  s.nextRuns = runs;
  Object.assign(s, { recentMajors: majors, recentInstincts: instincts, instinctsUsed: instincts, permanentKeys: first(C.KEYS, 1), runsDone: 14 });
  Object.assign(front, {
    order: orders[0]!, parked: { house: spare, order: null, plan }, treatUntil: s.t + 700, plan, sweepGain: 1.7,
    cupboard: { habits: first(C.HABITS, 2), houses: 2 },
  });
  s.households.push({ ...structuredClone(front), id: 1, house: null, parked: null, order: null, queue: orders.map((o) => ({ ...o, plan })), crew: ['cat_pudding'] });
  s.sill = ['cat_pudding'];
  s.cats.cat_pudding = { hours: 1.5, level: 3, quirks: first(C.QUIRKS), quirkChoices: [first(C.QUIRKS, 3)] };
  s.catNames = { cat_pudding: 'Sir <b> Ünal 🐾' };
  s.catsMet = ['cat_pudding'];
  s.majors[majors[0]!] = { stars: { street: 3, tour: 1 }, finished: 4, mastered: true, underLaw: [law], lawStars: { [law]: 2 } };
  const owned = first(C.SOUVENIRS, 3);
  s.souvenirs = { owned, worn: owned.slice(0, 2), lighter: owned.slice(0, 1) };
  s.dares = first(C.DARES, 2);
  s.autos = first(C.AUTOS, 3);
  s.auto = {
    ...s.auto, on: { [one(C.AUTOS)]: false, helper: true, reflex: false }, stopAtShelves: 7, plans: [{ name: 'Sunday', plan }],
    planByTrait: { [majors[0]!]: 0 }, taste: first(C.HABITS, 4), houseList: { majors, maxPips: 4 }, kits: [{ name: 'Light', kit }],
    orders: [{ on: true, if: { trait: majors[0]!, law, custom, loopFrom: 2, secFrom: 60 }, then: { kit: 0, plan: 0, sweepGain: 2 } }],
    autopilot: { on: true, hh: 1, lots: [0, 3] },
  };
  const call = one(C.CALLS);
  s.calls = { stored: [call, call], lost: [call], nextAt: s.t + 60, arrived: 9, answered: 7, best: { [call]: 99.5 } };
  s.treats = 2;
  s.town = { plots: [{ bylaw, done: true, landmark: one(C.LANDMARKS), level: 2, lit: true, shines: false }, { bylaw: null, done: false, landmark: null, level: 0, lit: false, shines: true }], towers: 5, raises: 1 };
  s.stamps = { [one(C.STAMPS)]: { lit: true } };
  s.boons = first(C.BOONS);
  s.moon = {
    light: 12, stars: first(C.STARS, 2), dust: 3, phases: first(C.PHASES, 2), toolsAway: first(C.TOOLS), ropes: 4,
    contract: { id: one(C.PHASES), cards: majors, law, tool: one(C.TOOLS), instincts },
  };
  s.album = ['fv_1', 'fr_2'];
  s.achievements = first(C.ACHIEVEMENTS, 5);
  s.tally = { sweeps: 100 };
  s.records = { weekly: { '2026-52': 10.5 }, seeds: { abc: 3 }, tower: 1234.5 };
  s.lastPush = 3;
  return s;
}
