// Turns the state of the outer game into a frozen HouseSpec: the only place where outer progress becomes house numbers.
// frameOf says where and how heavy (GDD 7.6, ECONOMY E-4, E-6), recipe what it is made of, buildSpec adds the kit.
import {
  BALANCE, BYLAWS, CALLS, CAPITALS, CATS, CUSTOMS, DARES, EASE, FIRST_HOUSE_LEAN, FIRST_HOUSE_POSTS, HABITS, HOUSE_MODES, JOBS, LAWS,
  MINORS, PHASES, RUNS, TRAITS,
} from '../../content/index.ts';
import type { BylawDef, DareDef, RunDef } from '../../content/schema.ts';
import type { Game } from '../game.ts';
import { House } from '../house/house.ts';
import { candidatePlans } from '../house/plans.ts';
import { estimateHouse, LOOKAHEAD } from '../house/view.ts';
import type { HouseholdId, HouseOrder, LotResult, Offer, Recipe, Run } from '../meta-types.ts';
import { hash, rng } from '../rng.ts';
import { BASE_CAT, buildSheet } from '../sheet.ts';
import type { CatId, CatSheet, HabitId, HouseKind, HouseSpec, LawId, LoopSpec, Policy, SourceUse, TraitId } from '../types.ts';
import { isOpen, isSide, rowNow, runRow } from './base.ts';
import { catSheet, teamOf } from './cats.ts';
import { actsInside, extraOf, kitSources, metaStats } from './kit.ts';
import { capitalsOf, drawMajors, fits, majorsFor, rulesOf, seenMajors } from './mix.ts';

// ---------------------------------------------------------------- Topple bonus table (ECONOMY E-5)
const cell = (world: string, major: string, posts: number, k: number): number | undefined => EASE[world]?.[major]?.[posts]?.[k];
const nearest = (list: number[], x: number): number => list.reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a));

/** One row of the table. A missing cell takes the nearest one and moves it like the row without traits. */
function row(world: string, major: string, posts: number, k: number): number | null {
  const exact = cell(world, major, posts, k);
  if (exact !== undefined) return exact;
  const rows = EASE[world]?.[major];
  const allPosts = Object.keys(rows ?? {}).map(Number);
  if (!rows || !allPosts.length) return null;
  const p = nearest(allPosts, posts);
  const ks = Object.keys(rows[p]!).map(Number);
  if (!ks.length) return null;
  const q = nearest(ks, k);
  const from = rows[p]![q]!;
  if (world === 'none' && major === 'none') return from;
  return from + (row('none', 'none', posts, k) ?? 0) - (row('none', 'none', p, q) ?? 0);
}

/**
 * E of a loop: the first world and the first major count in full, every further one with BALANCE.extraMajor.
 * A capital, Dare or phase without a row of its own is no world here (worldsOf falls back to its custom).
 */
export function easeOf(worlds: readonly string[], majors: readonly string[], posts: number, k: number): number {
  const plain = row('none', 'none', posts, k) ?? 0;
  const known = worlds.filter((w) => EASE[w]);
  const [w0 = 'none'] = known;
  const [m0 = 'none'] = majors;
  const pair = EASE[w0]?.[m0] ? row(w0, m0, posts, k) : null;
  let e = pair ?? (row(w0, 'none', posts, k) ?? plain) + (row('none', m0, posts, k) ?? plain) - plain;
  for (const w of known.slice(1)) e += BALANCE.extraMajor * ((row(w, 'none', posts, k) ?? plain) - plain);
  for (const m of majors.slice(1)) e += BALANCE.extraMajor * ((row('none', m, posts, k) ?? plain) - plain);
  return e;
}

// ---------------------------------------------------------------- loops
/**
 * The loops of an ordinary house: shelves start..end, once per floor. `ease(k)` is E(k) of ECONOMY E-5, house 1 has none.
 */
