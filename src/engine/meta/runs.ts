// Runs: which one comes next, what it asks for, how it begins and when it is complete. GDD 8.1, 9, 10, 11, 13, 14, 15, 16.
// Their order is fixed: litters, districts, countries, Eclipses, New Moon, the finale, Endless. How many there are says the content.
import { BALANCE, BYLAWS, CUSTOMS, LAWS, PHASES, RUNS } from '../../content/index.ts';
import type { Game } from '../game.ts';
import type { Counter, Job, Kit, Plot, Run, RunKind, RunOrder } from '../meta-types.ts';
import type { BoonId, CatId, CustomId, InstinctId, LawId, Reason, TraitId } from '../types.ts';
import { addOnce, byCounter, isOpen, rowNow, runRow } from './base.ts';
import { fillCrew, release, settleSill } from './cats.ts';
import { drawJobs, drawTown } from './generate.ts';
import {
  darkThings, fitInstincts, fitKit, growTree, instinctCards, instinctSlots, keyTallies, kitNow, ladderBought, metaStats, plotNeighbours, ringOf, setTree, soonFor,
  touches, trimWorn, whyInstincts, whyKit, type KitFrame,
} from './kit.ts';
import { begin, drop } from './flow.ts';
import { isInterlude, lastLot, openBoard, whyBuild } from './lots.ts';
import { fits, seenMajors } from './mix.ts';
import { blankHousehold } from './new-game.ts';
import { limitOf, tally } from './tally.ts';
import { bump, count, own } from './unlocks.ts';

const LITTERS = RUNS.litter!.length;
export const DISTRICTS = RUNS.district!.length;
const COUNTRIES = Object.keys(CUSTOMS).length;
const ECLIPSES = Object.keys(LAWS).length;
const ALL_PHASES = Object.keys(PHASES).length;

// ---------------------------------------------------------------- the road ahead
/** What will be done when the present run and `planned` orders are over. */
interface Road {
  no: number; // number of the next run
  done: number; // runs finished by then: the key ring
  litter: number;
  plots: number[]; // filled
  quiet: number;
  customs: CustomId[];
  laws: LawId[];
  moon: boolean;
  finale: boolean;
  before: InstinctId[];
}

function road(g: Game, planned: readonly RunOrder[]): Road {
  const { s } = g;
  const { run } = s;
  const quietOf = (plots: readonly number[]) => plots.filter((p) => !s.town.plots[p]?.bylaw).length;
  const plots = s.town.plots.flatMap((p, i) => (p.done || (run.kind === 'district' && run.plot === i) ? [i] : []));
  const r: Road = {
    no: s.runsDone + s.trips.length + 1 + (run.kind === 'first' || run.complete ? 0 : 1),
    done: s.runsDone + (run.kind === 'first' || run.complete ? 0 : 1),
    litter: count(g, 'L'),
    plots,
    quiet: 0,
    customs: [...(Object.keys(CUSTOMS) as CustomId[]).filter((id) => CUSTOMS[id]!.stamp in s.stamps), ...(run.kind === 'country' && !run.complete ? run.customs : [])],
    laws: [...(Object.keys(LAWS) as LawId[]).filter((id) => s.boons.includes(LAWS[id]!.boon)), ...(run.kind === 'eclipse' && !run.complete && run.law ? [run.law] : [])],
    moon: s.moon.phases.length >= ALL_PHASES || run.kind === 'moon',
    finale: s.finished > 0 || run.kind === 'finale',
    before: s.run.kind === 'first' ? s.recentInstincts : s.run.instincts,
  };
  for (const o of planned) {
    r.no++;
    r.done++;
    if (o.kind === 'litter') r.litter++;
    if (o.kind === 'district') r.plots.push(o.plot);
    if (o.kind === 'country') r.customs.push(...o.customs);
    if (o.kind === 'eclipse') r.laws.push(o.law);
    if (o.kind === 'moon') r.moon = true;
    if (o.kind === 'finale') r.finale = true;
    r.before = o.kind === 'country' ? o.kit.instincts : 'instincts' in o ? o.instincts : [];
  }
  r.quiet = quietOf(r.plots);
  return r;
}

