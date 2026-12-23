// The kit: Keys tree, souvenirs, Instincts, landmarks, stamps, stars, Boons, and what they add up to outside a house.
// GDD 8.2, 8.3, 9, 10.1, 11, 13, 14 (tools); ECONOMY E-6, E-7.
import {
  BALANCE, BRANCH_PAIRS, CUSTOMS, INSTINCTS, KEYS, LANDMARKS, LAWS, SOURCES, SOUVENIRS, STARS, TOOLS, TRAITS,
} from '../../content/index.ts';
import type { Branch } from '../../content/schema.ts';
import type { Game } from '../game.ts';
import type { Cond, Counter, GameState, HouseholdId, Kit, RunKind } from '../meta-types.ts';
import { rng } from '../rng.ts';
import { buildSheet, type ModUse } from '../sheet.ts';
import type {
  CatId, InstinctId, KeyId, LandmarkId, LawId, MetaStats, Reason, SourceUse, SouvenirId, StampId, StarId, TraitId,
} from '../types.ts';
import { BASE_META, byCounter, isOpen, isSide, rowNow, sum } from './base.ts';
import { show } from './unlocks.ts';
import { tally } from './tally.ts';

// ---------------------------------------------------------------- tools (New Moon)
/** Is this source put away? Permanent Keys stay for good. */
export function isAway(s: GameState, id: string): boolean {
  const { toolsAway, contract } = s.moon;
  if (!toolsAway.length && !contract) return false;
  if (KEYS[id as KeyId]?.permanent) return false;
  const away = contract ? [...toolsAway, contract.tool] : toolsAway;
  return s.run.kind !== 'endless' && away.some((tool) => TOOLS[tool]!.some((part) => id.startsWith(part)));
}

// ---------------------------------------------------------------- Keys tree
const BRANCH_NODES = (Object.keys(KEYS) as KeyId[]).reduce((map, id) => {
  const { branch } = KEYS[id]!;
  map.set(branch, [...(map.get(branch) ?? []), id]);
  return map;
}, new Map<Branch, KeyId[]>());
const costOf = (ids: readonly KeyId[]): number => sum(ids.map((id) => KEYS[id]!.cost));
const branchCost = (b: Branch) => costOf(BRANCH_NODES.get(b) ?? []);
/** Everything one tree can hold: the trunk and the dearer branch of each pair. */
export const FULL_TREE = branchCost('trunk') + sum(BRANCH_PAIRS.map(([a, b]) => Math.max(branchCost(a), branchCost(b))));

/** Key ring at the start of a run after so many finished ones (E-7). */
export function ringOf(runsDone: number): number {
  const { keys } = BALANCE;
  return Math.min(keys.ringMax, keys.ringBase + keys.ringPerRun * runsDone);
}
/** Permanent nodes were paid out of the ring when they were bought and cost nothing from then on. */
const priceNow = (s: GameState, ids: readonly KeyId[]): number => costOf(ids.filter((id) => !s.permanentKeys.includes(id)));
export const keysLeft = (s: GameState): number => s.run.keys - priceNow(s, s.run.tree);
/** Keys above the whole tree: +1% push each. */
export const spareKeys = (s: GameState): number =>
  Math.min(BALANCE.extra.keyMax, Math.max(0, s.run.keys - (FULL_TREE - costOf(s.permanentKeys))));

/** Does the tree allow this node next? Not the price. */
function whyNode(tree: readonly KeyId[], id: KeyId): Reason | null {
  const def = KEYS[id];
  if (!def) return 'badTarget';
  if (tree.includes(id)) return 'taken';
  if (def.branch === 'trunk') return null;
  const own = (b: Branch) => BRANCH_NODES.get(b)!.filter((x) => tree.includes(x)).length;
  const place = BRANCH_NODES.get(def.branch)!.indexOf(id);
  if (own(def.branch) !== place) return 'order';
  const pair = BRANCH_PAIRS.find((p) => p.includes(def.branch))!;
  const other = pair[0] === def.branch ? pair[1] : pair[0];
  const both = Math.max(0, ...tree.map((x) => KEYS[x]!.meta?.max?.masterKey ?? 0)); // so many first nodes of the closed one
  return Math.min(place + 1, own(other)) > both ? 'exclusive' : null;
}

export function whyKey(g: Game, id: KeyId): Reason | null {
  if (!isOpen(g, 'sy_houses')) return 'locked';
  if (g.s.run.packed) return 'locked'; // the bags are closed
  const why = whyNode(g.s.run.tree, id);
  return why ?? (KEYS[id]!.cost > keysLeft(g.s) ? 'cost' : null);
}