export function loopList(shelves: [start: number, end: number], floors: number, posts: (loop: number) => number, ease?: (k: number) => number): LoopSpec[] {
  const [start, end] = shelves;
  return Array.from({ length: (end - start + 1) * floors }, (_, i) => {
    const k = start + (i % (end - start + 1));
    const habits = i + start - 2; // Habits more than at two shelves
    const bonus = ease ? 10 ** (ease(k) - habits * BALANCE.habitCorrection) : 1;
    return { floor: Math.floor(i / (end - start + 1)), shelves: k, need: BALANCE.need[k - 1]!, posts: posts(i), boost: BALANCE.tau ** (k - 2) * bonus };
  });
}

interface LoopPlan {
  start: number;
  end: number;
  cap: (loop: number) => number; // most shelves in this loop: Studio Flat, The Plateau
  floors: number;
  posts: number;
  /** null = no Topple bonus at all */
  ease: ((loop: number, k: number) => number) | null;
  /** Habits the nominal player holds */
  habits: (floor: number, k: number) => number;
  stairs: number; // decades added upstairs
}

function buildLoops(p: LoopPlan): LoopSpec[] {
  const out: LoopSpec[] = [];
  for (let floor = 0; floor < p.floors; floor++) {
    let least = -Infinity;
    for (let k = p.start; k <= p.end; k++) {
      const i = out.length;
      const shelves = Math.min(k, p.cap(i));
      let e = 0;
      if (p.ease) {
        e = Math.max(least, p.ease(i, k));
        least = e - BALANCE.minStepDown;
        e += (floor ? p.stairs : 0) - BALANCE.habitCorrection * Math.min(BALANCE.houseHabits, p.habits(floor, k));
      }
      out.push({ floor, shelves, need: BALANCE.need[shelves - 1]! + (k - shelves), posts: p.posts, boost: BALANCE.tau ** (k - 2) * 10 ** e });
    }
  }
  return out;
}

// ---------------------------------------------------------------- cats
export function catSheets(ids: CatId[]): Record<CatId, CatSheet> {
  return Object.fromEntries(ids.map((id) => [id, buildSheet(BASE_CAT, [{ id, mods: CATS[id]!.temper, power: 1 }])]));
}

/** Sheets of these cats as they are now; cats already in the house keep theirs. */
export function sheetsFor(g: Game, ids: readonly CatId[], kind: HouseKind, side: boolean, old?: HouseSpec): Pick<HouseSpec, 'cats' | 'tempers'> {
  const { quirkPower } = metaStats(g);
  const cats: Record<CatId, CatSheet> = {};
  const tempers: Record<CatId, CatSheet> = {};
  for (const id of ids) {
    cats[id] = old?.cats[id] ?? catSheet(g, id, kind, side, quirkPower);
    tempers[id] = old?.tempers?.[id] ?? catSheet(g, id, kind, side, 0);
  }
  return { cats, tempers };
}

// ---------------------------------------------------------------- house 1
/** GDD 3, 5.1 and 19: two shelves, one cat, everything else arrives with the Topples. */
export function firstHouse(seed: number): HouseSpec {
  const run = RUNS.first![0]!;
  return {
    kind: 'first', seed: hash(seed, 'house', 0, 0), address: 1, decades: 0, pace: run.pace, push: 1,
    extra: 1,
    loops: loopList(run.shelves, run.floors, (i) => FIRST_HOUSE_POSTS[i]!),
    majors: [], minors: [], laws: [], customs: [], bylaw: null, reversed: false, sources: [],
    base: { vanSec: run.van, leanAfter: FIRST_HOUSE_LEAN, pack: 0 },
    cats: catSheets(['cat_pudding', 'cat_professor', 'cat_dumpling']),
    gates: { sweep: 1, nap: 1, stare: 2, knead: 3, cat_professor: 2, cat_dumpling: 4 },
    drafts: {
      pool: (Object.keys(HABITS) as HabitId[]).filter((id) => HABITS[id]!.from.startsWith('T:')),
      atStart: 0, perTopple: 1, cards: 3, firstCards: 0, picks: 1, keepAtMost: 99, rerolls: 0,
    },
    habits: [], startZoom: 0,
  };
}

