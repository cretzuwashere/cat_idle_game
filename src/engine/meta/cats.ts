// Who works where, the Windowsill, levels and quirks (GDD 5). A cat is in one place: front plan, a side crew, or the window.
import { BALANCE, CATS, QUIRKS } from '../../content/index.ts';
import type { Game } from '../game.ts';
import type { House } from '../house/house.ts';
import type { Household, HouseholdId } from '../meta-types.ts';
import { rng } from '../rng.ts';
import { BASE_CAT, buildSheet, NEVER, scaleMods, type ModUse } from '../sheet.ts';
import type { CatId, CatSheet, HouseKind, Plan, QuirkId, Result } from '../types.ts';
import { isOpen, isSide, sum } from './base.ts';
import { isAway, sillSpeed } from './kit.ts';
import { tally } from './tally.ts';
import { bump } from './unlocks.ts';

export const allCats = (g: Game): CatId[] => (Object.keys(CATS) as CatId[]).filter((id) => g.s.cats[id]);

/** The cats a household has: a side crew, or everybody else. On tour only who was packed. */
export function teamOf(g: Game, hh: HouseholdId): CatId[] {
  const { households, run } = g.s;
  if (isSide(hh)) return households[hh]?.crew ?? [];
  const away = [...(households[1]?.crew ?? []), ...(households[2]?.crew ?? [])];
  return allCats(g).filter((id) => !away.includes(id) && (!run.packed || run.packed.cats.includes(id)));
}
/** Which of them may be placed: in Fat Crescent the two halves share one team. */
export function legalCats(g: Game, hh: HouseholdId): CatId[] {
  const other = isSide(hh) || !g.s.households[3] ? null : g.s.households[hh === 0 ? 3 : 0]!;
  const taken = other ? [...other.plan, ...(other.house?.plan ?? [])].map((p) => p.cat) : [];
  return teamOf(g, hh).filter((id) => !taken.includes(id));
}

/** Numbers of one cat: temperament x 1.06 per level, quirks x quirk power (0 = without quirks: what Ditto copies). */
export function catSheet(g: Game, id: CatId, kind: HouseKind, side: boolean, quirkPower: number): CatSheet {
  const { level, quirks } = g.s.cats[id]!;
  const uses: ModUse<CatSheet>[] = [{ id, mods: scaleMods(CATS[id]!.temper, BALANCE.catLevelPower ** level), power: 1 }];
  for (const q of quirkPower ? quirks : []) {
    const { temper, onlyIn, side: onlySide } = QUIRKS[q]!;
    if (isAway(g.s, q) || (onlyIn && !onlyIn.includes(kind)) || (onlySide && !side)) continue;
    uses.push({ id: q, mods: temper, power: quirkPower });
  }
  return buildSheet(BASE_CAT, uses);
}

// ---------------------------------------------------------------- the window
/** Adds the hours since the last look. Before every change of the list or of the speed. */
export function settleSill(g: Game): void {
  const { s } = g;
  if (s.sillAt === s.t) return;
  const hours = ((s.t - s.sillAt) / 3600) * sillSpeed(g);
  for (const id of s.sill) s.cats[id]!.hours += hours;
  s.sillAt = s.t;
}

const needHours = (level: number): number => BALANCE.catLevelHours[level] ?? Infinity;

/** Game time of the next level at the window. */
export function nextLevelAt(g: Game): number {
  const { s } = g;
  if (!s.sill.length) return NEVER;
  let hours = Infinity;
  for (const id of s.sill) hours = Math.min(hours, needHours(s.cats[id]!.level) - s.cats[id]!.hours);
  return hours === Infinity ? NEVER : Math.max(s.t, s.sillAt + (Math.max(0, hours) / sillSpeed(g)) * 3600);
}

/** The time of nextLevelAt has come: at least one cat learns something. */
export function levelUp(g: Game): void {
  const { s } = g;
  settleSill(g);
  let most: CatId | null = null; // rounding must not leave 1.9999 of 2 hours
  let least = Infinity;
  for (const id of s.sill) {
    const left = needHours(s.cats[id]!.level) - s.cats[id]!.hours;
    if (left < least) { least = left; most = id; }
  }
  for (const id of s.sill) {
    const cat = s.cats[id]!;
    const need = needHours(cat.level);
    if (cat.hours < need && id !== most) continue;
    cat.hours = Math.max(0, cat.hours - need);
    cat.level++;
    g.emit({ type: 'level', t: s.t, cat: id, level: cat.level });
    if (BALANCE.quirkLevels.includes(cat.level)) offerQuirks(g, id);
  }
  const levels = sum(Object.values(s.cats).map((c) => c.level));
  bump(g, 'S', levels);
  tally(g, 'catLevels', levels);
}

function offerQuirks(g: Game, id: CatId): void {
  const cat = g.s.cats[id]!;
  const known = [...cat.quirks, ...cat.quirkChoices.flat()];
  const pool = (Object.keys(QUIRKS) as QuirkId[]).filter((q) => !known.includes(q));
  cat.quirkChoices.push(rng(g.s.seed, 'quirk', id, cat.level).sample(pool, BALANCE.quirkCards));
  g.emit({ type: 'choice', t: g.s.t, what: 'quirk' });
}

