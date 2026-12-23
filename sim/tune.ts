// node sim/tune.ts [--bot active] [--seeds 14] [--target 1] [--gain 0.5] [--start 0.3,8 | --allow 0.3,1,1.5,...] [--set '{"JOBS.rope.hard":3}']... [--until moon]
// Finds ALLOW: how many decades of push the kit of a player is worth in every run. A bot plays whole games while a governor
// moves the allowance after every house in front, until houses take `target` x their nominal time at hardness 1. --target 0.8,0.95,0.9,0.7 =
// New Litters, Town, Tour, Eclipses. The rows of the files give the shape; the governor adds the same correction to all rows that follow.
// Prints decades per run row (median over the seeds), which then go into src/content/runs.ts by hand.
// --gain 0 plays given numbers without the governor: --allow in the order of ROWS (the last value repeats), or the files as they are.
// --set changes any number of BALANCE, RUNS, JOBS, HOUSE_MODES, PHASES; given several times, every set is played by all seeds.
//   "allow" = decades added to every row, "pace" = factor for every row, "van" = seconds for every row,
//   "allow.moon.0" = the allowance of one row in decades, "tools" = weight of every tool.
// --save name / --load name: results in node_modules/.cache/push-the-moon/tune-<name>.json
// --keep name / --from name:country = the games at the beginning of the first country, to play what follows again and again.
// Bots: 'active', 'optimizer:sides', 'active:keys-stars' (see botOf).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { BALANCE, HOUSE_MODES, JOBS, PHASES, RUNS, TOOLS } from '../src/content/index.ts';
import { Game, type GameEvent, type GameState, type HouseholdId, type HouseKind } from '../src/engine/index.ts';
import { botOf } from './bots.ts';
import { isMain, median, parallel, quantile } from './pool.ts';
import { slowest, summary } from './report.ts';
import { reportStuck } from './run.ts';
import { ROAD, simulate, type SimReport } from './simulate.ts';

export interface Tweak {
  /** decades by row, "district 3" */
  allow?: Record<string, number>;
  /** any number by its path, "JOBS.rope.hard"; or allow, pace, van for all rows */
  set?: Record<string, number>;
}
type Row = { allow: number; van: number; pace: number };
const ORDER = ['litter', 'district', 'country', 'eclipse', 'moon', 'finale', 'endless'] as const;
export const ROWS: string[] = ORDER.flatMap((kind) => RUNS[kind]!.map((_, i) => `${kind} ${i + 1}`));
const rowOf = (key: string): Row => { const [kind, n] = key.split(' '); return RUNS[kind as (typeof ORDER)[number]]![Number(n) - 1] as Row; };

const TABLES = { BALANCE, RUNS, JOBS, HOUSE_MODES, PHASES } as unknown as Record<string, Record<string, unknown>>;
const AS_WRITTEN = structuredClone(TABLES);
const weights = BALANCE.toolWeight as Record<string, number>;
const restore = (into: Record<string, unknown>, from: Record<string, unknown>): void => {
  for (const key of Object.keys(into)) if (!(key in from)) delete into[key];
  for (const [key, value] of Object.entries(from)) {
    if (value && typeof value === 'object' && into[key]) restore(into[key] as Record<string, unknown>, value as Record<string, unknown>);
    else into[key] = structuredClone(value);
  }
};

/** Changes the tables of this thread only, always starting from the files. */
export function tweak(t: Tweak): void {
  restore(TABLES, AS_WRITTEN);
  for (const key of ROWS) if (t.allow && key in t.allow) rowOf(key).allow = 10 ** t.allow[key]!;
  for (const [path, value] of Object.entries(t.set ?? {})) {
    if (path === 'allow') for (const key of ROWS) rowOf(key).allow *= 10 ** value;
    else if (path === 'pace') for (const key of ROWS) rowOf(key).pace *= value;
    else if (path === 'van') for (const key of ROWS) rowOf(key).van = value;
    else if (path === 'tools') for (const id of Object.keys(TOOLS)) weights[id] = value;
    else if (path.startsWith('allow.')) { const [, kind, n] = path.split('.'); rowOf(`${kind} ${Number(n) + 1}`).allow = 10 ** value; }
    else {
      const steps = path.split('.');
      const last = steps.pop()!;
      const at = steps.reduce<Record<string, unknown> | undefined>((o, x) => o?.[x] as Record<string, unknown> | undefined, TABLES);
      if (!at) throw new Error(`no such number: ${path}`);
      at[last] = value;
    }
  }
}