/** The same house for somebody without your build: the comparison on the house-end card. */
export function withoutKit(spec: HouseSpec): HouseSpec {
  const plain = catSheets(Object.keys(spec.cats) as CatId[]);
  return { ...spec, extra: 1, sources: spec.sources.filter((x) => !x.kit), cats: plain, tempers: plain };
}

// ---------------------------------------------------------------- recipes
export const NO_TRAITS: Recipe = {
  seed: 0, majors: [], turns: false, minors: [], laws: [], customs: [], capitals: [], bylaw: null, phase: null, end: 0,
};
export const lawsNow = (g: Game): LawId[] => (g.s.run.law ? [g.s.run.law] : []);

/** Last loop number of a lot here. */
function lotEnd(g: Game, kind: Offer['kind']): number {
  const { run } = g.s;
  const def = rowNow(g);
  if (kind === 'capital') {
    const list = capitalsOf(run).map((id) => CAPITALS[id]!);
    const longer = list.flatMap((c) => c.loops ?? []);
    return longer.length ? Math.max(...longer) : Math.min(...list.map((c) => c.shelves));
  }
  const last = kind === 'corner' ? def.lastShelves ?? def.shelves[1] : def.shelves[1];
  return last + (run.bylaw ? BYLAWS[run.bylaw]!.shelves ?? 0 : 0);
}

export function offerRecipe(g: Game, o: Offer): Recipe {
  const { run } = g.s;
  return {
    seed: o.seed, majors: [...o.majors], turns: o.turns, minors: [...o.minors], laws: lawsNow(g), customs: [...run.customs],
    capitals: o.kind === 'capital' ? capitalsOf(run) : [], bylaw: run.bylaw, phase: null, end: lotEnd(g, o.kind),
  };
}

/** A house whose traits the player (or the job) names: Commissions, lamps, exams, Corner Houses from cards. */
export function designedRecipe(g: Game, use: 'commission' | 'corner' | 'exam', majors: TraitId[], laws: LawId[], seed: number): Recipe {
  const { run } = g.s;
  const bylaw = run.bylaw ? BYLAWS[run.bylaw]! : null;
  const end = use === 'commission' ? JOBS.commission.shelves![1] + (bylaw?.shelves ?? 0) : lotEnd(g, use === 'corner' ? 'corner' : 'lot');
  return { ...NO_TRAITS, seed, majors, laws: [...lawsNow(g), ...laws], customs: [...run.customs], bylaw: run.bylaw, end };
}

/** A phase, or a rope house for it. Without a contract: a plain rope (the finale's). */
export function phaseRecipe(g: Game, seed: number, rope: boolean): Recipe {
  const { contract } = g.s.moon;
  const ropeEnd = JOBS.rope.shelves![1];
  if (!contract) return { ...NO_TRAITS, seed, end: ropeEnd };
  const def = PHASES[contract.id]!;
  const laws = (def.laws ?? []).flatMap((id) => (id === 'choice' ? contract.law ?? [] : [id as LawId]));
  return {
    ...NO_TRAITS, seed, majors: [...(def.majors ?? []), ...contract.cards], laws, customs: [...(def.customs ?? [])], phase: contract.id,
    end: rope ? ropeEnd : def.loops ?? def.shelves,
  };
}

// ---------------------------------------------------------------- where, how long, how heavy
/** Everything about a house that is neither its recipe nor your kit. */
interface Frame {
  kind: HouseKind;
  address: number;
  /** push before EXTRA */
  push: number;
  pace: number;
  van: number;
  floors: number;
  start: number;
  posts: number;
  /** false: Topples give x3 and no bonus (house 1 again) */
  ease: boolean;
  worlds?: string[]; // rows of the table besides laws, customs and bylaw
  easeMajors?: string[];
  sources?: SourceUse[];
  /** the rule is part of a call or Dare: do not add the major once more */
  silent?: TraitId[];
  habits?: HabitId[] | false; // false = none and no drafts
  startZoom?: number | 'full';
  reversed?: boolean;
  /** House of the week, Seed box: the same house for everybody */
  bare?: boolean;
  base?: HouseSpec['base'];
}