function kindAfter(r: Road): RunKind {
  if (r.litter < LITTERS) return 'litter';
  if (r.plots.length < DISTRICTS) return 'district';
  if (r.customs.length < COUNTRIES) return 'country';
  if (r.laws.length < ECLIPSES) return 'eclipse';
  if (!r.moon) return 'moon';
  return r.finale ? 'endless' : 'finale';
}
export const nextKind = (g: Game, planned: readonly RunOrder[] = []): RunKind => kindAfter(road(g, planned));

/** The map as it will be; before the first Town Meeting it can already be seen. */
const mapOf = (g: Game): Plot[] => (g.s.town.plots.length ? g.s.town.plots : drawTown(g.s.seed));

export function whyPlot(g: Game, plot: number, planned: readonly RunOrder[] = []): Reason | null {
  const map = mapOf(g);
  const r = road(g, planned);
  if (!map[plot]) return 'badTarget';
  if (r.plots.includes(plot)) return 'taken';
  const quiet = r.plots.filter((p) => !map[p]!.bylaw).length;
  if (!map[plot].bylaw && quiet >= BALANCE.quietPlots) return 'limit';
  return r.plots.length && !plotNeighbours(plot).some((p) => r.plots.includes(p)) ? 'order' : null;
}

/** Countries that can be chosen as the n-th: three at first, then all that are left. */
export function whyCustom(g: Game, id: CustomId, planned: readonly RunOrder[] = []): Reason | null {
  const def = CUSTOMS[id];
  if (!def) return 'badTarget';
  const r = road(g, planned);
  if (r.customs.includes(id)) return 'taken';
  if (id in g.s.seen || g.s.trips.some((t) => t.customs.includes(id))) return null; // what was open once stays open (D-029)
  return r.customs.length + g.s.trips.flatMap((t) => t.customs).filter((x) => !r.customs.includes(x)).length + 1 < Number(def.from.split(':')[1]) ? 'locked' : null;
}

const tripFor = (g: Game, customs: readonly CustomId[]): Run | undefined =>
  g.s.trips.find((t) => t.customs.length === customs.length && customs.every((id) => t.customs.includes(id)));

/** The frame of the kit a run starts with. */
export function kitFrame(g: Game, kind: RunKind, planned: readonly RunOrder[] = []): KitFrame {
  const r = road(g, planned);
  const slots = instinctSlots(g, kind);
  return { keys: ringOf(r.done), cards: instinctCards(g, r.no, r.before, slots), slots, soon: soonFor(kind), travel: kind === 'country' };
}

/** Going on with a trip: its own key ring, and the Instincts it was packed with may come again. */
const tripFrame = (f: KitFrame, trip: Run): KitFrame => ({ ...f, keys: trip.keys, cards: [...new Set([...trip.instincts, ...f.cards])] });

/** The kit frame of the bags that are open right now: the free repack, or the ordinary kit at home. */
export function kitFrameNow(g: Game): KitFrame {
  const { run } = g.s;
  const slots = instinctSlots(g);
  return { keys: run.keys, cards: run.packed ? [...new Set([...run.instincts, ...instinctCards(g, run.no, g.s.recentInstincts, slots)])] : run.instincts, slots, soon: {}, travel: !!run.packed };
}

/**
 * May this run come next? `planned` = the runs that will be over by then; the present run is not asked about
 * (whyStart does that).
 */
export function whyRun(g: Game, o: RunOrder, planned: readonly RunOrder[] = []): Reason | null {
  const { s } = g;
  const kind = nextKind(g, planned);
  if (o.kind !== kind) return 'order';
  const f = kitFrame(g, kind, planned);
  if (o.kind === 'country') {
    const { customs, kit } = o;
    if (!customs.length || customs.length > 2 || new Set(customs).size < customs.length) return 'badTarget';
    const trip = tripFor(g, customs);
    if (!trip) {
      if (customs.length > 1 && !isOpen(g, 'sy_ticket')) return 'locked';
      if (customs.some((id) => s.trips.some((t) => t.customs.includes(id)))) return 'exclusive'; // that trip is only half done
    }
    for (const id of customs) { const why = whyCustom(g, id, planned); if (why) return why; }
    return fits(customs) ? whyKit(g, kit, trip ? tripFrame(f, trip) : f) : 'exclusive';
  }
  if (o.kind === 'finale') return null;
  const why = whyInstincts(o.instincts, f.cards, f.slots);
  if (why) return why;
  switch (o.kind) {
    case 'litter': return null;
    case 'district': {
      const plot = whyPlot(g, o.plot, planned);
      if (plot) return plot;
      if (!uniformPlot(g, o.plot)) return null;
      return o.uniform && seenMajors(g).includes(o.uniform) ? null : 'needMore';
    }
    case 'eclipse':
      return !LAWS[o.law] ? 'badTarget' : road(g, planned).laws.includes(o.law) ? 'taken' : null;
    case 'moon':
      return ladderBought(s) ? null : 'cost';
    case 'endless': {
      const ids = [o.bylaw, o.custom, o.law].filter((x) => x !== undefined);
      if ((o.bylaw && !BYLAWS[o.bylaw]) || (o.custom && !CUSTOMS[o.custom]) || (o.law && !LAWS[o.law])) return 'badTarget';
      return fits(ids) ? null : 'exclusive';
    }
  }
}
export const uniformPlot = (g: Game, plot: number): boolean => { const b = mapOf(g)[plot]?.bylaw; return !!b && !!BYLAWS[b]!.uniform; };

