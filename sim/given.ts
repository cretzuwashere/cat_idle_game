// What the numbers of the files gave every loop of a front house in a saved game: the same rule as meta/spec.ts, worked out again from the
// rows of its report. With it a loop tells how much push it needed: what it was given minus what its time had to spare (curve.ts).
import { BALANCE, BYLAWS, CAPITALS, CUSTOMS, EASE, RUNS, TRAITS } from '../src/content/index.ts';
import { easeOf, stairsOf } from '../src/engine/meta/ease.ts';
import type { LawId } from '../src/engine/types.ts';
import type { SimReport } from './simulate.ts';
import type { Seen } from './tune.ts';

export type Table = typeof EASE;
/** easeOf reads the table of the files; this puts another one in its place. */
export function useTable(table: Table): void {
  const copy = { ...table };
  for (const id of Object.keys(EASE)) if (!(id in copy)) Reflect.deleteProperty(EASE, id);
  Object.assign(EASE, copy);
}
export const TABLE_OF_FILES: Table = { ...EASE };

export type Era = 'street' | 'town' | 'tour' | 'eclipse';
export const KIND: Record<Era, 'litter' | 'district' | 'country' | 'eclipse'> = { street: 'litter', town: 'district', tour: 'country', eclipse: 'eclipse' };
export const ERAS = Object.keys(KIND) as Era[];
const KINDS = new Set(['lot', 'corner', 'capital', 'exam', 'commission']);
/** Houses whose first loops get BALANCE.newFloor. */
const FRESH = new Set(['lot', 'corner', 'capital', 'exam']);

export interface Loop { k: number; shelves: number; floor: number; n: number; i: number; sec: number }
export interface Front {
  bot: string; seed: number; era: Era; run: number; kind: string; ids: string[]; laws: LawId[]; worlds: string[]; majors: string[]; turns: boolean;
  posts: number; pace: number; floors: number;
  /** decades its run had, log10 of its hardness */
  d: number; m: number;
  loops: Loop[];
}

/** Most shelves in this house: Studio Flat, The Plateau, Flatminster. */
function flatOf(majors: string[], customs: string[], capital: boolean): number {
  const list = majors.map((id) => TRAITS[id as keyof typeof TRAITS]?.maxShelves ?? Infinity);
  for (const id of customs) {
    const custom = CUSTOMS[id as keyof typeof CUSTOMS]!;
    if (custom.shelves) list.push(custom.shelves);
    else if (capital && (CAPITALS[custom.capital as keyof typeof CAPITALS]!.shelves ?? 99) <= 6) list.push(6);
  }
  return Math.min(...list, Infinity);
}

export function frontHouses(report: SimReport, seen: Seen[]): Front[] {
  const had = seen.filter((s) => s.hh === 0 && KINDS.has(s.kind) && !/^(moon|finale|endless)/.test(s.key));
  const out: Front[] = [];
  let start = 2; // shelves a house begins with, from the last house that shows it
  let house: Front | null = null;
  for (const l of report.loops) {
    if (l.hh !== 0 || !KINDS.has(l.kind) || !(l.stretch in KIND)) continue;
    if (l.loop === 0) {
      const now = had[out.length];
      const run = report.runs.filter((x) => x.start <= l.t).at(-1)!;
      if (now?.majors !== l.majors) throw new Error(`${report.bot} ${report.seed}: house ${out.length} is ${now?.majors}, not ${l.majors}`);
      const rules = run.rules.split('+').filter(Boolean);
      const [laws, customs, bylaws] = ['law_', 'cu_', 'by_'].map((p) => rules.filter((id) => id.startsWith(p))) as [string[], string[], string[]];
      const era = l.stretch as Era;
      const table = RUNS[KIND[era]]!;
      const row = table[Math.min(run.index, table.length) - 1]!;
      const majors = l.majors.split('+').filter(Boolean);
      const capital = l.kind === 'capital';
      const places = customs.map((id) => { const c = CUSTOMS[id as keyof typeof CUSTOMS]!.capital as string; return capital && EASE[c] ? c : id; });
      if (l.shelves < flatOf(majors, customs, capital)) start = l.shelves;
      house = {
        bot: report.bot, seed: report.seed, era, run: Math.min(run.index, table.length), kind: l.kind, ids: [...majors, ...rules], laws: laws as LawId[],
        worlds: [...places, ...laws, ...bylaws], majors, turns: bylaws.includes('by_duplex') && majors.length > 1,
        posts: row.posts + bylaws.reduce((a, id) => a + (BYLAWS[id as keyof typeof BYLAWS]!.posts ?? 0), 0), pace: l.pace, floors: 1,
        d: now.d, m: Math.log10(now.m), loops: [],
      };
      out.push(house);
    }
    const before = house!.loops.at(-1);
    const n = before && before.floor === l.floor ? before.n + 1 : 0;
    house!.floors = l.floor + 1;
    house!.loops.push({ k: start + n, shelves: l.shelves, floor: l.floor, n, i: l.loop, sec: l.sec / l.pace });
  }
  return out;
}

export interface Numbers { stairs?: Record<string, number>; floor: readonly (readonly (readonly number[])[])[]; mixed: readonly number[]; slope: number }
export const NUMBERS: Numbers = { floor: BALANCE.newFloor, mixed: BALANCE.mixed, slope: BALANCE.allowSlope };
const ruling = (h: Front, i: number) => (h.turns ? [h.majors[i % h.majors.length]!] : h.majors);
/** E of every loop as the table that is in use says. `step`: the shown bonus may not fall faster, and what is lost is lost (the engine before D-033). */
export function eases(h: Front, step = false): number[] {
  let least = -Infinity;
  return h.loops.map((l) => {
    if (l.n === 0) least = -Infinity;
    const e = Math.max(step ? least : -Infinity, easeOf(h.worlds, ruling(h, l.i), h.posts, l.k));
    least = e - 0.23;
    return e;
  });
}
/** Everything besides E and the hardness: stairs, what the run weighs (d decades), first loops, several traits. */
export function weights(h: Front, n: Numbers = NUMBERS, d = h.d): number[] {
  const noPack = h.majors.some((id) => TRAITS[id as keyof typeof TRAITS]!.rules?.noPack);
  const s = n.stairs;
  const stairs = !s ? stairsOf(h.laws, noPack) : noPack ? s.noPack! : h.laws.length ? Math.min(...h.laws.map((id) => s[id] ?? s.none!)) : s.none!;
  return h.loops.map((l) => -d + n.slope * Math.sqrt(Math.max(0, d)) * (BALANCE.allowShelves - l.shelves) + (l.floor ? stairs : 0)
    + (FRESH.has(h.kind) ? n.floor[h.floors > 1 ? 1 : 0]![Math.min(l.floor, 1)]?.[l.n] ?? 0 : 0) + (n.mixed[ruling(h, l.i).length] ?? 0));
}
export const isFresh = (h: Front): boolean => FRESH.has(h.kind);