/** The number the next lot gets when it is started: the lowest free one, so leaving a lot makes no gap. */
export function nextNo(run: Run): number {
  let no = 1;
  while (run.slots.some((x) => x.no === no)) no++;
  return no;
}

/** Hardness of the lot that is started as number `no` (E-6). */
export function hardnessOf(g: Game, no: number, last: boolean): number {
  const { run } = g.s;
  const def = rowNow(g);
  const ticket = run.customs.length > 1 ? BALANCE.ticket.hard : 1;
  if (last && def.lastHard !== undefined) return def.lastHard * ticket;
  const n = run.total ?? def.lots;
  const [from, to] = def.hard;
  return from * (to / from) ** (n > 1 ? Math.min(1, (no - 1) / (n - 1)) : 1) * ticket;
}

/** Expected EXTRA of the present run; in New Moon also what the tools in use are worth. */
export function allowNow(g: Game): number {
  const { s } = g;
  const away = s.moon.toolsAway.length + (s.moon.contract ? 1 : 0);
  const tools = s.run.kind === 'moon' || s.run.kind === 'finale' ? BALANCE.toolWeight ** Math.max(0, 8 - away) : 1;
  return rowNow(g).allow * tools;
}

const startShelves = (g: Game, end: number): number => Math.max(2, Math.min(end, metaStats(g).startShelves));
function postsOf(g: Game, hh: HouseholdId, recipe: Recipe): number {
  return (isSide(hh) ? BALANCE.sidePosts : metaStats(g).posts) + (recipe.bylaw ? BYLAWS[recipe.bylaw]!.posts ?? 0 : 0);
}
const sideways = (hh: HouseholdId): number => (isSide(hh) ? BALANCE.sidePace : 1);

const floorsAndPace = (hh: HouseholdId, def: RunDef) => ({ floors: def.floors, pace: def.pace * sideways(hh), van: def.van });

/** A lot of the running street; `no` = its number in the order of starting. */
function lotFrame(g: Game, hh: HouseholdId, kind: HouseKind, no: number, recipe: Recipe, hard: number): Frame {
  return {
    kind, address: g.s.run.firstAddress + no - 1, push: hard / allowNow(g), ...floorsAndPace(hh, rowNow(g)),
    start: startShelves(g, recipe.end), posts: postsOf(g, hh, recipe), ease: true,
  };
}

function replayFrame(g: Game, hh: HouseholdId, mode: 'rematch' | 'stroll' | 'oldAddress', lot: LotResult): Frame {
  const { s } = g;
  const def = HOUSE_MODES[mode];
  const own = runRow(lot.run.kind, lot.run.index);
  const first = lot.kind === 'first';
  const surplus = Math.min(30, s.weights[s.bestAddress]! - s.weights[lot.address]! + rowNow(g).lotDecades);
  return {
    kind: mode, address: lot.address, pace: def.pace * sideways(hh), van: def.van, floors: 1,
    push: def.hard === 'present' ? 10 ** surplus / own.allow : (first ? 1 : def.hard) / allowNow(g),
    start: startShelves(g, lot.recipe.end), posts: postsOf(g, hh, lot.recipe), ease: !first,
  };
}

