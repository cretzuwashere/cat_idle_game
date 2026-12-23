// node sim/tune.ts [--bot active] [--seeds 14] [--target 1] [--gain 0.5] [--van 100] [--pace 0.9] [--start 0.3,8 | --allow 0.3,1,1.5,...] [--until moon]
// Finds ALLOW: how many decades of push the kit of a player is worth in every run. A bot plays whole games while a governor
// moves the allowance after every house in front, until houses take `target` x their nominal time at hardness 1.
// Prints decades per run row (median over the seeds), which then go into src/content/runs.ts by hand.
// --gain 0 plays a given list (--allow, in the order of ROWS, the last value repeats) without the governor.
import { parseArgs } from 'node:util';
import { BALANCE, RUNS } from '../src/content/index.ts';
import type { Game, GameEvent, HouseholdId, HouseKind } from '../src/engine/index.ts';
import { BOTS } from './bots.ts';
import { isMain, median, parallel, quantile } from './pool.ts';
import { summary } from './report.ts';
import { simulate, type SimReport } from './simulate.ts';

export interface Tweak {
  /** decades by row, "district 3" */
  allow?: Record<string, number>;
  van?: number;
  pace?: number;
}
type Row = { allow: number; van: number; pace: number };
const ORDER = ['litter', 'district', 'country', 'eclipse', 'moon', 'finale', 'endless'] as const;
export const ROWS: string[] = ORDER.flatMap((kind) => RUNS[kind]!.map((_, i) => `${kind} ${i + 1}`));
const rowOf = (key: string): Row => { const [kind, n] = key.split(' '); return RUNS[kind as (typeof ORDER)[number]]![Number(n) - 1] as Row; };

const AS_WRITTEN = structuredClone(RUNS);

/** Changes the tables of this thread only, always starting from the file. */
export function tweak(t: Tweak): void {
  for (const key of ROWS) {
    const row = rowOf(key);
    const [kind, n] = key.split(' ');
    const { allow, van, pace } = AS_WRITTEN[kind as (typeof ORDER)[number]]![Number(n) - 1]!;
    row.allow = t.allow && key in t.allow ? 10 ** t.allow[key]! : allow;
    row.van = Math.min(van, t.van ?? van);
    row.pace = pace * (t.pace ?? 1);
  }
}

export interface Job { bot: string; seed: number; tweak: Tweak; gain: number; target: number; hours: number; until?: string }
export interface Seen { key: string; hh: HouseholdId; kind: HouseKind; m: number; ratio: number; d: number; majors: string }
export interface Out { report: SimReport; seen: Seen[] }

const ROAD: HouseKind[] = ['lot', 'corner', 'capital', 'exam', 'phase', 'finale'];
/** time falls as push^-this */
const POWER = 0.3;

/** One whole game with the governor. */
export function play(j: Job, note?: (g: Game, e: GameEvent) => void): Out {
  tweak(j.tweak);
  BALANCE.toolWeight = 1; // the governor finds the whole allowance of New Moon
  const seen: Seen[] = [];
  const begun: { m: number; d: number }[] = [];
  let d = j.tweak.allow?.['litter 1'] ?? 0.1;
  const report = simulate(BOTS[j.bot]!(j.seed), {
    seed: j.seed, maxHours: j.hours, stop: (g) => g.s.run.kind === j.until,
    onEvent: (g, e) => {
      note?.(g, e);
      const { run } = g.s;
      const key = `${run.kind} ${Math.min(run.index, RUNS[run.kind]!.length)}`;
      if (e.type === 'houseStart' && run.kind !== 'first') begun[e.hh] = { d: Math.log10(rowOf(key).allow), m: g.houses[e.hh]!.spec.push * rowOf(key).allow };
      if (e.type !== 'houseEnd' || e.left || run.kind === 'first' || !e.kind || !begun[e.hh]) return;
      const spec = g.houses[e.hh]?.spec;
      const pace = spec?.pace ?? e.sec / Math.max(1, e.log.reduce((a, l) => a + l.sec, 0));
      const ratio = e.sec / (e.log.length * BALANCE.loopSec * pace);
      const { m, d: at } = begun[e.hh]!;
      seen.push({ key, hh: e.hh, kind: e.kind, m, ratio, d: at, majors: spec?.majors.join('+') ?? '' });
      if (e.hh !== 0 || !ROAD.includes(e.kind) || !j.gain) return;
      const wanted = j.target * m ** -POWER;
      d = Math.max(0, at + j.gain * Math.max(-3, Math.min(3, Math.log10(wanted / ratio) / POWER)));
      for (const later of ROWS.slice(ROWS.indexOf(key))) rowOf(later).allow = 10 ** d;
    },
  });
  return { report, seen };
}
const govern = parallel('tune', import.meta.url, play);