/** Is everybody free to go? */
export function whyStart(g: Game): Reason | null {
  const { s } = g;
  if (!s.run.complete) return 'needMore';
  const busy = s.households.some((h) => [h.order, h.parked?.order].some((o) => o && !isInterlude(o) && o.kind !== 'tower'));
  return busy || s.households[0]!.parked ? 'notNow' : null;
}

/** A legal order for a run, whatever the player has not said. */
export function defaultRun(g: Game, planned: readonly RunOrder[] = []): RunOrder {
  const { s } = g;
  const kind = nextKind(g, planned) as RunOrder['kind'];
  const f = kitFrame(g, kind, planned);
  const instincts = fitInstincts([], f.cards, f.slots);
  switch (kind) {
    case 'district': {
      const plots = mapOf(g).map((_, i) => i).filter((i) => !whyPlot(g, i, planned));
      const plot = plots.find((i) => mapOf(g)[i]!.bylaw) ?? plots[0]!;
      const uniform = uniformPlot(g, plot) ? { uniform: bestKnown(g) } : {};
      return { kind, plot, instincts, ...uniform };
    }
    case 'country': {
      const customs = s.trips[0]?.customs ?? (Object.keys(CUSTOMS) as CustomId[]).filter((id) => !whyCustom(g, id, planned)).slice(0, 1);
      return { kind, customs, kit: fitKit(g, kitNow(g), f) };
    }
    case 'eclipse': return { kind, law: (Object.keys(LAWS) as LawId[]).find((id) => !road(g, planned).laws.includes(id))!, instincts };
    case 'finale': return { kind };
    default: return { kind, instincts };
  }
}
const bestKnown = (g: Game): TraitId => seenMajors(g).reduce((a, b) => ((g.s.majors[b]?.finished ?? 0) > (g.s.majors[a]?.finished ?? 0) ? b : a));

// ---------------------------------------------------------------- the beginning
function blankRun(kind: RunKind, index: number, no: number, firstAddress: number): Run {
  return {
    kind, index, no, firstAddress, total: null, slots: [], jobs: [], complete: false, bylaw: null, plot: null, customs: [], law: null, uniform: null,
    instincts: [], keys: 0, tree: [], cardsUsed: [], moonlight: 0, moonlightGoal: 0, lamps: { won: 0, lit: 0 }, packed: null, repacks: 0, oldAddress: 'none',
  };
}
const openJobs = (majors: (TraitId | null)[], page: (i: number) => number = () => 0): Job[] => majors.map((major, i) => ({ major, page: page(i), state: 'open' }));

/** New ropes to haul: for a phase, or for the finale. */
export function openRopes(g: Game, n: number): void {
  for (const h of g.s.households) h.queue = h.queue.filter((o) => o.kind !== 'commission');
  g.s.run.jobs = openJobs(Array.from({ length: n }, () => null));
}