export interface Job { bot: string; seed: number; tweak: Tweak; gain: number; target: number[]; hours: number; calendar?: boolean; strength?: number; until?: string; from?: string; keep?: boolean }
/** at = which phase of New Moon, or the number of the house in its run */
export interface Seen { key: string; hh: HouseholdId; kind: HouseKind; m: number; ratio: number; d: number; majors: string; at: number }
export interface Out { report: SimReport; seen: Seen[]; states?: Record<string, string> }

/** time falls as push^-this (measured on real houses: 0.17 to 0.23) */
const POWER = 0.22;
/** kinds of runs that the governor steers */
const STEERED = ['litter', 'district', 'country', 'eclipse'];
const targetOf = (target: number[], kind: string): number => target[Math.min(target.length - 1, Math.max(0, STEERED.indexOf(kind)))]!;

/** One whole game, with the governor if gain > 0. */
export function play(j: Job, note?: (g: Game, e: GameEvent) => void): Out {
  tweak(j.tweak);
  const seen: Seen[] = [];
  const begun: { m: number; d: number; at: number }[] = [];
  const old = j.from ? JSON.parse(j.from) as GameState : null;
  if (old) old.calls.lost ??= []; // states kept before 13:20 of 2026-12-23
  const game = old ? Game.load(old) : Game.create(j.seed);
  const states: Record<string, string> = {}; // the game at the beginning of every kind of run
  const look = (g: Game): boolean => {
    const { kind } = g.s.run;
    if (j.keep && kind !== 'first' && !states[kind]) states[kind] = JSON.stringify(g.s);
    return kind === j.until;
  };
  const report = simulate(botOf(j.bot, j.seed), {
    from: game, seed: j.seed, maxHours: j.hours, stop: look, calendar: !!j.calendar, ...(j.strength ? { strength: j.strength } : {}),
    onEvent: (g, e) => {
      note?.(g, e);
      const { run } = g.s;
      const key = `${run.kind} ${Math.min(run.index, RUNS[run.kind]!.length)}`;
      if (e.type === 'houseStart' && run.kind !== 'first') {
        const { push, address } = g.houses[e.hh]!.spec;
        begun[e.hh] = { d: Math.log10(rowOf(key).allow), m: push * rowOf(key).allow, at: run.kind === 'moon' ? g.s.moon.phases.length + 1 : address - run.firstAddress + 1 };
      }
      if (e.type !== 'houseEnd' || e.left || run.kind === 'first' || !e.kind || !begun[e.hh]) return;
      const spec = g.houses[e.hh]?.spec;
      const pace = spec?.pace ?? e.sec / Math.max(1, e.log.reduce((a, l) => a + l.sec, 0));
      const ratio = e.sec / (e.log.length * BALANCE.loopSec * pace);
      const { m, d, at } = begun[e.hh]!;
      seen.push({ key, hh: e.hh, kind: e.kind, m, ratio, d, at, majors: spec?.majors.join('+') ?? '' });
      if (e.hh !== 0 || !ROAD.has(e.kind) || !j.gain || !STEERED.includes(run.kind)) return;
      const wanted = targetOf(j.target, run.kind) * m ** -POWER;
      const more = j.gain * Math.max(-3, Math.min(3, Math.log10(wanted / ratio) / POWER));
      for (const later of ROWS.slice(ROWS.indexOf(key))) if (STEERED.includes(later.split(' ')[0]!)) rowOf(later).allow *= 10 ** more;
    },
  });
  return { report, seen, ...(j.keep ? { states } : {}) };
}
const govern = parallel('tune', import.meta.url, (j: Job) => play(j));

/** What the houses of every run say: time / nominal, and the allowance at which they would have hit the target. */
export function byRow(out: Out[], target: number[]): string {
  const lines = ['   run          decades (10%-90%)       front time/nominal      side time/nominal   at decades'];
  const f = (x: number) => x.toFixed(2);
  const spread = (list: number[]) => `${f(median(list))} (${f(quantile(list, 0.1))}-${f(quantile(list, 0.9))})`;
  const line = (name: string, rows: Seen[], wanted = targetOf(target, name.split(' ')[0]!)) => {
    const front = rows.filter((s) => s.hh === 0 && ROAD.has(s.kind));
    const side = rows.filter((s) => s.hh > 0 && s.hh < 3 && s.kind === 'commission');
    if (!front.length && !side.length) return;
    // what the houses say themselves: the allowance they had, moved to where they would have hit the target
    const say = front.map((s) => s.d + Math.log10((wanted * s.m ** -POWER) / s.ratio) / POWER);
    lines.push(`   ${name.padEnd(11)} ${front.length ? `${spread(front.map((s) => s.d))}  says ${f(median(say))}   ${spread(front.map((s) => s.ratio))}` : '-'.padEnd(48)}   ${side.length ? spread(side.map((s) => s.ratio)) : '-'}`);
  };
  for (const key of ROWS) {
    const rows = out.flatMap((x) => x.seen.filter((s) => s.key === key));
    if (key.startsWith('moon')) for (let at = 1; at <= 9; at++) line(`phase ${at}`, rows.filter((s) => s.at === at));
    else line(key, rows);
  }
  return lines.join('\n');
}

