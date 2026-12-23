// The end of a house: stars, Keys, Moonlight, and everything else a finished house pays. Nothing is ever paid twice:
// each kind of order has one branch here, and lots, jobs, Dares, phases remember that they are done. GDD 7.7, 8, 9.1, 10, 11, 13, 14.
import {
  ALBUM, BALANCE, CUSTOMS, DARES, FRAMES, HOUSE_MODES, RUNS, TRAITS,
} from '../../content/index.ts';
import type { Game } from '../game.ts';
import type { House } from '../house/house.ts';
import type { HouseholdId, HouseOrder, LotResult, Recipe } from '../meta-types.ts';
import type { CallId, CustomId, HouseSpec, LawId, LoopRecord, TraitId } from '../types.ts';
import { addOnce, eraOf, rowNow, sum } from './base.ts';
import { giveSouvenirs, postcardId, sheetStars, variety } from './kit.ts';
import { cardCount, giveBack, isLotOrder, lawsIn, majorsIn, openBoard, placeOf } from './lots.ts';
import { pipsOf } from './mix.ts';
import { designedRecipe, NO_TRAITS, offerRecipe, phaseRecipe } from './spec.ts';
import { limitOf, tally } from './tally.ts';
import { bump, count, own, show } from './unlocks.ts';

// ---------------------------------------------------------------- stars
/** Game seconds for the second star; null = this house has no Van, no par and no stars. */
export function parOf(spec: HouseSpec): number | null {
  const share = BALANCE.star2[spec.base.vanSec ?? 0];
  if (spec.kind === 'first' && share !== undefined) return BALANCE.star2First;
  return share === undefined ? null : share * spec.loops.length * BALANCE.loopSec * spec.pace;
}
/** Majors that take turns are judged by the loops they ruled. */
export function thirdStar(majors: readonly TraitId[], turns: boolean, log: readonly LoopRecord[]): boolean {
  return majors.every((id, i) => TRAITS[id]!.star3(turns ? log.filter((_, loop) => loop % majors.length === i) : [...log]));
}
const turnsIn = (spec: HouseSpec): boolean => spec.sources.some((x) => x.turn);

interface Result {
  stars: number;
  sec: number;
  par: number | null;
  handsOff: boolean;
  log: LoopRecord[];
  spec: HouseSpec;
}

function judge(house: House): Result {
  const { spec, s } = house;
  const sec = sum(s.log.map((l) => l.sec)) * spec.pace;
  const par = parOf(spec);
  const stars = 1 + Number(par !== null && sec <= par) + Number(thirdStar(spec.majors, turnsIn(spec), s.log));
  return { stars, sec, par, handsOff: !s.touched, log: s.log, spec };
}

// ---------------------------------------------------------------- small payments
export function addAlbum(g: Game, id: string): void {
  if (!addOnce(g.s.album, id)) return;
  g.emit({ type: 'gain', t: g.s.t, what: 'album', id, n: 1 });
  tally(g, 'favours', g.s.album.filter((x) => x.startsWith('fv_')).length);
  tally(g, 'postcards', g.s.album.filter((x) => x.startsWith('pc_')).length);
  tally(g, 'letters', g.s.album.filter((x) => x.startsWith('lt_')).length);
}
/** Favours, letters and frames come in order. */
function nextInAlbum(g: Game, kind: string, most: number): void {
  const n = g.s.album.filter((x) => x.startsWith(`${kind}_`)).length + 1;
  if (n <= most) addAlbum(g, `${kind}_${n}`);
}

export function payKeys(g: Game, n: number): void {
  if (n <= 0) return;
  g.s.run.keys += n;
  g.emit({ type: 'gain', t: g.s.t, what: 'keys', n });
}
function payMoonlight(g: Game, n: number): void {
  if (n <= 0) return;
  g.s.moon.light += n;
  g.s.run.moonlight += n;
  g.emit({ type: 'gain', t: g.s.t, what: 'moonlight', n });
  bump(g, 'M', count(g, 'M') + n);
}
export function payTreat(g: Game, n: number): void {
  if (n <= 0) return;
  g.s.treats += n;
  g.emit({ type: 'gain', t: g.s.t, what: 'treat', n });
}