/** What a household would build with this order, or null if there is no such thing. Does not ask whether it may. */
export function specOf(g: Game, hh: HouseholdId, order: HouseOrder): HouseSpec | null {
  const { s } = g;
  const { run } = s;
  const seed = (what: string, n: number | string) => hash(s.seed, what, run.no, n);

  switch (order.kind) {
    case 'lot': {
      const slot = run.slots[order.offer.lot];
      const recipe = offerRecipe(g, order.offer);
      const no = slot?.no || nextNo(run);
      return buildSpec(g, hh, recipe, lotFrame(g, hh, order.offer.kind, no, recipe, hardnessOf(g, no, order.offer.kind !== 'lot')));
    }
    case 'designed': {
      const majors = order.cards.filter((id): id is TraitId => id in TRAITS);
      const laws = order.cards.filter((id): id is LawId => id in LAWS);
      if (order.use === 'commission') return jobSpec(g, hh, order.job ?? 0, majors);
      const lot = order.job ?? run.slots.findIndex((x) => x.state === 'open'); // once begun, the place is in the order
      const no = run.slots[lot]?.no || nextNo(run);
      const recipe = designedRecipe(g, order.use, majors, laws, seed(order.use, lot));
      return buildSpec(g, hh, recipe, lotFrame(g, hh, order.use, no, recipe, order.use === 'exam' ? JOBS.exam.hard : hardnessOf(g, no, true)));
    }
    case 'commission':
      return jobSpec(g, hh, order.job, null);
    case 'tower': {
      const def = JOBS.tower;
      return buildSpec(g, hh, { ...NO_TRAITS, seed: seed('tower', s.town.towers), end: def.shelves![1] }, {
        kind: 'tower', address: s.bestAddress, push: def.hard / allowNow(g), pace: metaStats(g).towerPace, van: rowNow(g).van, floors: def.floors,
        start: def.shelves![0], posts: def.posts!, ease: true,
      });
    }
    case 'dare':
      return DARES[order.id] ? dareSpec(g, hh, order.id, DARES[order.id]!) : null;
    case 'call':
      return CALLS[order.id] ? callSpec(g, hh, order.id) : null;
    case 'phase': {
      const { contract, phases } = s.moon;
      if (!contract) return null;
      const def = PHASES[contract.id]!;
      const row = rowNow(g);
      const recipe = phaseRecipe(g, hash(seed('phase', contract.id), hh), false);
      return buildSpec(g, hh, recipe, {
        ...lotFrame(g, hh, 'phase', phases.length + 1, recipe, row.hard[0]), start: BALANCE.phaseStart, posts: Math.min(row.posts, def.posts ?? row.posts),
        worlds: [contract.id], sources: [{ id: contract.id, power: 1, kit: false }],
      });
    }
    case 'finale': {
      const row = rowNow(g);
      return buildSpec(g, hh, { ...NO_TRAITS, seed: seed('finale', 0), end: row.shelves[1] }, {
        kind: 'finale', address: s.bestAddress, push: row.hard[0] / allowNow(g), ...floorsAndPace(hh, row), start: row.shelves[0], posts: row.posts, ease: true,
      });
    }
    case 'again': {
      const lot = s.history.find((x) => x.id === order.lot);
      if (!lot) return null;
      const spec = buildSpec(g, hh, lot.recipe, replayFrame(g, hh, order.mode, lot));
      if (lot.kind !== 'first') return spec;
      const old = firstHouse(s.seed); // house 1 again: its own posts, everything else as you are now
      return { ...spec, loops: old.loops, drafts: { ...spec.drafts, atStart: 0 }, base: { ...spec.base, leanAfter: FIRST_HOUSE_LEAN } };
    }
    case 'free': {
      const def = JOBS.free;
      const free = hash('free', order.seed, order.address);
      const major = rng(free, 'major').sample(Object.keys(TRAITS) as TraitId[], 1);
      return buildSpec(g, hh, { ...NO_TRAITS, seed: free, majors: major, end: def.shelves![1] }, {
        kind: 'free', address: order.address, push: def.hard, pace: def.pace!, van: def.van!, floors: def.floors, start: def.shelves![0], posts: def.posts!,
        ease: true, bare: true,
      });
    }
  }
}