/** Starts a run. Does not ask whether it may. */
export function beginRun(g: Game, o: RunOrder): void {
  const { s } = g;
  settleSill(g);
  const old = s.run;
  const r = road(g, []);
  const f = kitFrame(g, o.kind);
  const front = s.households[0]!;
  if (front.house) drop(g, 0); // an old house gives way
  for (const h of s.households) { h.queue = []; h.cupboard = { habits: [], houses: 0 }; }

  const before = old.kind === 'first' ? s.recentInstincts : old.instincts;
  s.recentInstincts = [...before];
  const trip = o.kind === 'country' ? tripFor(g, o.customs) : undefined;
  if (trip) {
    s.trips.splice(s.trips.indexOf(trip), 1);
    s.run = trip;
    pack(g, fitKit(g, o.kind === 'country' ? o.kit : kitNow(g), tripFrame(f, trip)));
    g.emit({ type: 'runStart', t: s.t, kind: trip.kind, index: trip.index });
    return;
  }

  const index = {
    litter: count(g, 'L') + 1, district: count(g, 'V') + 1, country: count(g, 'G') + 1, eclipse: count(g, 'E') + 1,
  }[o.kind as string] ?? (o.kind === 'endless' ? (old.kind === 'endless' ? old.index + 1 : 1) : 1);
  const run = blankRun(o.kind, index, r.no, s.bestAddress + (s.run.kind === 'first' ? 1 : 0));
  const row = runRow(o.kind, index);
  run.total = row.lots;
  // street 1 goes on with the Keys of house 1; later the ring is new and the last tree is hung on it as far as it reaches
  run.keys = old.kind === 'first' ? old.keys : f.keys;
  s.run = run;
  run.tree = old.kind === 'first' ? old.tree : growTree(old.tree, s.permanentKeys, run.keys);
  let kit: Kit | null = null;

  switch (o.kind) {
    case 'district':
      run.plot = o.plot;
      if (!s.town.plots.length) s.town.plots = drawTown(s.seed);
      run.bylaw = s.town.plots[o.plot]!.bylaw;
      run.total = row.lots + (run.bylaw ? BYLAWS[run.bylaw]!.lots ?? 0 : 0);
      if (uniformPlot(g, o.plot)) run.uniform = o.uniform ?? bestKnown(g);
      break;
    case 'country':
      run.customs = [...o.customs];
      if (o.customs.length > 1) run.total = BALANCE.ticket.stops + 1;
      kit = o.kit;
      break;
    case 'eclipse':
      run.law = o.law;
      run.total = null;
      run.moonlightGoal = row.moonlight ?? BALANCE.moonlight.goal;
      if (index === 1) for (const x of [...s.town.plots, ...Object.values(s.stamps)]) x!.lit = false;
      break;
    case 'endless':
      run.bylaw = o.bylaw ?? null;
      run.customs = o.custom ? [o.custom] : [];
      run.law = o.law ?? null;
      break;
    default:
  }

  // the counters come first: they open posts, slots, households, cats
  const next = (c: Counter, by = 1) => bump(g, c, count(g, c) + by);
  if (o.kind === 'litter') next('L');
  if (o.kind === 'district') next('V');
  if (o.kind === 'country') next('G', o.customs.length);
  if (o.kind === 'eclipse') next('E');
  if (o.kind === 'moon') bump(g, 'P', 0);
  if (o.kind === 'finale') run.total = 0;
  growHouseholds(g);
  if ('instincts' in o) useInstincts(g, fitInstincts(o.instincts, f.cards, f.slots));
  if (kit) pack(g, fitKit(g, kit, f));
  trimWorn(g);
  keyTallies(g);

  const commissions = o.kind === 'country' && o.customs.length > 1 ? BALANCE.ticket.commissions : row.commissions;
  if (o.kind !== 'moon' && o.kind !== 'finale') run.jobs = openJobs(drawJobs(g, commissions), (i) => Math.floor(i / BALANCE.postcardsPerPage));

  if (o.kind === 'litter' && index > 1) tally(g, 'litters');
  if (o.kind === 'district') tally(g, 'districtsStarted');
  if (o.kind === 'eclipse') tally(g, 'eclipses');
  if (o.kind === 'endless') tally(g, 'restarts');
  tally(g, 'cats', Object.keys(s.cats).length);
  s.tally.emptyNow = 99;
  if (g.s.calls.nextAt === 0 && !g.s.calls.arrived && isOpen(g, 'sy_calls')) g.s.calls.nextAt = s.t || 1; // 0 = not running
  openBoard(g); // tools come back after New Moon, and with them places on the board
  g.emit({ type: 'runStart', t: s.t, kind: run.kind, index });

  const opens = (o.kind === 'litter' && index > 1) || o.kind === 'district' || o.kind === 'country' || o.kind === 'eclipse';
  const last = lastLot(g);
  if (opens && last) {
    run.oldAddress = 'open';
    const order = { kind: 'again', mode: 'oldAddress', lot: last.id } as const;
    if (!whyBuild(g, 0, order)) begin(g, 0, order);
  }
  if (o.kind === 'finale') begin(g, 0, { kind: 'finale' });
}