if (isMain(import.meta.url)) {
  const { values } = parseArgs({ options: {
    bot: { type: 'string', default: 'active' }, seeds: { type: 'string', default: '14' }, target: { type: 'string', default: '1' }, gain: { type: 'string', default: '0.5' },
    van: { type: 'string' }, pace: { type: 'string' }, allow: { type: 'string' }, until: { type: 'string' }, start: { type: 'string', default: '0.3,8' }, hours: { type: 'string', default: '700' }, first: { type: 'string', default: '1' },
  } });
  const [low, high] = values.start.split(',').map(Number) as [number, number];
  const list = values.allow?.split(',').map(Number);
  const allow = Object.fromEntries(ROWS.map((key, i) => [key, list ? list[Math.min(i, list.length - 1)]! : low + ((high - low) * Math.min(i, 26)) / 26]));
  const jobs = Array.from({ length: Number(values.seeds) }, (_, i): Job => ({
    bot: values.bot, seed: Number(values.first) + i, tweak: { allow, ...(values.van ? { van: Number(values.van) } : {}), ...(values.pace ? { pace: Number(values.pace) } : {}) }, gain: Number(values.gain), target: Number(values.target), hours: Number(values.hours), ...(values.until ? { until: values.until } : {}),
  }));
  const out = await govern(jobs, { onDone: ({ report: r }, _, left) => console.error(`${r.bot} seed ${r.seed}: ${r.hours.toFixed(0)} h, ${r.finished ? 'finished' : r.stuck ?? 'not finished'} (${(r.ms / 1000).toFixed(0)} s, ${left} left)`) });
  console.log(summary(out.map((x) => x.report)));
  console.log('   run          decades (10%-90%)     front time/nominal   side time/nominal   at decades');
  for (const key of ROWS) {
    const rows = out.flatMap((x) => x.seen.filter((s) => s.key === key));
    const front = rows.filter((s) => s.hh === 0 && ROAD.includes(s.kind));
    const side = rows.filter((s) => s.hh > 0 && s.hh < 3 && s.kind === 'commission');
    if (!front.length) continue;
    // what the houses say themselves: the allowance they had, moved to where they would have hit the target
    const say = front.map((s) => s.d + Math.log10((Number(values.target) * s.m ** -POWER) / s.ratio) / POWER);
    const f = (x: number) => x.toFixed(2);
    console.log(`   ${key.padEnd(11)} ${f(median(front.map((s) => s.d)))} (${f(quantile(front.map((s) => s.d), 0.1))}-${f(quantile(front.map((s) => s.d), 0.9))})  says ${f(median(say))}`
      + `   ${f(median(front.map((s) => s.ratio * s.m ** POWER)))} (${f(quantile(front.map((s) => s.ratio * s.m ** POWER), 0.1))}-${f(quantile(front.map((s) => s.ratio * s.m ** POWER), 0.9))})`
      + `   ${side.length ? `${f(median(side.map((s) => s.ratio)))} (${f(quantile(side.map((s) => s.ratio), 0.1))}-${f(quantile(side.map((s) => s.ratio), 0.9))})` : '-'}`);
  }
}
