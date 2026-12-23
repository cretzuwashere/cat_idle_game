// The street: lots, their cards, jobs, and whether a household may build something. GDD 8.1, 8.5, 10, 11, 12, 13, 14.
import { BALANCE, CALLS, DARES, LAWS, PHASES, TRAITS } from '../../content/index.ts';
import type { Game } from '../game.ts';
import type { Household, HouseholdId, HouseOrder, Job, LotResult, LotSlot, Offer, OrderKind, Run, RunKind } from '../meta-types.ts';
import type { CardId, LawId, Reason, TraitId } from '../types.ts';
import { isOpen, isSide, rowNow } from './base.ts';
import { drawOffers, kindOfLot, newSlot } from './generate.ts';
import { metaStats } from './kit.ts';
import { fits, rulesOf } from './mix.ts';

const LOT_RUNS: RunKind[] = ['litter', 'district', 'country', 'eclipse', 'endless'];
/** A house of these waits for nobody: the front house waits for it, and it gives way to real work. */
const INTERLUDES: OrderKind[] = ['dare', 'call', 'again', 'free'];
const QUEUEABLE: OrderKind[] = ['lot', 'designed', 'commission', 'tower', 'again'];
/** Dares and Quick Calls are played by hand: they start now or not at all. */
export const canQueue = (o: HouseOrder): boolean => QUEUEABLE.includes(o.kind);
export const isInterlude = (o: HouseOrder | null): boolean => !!o && INTERLUDES.includes(o.kind);
/** Orders whose plan becomes the saved plan. A Dare with one post must not empty it. */
export const savesPlan = (o: HouseOrder | null): boolean => !isInterlude(o);

// ---------------------------------------------------------------- slots
/** Draws the cards of the next lot as soon as the one before is decided. */
export function openSlot(g: Game): void {
  const { run } = g.s;
  if (!LOT_RUNS.includes(run.kind) || run.slots.some((x) => x.state === 'open')) return;
  if (run.total !== null && run.slots.length >= run.total) return;
  run.slots.push(newSlot(drawOffers(g, run.slots.length, 0)));
}

/** The lot that waits for a card, or null. */
export function nextSlot(g: Game): { lot: number; slot: LotSlot } | null {
  const lot = g.s.run.slots.findIndex((x) => x.state === 'open');
  return lot < 0 ? null : { lot, slot: g.s.run.slots[lot]! };
}

export const doneLots = (run: Run): number => run.slots.filter((x) => x.state === 'done').length;
export const resultOf = (g: Game, id: number): LotResult | undefined => g.s.history.find((x) => x.id === id);
/** The last finished lot: the Old Address of the next run. */
export const lastLot = (g: Game): LotResult | undefined => g.s.history.findLast((x) => x.kind !== 'phase');

/** The last lot of a street starts after all others. */
const waitsForOthers = (run: Run, lot: number): boolean =>
  lot === (run.total ?? Infinity) - 1 && run.slots.some((x, i) => i !== lot && x.no === 0);

/** The saved card behind an order. What an order says about itself is never trusted. */
export function cardOf(g: Game, offer: Offer): Offer | null {
  const card = g.s.run.slots[offer.lot]?.offers[offer.card];
  return card && card.seed === offer.seed ? card : null;
}

/** The place an order takes on the street: a lot or a job. */
export function placeOf(g: Game, o: HouseOrder | null): LotSlot | Job | null {
  const { run } = g.s;
  if (o?.kind === 'lot') return run.slots[o.offer.lot] ?? null;
  if (o?.kind === 'commission' || (o?.kind === 'designed' && o.use === 'commission')) return run.jobs[o.job ?? 0] ?? null;
  if (o?.kind === 'designed') return run.slots[o.job ?? -1] ?? null;
  return null;
}
export const isLotOrder = (o: HouseOrder | null): boolean => o?.kind === 'lot' || (o?.kind === 'designed' && o.use !== 'commission');

/** Fills in what an order may leave out: the saved card, the first open job, the lot a designed house stands on. */
export function complete(g: Game, o: HouseOrder): HouseOrder {
  const { run } = g.s;
  if (o.kind === 'lot') return { kind: 'lot', offer: cardOf(g, o.offer) ?? o.offer };
  if (o.kind !== 'designed') return o;
  if (o.use !== 'commission') return { ...o, job: o.job ?? nextSlot(g)?.lot ?? -1 };
  return { ...o, job: o.job ?? run.jobs.findIndex((x) => x.state === 'open') };
}