export function useInstincts(g: Game, list: InstinctId[]): void {
  g.s.run.instincts = list;
  for (const id of list) addOnce(g.s.instinctsUsed, id);
  tally(g, 'instinctsUsed', g.s.instinctsUsed.length);
}

/** Closes the bags (GDD 11). Cats that travel leave their crews. */
export function pack(g: Game, kit: Kit): void {
  const { s } = g;
  setTree(g, kit.tree);
  s.souvenirs.worn = [...kit.souvenirs];
  useInstincts(g, kit.instincts);
  release(g, kit.cats, (hh) => hh === 1 || hh === 2);
  s.run.packed = { ...kit, tree: [...kit.tree], souvenirs: [...kit.souvenirs], cats: [...kit.cats], instincts: [...s.run.instincts] };
  release(g, (Object.keys(s.cats) as CatId[]).filter((id) => !kit.cats.includes(id)), (hh) => hh === 0);
  if (kit.plan?.length) s.households[0]!.plan = kit.plan.filter((p) => kit.cats.includes(p.cat));
  for (const h of s.households) if ((h.id === 1 || h.id === 2) && h.crew.length < BALANCE.sidePosts) fillCrew(g, h.id);
}

function growHouseholds(g: Game): void {
  const { s } = g;
  while (s.households.length < byCounter(g, BALANCE.households)) {
    const id = s.households.length as 1 | 2;
    g.addHousehold(blankHousehold(id));
    fillCrew(g, id);
  }
}

// ---------------------------------------------------------------- the end
/** Ends the run when everything it asks for is done, and pays for it once. */
export function checkRun(g: Game): void {
  const { s } = g;
  const { run } = s;
  if (run.complete) {
    if (run.kind === 'first') beginRun(g, { kind: 'litter', instincts: [] }); // the street goes on
    return;
  }
  if (run.kind === 'first') {
    if (!count(g, 'H')) return;
    run.complete = true;
    g.emit({ type: 'runEnd', t: s.t, kind: 'first', index: 1 });
    return checkRun(g);
  }
  if (!isFinished(g)) return;
  run.complete = true;
  s.runsDone++;
  switch (run.kind) {
    case 'district': {
      s.town.plots[run.plot!]!.done = true;
      const done = s.town.plots.filter((p) => p.done).length;
      bump(g, 'B', done);
      tally(g, 'districts');
      g.emit({ type: 'choice', t: s.t, what: 'landmark' });
      break;
    }
    case 'country': {
      for (const id of run.customs) {
        const { stamp } = CUSTOMS[id]!;
        s.stamps[stamp] = { lit: true };
        own(g, stamp);
        g.emit({ type: 'gain', t: s.t, what: 'stamp', id: stamp, n: 1 });
      }
      const stamps = Object.keys(s.stamps).length;
      bump(g, 'K', stamps);
      tally(g, 'stamps', stamps);
      if (run.customs.length > 1) tally(g, 'tickets');
      if ((s.tally.emptyNow ?? 0) < 99 && (s.tally.emptyNow ?? 0) >= limitOf('lightCountries')) tally(g, 'lightCountries');
      run.packed = null; // home again: everybody may work everywhere
      break;
    }
    case 'eclipse': {
      const { boon } = LAWS[run.law!]!;
      if (addOnce<BoonId>(s.boons, boon)) g.emit({ type: 'gain', t: s.t, what: 'boon', id: boon, n: 1 });
      own(g, boon);
      tally(g, 'boons', s.boons.length);
      break;
    }
    default:
  }
  g.emit({ type: 'runEnd', t: s.t, kind: run.kind, index: run.index });
  if (!s.nextRuns.length) g.emit({ type: 'choice', t: s.t, what: 'run' });
}