const CACHE = new URL(process.env.PTM_CACHE ?? '../node_modules/.cache/push-the-moon/', import.meta.url);
const file = (name: string) => new URL(`tune-${name}.json`, CACHE);

if (isMain(import.meta.url)) {
  const { values } = parseArgs({ options: {
    bot: { type: 'string', default: 'active' }, seeds: { type: 'string', default: '14' }, target: { type: 'string', default: '1' }, gain: { type: 'string', default: '0.5' },
    allow: { type: 'string' }, until: { type: 'string' }, start: { type: 'string' }, hours: { type: 'string', default: '700' }, first: { type: 'string', default: '1' },
    set: { type: 'string', multiple: true, default: ['{}'] }, strength: { type: 'string', default: '4' }, keep: { type: 'string' }, from: { type: 'string' }, save: { type: 'string' }, load: { type: 'string' }, slow: { type: 'boolean', default: false },
  } });
  const list = values.allow?.split(',').map(Number);
  const ends = values.start?.split(',').map(Number);
  const allow = list || ends
    ? Object.fromEntries(ROWS.map((key, i) => [key, list ? list[Math.min(i, list.length - 1)]! : ends![0]! + ((ends![1]! - ends![0]!) * Math.min(i, 26)) / 26])) : undefined;
  const [kept, kind = 'moon'] = values.from?.split(':') ?? [];
  const states = kept ? (JSON.parse(readFileSync(new URL(`states-${kept}.json`, CACHE), 'utf8')) as { bot: string; seed: number; states: Record<string, string> }[]).filter((x) => x.states[kind]) : null;
  const stateOf = (bot: string, i: number): string => { const mine = states!.filter((x) => x.bot === bot.split(':')[0]); const list = mine.length ? mine : states!; return list[i % list.length]!.states[kind]!; };
  const jobs = values.set.flatMap((set) => values.bot.split(',').flatMap((bot) => Array.from({ length: Number(values.seeds) }, (_, i): Job => ({
    ...(states ? { from: stateOf(bot, i) } : {}), ...(values.keep ? { keep: true } : {}),
    bot, seed: Number(values.first) + i, tweak: { ...(allow ? { allow } : {}), set: JSON.parse(set) as Record<string, number> }, gain: Number(values.gain), target: values.target.split(',').map(Number),
    hours: Number(values.hours), calendar: ['human', 'casual', 'offline'].includes(bot.split(':')[0]!), strength: Number(values.strength), ...(values.until ? { until: values.until } : {}),
  }))));
  let out: Out[];
  if (values.load) out = JSON.parse(readFileSync(file(values.load), 'utf8')) as Out[];
  else {
    if (values.save || values.keep) mkdirSync(CACHE, { recursive: true });
    const save = (list: Out[]) => { // after every game, so that nothing is lost when one of them takes very long
      if (values.save) writeFileSync(file(values.save), JSON.stringify(list.map(({ report, seen }) => ({ report, seen }))));
      if (values.keep) writeFileSync(new URL(`states-${values.keep}.json`, CACHE), JSON.stringify(list.map((x) => ({ bot: x.report.bot, seed: x.report.seed, states: x.states }))));
    };
    const done: Out[] = [];
    out = await govern(jobs, { onDone: (x, i, left) => {
      const r = x.report;
      console.error(`${r.bot} seed ${r.seed} ${JSON.stringify(jobs[i]!.tweak.set)}: ${r.hours.toFixed(0)} h, ${r.finished ? 'finished' : r.stuck ?? 'not finished'} (${(r.ms / 1000).toFixed(0)} s, ${left} left)`);
      done[i] = x;
      save(Object.values(done));
    } });
    reportStuck(out.map((x) => x.report));
  }
  for (let i = 0; i < out.length; i += Number(values.seeds)) {
    const mine = out.slice(i, i + Number(values.seeds));
    if (!values.load) console.log(`\n#### ${JSON.stringify(jobs[i]!.tweak.set)}`);
    console.log(summary(mine.map((x) => x.report)));
    console.log(byRow(mine, values.target.split(',').map(Number)));
    if (values.slow) console.log(slowest(mine.map((x) => x.report)));
    const refused = [...new Set(mine.flatMap((x) => x.report.refused.map((y) => `seed ${x.report.seed} ${y}`)))];
    for (const x of refused.slice(0, 5)) console.log(`   refused: ${x}`);
  }
}