/** Buys as much of a list as is legal and affordable: trunk first, then the branches from the top. */
export function growTree(wish: readonly KeyId[], kept: readonly KeyId[], keys: number): KeyId[] {
  const tree = [...kept];
  let left = keys;
  const list = (Object.keys(KEYS) as KeyId[]).filter((id) => wish.includes(id) && !tree.includes(id));
  for (const id of list.sort((a, b) => Number(KEYS[a]!.branch !== 'trunk') - Number(KEYS[b]!.branch !== 'trunk'))) {
    if (KEYS[id]!.cost > left || whyNode(tree, id)) continue;
    tree.push(id);
    left -= KEYS[id]!.cost;
  }
  return tree;
}

export function buyKey(g: Game, id: KeyId): void {
  g.s.run.tree.push(id);
  payPermanent(g);
  keyTallies(g);
}

/** Permanent nodes in the tree are paid once and for all. */
function payPermanent(g: Game): void {
  const { run, permanentKeys } = g.s;
  for (const id of run.tree) {
    if (!KEYS[id]!.permanent || permanentKeys.includes(id)) continue;
    run.keys -= KEYS[id]!.cost;
    permanentKeys.push(id);
  }
}

export function keyTallies(g: Game): void {
  const { tree } = g.s.run;
  tally(g, 'keysSpent', costOf(tree));
  tally(g, 'fullBranches', BRANCH_PAIRS.flat().filter((b) => BRANCH_NODES.get(b)!.every((id) => tree.includes(id))).length);
}

/** The new tree takes the place of the old one. Nodes that are permanent stay whatever the wish says. */
export function setTree(g: Game, wish: readonly KeyId[]): void {
  const { run, permanentKeys } = g.s;
  run.tree = growTree(wish, permanentKeys, run.keys);
  payPermanent(g);
  keyTallies(g);
  trimWorn(g);
}

// ---------------------------------------------------------------- souvenirs
export const masteredCount = (s: GameState): number => Object.values(s.majors).filter((m) => m.mastered).length;

export const weightOf = (s: GameState, id: SouvenirId): number =>
  Math.max(1, SOUVENIRS[id]!.weight - (s.souvenirs.lighter.includes(id) ? 1 : 0));
export const weightWorn = (s: GameState, worn = s.souvenirs.worn): number => sum(worn.map((id) => weightOf(s, id)));

/** What this tree lets you carry. `soon`: the counters of a run that is about to start. */
export function capacity(g: Game, tree: readonly KeyId[] = g.s.run.tree, soon: Partial<Record<Counter, number>> = {}): number {
  const { s } = g;
  let cap = byCounter(g, BALANCE.souvenirCap, soon);
  for (const id of tree) if (!isAway(s, id)) cap += KEYS[id]!.meta?.add?.souvenirCap ?? 0;
  for (const id of s.moon.stars) {
    if (isAway(s, id)) continue;
    const { meta, masteredAbove } = STARS[id]!;
    cap += (meta?.add?.souvenirCap ?? 0) + (meta?.add?.souvenirCapPerMastery ?? 0) * Math.max(0, masteredCount(s) - (masteredAbove ?? 0));
  }
  return cap;
}

/** Takes off what is too heavy, newest first. */
export function trimWorn(g: Game): void {
  const { s } = g;
  const cap = capacity(g);
  while (s.souvenirs.worn.length && weightWorn(s) > cap) s.souvenirs.worn.pop();
}

/** Majors mastered before souvenirs exist pay theirs when the system opens (GDD 29.14). */
export function giveSouvenirs(g: Game): void {
  const { s } = g;
  if (!isOpen(g, 'sy_souvenirs')) return;
  for (const id in s.majors) {
    const { souvenir } = TRAITS[id as TraitId]!;
    if (!s.majors[id as TraitId]!.mastered || s.souvenirs.owned.includes(souvenir)) continue;
    s.souvenirs.owned.push(souvenir);
    show(g, souvenir);
    if (!s.run.packed && weightWorn(s) + weightOf(s, souvenir) <= capacity(g)) s.souvenirs.worn.push(souvenir);
  }
}

/** Full postcard pages: each makes one Souvenir lighter. */
export function fullPages(s: GameState): number {
  const per = BALANCE.postcardsPerPage;
  let pages = 0;
  for (let row = 0; row < Object.keys(CUSTOMS).length; row++) {
    if (Array.from({ length: per }, (_, i) => postcardId(row, i)).every((id) => s.album.includes(id))) pages++;
  }
  return pages;
}
/** GDD 25: three lines per country first, then one more for each. */
export const postcardId = (row: number, i: number): string => `pc_${i < 3 ? row * 3 + i + 1 : 25 + row}`;