/** Marks the place of an order as decided; the cards of the next lot can be drawn. */
export function reserve(g: Game, o: HouseOrder): void {
  const place = placeOf(g, o);
  if (!place) return;
  place.state = 'queued';
  const majors = o.kind === 'lot' ? o.offer.majors : isLotOrder(o) && o.kind === 'designed' ? majorsIn(o.cards) : [];
  if (majors.length) g.s.recentMajors = [...g.s.recentMajors, ...majors].slice(-2);
  openSlot(g);
}
/** The lot or job is free again, with the same cards. */
export function giveBack(g: Game, o: HouseOrder | null): void {
  const place = placeOf(g, o);
  if (!place || place.state === 'done') return;
  place.state = 'open';
  if ('no' in place) place.no = 0;
}

// ---------------------------------------------------------------- Drafting Table
export const majorsIn = (cards: readonly CardId[]): TraitId[] => cards.filter((id): id is TraitId => id in TRAITS);
export const lawsIn = (cards: readonly CardId[]): LawId[] => cards.filter((id): id is LawId => id in LAWS);
/** A Law Card counts as two cards. */
export const cardCount = (cards: readonly CardId[]): number => majorsIn(cards).length + 2 * lawsIn(cards).length;

export function whyCards(g: Game, use: 'commission' | 'corner' | 'exam', cards: readonly CardId[]): Reason | null {
  const { s } = g;
  const majors = majorsIn(cards);
  const laws = lawsIn(cards);
  if (majors.length + laws.length < cards.length) return 'badTarget';
  if (new Set(cards).size < cards.length) return 'taken';
  if (majors.some((id) => !s.majors[id]?.mastered)) return 'locked';
  if (laws.length && (use !== 'exam' || !isOpen(g, 'sy_lawcards') || laws.some((id) => !s.boons.includes(LAWS[id]!.boon)))) return 'locked';
  const n = cardCount(cards);
  const lamp = use === 'commission' && s.run.kind === 'eclipse';
  if (!majors.length || n < (use === 'exam' || lamp ? 2 : 1)) return 'needMore';
  if (n > (lamp ? 2 : metaStats(g).examCards)) return 'limit';
  return fits([...cards, ...rulesOf(s.run)]) ? null : 'exclusive';
}

// ---------------------------------------------------------------- may it be built?
/** Is somebody building or waiting for this Tower, phase...? */
const building = (g: Game, kind: OrderKind): boolean => g.s.households.some((h) => h.order?.kind === kind || h.parked?.order?.kind === kind);

/** Can this household start something of this kind now? */
function whyFree(h: Household, o: HouseOrder): Reason | null {
  if (h.order?.kind === 'finale') return 'notNow';
  if (!h.house) return null;
  const interludeRuns = isInterlude(h.order);
  if (!isInterlude(o)) return interludeRuns && !h.parked ? null : 'notNow';
  if (interludeRuns) return 'notNow'; // finish or leave the first one
  return isSide(h.id) ? 'notNow' : null;
}

/**
 * Every rule about who may build what. `queued` = for later, `mine` = the place is reserved by this very order.
 */
export function whyBuild(g: Game, hh: HouseholdId, o: HouseOrder, queued = false, mine = false): Reason | null {
  const { s } = g;
  const { run } = s;
  const h = s.households[hh];
  if (!h || hh === 3) return 'noHouse';
  if (run.kind === 'first') return 'locked';
  if (queued && !canQueue(o)) return 'notNow';
  if (!queued) { const why = whyFree(h, o); if (why) return why; }
  const side = isSide(hh);
  const free = (state: Job['state']): Reason | null => (state === 'open' || (mine && state === 'queued') ? null : 'taken');

  const lot = (index: number): Reason | null => {
    const slot = run.slots[index];
    if (!slot) return 'cardGone';
    if (side && run.kind !== 'district') return 'notNow'; // the front household travels, studies and climbs
    return free(slot.state) ?? (!queued && waitsForOthers(run, index) ? 'order' : null);
  };
  const job = (index: number): Reason | null => {
    const place = run.jobs[index];
    if (!place) return 'cardGone';
    if (!side && run.kind === 'country') return 'notNow'; // the front household travels; postcards come from home
    return free(place.state);
  };

  switch (o.kind) {
    case 'lot':
      return cardOf(g, o.offer) ? lot(o.offer.lot) : 'cardGone';
    case 'commission':
      return job(o.job);
    case 'designed': {
      if (!isOpen(g, o.use === 'exam' ? 'sy_exams' : 'sy_table')) return 'locked';
      const full = complete(g, o) as typeof o;
      const at = full.job ?? -1;
      if (o.use === 'commission') {
        if (run.kind === 'moon' || run.kind === 'finale') return 'rule';
        return job(at) ?? whyCards(g, o.use, o.cards);
      }
      if (o.use === 'corner' && (!run.slots[at] || kindOfLot(g, at) !== 'corner')) return 'order';
      if (o.use === 'exam' && (run.kind !== 'eclipse' || doneLots(run) < rowNow(g).lots || at < rowNow(g).lots)) return 'order';
      return lot(at) ?? whyCards(g, o.use, o.cards);
    }
    case 'tower':
      if (!isOpen(g, 'sy_towers')) return 'locked';
      if (!side) return 'notNow';
      return !queued && building(g, 'tower') ? 'exclusive' : null;
    case 'dare':
      if (!DARES[o.id]) return 'badTarget';
      if (side) return 'notNow';
      return !(o.id in s.seen) ? 'locked' : s.dares.includes(o.id) ? 'taken' : null;
    case 'call':
      if (!CALLS[o.id]) return 'badTarget';
      return side || run.kind === 'finale' ? 'notNow' : s.calls.stored.includes(o.id) || s.calls.lost.includes(o.id) ? null : 'cardGone';
    case 'phase':
      if (run.kind !== 'moon') return 'locked';
      if (hh !== 0 || s.households[3]) return 'notNow';
      if (!s.moon.contract) return 'needMore';
      return run.jobs.some((x) => x.state !== 'done') ? 'order' : null;
    case 'finale':
      return run.kind !== 'finale' ? 'locked' : hh !== 0 || s.lastPush >= 0 ? 'notNow' : null;
    case 'again': {
      const lot = resultOf(g, o.lot);
      if (!lot || lot.kind === 'phase') return 'badTarget';
      if (o.mode !== 'oldAddress') return isOpen(g, 'sy_replays') ? null : 'locked';
      return hh === 0 && !queued && run.oldAddress === 'open' && lot === lastLot(g) ? null : 'notNow';
    }
    case 'free':
      return s.finished < 1 ? 'locked' : side ? 'notNow' : null;
  }
}