/** Stars, finishes, mastery. Only frontier houses, exams, phases and Rematches come here. Endless streets count for the trait album alone. */
function creditMajors(g: Game, spec: HouseSpec, stars: number, lot: LotResult, laws: readonly LawId[]): void {
  const { s } = g;
  const { era } = lot;
  for (const id of spec.majors) {
    const m = (s.majors[id] ??= { stars: {}, finished: 0, mastered: false, underLaw: [], lawStars: {} });
    for (const law of laws) m.lawStars[law] = Math.max(m.lawStars[law] ?? 0, stars);
    if (lot.run.kind === 'endless') continue;
    m.stars[era] = Math.max(m.stars[era] ?? 0, stars);
    m.finished++;
    if (m.mastered || (stars < BALANCE.mastery.stars && m.finished < BALANCE.mastery.finishes)) continue;
    m.mastered = true;
    g.emit({ type: 'gain', t: s.t, what: 'mastered', id, n: 1 });
  }
  giveSouvenirs(g);
  if (stars >= 3) tally(g, 'threeStarHouses');
  tally(g, 'sheetStars', sheetStars(s));
  tally(g, 'majorsFinished', Object.values(s.majors).filter((m) => m.finished > 0).length);
}

/** Every lot of one street with three stars. Asked only when a lot has just won its third. */
function checkPerfect(g: Game, lot: LotResult): void {
  const { s } = g;
  const street = s.history.filter((x) => x.run.no === lot.run.no && (x.kind === 'lot' || x.kind === 'corner' || x.kind === 'capital'));
  const size = s.run.no === lot.run.no ? s.run.total ?? rowNow(g).lots : street.length;
  if (street.length >= size && street.every((x) => x.stars >= 3)) tally(g, 'perfectStreets');
}

// ---------------------------------------------------------------- a lot, stop, corner, capital, exam
/** Keys for a finished lot without the third star (E-7). */
export function keysFor(g: Game, order: HouseOrder): number {
  const { keys, ticket } = BALANCE;
  if (order.kind === 'lot') return order.offer.keys;
  if (order.kind !== 'designed' || order.use === 'commission') return 0;
  const pips = pipsOf(majorsIn(order.cards), []);
  return keys.house + (pips >= 4 ? keys.pips4 : 0) + keys.card * (cardCount(order.cards) - 1) + (g.s.run.customs.length > 1 ? ticket.keyPerStop : 0);
}

function recipeFor(g: Game, order: HouseOrder, spec: HouseSpec): Recipe {
  if (order.kind === 'lot') return offerRecipe(g, order.offer);
  if (order.kind === 'designed') return designedRecipe(g, order.use, majorsIn(order.cards), lawsIn(order.cards), spec.seed);
  if (order.kind === 'phase') return phaseRecipe(g, spec.seed, false);
  return { ...NO_TRAITS, seed: spec.seed, end: Math.max(...spec.loops.map((l) => l.shelves)) };
}

function remember(g: Game, order: HouseOrder, r: Result, kind: LotResult['kind']): LotResult {
  const { s } = g;
  const { run } = s;
  const lot: LotResult = {
    id: s.nextLotId++, kind, era: eraOf(run.kind), run: { kind: run.kind, index: run.index, no: run.no }, address: r.spec.address,
    name: order.kind === 'lot' ? order.offer.name : null, recipe: recipeFor(g, order, r.spec), stars: r.stars, sec: r.sec,
  };
  s.history.push(lot);
  // Endless streets: the oldest go, their numbers are never given again
  const old = s.history.filter((x) => x.run.kind === 'endless');
  if (old.length > MOST_ENDLESS) s.history.splice(s.history.indexOf(old[0]!), 1);
  return lot;
}
const MOST_ENDLESS = 60;