export function whyLighten(g: Game, id: SouvenirId): Reason | null {
  const { souvenirs } = g.s;
  if (!isOpen(g, 'sy_luggage')) return 'locked';
  if (!souvenirs.owned.includes(id)) return 'badTarget';
  if (souvenirs.lighter.includes(id) || SOUVENIRS[id]!.weight <= 1) return 'taken';
  return souvenirs.lighter.length >= Math.min(fullPages(g.s), Object.values(SOUVENIRS).filter((x) => x.weight > 1).length) ? 'cost' : null;
}

// ---------------------------------------------------------------- Instincts
/** Counters as they will be when a run of this kind has begun. */
export const soonFor = (kind: RunKind): Partial<Record<Counter, number>> =>
  kind === 'district' ? { V: 1 } : kind === 'country' ? { V: 1, G: 1 } : {};

export function instinctSlots(g: Game, kind: RunKind = g.s.run.kind): number {
  const { s } = g;
  let slots = byCounter(g, BALANCE.instinctSlots, soonFor(kind));
  for (const id of s.moon.stars) if (!isAway(s, id)) slots += STARS[id]!.meta?.add?.instinctSlots ?? 0;
  return slots;
}

/** The cards for run number `no`: never one of the run before. One slot: 3 cards, each further slot one more. */
export function instinctCards(g: Game, no: number, before: readonly InstinctId[], slots: number): InstinctId[] {
  const pool = (Object.keys(INSTINCTS) as InstinctId[]).filter((id) => !before.includes(id));
  return rng(g.s.seed, 'instinct', no).sample(pool, 2 + slots);
}

const fightWith = (a: InstinctId, b: InstinctId) => !!(INSTINCTS[a]!.excludes?.includes(b) || INSTINCTS[b]!.excludes?.includes(a));

export function whyInstincts(wish: readonly InstinctId[], cards: readonly InstinctId[], slots: number): Reason | null {
  if (wish.length > slots) return 'limit';
  if (new Set(wish).size < wish.length) return 'taken';
  if (wish.some((id) => !cards.includes(id))) return 'cardGone';
  return wish.some((a, i) => wish.slice(i + 1).some((b) => fightWith(a, b))) ? 'exclusive' : null;
}
/** The legal part of a wish; free slots take the first cards. */
export function fitInstincts(wish: readonly InstinctId[], cards: readonly InstinctId[], slots: number): InstinctId[] {
  const out: InstinctId[] = [];
  for (const id of [...wish, ...cards]) {
    if (out.length < slots && cards.includes(id) && !out.includes(id) && !out.some((b) => fightWith(id, b))) out.push(id);
  }
  return out;
}

// ---------------------------------------------------------------- landmarks
const ACROSS = 4;
export const PLOTS = 12;
export function plotNeighbours(plot: number): number[] {
  const x = plot % ACROSS;
  return [x > 0 ? plot - 1 : -1, x < ACROSS - 1 ? plot + 1 : -1, plot - ACROSS, plot + ACROSS].filter((p) => p >= 0 && p < PLOTS);
}
/** On the map: is its favourite next door? */
export function touches(s: GameState, plot: number): boolean {
  const id = s.town.plots[plot]?.landmark;
  return !!id && plotNeighbours(plot).some((p) => s.town.plots[p]?.landmark === LANDMARKS[id]!.favourite);
}
export function landmarkPower(s: GameState, plot: number): number {
  const p = s.town.plots[plot]!;
  return p.landmark && p.lit ? p.level * (p.shines || touches(s, plot) ? 2 : 1) : 0;
}

// ---------------------------------------------------------------- all sources of the kit
const EFFECTIVE: ReadonlySet<string> = new Set(Object.keys(SOURCES).filter((id) => SOURCES[id]!.mods || SOURCES[id]!.rules || SOURCES[id]!.meta));
const TEACHERS: ReadonlySet<string> = new Set([...EFFECTIVE].filter((id) => {
  const { add, mul, max, min } = SOURCES[id]!.meta ?? {};
  return [add, mul, max, min].some((part) => part?.sillSpeed !== undefined);
}));