function jobSpec(g: Game, hh: HouseholdId, job: number, cards: TraitId[] | null): HouseSpec {
  const { run, bestAddress, seed: save } = g.s;
  const seed = hash(save, 'job', run.no, g.s.moon.phases.length, job);
  const rope = run.kind === 'moon' || run.kind === 'finale';
  const recipe = rope ? phaseRecipe(g, seed, true) : designedRecipe(g, 'commission', cards ?? jobMajors(g, job), [], seed);
  if (!cards && !rope && recipe.majors.length > 1) recipe.turns = majorsFor(run, 'lot').turns;
  const def = rope ? JOBS.rope : JOBS.commission;
  const { contract } = g.s.moon;
  return buildSpec(g, hh, recipe, {
    kind: 'commission', address: bestAddress, push: def.hard / allowNow(g), ...floorsAndPace(hh, rowNow(g)), floors: def.floors,
    start: Math.min(def.shelves![0], recipe.end), posts: def.posts ?? postsOf(g, hh, recipe), ease: true,
    ...(rope && contract ? { worlds: [contract.id], sources: [{ id: contract.id, power: 1, kit: false }] } : {}),
  });
}

/** The major a Commission asks for, and a second one where every house has two. */
export function jobMajors(g: Game, job: number): TraitId[] {
  const { run, seed } = g.s;
  if (run.kind === 'eclipse') return lampCards(g, job);
  const major = run.jobs[job]?.major;
  if (!major) return [];
  const want = majorsFor(run, 'lot');
  const pool = seenMajors(g).filter((id) => id !== major);
  const r = rng(seed, 'jobmate', run.no, job);
  const mates = want.turns ? r.sample(pool.filter((id) => fits([id, ...rulesOf(run)])), 1) : drawMajors(pool, want.majors - 1, [major, ...rulesOf(run)], r);
  return [major, ...mates];
}

/** Lamps are houses with two cards; without a choice of yours these two. */
export function lampCards(g: Game, job: number): TraitId[] {
  const { s } = g;
  const mastered = seenMajors(g).filter((id) => s.majors[id]?.mastered);
  const rules = rulesOf(s.run);
  const cards = drawMajors(mastered, 2, rules, rng(s.seed, 'lamp', s.run.no, job));
  return cards.length === 2 ? cards : drawMajors(seenMajors(g), 2, rules, rng(s.seed, 'lamp', s.run.no, job));
}

function dareSpec(g: Game, hh: HouseholdId, id: string, def: DareDef): HouseSpec {
  const { s } = g;
  const r = rng(s.seed, 'dare', id, Math.floor(s.t)); // another try, other traits
  const pool = seenMajors(g);
  const laws = def.randomLaw ? r.sample((Object.keys(LAWS) as LawId[]).filter((x) => pool.some((m) => fits([m, x]))), 1) : [];
  const majors = drawMajors(pool, def.majors ?? 0, laws, r);
  const { start, end, posts = 4, floors = 1 } = def.setup;
  const job = JOBS.dare;
  return buildSpec(g, hh, { ...NO_TRAITS, seed: hash(s.seed, 'dare', id, Math.floor(s.t)), majors, laws, end }, {
    kind: 'dare', address: s.bestAddress, push: job.hard / allowNow(g), pace: job.pace!, van: job.van!, floors, start, posts, ease: true,
    worlds: [id], sources: [{ id, power: 1, kit: false }], ...(def.noHabits ? { habits: false as const } : {}),
  });
}

