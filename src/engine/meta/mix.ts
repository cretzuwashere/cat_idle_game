// Which traits, laws and customs can share a house (GDD 7.5).
import { BYLAWS, CAPITALS, CUSTOMS, LAWS, MINORS, TRAITS } from '../../content/index.ts';
import type { Game } from '../game.ts';
import type { Offer, Recipe, Run } from '../meta-types.ts';
import type { CapitalId, CustomId, LawId, MinorId, TraitId } from '../types.ts';
import type { Rng } from '../rng.ts';
import { sum } from './base.ts';

const excludesOf = (id: string): readonly string[] =>
  TRAITS[id as TraitId]?.excludes ?? MINORS[id as MinorId]?.excludes ?? LAWS[id as LawId]?.excludes ?? CUSTOMS[id as CustomId]?.excludes ?? [];
/** Content writes an exclusion on one side or on both. */
export const clash = (a: string, b: string): boolean => excludesOf(a).includes(b) || excludesOf(b).includes(a);
export const fits = (ids: readonly string[]): boolean => ids.every((a, i) => ids.slice(i + 1).every((b) => a !== b && !clash(a, b)));

/** Is this house possible? Majors that take turns never meet each other. */
export function legalMix(r: Pick<Recipe, 'majors' | 'turns' | 'minors' | 'laws' | 'customs'>): boolean {
  const rest = [...r.minors, ...r.laws, ...r.customs];
  return r.turns
    ? new Set(r.majors).size === r.majors.length && r.majors.every((m) => fits([m, ...rest]))
    : fits([...r.majors, ...rest]);
}

/** Laws and customs every house of this run lives under. */
export const rulesOf = (run: Run): string[] => [...(run.law ? [run.law] : []), ...run.customs];

export const capitalsOf = (run: Run): CapitalId[] => run.customs.map((id) => CUSTOMS[id]!.capital as CapitalId);
export const pipsOf = (majors: readonly TraitId[], minors: readonly MinorId[]): number =>
  sum(majors.map((id) => TRAITS[id]!.pips)) + sum(minors.map((id) => MINORS[id]!.pips));

export const seenMajors = (g: Game): TraitId[] => (Object.keys(TRAITS) as TraitId[]).filter((id) => id in g.s.seen);

/** Different majors that fit the rules and each other; asks for less when there is nothing better. */
export function drawMajors(pool: readonly TraitId[], n: number, rules: readonly string[], r: Rng): TraitId[] {
  const out: TraitId[] = [];
  for (const id of r.sample(pool, pool.length)) if (out.length < n && fits([...out, id, ...rules])) out.push(id);
  return out;
}

/** How many majors a house of this kind has here, and whether they take turns. */
export function majorsFor(run: Run, kind: Offer['kind']): { majors: number; turns: boolean; minors: number } {
  const bylaw = run.bylaw ? BYLAWS[run.bylaw]! : null;
  let majors = kind === 'corner' ? 2 : bylaw?.majors ?? 1;
  let minors = 0; // 0 = by address
  for (const id of run.customs) majors = Math.max(majors, CUSTOMS[id]!.majors ?? 1);
  if (kind === 'capital') {
    for (const id of capitalsOf(run)) {
      majors = Math.max(majors, CAPITALS[id]!.majors);
      minors = Math.max(minors, CAPITALS[id]!.minors ?? 0);
    }
  }
  const turns = !!bylaw?.duplex && kind === 'lot';
  return { majors: turns ? 2 : majors, turns, minors };
}