/** What a household brings into a house, of the sources in `among`. Landmarks stay at home when the front household travels (GDD 11.2). */
export function kitSources(g: Game, hh: HouseholdId, laws: readonly LawId[] = [], among = EFFECTIVE): SourceUse[] {
  const { s } = g;
  const out: SourceUse[] = [];
  const add = (id: string, power = 1) => { if (power > 0 && among.has(id) && !isAway(s, id)) out.push({ id, power, kit: true }); };
  for (const id of s.run.tree) add(id);
  for (const id of s.souvenirs.worn) add(id);
  for (const id of s.run.instincts) add(id);
  if (isSide(hh) || s.run.kind !== 'country') s.town.plots.forEach((p, i) => { if (p.landmark && among.has(p.landmark)) add(p.landmark, landmarkPower(s, i)); });
  for (const id in s.stamps) if (s.stamps[id as StampId]!.lit) add(id);
  for (const id of s.moon.stars) add(id);
  // a Boon is the friendly half of its law: it says nothing new while the law itself rules
  for (const id of s.boons) if (!laws.some((law) => LAWS[law]!.boon === id)) add(id);
  return out;
}
/** `metaStats(g).sillSpeed` to the last bit, without the rest: the window asks at every single event. */
export const sillSpeed = (g: Game): number =>
  buildSheet(BASE_META, kitSources(g, 0, [], TEACHERS).map(({ id, power }) => ({ id, mods: SOURCES[id]!.meta!, power }))).sillSpeed;
/** Only these reach the house engine. */
export const actsInside = (id: string): boolean => !!(SOURCES[id]?.mods || SOURCES[id]?.rules);

/** The numbers of the outer game for one household (0 = the player). */
export function metaStats(g: Game, hh: HouseholdId = 0): MetaStats {
  const { s } = g;
  const uses: ModUse<MetaStats>[] = [];
  for (const { id, power } of kitSources(g, hh)) {
    const mods = SOURCES[id]!.meta;
    if (mods) uses.push({ id, mods, power });
  }
  const { base, packedBags } = BALANCE.runsAhead;
  const sheet = buildSheet({
    ...BASE_META,
    posts: rowNow(g).posts,
    queue: byCounter(g, BALANCE.queue),
    runsAhead: s.autos.includes('au_kits') ? packedBags : base,
    offlineCredit: BALANCE.offline.credit,
  }, uses);
  sheet.souvenirCap = capacity(g);
  sheet.instinctSlots = instinctSlots(g);
  sheet.offlineCredit = Math.min(BALANCE.offline.creditMax, sheet.offlineCredit);
  return sheet;
}

// ---------------------------------------------------------------- EXTRA (E-6)
export const sheetStars = (s: GameState): number => sum(Object.values(s.majors).flatMap((m) => Object.values(m.stars)));
export const nightCells = (s: GameState): number => sum(Object.values(s.majors).map((m) => m.underLaw.length));

/** Different majors on finished lots of this street. */
export function variety(s: GameState): number {
  const ids = new Set(s.run.slots.map((x) => x.result));
  return new Set(s.history.filter((l) => ids.has(l.id)).flatMap((l) => l.recipe.majors)).size;
}

/** Every part of EXTRA with its factor. `shown` = part of the Reputation bar (GDD 8.6). */
export function extraParts(g: Game, hh: HouseholdId = 0): { id: string; value: number; shown: boolean }[] {
  const { s } = g;
  const { extra } = BALANCE;
  const meta = metaStats(g, hh);
  const part = (id: string, value: number, shown = true) => ({ id, value, shown });
  return [
    part('achievements', 1 + extra.achievement * s.achievements.length),
    part('stars', 1 + extra.star * Math.min(extra.starMax, sheetStars(s))),
    part('album', 1 + meta.albumEach * s.album.length),
    part('night', 1 + extra.night * nightCells(s)),
    part('towers', 1 + extra.tower * Math.min(extra.towerMax, s.town.towers)),
    part('keys', 1 + extra.key * spareKeys(s)),
    part('dust', 1 + extra.dust * s.moon.dust),
    part('variety', 1 + extra.variety * variety(s), false),
    part('landmarks', meta.push, false),
    ...(isSide(hh) ? [part('side', meta.sidePush, false)] : []),
  ];
}
export const extraOf = (g: Game, hh: HouseholdId): number => extraParts(g, hh).reduce((x, p) => x * p.value, 1);
export const reputation = (g: Game): number => extraParts(g).reduce((x, p) => (p.shown ? x * p.value : x), 1);

// ---------------------------------------------------------------- whole kits (Packed Bags, luggage)
export function kitNow(g: Game): Kit {
  const { run, souvenirs, households } = g.s;
  return {
    tree: [...run.tree], souvenirs: [...souvenirs.worn], instincts: [...run.instincts],
    cats: run.packed ? [...run.packed.cats] : households[0]!.plan.map((p) => p.cat).slice(0, BALANCE.luggageCats), plan: [...households[0]!.plan],
  };
}