/** Lamps this Eclipse asks for: its jobs, as many as it began with. When nothing is dark any more there is nothing to wait for. */
export const lampsNeeded = ({ s }: Game): number => Math.min(s.run.jobs.length, s.run.lamps.lit + darkThings(s).length);

function isFinished(g: Game): boolean {
  const { s } = g;
  const { run } = s;
  const jobs = run.jobs.every((x) => x.state === 'done');
  if (run.kind === 'eclipse') {
    return run.moonlight >= run.moonlightGoal && run.lamps.lit >= lampsNeeded(g); // lamps still to be chosen count as open
  }
  if (run.kind === 'moon') {
    if (s.moon.phases.length < ALL_PHASES) return false;
    if (!run.jobs.length) openRopes(g, rowNow(g).commissions); // the ropes of the finale
    return run.jobs.every((x) => x.state === 'done');
  }
  if (run.kind === 'finale') return false; // the Moon ends it
  return jobs && run.slots.length === run.total && run.slots.every((x) => x.state === 'done');
}

/** The last push of all (GDD 15). */
export function moonFalls(g: Game): void {
  const { s } = g;
  s.lastPush = -1;
  s.finished++;
  s.run.complete = true;
  s.runsDone++;
  tally(g, 'moonFalls');
  g.emit({ type: 'moonFalls', t: s.t });
  g.emit({ type: 'runEnd', t: s.t, kind: 'finale', index: 1 });
}

/** A run chosen in advance starts as soon as the last one is over (GDD 18.3). Phases and the finale wait for you. */
export function startPlannedRun(g: Game): boolean {
  const { s } = g;
  const next = s.nextRuns[0];
  if (!next || s.run.kind === 'first' || whyStart(g)) return false;
  s.nextRuns.shift();
  const order = repair(g, next);
  if (!order) { s.nextRuns = []; g.emit({ type: 'choice', t: s.t, what: 'run' }); return false; }
  beginRun(g, order);
  return true;
}

/** Something may have changed since it was planned: then the legal part of it. */
function repair(g: Game, o: RunOrder): RunOrder | null {
  if (!whyRun(g, o)) return o;
  const f = kitFrame(g, o.kind);
  const fixed: RunOrder = o.kind === 'country' ? { ...o, kit: fitKit(g, o.kit, f) } : 'instincts' in o ? { ...o, instincts: fitInstincts(o.instincts, f.cards, f.slots) } : o;
  return whyRun(g, fixed) ? null : fixed;
}

export function whyPlan(g: Game, orders: readonly RunOrder[]): Reason | null {
  if (orders.length > metaStats(g).runsAhead) return 'limit';
  if (g.s.run.kind === 'first') return 'locked';
  for (let i = 0; i < orders.length; i++) {
    const o = orders[i]!;
    if (o.kind === 'finale' || o.kind === 'moon') return 'notNow'; // these begin by hand
    const why = whyRun(g, o, orders.slice(0, i));
    if (why) return why;
  }
  return null;
}

// ---------------------------------------------------------------- going home early
export function goHome(g: Game): Reason | null {
  const { s } = g;
  const { run } = s;
  if (run.kind !== 'country' || run.complete) return 'notNow';
  if (s.households.some((h) => [h.order, h.parked?.order].some((o) => o && !isInterlude(o) && o.kind !== 'tower')) || s.households[0]!.parked) return 'notNow';
  if (s.households[0]!.house) drop(g, 0);
  for (const h of s.households) h.queue = [];
  for (const x of [...run.slots, ...run.jobs]) if (x.state === 'queued') x.state = 'open';
  s.trips.push({ ...run, packed: null });
  s.run = {
    ...blankRun('country', run.index, run.no, run.firstAddress), total: 0, complete: true, keys: run.keys, tree: [...run.tree], instincts: [...run.instincts],
  };
  g.emit({ type: 'choice', t: s.t, what: 'run' });
  return null;
}

// ---------------------------------------------------------------- the town
export function favouritePairs(g: Game): number {
  return g.s.town.plots.filter((_, i) => touches(g.s, i)).length;
}
export function townTallies(g: Game): void {
  const { plots } = g.s.town;
  tally(g, 'favouritePairs', favouritePairs(g));
  tally(g, 'landmarkLevel', Math.max(0, ...plots.map((p) => p.level)));
  if (count(g, 'E')) tally(g, 'landmarksLit', plots.filter((p) => p.shines).length);
}