function finishLot(g: Game, hh: HouseholdId, order: HouseOrder, r: Result): { keys: number; moonlight: number } {
  const { s } = g;
  const { run } = s;
  const slot = placeOf(g, order);
  if (!slot || !('no' in slot) || slot.state === 'done') return { keys: 0, moonlight: 0 };
  const exam = order.kind === 'designed' && order.use === 'exam';
  const lot = remember(g, order, r, exam ? 'exam' : order.kind === 'lot' ? order.offer.kind : 'corner');
  slot.state = 'done';
  slot.result = lot.id;
  // what leaving half-built has already paid comes off
  const keys = Math.max(0, keysFor(g, order) - slot.paid) + (r.stars >= 3 ? BALANCE.keys.star3 : 0);
  payKeys(g, keys);

  const laws = [...(run.law ? [run.law] : []), ...(order.kind === 'designed' ? lawsIn(order.cards) : [])];
  let cells = 0;
  if (run.kind === 'eclipse' && run.law) for (const id of r.spec.majors) if (addOnce(s.majors[id]!.underLaw, run.law)) cells++;
  creditMajors(g, r.spec, r.stars, lot, laws);
  if (lot.stars >= 3) checkPerfect(g, lot);

  let moonlight = 0;
  if (run.kind === 'eclipse') {
    moonlight = exam ? examPay(g, order.cards, r) : BALANCE.moonlight.house + (cells ? BALANCE.moonlight.newCell : 0);
    if (exam) run.cardsUsed.push(...order.cards);
    payMoonlight(g, moonlight);
  }
  fillCupboard(g, hh, order, r);

  tally(g, 'lots');
  tally(g, 'majorsOnStreet', variety(s));
  tally(g, 'lawsFinished', new Set(Object.values(s.majors).flatMap((m) => m.underLaw)).size);
  if (order.kind === 'designed') tally(g, 'designed');
  if (exam && cardCount(order.cards) >= limitOf('exams3')) tally(g, 'exams3');
  if (exam && cardCount(order.cards) >= limitOf('exams4Stars') && r.stars >= 3) tally(g, 'exams4Stars');

  bump(g, 'H', count(g, 'H') + 1);
  const done = run.slots.filter((x) => x.state === 'done').length;
  if (run.kind === 'eclipse' && done >= rowNow(g).lots) bump(g, 'EX', 1);
  if (run.kind === 'country' && done >= BALANCE.localHabitAtStop) for (const id of run.customs) learnHabit(g, id);
  if (run.packed && done === BALANCE.repackAtStop - 1) {
    run.repacks++;
    g.emit({ type: 'choice', t: s.t, what: 'repack' });
  }
  return { keys, moonlight };
}

/** 3, 5 or 8 by the number of cards, less for cards this Eclipse has already seen, +1 for doing it without hands (GDD 13). */
export function examPay(g: Game, cards: Extract<HouseOrder, { kind: 'designed' }>['cards'], r: { handsOff: boolean; sec: number; par: number | null } | null): number {
  const { moonlight } = BALANCE;
  const used = cards.filter((id) => g.s.run.cardsUsed.includes(id)).length;
  const pay = Math.max(moonlight.examMin, moonlight.exam[Math.min(cardCount(cards), moonlight.exam.length - 1)]! + moonlight.usedCard * used);
  return pay + (r?.handsOff && r.par !== null && r.sec <= r.par ? moonlight.handsOff : 0);
}

/** Stop 3 of a country teaches its Habit for good. */
function learnHabit(g: Game, custom: CustomId): void {
  const { habit } = CUSTOMS[custom]!;
  if (habit in g.s.seen) return;
  show(g, habit);
  bump(g, 'ST', count(g, 'ST') + 1);
}

/** Shared Cupboard: what this household knows stays for the district. */
function fillCupboard(g: Game, hh: HouseholdId, order: HouseOrder, r: Result): void {
  const h = g.s.households[hh]!;
  const { house } = h;
  if (!house || !placeOf(g, order) || r.spec.bylaw !== g.s.run.bylaw) return;
  h.cupboard = { habits: [...house.habits], houses: h.cupboard.houses + 1 };
}

// ---------------------------------------------------------------- jobs
function finishJob(g: Game, hh: HouseholdId, order: HouseOrder, r: Result): void {
  const { s } = g;
  const { run } = s;
  const job = placeOf(g, order);
  if (!job || 'no' in job || job.state === 'done') return;
  job.state = 'done';
  fillCupboard(g, hh, order, r);
  if (order.kind === 'designed') tally(g, 'designed');
  if (run.kind === 'district') nextInAlbum(g, 'fv', ALBUM.fv);
  else if (run.kind === 'country') postcard(g, run.customs[job.page] ?? run.customs[0]!);
  else if (run.kind === 'eclipse') {
    run.lamps.won++;
    g.emit({ type: 'gain', t: s.t, what: 'lamp', n: 1 });
    g.emit({ type: 'choice', t: s.t, what: 'relight' });
  } else {
    s.moon.ropes++;
    g.emit({ type: 'gain', t: s.t, what: 'rope', n: 1 });
    nextInAlbum(g, 'lt', ALBUM.lt);
  }
  bump(g, 'C', count(g, 'C') + 1);
}

function postcard(g: Game, custom: CustomId): void {
  const row = Object.keys(CUSTOMS).indexOf(custom);
  const page = Array.from({ length: BALANCE.postcardsPerPage }, (_, i) => postcardId(row, i));
  const next = page.find((id) => !g.s.album.includes(id));
  if (!next) return;
  addAlbum(g, next);
  if (next === page.at(-1)) g.emit({ type: 'choice', t: g.s.t, what: 'lighten' });
}