// ---------------------------------------------------------------- what plays by itself
/** Owned, switched on, and not put away for New Moon. */
export function autoOn(g: Game, id: keyof Game['s']['auto']['on'] & `au_${string}`): boolean {
  return g.s.autos.includes(id) && g.s.auto.on[id] !== false;
}

/** House Hunter's List: ranked majors first, then easy ones. */
export function pickCard(g: Game, offers: readonly Offer[]): Offer | null {
  const { majors, maxPips } = g.s.auto.houseList;
  if (!autoOn(g, 'au_house')) return offers[0] ?? null;
  const rank = (o: Offer) => {
    const places = o.majors.map((id) => majors.indexOf(id)).map((i) => (i < 0 ? majors.length : i));
    return (o.pips > maxPips ? 1000 : 0) + Math.max(0, ...places);
  };
  return offers.reduce<Offer | null>((a, b) => (!a || rank(b) < rank(a) ? b : a), null);
}

/** Only one lot of this run is still to be given to somebody. */
const lastOpenLot = (run: Run): boolean => run.total !== null && run.total - run.slots.filter((x) => x.state !== 'open').length === 1;

/**
 * What an idle household takes without being asked. Lots for the front, jobs for the others, then the rest. The last lot stays for the
 * front household (D-020): built by a side household it keeps the whole street waiting, 1.5 times as long.
 */
export function defaultOrder(g: Game, hh: HouseholdId): HouseOrder | null {
  const next = nextSlot(g);
  const offer = next && !(isSide(hh) && lastOpenLot(g.s.run)) ? pickCard(g, next.slot.offers) : null;
  const job = g.s.run.jobs.findIndex((x) => x.state === 'open');
  const lot: HouseOrder[] = offer ? [{ kind: 'lot', offer }] : [];
  const jobs: HouseOrder[] = job >= 0 ? [{ kind: 'commission', job }] : [];
  const list = isSide(hh) ? [...jobs, ...lot] : [...lot, ...jobs];
  return list.find((o) => whyBuild(g, hh, o) === null) ?? null;
}

export const phaseCards = (g: Game): TraitId[] => {
  const { s } = g;
  const mastered = (Object.keys(TRAITS) as TraitId[]).filter((id) => s.majors[id]?.mastered);
  const most = Math.max(...Object.values(PHASES).map((p) => p.cards));
  return mastered.length > most ? mastered : (Object.keys(TRAITS) as TraitId[]).filter((id) => id in s.seen);
};
/** The clock of the call board stands while it is full: starts it again when there is a free place. */
export function openBoard(g: Game): void {
  const { calls, t } = g.s;
  if (!calls.nextAt && isOpen(g, 'sy_calls') && calls.stored.length < metaStats(g).callStore) calls.nextAt = t + BALANCE.callHours * 3600;
}
export const queueSize = (g: Game): number => metaStats(g).queue;
export const ropesNeeded = (g: Game): number => (g.s.moon.phases.length ? rowNow(g).commissions : 0);
