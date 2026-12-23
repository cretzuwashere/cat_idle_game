// Which houses are on offer: traits that fit together, cards of a lot, the town map. GDD 7.4, 7.5, 10; seeded, never random.
import { BALANCE, BYLAWS, LANDMARKS, MINORS, NAME_WORDS, TRAITS } from '../../content/index.ts';
import type { Game } from '../game.ts';
import type { LotSlot, Offer, Plot, Run } from '../meta-types.ts';
import { hash, rng, type Rng } from '../rng.ts';
import type { BylawId, HouseSpec, LandmarkId, MinorId, TraitId } from '../types.ts';
import { rowNow } from './base.ts';
import { metaStats, plotNeighbours, PLOTS } from './kit.ts';
import { fits, legalMix, majorsFor, pipsOf, rulesOf, seenMajors } from './mix.ts';
import { estimateLater } from './estimates.ts';
import { specOf } from './spec.ts';

const seenMinors = (g: Game): MinorId[] => (Object.keys(MINORS) as MinorId[]).filter((id) => id in g.s.seen);

// ---------------------------------------------------------------- the cards of a lot
/** GDD 7.4.2: pips and number of minors by address. */
const BUDGETS: { upTo: number; pips: [number, number]; minors: [number, number] }[] = [
  { upTo: 3, pips: [1, 2], minors: [0, 0] },
  { upTo: 8, pips: [1, 3], minors: [1, 1] },
  { upTo: 20, pips: [2, 4], minors: [1, 2] },
  { upTo: Infinity, pips: [3, 6], minors: [1, 2] },
];
const TRIES = 20;

function drawMinors(g: Game, majors: TraitId[], count: [number, number], pips: [number, number], gentle: boolean, rules: string[], r: Rng): MinorId[] {
  const pool = seenMinors(g).filter((id) => fits([id, ...majors, ...rules]) && (!gentle || MINORS[id]!.pips < 0));
  for (let i = 0; i < TRIES; i++) {
    const minors = r.sample(pool, count[0] + r.int(count[1] - count[0] + 1));
    const total = pipsOf(majors, minors);
    if (minors.length >= Math.min(count[0], pool.length) && total >= pips[0] && total <= pips[1] && fits(minors)) return minors;
  }
  return [];
}

export type LotKind = Offer['kind'];
export function kindOfLot(g: Game, lot: number): LotKind {
  const { run } = g.s;
  if (lot !== (run.total ?? Infinity) - 1) return 'lot';
  return run.kind === 'country' ? 'capital' : rowNow(g).lastShelves ? 'corner' : 'lot';
}

/** The cards for one place. Same state, same cards; a lot keeps them until it is built. */
export function drawOffers(g: Game, lot: number, reroll: number): Offer[] {
  const { s } = g;
  const { run } = s;
  const rules = rulesOf(run);
  const kind = kindOfLot(g, lot);
  const want = majorsFor(run, kind);
  const cards = metaStats(g).offerCards;
  const stream = (what: string, card = 0) => rng(s.seed, 'offer', run.no, lot, reroll, what, card);
  const address = run.firstAddress + lot;
  const budget = BUDGETS.find((b) => address <= b.upTo)!;

  // majors never seen on a card before come first, alone and without a harmful minor
  const possible = seenMajors(g).filter((id) => fits([id, ...rules]) && TRAITS[id]!.pips <= budget.pips[1]);
  let pool = possible.filter((id) => !s.recentMajors.includes(id));
  if (pool.length < cards) pool = possible.filter((id) => id !== s.recentMajors.at(-1));
  if (pool.length < cards) pool = possible; // three different cards matter more: house 3 has only three majors to show
  const fresh = want.majors === 1 && !run.uniform ? pool.filter((id) => !s.majors[id]) : [];
  const known = possible.filter((id) => s.majors[id]);

  const offers: Offer[] = [];
  const keys = new Set<string>();
  const firsts = [...fresh, ...stream('majors').sample(pool.filter((id) => !fresh.includes(id)), pool.length)];
  for (let card = 0; card < cards; card++) {
    const r = stream('majors', card + 1);
    let majors: TraitId[] = [];
    for (let i = 0; i < TRIES && !majors.length; i++) {
      const first = run.uniform ?? firsts[(card + i) % Math.max(1, firsts.length)];
      if (!first) break;
      const mates = (known.length > 1 ? known : possible).filter((id) => id !== first);
      const team = [first];
      for (const id of r.sample(mates, mates.length)) {
        if (team.length < want.majors && legalMix({ majors: [...team, id], turns: want.turns, minors: [], laws: run.law ? [run.law] : [], customs: run.customs })) team.push(id);
      }
      const key = [...team].sort().join();
      if (!keys.has(key) || i === TRIES - 1 || run.uniform) { majors = team; keys.add(key); }
    }
    const count: [number, number] = want.minors ? [want.minors, want.minors] : seenMinors(g).length ? budget.minors : [0, 0];
    const limits: [number, number] = want.minors || majors.length > 1 ? [-99, 99] : budget.pips;
    const minors = drawMinors(g, majors, count, limits, fresh.includes(majors[0]!), rules, stream('minors', card));
    const pips = pipsOf(majors, minors);
    const name = stream('name', card);
    offers.push({
      lot, card, kind, seed: hash(s.seed, 'house', run.no, lot, reroll, card), majors, turns: want.turns, minors, pips,
      name: [name.int(NAME_WORDS[0]), name.int(NAME_WORDS[1]), name.int(NAME_WORDS[2])], estimate: 0, keys: keysFor(run, pips),
    });
  }
  if (run.uniform && want.majors === 1) spreadMinors(g, offers, budget, rules);
  const specs: HouseSpec[] = [];
  for (const offer of offers) {
    if (!g.hurry) specs.push(specOf(g, 0, { kind: 'lot', offer })!);
    for (const id of offer.majors) s.majors[id] ??= { stars: {}, finished: 0, mastered: false, underLaw: [], lawStars: {} };
  }
  // three whole houses cost up to half a second: they are counted later, and the slowest card is known then
  const extra = offers.length > 1 ? BALANCE.keys.slowest : 0;
  if (g.hurry) offers[0]!.keys += extra;
  else estimateLater(g, offers, specs, extra);
  return offers;
}