/** A Tower raises a landmark; when all of them are or will be at the top, every fourth hangs a frame (GDD 10.3). */
function finishTower(g: Game, r: Result): void {
  const { s } = g;
  const { town } = s;
  town.towers++;
  bump(g, 'W', town.towers);
  tally(g, 'towers');
  if (s.away) tally(g, 'awayTowers');
  s.records.tower = Math.min(s.records.tower ?? Infinity, r.sec);
  const used = sum(town.plots.map((p) => Math.max(0, p.level - 1)));
  const room = RUNS.district!.length * (BALANCE.landmarkMax - 1) - used;
  if (town.raises < room) {
    town.raises++;
    g.emit({ type: 'gain', t: s.t, what: 'raise', n: 1 });
    g.emit({ type: 'choice', t: s.t, what: 'raise' });
  } else {
    const extra = s.tally.towersOver = (s.tally.towersOver ?? 0) + 1;
    if (extra % BALANCE.towersPerFrame === 0) nextInAlbum(g, 'fr', FRAMES);
  }
}

function finishDare(g: Game, id: keyof typeof DARES): number {
  const { s } = g;
  if (!addOnce(s.dares, id)) return 0;
  const { reward, treats = 0 } = DARES[id]!;
  if (reward) {
    addOnce(s.autos, reward);
    own(g, reward);
    g.emit({ type: 'gain', t: s.t, what: 'auto', id: reward, n: 1 });
  }
  payTreat(g, treats);
  payKeys(g, BALANCE.keys.dare);
  bump(g, 'D', s.dares.length);
  tally(g, 'dares', s.dares.length);
  return BALANCE.keys.dare;
}

/** Takes a call from the board, or a lost one from beside it. False = there is none. */
function takeCall(g: Game, id: CallId): boolean {
  const { calls } = g.s;
  const list = [calls.lost, calls.stored].find((x) => x.includes(id)); // the lost one first: that is what is being tried again
  if (!list) return false;
  list.splice(list.indexOf(id), 1);
  openBoard(g);
  return true;
}
/** A call that is lost gives its place on the board free. The same one lost twice is there once. */
function loseCall(g: Game, id: CallId): void {
  if (takeCall(g, id)) g.s.calls.lost.push(id);
}

function finishCall(g: Game, id: CallId, r: Result): void {
  const { calls, t } = g.s;
  if (!takeCall(g, id)) return;
  calls.answered++;
  calls.best[id] = Math.min(calls.best[id] ?? Infinity, r.sec);
  g.emit({ type: 'gain', t, what: 'call', id, n: 1 });
  payTreat(g, 1);
  tally(g, 'calls');
}

function finishReplay(g: Game, order: Extract<HouseOrder, { kind: 'again' }>, r: Result): number {
  const { s } = g;
  const { pays } = HOUSE_MODES[order.mode];
  const lot = s.history.find((x) => x.id === order.lot);
  if (order.mode === 'oldAddress') {
    if (s.run.oldAddress !== 'open') return 0;
    s.run.oldAddress = 'done';
  }
  payTreat(g, pays.treat);
  if (!lot || !pays.stars) return pays.treat;
  const better = r.stars > lot.stars;
  lot.stars = Math.max(lot.stars, r.stars);
  creditMajors(g, r.spec, r.stars, lot, lot.recipe.laws);
  if (better && lot.stars >= 3) checkPerfect(g, lot);
  if (lot.kind === 'first') houseOne(g, r);
  const row = order.auto ? (s.tally.autopilotNow ?? 0) + 1 : 0;
  s.tally.autopilotNow = row;
  tally(g, 'autopilotRow', row);
  return pays.treat;
}

function houseOne(g: Game, r: Result): void {
  tally(g, 'house1');
  if (r.sec < limitOf('house1Fast') * 60) tally(g, 'house1Fast');
}

function finishPhase(g: Game, order: HouseOrder, r: Result): void {
  const { s } = g;
  const { moon } = s;
  const { contract } = moon;
  if (!contract || moon.phases.includes(contract.id)) return;
  const lot = remember(g, order, r, 'phase');
  creditMajors(g, r.spec, r.stars, lot, []);
  addOnce(moon.toolsAway, contract.tool);
  moon.phases.push(contract.id);
  moon.contract = null;
  s.run.jobs = [];
  if (moon.toolsAway.length >= limitOf('barePhases')) tally(g, 'barePhases');
  tally(g, 'phases', moon.phases.length);
  bump(g, 'H', count(g, 'H') + 1);
  bump(g, 'P', moon.phases.length);
}