function callSpec(g: Game, hh: HouseholdId, id: keyof typeof CALLS): HouseSpec {
  const { s } = g;
  const def = CALLS[id]!;
  const job = JOBS.call;
  const seed = hash(s.seed, 'call', id, s.calls.answered);
  const r = rng(seed, 'call');
  const majors = def.major === 'random' ? drawMajors(seenMajors(g), 1, [], r) : def.major ? [def.major] : [];
  const habits = r.sample((Object.keys(HABITS) as HabitId[]).filter((x) => x in s.seen && (HABITS[x]!.minPosts ?? 0) <= (def.posts ?? job.posts!)), def.habits ?? 0);
  const shown = def.ease && !majors.length ? [def.ease] : [];
  const spec = buildSpec(g, hh, { ...NO_TRAITS, seed, majors: [...majors, ...shown], end: def.shelves }, {
    kind: 'call', address: s.bestAddress, push: job.hard / allowNow(g), pace: job.pace!, van: job.van!, floors: 1, start: def.shelves, posts: def.posts ?? job.posts!,
    ease: true, silent: shown, worlds: [id], sources: [{ id, power: 1, kit: false }], habits, startZoom: def.startZoom ?? 'full', reversed: !!def.reversed,
  });
  if (!def.rules?.fixedPlan) return spec;
  // Copy the Neighbour: the neighbour knows what he is doing
  const open = House.start({ ...spec, sources: spec.sources.filter((x) => x.id !== id) });
  const plans = candidatePlans(open).slice(0, 6);
  return { ...spec, fixedPlan: plans[r.int(plans.length)] ?? [] };
}

/** Weight of an address, also of the next one, which nobody has reached yet (a house on a card). Follows flow.reachAddress. */
const weightAt = (g: Game, address: number): number => {
  const { weights } = g.s;
  return weights[address] ?? weights.at(-1)! + (address - weights.length + 1) * rowNow(g).lotDecades;
};