const keysFor = (run: Run, pips: number): number =>
  BALANCE.keys.house + (pips >= 4 ? BALANCE.keys.pips4 : 0) + (run.customs.length > 1 ? BALANCE.ticket.keyPerStop : 0);

/** Uniform Street: the cards differ by their minors only, so equal cards draw again. */
function spreadMinors(g: Game, offers: Offer[], budget: (typeof BUDGETS)[number], rules: string[]): void {
  const seen = new Set<string>();
  for (const o of offers) {
    for (let i = 0; i < TRIES && seen.has(o.minors.join()); i++) {
      o.minors = drawMinors(g, o.majors, budget.minors, [-99, 99], false, rules, rng(o.seed, 'again', i));
      o.pips = pipsOf(o.majors, o.minors);
      o.keys = keysFor(g.s.run, o.pips);
    }
    seen.add(o.minors.join());
  }
}

/** Commissions ask for majors; no two for the same as long as there are others. */
export function drawJobs(g: Game, n: number): (TraitId | null)[] {
  const { run, seed } = g.s;
  if (run.kind === 'eclipse' || run.kind === 'moon' || run.kind === 'finale') return Array.from({ length: n }, () => null);
  const pool = seenMajors(g).filter((id) => fits([id, ...rulesOf(run)]) && id !== run.uniform);
  const order = rng(seed, 'jobs', run.no).sample(pool, pool.length);
  return Array.from({ length: n }, (_, i) => order[i % order.length] ?? null);
}

// ---------------------------------------------------------------- the town
/** Eight bylaws on one connected group of plots, four Quiet Plots around them (GDD 10). */
export function drawTown(seed: number): Plot[] {
  const r = rng(seed, 'town');
  const laws = r.sample(Object.keys(BYLAWS) as BylawId[], Object.keys(BYLAWS).length);
  const group = [r.int(PLOTS)];
  while (group.length < laws.length) {
    const next = [...new Set(group.flatMap(plotNeighbours))].filter((p) => !group.includes(p)).sort((a, b) => a - b);
    group.push(next[r.int(next.length)]!);
  }
  return Array.from({ length: PLOTS }, (_, i): Plot => ({
    bylaw: laws[group.indexOf(i)] ?? null, done: false, landmark: null, level: 0, lit: true, shines: false,
  }));
}

/** Landmarks to choose from on a finished plot. */
export function landmarkCards(g: Game, plot: number): LandmarkId[] {
  const p = g.s.town.plots[plot];
  if (!p?.done || p.landmark) return [];
  const built = g.s.town.plots.map((x) => x.landmark);
  const order = rng(g.s.seed, 'landmark', plot).sample(Object.keys(LANDMARKS) as LandmarkId[], Object.keys(LANDMARKS).length);
  return order.filter((id) => !built.includes(id)).slice(0, p.bylaw ? BALANCE.landmarkChoices.plot : BALANCE.landmarkChoices.quiet);
}

export const newSlot = (offers: Offer[]): LotSlot => ({ offers, rerolls: 0, state: 'open', no: 0, paid: 0, result: null });
