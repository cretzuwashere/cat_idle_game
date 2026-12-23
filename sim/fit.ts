// node sim/fit.ts <names of saved games: tune-<name>.json> [--bot active] [--all]
// What does the player of whole games make of every trait and rule? The time of a front loop says how many decades of push it had to spare
// (curve.ts); given.ts says what it had been given. So every loop tells what it needed. Least squares share the difference to the raw table
// of the reference player out among the traits, laws, customs and bylaws of the house, the first loops, the floors and the run.
// All numbers are complete ones, not changes: they go into FIT and STAIRS_FOUND of sim/table.ts, into BALANCE.newFloor and mixed, into RUNS.allow.
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { BALANCE, CUSTOMS, RUNS, TRAITS } from '../src/content/index.ts';
import { BASE_STATS } from '../src/engine/sheet.ts';
import { LEAN_300, LEAN_420, spareOn } from './curve.ts';
import { ERAS, eases, frontHouses, isFresh, KIND, TABLE_OF_FILES, useTable, weights, type Front, type Table } from './given.ts';
import { isMain, median } from './pool.ts';
import { tableWith } from './table.ts';
import type { SimReport } from './simulate.ts';
import type { Seen } from './tune.ts';

/** Decades of push to spare in a loop that took so many seconds of house time; negative = missing. The curve belongs to the Lean of the games. */
export const spare = (sec: number): number => spareOn(BASE_STATS.leanAfter < 400 ? LEAN_300 : LEAN_420, sec);
/** Below this a loop only waited for the Van: it had at least so much to spare. */
export const ONLY_VAN = 72;

export interface SavedGame { report: SimReport; seen: Seen[] }
export function loadGames(names: string[], all = false): SavedGame[] {
  const cache = new URL(process.env.PTM_CACHE ?? '../node_modules/.cache/push-the-moon/', import.meta.url);
  return names.flatMap((name) => JSON.parse(readFileSync(new URL(`tune-${name}.json`, cache), 'utf8')) as SavedGame[]).filter((x) => all || x.report.finished);
}
/** Pairs that get a number of their own (PAIR_FIT in sim/table.ts), written as there. */
export const PAIRS = ['law_landing tr_studio', 'law_landing tr_clingy', 'tr_clingy tr_restless', 'tr_library tr_studio', 'cu_ferry tr_carpet', 'cu_frost tr_studio'];
/** One loop: `y` = decades that may be taken away from the raw table; `atLeast` = it only waited for the Van. */
export interface Line { house: number; h: Front; i: number; y: number; atLeast: boolean; x: Map<string, number>; spare: number; given: number }

/** `table` = the one the games were played with; `step` = with the engine whose bonus could not fall faster than 0.23. */
export function linesOf(houses: Front[], table: Table = TABLE_OF_FILES, step = false): Line[] {
  useTable(table);
  const given = houses.map((h) => { const e = eases(h, step), w = weights(h); return h.loops.map((_, i) => e[i]! + w[i]! + h.m); });
  useTable(tableWith({}));
  const flat = (h: Front) => h.ids.some((id) => TRAITS[id as keyof typeof TRAITS]?.maxShelves || CUSTOMS[id as keyof typeof CUSTOMS]?.shelves);
  const out = houses.flatMap((h, house) => {
    const raw = eases(h);
    const k0 = flat(h);
    return h.loops.map((l, i): Line => {
      const s = spare(l.sec);
      const k = k0 ? 0 : (l.k - 8) / 2;
      const base = Math.log10(RUNS[KIND[h.era]]![h.run - 1]!.allow);
      const x = new Map([[`row ${h.bot} ${h.era} ${h.run}`, 1], [`k ${h.era}`, k]]);
      const ids = h.turns ? [h.majors[l.i % h.majors.length]!, ...h.ids.filter((id) => !id.startsWith('tr_'))] : h.ids;
      for (const id of ids) { x.set(id, 1); if (!k0) x.set(`k ${id}`, k); }
      const where = isFresh(h) ? (h.floors > 1 ? 'two floors' : 'one floor') : 'commission';
      if (!isFresh(h)) x.set('commission', 1);
      if (l.n < 2) x.set(`${where}: ${l.floor ? 'upstairs' : 'loop'} ${l.n + 1}`, 1);
      for (const key of PAIRS) if (key.split(' ').every((id) => ids.includes(id))) x.set(`pair ${key}`, 1);
      if (l.floor) x.set(h.majors.some((id) => TRAITS[id as keyof typeof TRAITS]!.rules?.noPack) ? 'up noPack' : h.laws.length ? `up ${h.laws[0]}` : 'up none', 1);
      const majors = h.turns ? 1 : h.majors.length;
      if (majors > 1) x.set(`${Math.min(4, majors)} traits`, 1);
      return { house, h, i, x, spare: s, given: given[house]![i]!, atLeast: l.sec < ONLY_VAN, y: raw[i]! + h.m - given[house]![i]! + Math.max(-7, s) + BALANCE.allowSlope * Math.sqrt(base) * (BALANCE.allowShelves - l.shelves) };
    });
  });
  useTable(TABLE_OF_FILES);
  return out;
}