export interface KitFrame {
  keys: number;
  cards: readonly InstinctId[];
  slots: number;
  soon: Partial<Record<Counter, number>>;
  travel: boolean; // cats and Instincts belong to it
}

export function whyKit(g: Game, kit: Kit, f: KitFrame): Reason | null {
  const { s } = g;
  if (kit.tree.some((id) => !KEYS[id])) return 'badTarget';
  const kept = s.permanentKeys;
  const wish = kit.tree.filter((id) => !kept.includes(id));
  if (new Set(wish).size < wish.length) return 'taken';
  if (costOf(wish) > f.keys) return 'cost';
  if (growTree(wish, kept, f.keys).length < kept.length + wish.length) return 'exclusive';
  const why = whyWear(g, kit.souvenirs, capacity(g, [...kept, ...wish], f.soon));
  if (why || !f.travel) return why;
  if (kit.cats.length > BALANCE.luggageCats) return 'limit';
  if (new Set(kit.cats).size < kit.cats.length || kit.cats.some((id) => !s.cats[id])) return 'badTarget';
  return whyInstincts(kit.instincts, f.cards, f.slots);
}

export function whyWear(g: Game, wish: readonly SouvenirId[], cap = capacity(g)): Reason | null {
  if (!wish.length) return null;
  if (!isOpen(g, 'sy_souvenirs')) return 'locked';
  if (new Set(wish).size < wish.length || wish.some((id) => !g.s.souvenirs.owned.includes(id))) return 'badTarget';
  return weightWorn(g.s, [...wish]) > cap ? 'full' : null;
}

/** The legal part of a kit, for kits that are applied by themselves. Free places for cats are filled up. */
export function fitKit(g: Game, kit: Kit, f: KitFrame): Kit {
  const { s } = g;
  const tree = growTree(kit.tree, s.permanentKeys, f.keys);
  const cap = capacity(g, tree, f.soon);
  const souvenirs: SouvenirId[] = [];
  for (const id of new Set(kit.souvenirs)) {
    if (s.souvenirs.owned.includes(id) && weightWorn(s, [...souvenirs, id]) <= cap) souvenirs.push(id);
  }
  const busy = s.households.flatMap((h) => h.crew);
  const all = Object.keys(s.cats) as CatId[];
  const cats = [...new Set([...kit.cats.filter((id) => s.cats[id]), ...all.filter((id) => !busy.includes(id)), ...all])].slice(0, BALANCE.luggageCats);
  return { tree, souvenirs, instincts: fitInstincts(kit.instincts, f.cards, f.slots), cats, plan: kit.plan };
}

// ---------------------------------------------------------------- stars and dust
/** 'E:3' = three Eclipses have ENDED. Any other counter = it has got that far: 'M:100' = Moonlight earned in all, spent or not. */
function met(s: GameState, needs: Cond): boolean {
  const [counter, amount] = needs.split(':') as [Counter, string];
  return (counter === 'E' ? s.boons.length : s.counters[counter] ?? 0) >= Number(amount);
}
export function whyStar(g: Game, id: StarId): Reason | null {
  const { s } = g;
  const def = STARS[id];
  if (!def) return 'badTarget';
  if (!isOpen(g, 'sy_stars2')) return 'locked';
  if (s.moon.stars.includes(id)) return 'taken';
  if (def.needs && !met(s, def.needs)) return 'notNow';
  return def.cost > s.moon.light ? 'cost' : null;
}
export function whyDust(g: Game): Reason | null {
  const { moon } = g.s;
  if (!isOpen(g, 'sy_stars2')) return 'locked';
  if ((Object.keys(STARS) as StarId[]).some((id) => !moon.stars.includes(id))) return 'order';
  if (moon.dust >= BALANCE.dust.max) return 'limit';
  return BALANCE.dust.cost > moon.light ? 'cost' : null;
}
/** The star that opens New Moon. */
export const ladderBought = (s: GameState): boolean => s.moon.stars.some((id) => STARS[id]!.opens === 'moon');

// ---------------------------------------------------------------- lamps
export const isLandmark = (id: string): id is LandmarkId => id in LANDMARKS;
export function darkThings(s: GameState): (LandmarkId | StampId)[] {
  return [
    ...s.town.plots.flatMap((p) => (p.landmark && !p.lit ? [p.landmark] : [])),
    ...(Object.keys(s.stamps) as StampId[]).filter((id) => !s.stamps[id]!.lit),
  ];
}