// ---------------------------------------------------------------- the end of any house
export function finishHouse(g: Game, hh: HouseholdId, house: House): void {
  const { s } = g;
  const h = s.households[hh]!;
  const order = h.order;
  const r = judge(house);
  let keys = 0;
  let moonlight = 0;
  const treats = s.treats;
  s.peakLog10 = Math.max(s.peakLog10, ...r.log.map((l) => Math.log10(Math.max(1, l.peak)) + r.spec.decades));
  if (hh === 0) countEmpty(g, r);
  const other = s.households[hh === 0 ? 3 : 0]; // Fat Crescent

  if (house.s.lost && order?.kind === 'call') loseCall(g, order.id);
  else if (house.s.lost) giveBack(g, order);
  else if (!order) keys = finishFirst(g, r);
  else if (isLotOrder(order)) ({ keys, moonlight } = finishLot(g, hh, order, r));
  else switch (order.kind) {
    case 'commission': case 'designed': finishJob(g, hh, order, r); break;
    case 'tower': finishTower(g, r); break;
    case 'dare': keys = finishDare(g, order.id); break;
    case 'call': finishCall(g, order.id, r); break;
    case 'again': finishReplay(g, order, r); break;
    case 'free': {
      const { weekly, seeds } = s.records;
      const [list, key] = order.week ? [weekly, order.week] : [seeds, `${order.seed}/${order.address}`];
      list[key] = Math.min(list[key] ?? Infinity, r.sec);
      break;
    }
    case 'phase':
      if (!s.households[3] || other?.order?.kind !== 'phase') finishPhase(g, order, r); // the last of the two pays
      break;
    case 'finale': s.lastPush = 0; bump(g, 'H', count(g, 'H') + 1); break;
  }
  g.ended[hh] = { spec: r.spec, habits: [...house.s.habits], plan: h.plan, sec: r.sec };
  g.emit({
    type: 'houseEnd', hh, t: s.t, stars: house.s.lost ? 0 : r.stars, keys, sec: r.sec, log: r.log, left: false, handsOff: r.handsOff, order, kind: r.spec.kind,
    address: r.spec.address, moonlight, treats: s.treats - treats, ...(r.par === null ? {} : { par: r.par }),
    ...(house.s.lost ? { lost: true as const } : {}),
  });
}

/** House 1. */
function finishFirst(g: Game, r: Result): number {
  const { s } = g;
  const lot: LotResult = {
    id: s.nextLotId++, kind: 'first', era: 'street', run: { kind: 'first', index: 1, no: 0 }, address: 1, name: null,
    recipe: { ...NO_TRAITS, seed: r.spec.seed, end: Math.max(...r.spec.loops.map((l) => l.shelves)) }, stars: r.stars, sec: r.sec,
  };
  s.history.push(lot);
  houseOne(g, r);
  tally(g, 'lots');
  if (r.stars >= 3) tally(g, 'threeStarHouses');
  payKeys(g, BALANCE.keys.first);
  bump(g, 'H', 1);
  return BALANCE.keys.first;
}

/** Posts that stayed empty in every loop of this run so far, for the achievement about light luggage. */
function countEmpty(g: Game, r: Result): void {
  const { tally: t, run } = g.s;
  if (run.kind !== 'country' || !r.log.length) return;
  const most = Math.max(...r.log.map((l) => sum(Object.values(l.postures))));
  t.emptyNow = Math.min(t.emptyNow ?? 99, Math.max(0, r.spec.loops[0]!.posts - most));
}

/** Leaving pays the share that is built, once per lot (E-7). */
export function leaveHouse(g: Game, hh: HouseholdId, house: House): void {
  const { s } = g;
  const { order } = s.households[hh]!;
  const { log } = house.s;
  const slot = placeOf(g, order);
  let keys = 0;
  if (isLotOrder(order) && slot && 'no' in slot) {
    const share = Math.floor((BALANCE.keys.house * log.length) / house.spec.loops.length);
    keys = Math.max(0, share - slot.paid);
    slot.paid += keys;
    payKeys(g, keys);
  }
  giveBack(g, order);
  if (order?.kind === 'again' && order.mode === 'oldAddress') s.run.oldAddress = 'done';
  g.emit({
    type: 'houseEnd', hh, t: s.t, stars: 0, keys, sec: sum(log.map((l) => l.sec)) * house.spec.pace, log, left: true, handsOff: false, order,
    kind: house.spec.kind, address: house.spec.address,
  });
}