// ---------------------------------------------------------------- who works
/** Cats that have work: the front plan and whoever stands on a shelf there, and the side crews. */
function working(g: Game): Set<CatId> {
  const out = new Set<CatId>();
  for (const h of g.s.households) {
    if (isSide(h.id)) h.crew.forEach((id) => out.add(id));
    else for (const p of [...h.plan, ...(h.house?.plan ?? []), ...(h.parked?.house.plan ?? [])]) out.add(p.cat);
  }
  return out;
}

/** Every cat without work goes to the window by itself. After anything that moves cats. */
export function restCats(g: Game): void {
  if (!isOpen(g, 'sy_sill')) return;
  const { s } = g;
  const busy = working(g);
  s.run.packed?.cats.forEach((id) => busy.add(id)); // they travel
  const sill = allCats(g).filter((id) => !busy.has(id));
  if (sill.length === s.sill.length && sill.every((id, i) => s.sill[i] === id)) return;
  settleSill(g);
  s.sill = sill;
}

/** The team of a running house has changed. The others stay where they are until the next Topple (D-030). */
export const regroup = (house: House, gone: readonly CatId[] = []): Result => house.regroup(gone, restOf(house)?.most);

/** Everybody in a side team works: who is new takes the place of somebody who left, else a shelf that nobody has in the plan. */
function takeOver(plan: Plan, before: Plan, crew: readonly CatId[]): Plan {
  const next = [...plan];
  const left = before.filter((p) => !plan.some((q) => q.cat === p.cat));
  for (const cat of crew) {
    if (next.length >= Math.max(before.length, BALANCE.sidePosts)) break;
    if (next.some((p) => p.cat === cat)) continue;
    let pos = 0;
    while (next.some((p) => p.pos === pos) || left.some((p) => p.pos === pos)) pos++;
    next.push({ posture: 'shove', pos, ...left.shift(), cat });
  }
  return next;
}

/** `before` = the plans before the old team left. A whole new team has none for its next house: that one looks for the best. */
export function setCrew(h: Household, crew: readonly CatId[], before: { saved?: Plan; running?: Plan | undefined } = {}): void {
  h.crew = [...crew];
  if (h.house) h.house.plan = takeOver(h.house.plan, before.running ?? h.house.plan, crew);
  if (h.plan.length) h.plan = takeOver(h.plan, before.saved ?? h.plan, crew);
}

/** Takes cats out of plans, shelves and crews. */
export function release(g: Game, cats: readonly CatId[], from: (hh: HouseholdId) => boolean): void {
  const stay = (p: { cat: CatId }) => !cats.includes(p.cat);
  for (const h of g.s.households) {
    if (!from(h.id)) continue;
    h.crew = h.crew.filter((id) => !cats.includes(id));
    h.plan = h.plan.filter(stay);
    if (h.parked) h.parked.plan = h.parked.plan.filter(stay);
    for (const house of [h.house, h.parked?.house]) {
      if (!house || [...house.plan, ...house.posts].every(stay)) continue; // on a shelf without a plan: she stands in for a tired one
      if (house === h.house) g.withHouse(h.id, (x) => regroup(x, cats), false);
      else { house.plan = house.plan.filter(stay); house.posts = house.posts.filter(stay); }
    }
  }
}

/** A new side household gets cats that have no work, else none: the player decides. */
export function fillCrew(g: Game, hh: HouseholdId): void {
  const h = g.s.households[hh]!;
  const busy = working(g);
  g.s.run.packed?.cats.forEach((id) => busy.add(id));
  setCrew(h, [...h.crew, ...allCats(g).filter((id) => !busy.has(id))].slice(0, BALANCE.sidePosts));
}

/**
 * Union Rules in this loop: who has to rest, who may work, and how many a saved plan seats: half of them all, rounded up, so that
 * somebody rested is always left for the next loop (D-018). null = nobody has to rest here.
 */
export function restOf(house: House): { tired: CatId[]; rested: CatId[]; most: number } | null {
  const rule = house.rules.find((r) => r.name === 'rest');
  if (!rule || house.s.done) return null;
  const cats = (Object.keys(house.spec.cats) as CatId[]).filter((id) => house.s.loop >= (house.spec.gates[id] ?? 0));
  const worked = (house.ruleState(rule).tired as string[] | undefined) ?? [];
  return { tired: cats.filter((id) => worked.includes(id)), rested: cats.filter((id) => !worked.includes(id)), most: Math.ceil(cats.length / 2) };
}

/** The part of a saved plan that works in this loop: rested cats first. For the places of tired ones the house finds others. */
export function shiftOf(house: House, plan: Plan): Plan {
  const rest = restOf(house);
  if (!rest || plan.length <= rest.most) return plan;
  const tired = (p: { cat: CatId }) => rest.tired.includes(p.cat);
  return [...plan.filter((p) => !tired(p)), ...plan.filter(tired)].slice(0, rest.most);
}

/** Places and cats at most once, only cats that exist. */
export function sanePlan(g: Game, plan: Plan): boolean {
  return new Set(plan.map((p) => p.cat)).size === plan.length && new Set(plan.map((p) => p.pos)).size === plan.length
    && plan.every((p) => g.s.cats[p.cat] && Number.isInteger(p.pos) && p.pos >= 0 && ['shove', 'knead', 'stare', 'nap'].includes(p.posture));
}