/** Least squares with a little pull towards 0; `weight` = how often a house counts. */
export function solve(lines: Line[], cols: string[], weight: (house: number) => number = () => 1): number[] {
  const n = cols.length;
  const at = new Map(cols.map((c, i) => [c, i]));
  const list = lines.map((l) => ({ l, w: weight(l.house), v: [...l.x].map(([c, v]) => [at.get(c)!, v] as const) })).filter((x) => x.w);
  let best: number[] = [];
  const say = (v: readonly (readonly [number, number])[]) => v.reduce((s, [c, x]) => s + x * best[c]!, 0);
  for (let round = 0; round < 8; round++) {
    const a = cols.map((c, i) => { const row = new Float64Array(n + 1); row[i] = c.startsWith('row') ? 1e-4 : 9; return row; });
    for (const { l, w, v } of list) {
      let y = l.y;
      if (round) {
        const p = say(v);
        if (l.atLeast) y = Math.max(y, p); // nobody knows how much more it had to spare
        else y = p + Math.max(-3, Math.min(3, y - p)); // one lost loop does not move a trait
      }
      for (const [c, x] of v) { const row = a[c]!; for (const [d, u] of v) row[d]! += w * x * u; row[n]! += w * x * y; }
    }
    for (let i = 0; i < n; i++) {
      let p = i;
      for (let j = i + 1; j < n; j++) if (Math.abs(a[j]![i]!) > Math.abs(a[p]![i]!)) p = j;
      [a[i], a[p]] = [a[p]!, a[i]!];
      for (let j = 0; j < n; j++) {
        if (j === i || !a[j]![i]) continue;
        const f = a[j]![i]! / a[i]![i]!;
        for (let q = i; q <= n; q++) a[j]![q]! -= f * a[i]![q]!;
      }
    }
    best = a.map((row, i) => row[n]! / row[i]!);
  }
  return best;
}
export const colsOf = (lines: Line[]): string[] => [...new Set(lines.flatMap((l) => [...l.x.keys()]))];

if (isMain(import.meta.url)) {
  const { values, positionals } = parseArgs({ allowPositionals: true, options: { bot: { type: 'string' }, all: { type: 'boolean' }, step: { type: 'boolean' }, table: { type: 'string' } } });
  const games = loadGames(positionals, values.all).filter((x) => !values.bot || x.report.bot === values.bot);
  const table = values.table ? ((await import(values.table)) as { EASE: Table }).EASE : TABLE_OF_FILES;
  const lines = linesOf(games.flatMap((x) => frontHouses(x.report, x.seen)), table, values.step);
  const cols = colsOf(lines);
  const best = solve(lines, cols);
  const houses = lines.at(-1)!.house + 1;
  // how sure: the same with houses drawn again and again
  let dice = 7;
  const random = () => (dice = (dice * 48271) % 2147483647) / 2147483647;
  const tries = Array.from({ length: 10 }, () => {
    const count = new Map<number, number>();
    for (let i = 0; i < houses; i++) { const h = Math.floor(random() * houses); count.set(h, (count.get(h) ?? 0) + 1); }
    return solve(lines, cols, (h) => count.get(h) ?? 0);
  });
  const error = (i: number) => { const l = tries.map((t) => t[i]!); const m = l.reduce((a, b) => a + b) / l.length; return Math.sqrt(l.reduce((a, b) => a + (b - m) ** 2, 0) / l.length); };
  const show = (c: string) => { const i = cols.indexOf(c); return i < 0 ? ''.padEnd(16) : `${best[i]!.toFixed(2).padStart(6)} (+-${error(i).toFixed(2)})`; };
  console.log(`${games.length} games, ${houses} houses, ${lines.length} loops, ${lines.filter((l) => l.atLeast).length} only waited for the Van\n${''.padEnd(24)} at 8 shelves     two shelves more`);
  for (const c of cols.filter((x) => !x.startsWith('row') && !x.startsWith('k ')).sort()) console.log(`${c.padEnd(24)} ${show(c)}   ${show(`k ${c}`)}`);
  for (const c of cols.filter((x) => /^k (street|town|tour|eclipse)$/.test(x))) console.log(c.padEnd(24), show(c));
  console.log('decades at which the loops of a run take the nominal time');
  for (const bot of [...new Set(games.map((g) => g.report.bot))]) for (const era of ERAS)
    console.log(bot.padEnd(10), era.padEnd(8), RUNS[KIND[era]]!.map((_, i) => { const at = cols.indexOf(`row ${bot} ${era} ${i + 1}`); return at < 0 ? '-' : best[at]!.toFixed(2); }).join(' '));
  const say = (l: Line) => [...l.x].reduce((s, [c, v]) => s + v * best[cols.indexOf(c)]!, 0);
  const rest = lines.filter((l) => !l.atLeast).map((l) => Math.abs(l.y - say(l)));
  console.log(`a loop is off by ${median(rest).toFixed(2)} decades (median)`);
}