/** Recipe + frame + your kit = the house. */
function buildSpec(g: Game, hh: HouseholdId, recipe: Recipe, f: Frame): HouseSpec {
  const { s } = g;
  const side = isSide(hh);
  const meta = metaStats(g, hh);
  const bylaw: BylawDef = recipe.bylaw ? BYLAWS[recipe.bylaw]! : { from: 'V:1' };
  const capitals = recipe.capitals.map((id) => [id, CAPITALS[id]!] as const);
  const phase = recipe.phase ? PHASES[recipe.phase]! : null;

  // the loops: some rules keep the number of shelves and ask for more items instead
  const flat = [
    ...capitals.map(([, c]) => c.shelves),
    ...(capitals.length ? [] : recipe.customs.flatMap((id) => CUSTOMS[id]!.shelves ?? [])),
    ...(phase && f.kind === 'phase' ? [phase.shelves] : []),
  ];
  const ruling = (loop: number) => (recipe.turns ? [recipe.majors[loop % recipe.majors.length]!] : recipe.majors);
  const worlds = [
    ...(f.worlds ?? []).filter((w) => EASE[w]),
    ...capitals.map(([id], i) => (EASE[id] ? id : recipe.customs[i]!)),
    ...(capitals.length ? [] : recipe.customs),
    ...recipe.laws,
    ...(recipe.bylaw ? [recipe.bylaw] : []),
  ];
  const noHabits = f.habits === false || (Array.isArray(f.habits) && f.kind === 'call') || capitals.some(([, c]) => c.noHabits);
  // Shared Cupboard: the Habits of this household in this district; an old house has only its own door draft
  const shared = !!bylaw.drafts?.keepForRun;
  const cupboard = shared && f.address >= s.run.firstAddress && s.run.bylaw === recipe.bylaw ? s.households[hh]!.cupboard : null;
  const floorLoops = recipe.end - f.start + 1;
  const habitsAt = (floor: number, k: number): number => {
    if (noHabits) return 0;
    if (shared) return (cupboard?.houses ?? 0) + 1;
    if (bylaw.drafts?.keepAtMost) return bylaw.drafts.keepAtMost;
    return floor ? recipe.end - 1 + (k - f.start) + (floor - 1) * floorLoops : k - 2;
  };
  const loops = buildLoops({
    start: f.start, end: recipe.end, floors: f.floors, posts: f.posts, habits: habitsAt,
    cap: (i) => Math.min(...flat, ...ruling(i).map((id) => TRAITS[id]!.maxShelves ?? Infinity), Infinity),
    ease: f.ease ? (i, k) => easeOf(worlds, ruling(i), f.posts, k) : null,
    stairs: recipe.laws.some((id) => LAWS[id]!.rules?.landing) ? STAIRS_LANDING : 0,
  });

  // who acts in it
  const plain = (id: string, power = 1): SourceUse => ({ id, power, kit: false });
  const sources: SourceUse[] = [
    ...recipe.majors.filter((id) => !f.silent?.includes(id)).map((id, i) => (recipe.turns ? { ...plain(id), turn: { of: recipe.majors.length, is: i } } : plain(id))),
    ...recipe.minors.map((id) => plain(id, MINORS[id]!.pips > 0 && !f.bare ? meta.harmfulMinors : 1)),
    ...(recipe.bylaw ? [plain(recipe.bylaw)] : []),
    ...(capitals.length ? capitals.map(([id]) => plain(id)) : recipe.customs.map((id) => plain(id))),
    ...recipe.laws.map((id) => plain(id)),
    ...(f.sources ?? []),
    ...(f.bare ? [] : kitSources(g, hh, recipe.laws)),
  ].filter((x) => actsInside(x.id));

  const first = Object.keys(CATS).slice(0, 6) as CatId[];
  const sheets = f.bare ? { cats: catSheets(first), tempers: catSheets(first) } : sheetsFor(g, teamOf(g, hh), f.kind, side);
  const d = bylaw.drafts;
  return {
    kind: f.kind, seed: recipe.seed, address: f.address, decades: f.bare ? 0 : weightAt(g, f.address), pace: f.pace, push: f.push,
    extra: f.bare ? 1 : extraOf(g, hh), loops,
    majors: [...recipe.majors], minors: [...recipe.minors], laws: [...recipe.laws], customs: [...recipe.customs], bylaw: recipe.bylaw,
    reversed: !!f.reversed || recipe.laws.some((id) => LAWS[id]!.reversed), sources,
    base: { vanSec: f.van, ...(isOpen(g, 'sy_packing') || f.bare ? {} : { pack: 0 }), ...f.base },
    ...sheets, gates: {},
    drafts: {
      pool: (Object.keys(HABITS) as HabitId[]).filter((id) => f.bare || id in s.seen),
      atStart: noHabits ? 0 : (d?.atStart ?? f.start - 2) + (f.bare ? 0 : meta.extraDrafts),
      perTopple: noHabits ? 0 : d?.perTopple ?? 1,
      cards: d?.cards ?? (f.bare ? 3 : meta.draftCards),
      firstCards: f.bare ? 0 : meta.firstDraftCards,
      picks: d?.picks ?? 1,
      keepAtMost: d?.keepAtMost ?? BALANCE.houseHabits,
      rerolls: f.bare || noHabits ? 0 : meta.habitRerolls,
    },
    habits: f.habits || [...(cupboard?.habits ?? [])],
    startZoom: f.startZoom ?? 0,
  };
}
/** Decades every loop upstairs gets under Always Landing, which carries everything up the stairs (E-5.1, C-12). */
const STAIRS_LANDING = -1;

/** The nominal player, buying once a second: within 5% of buying at once, and up to ten times faster to compute late in the game. */
export const WHOLE_HOUSE: Policy = { ...LOOKAHEAD, stockEvery: 1 };

/** The estimate on a card: a real run with the saved plan of the front household. */
export function estimateOffer(g: Game, offer: Offer): number {
  const spec = specOf(g, 0, { kind: 'lot', offer });
  return spec ? estimateSpec(g, 0, spec) : 0;
}
export function estimateSpec(g: Game, hh: HouseholdId, spec: HouseSpec): number {
  const house = House.start(spec);
  const saved = g.s.households[hh]!.plan;
  const plan = saved.length ? saved : candidatePlans(house)[0] ?? [];
  return estimateHouse(house, plan, WHOLE_HOUSE, 400_000).sec;
}
