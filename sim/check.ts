// The long invariants of ECONOMY E-14 (12, 13, 15, 20) and the targets of E-10 and E-11: plays whole games with every profile and says for
// each target whether it holds. Exit code 1 if one does not. About 20 minutes; with --load it reads games that run.ts --save or tune.ts --save has kept.
// node sim/check.ts [--seeds 6] [--load final-a,final-b]
import { existsSync, readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { PROFILES } from './bots.ts';
import { loadGames } from './fit.ts';
import { isMain, median, quantile } from './pool.ts';
import { decisions, evenness, fresh, gaps, isEven, PERIODS, roadLoops, STRETCHES } from './report.ts';
import { file, play, reportStuck } from './run.ts';
import type { SimReport, Stretch } from './simulate.ts';

interface Target { name: string; says: string; ok: boolean }

export function targets(reports: SimReport[]): Target[] {
  const out: Target[] = [];
  const add = (name: string, value: number[], ok: (x: number) => boolean, digits = 0, each = true) => {
    if (!value.length) return;
    const says = `${median(value).toFixed(digits)} (${Math.min(...value).toFixed(digits)} to ${Math.max(...value).toFixed(digits)})`;
    out.push({ name, says, ok: each ? value.every(ok) : ok(median(value)) });
  };
  const of = (id: string) => reports.filter((r) => r.bot === id);
  for (const id of Object.keys(PROFILES)) {
    const mine = of(id);
    if (mine.length) out.push({ name: `${id}: everybody finishes`, says: `${mine.filter((r) => r.finished).length} of ${mine.length}`, ok: mine.every((r) => r.finished) });
  }
  add('optimizer: at least 240 h on every seed', of('optimizer').map((r) => r.hours), (x) => x >= 240);
  add('optimizer: 255 to 280 h, median', of('optimizer').map((r) => r.hours), (x) => x >= 255 && x <= 280, 0, false);
  add('active: 280 to 330 h, median', of('active').map((r) => r.hours), (x) => x >= 280 && x <= 330, 0, false);
  add('human: 14 to 28 days', of('human').map((r) => r.calendarDays), (x) => x >= 14 && x <= 28, 1);
  add('casual: under 60 days', of('casual').map((r) => r.calendarDays), (x) => x <= 60, 1);
  add('mostly offline: at most 45 days, median', of('offline').map((r) => r.calendarDays), (x) => x <= 45, 1, false);
  add('mostly offline: % of days with an unlock or a lasting choice, over half', of('offline').map((r) => (100 * fresh(r).length) / Math.ceil(r.calendarDays)), (x) => x > 50);
  const active = of('active');
  const road = STRETCHES.filter((s) => s !== 'finale');
  for (const s of road) {
    const loops = active.flatMap((r) => roadLoops(r, s));
    if (!loops.length) continue;
    add(`active, ${s}: median loop at most 15 min`, [median(loops.map((l) => l.sec / 60))], (x) => x <= 15, 1);
    // what the Van asks for on its own: no loop can be shorter than this after its first top item
    add(`active, ${s}: Van share at most 45%`, [100 * median(loops.map((l) => l.vanShare))], (x) => x <= 45);
  }
  for (const s of road) {
    const houses = active.flatMap((r) => evenness(r, s));
    if (houses.length) add(`active, ${s}: % of front houses with even loops, at least 95`, [(100 * houses.filter(isEven).length) / houses.length], (x) => x >= 95, 1);
    const thought = active.map((r) => decisions(r, s)).filter((x) => x.hours > 0.05);
    add(`active, ${s}: decisions an hour, at least 4`, thought.map((x) => x.occasions / x.hours), (x) => x >= 4, 1);
    const longest = thought.map((x) => Math.max(0, ...x.empty));
    add(`active, ${s}: longest stretch without a decision at most 30 min, median`, longest, (x) => x <= 30, 0, false);
    add(`active, ${s}: longest stretch without a decision at most 45 min, every game`, longest, (x) => x <= 45);
  }
  const slow = active.map((r) => STRETCHES.flatMap((s) => roadLoops(r, s)).map((l) => l.sec / 60).filter((x) => x > 25));
  if (slow.length) add('active: front loops over 25 real minutes in a game, at most 2 on average', [slow.flat().length / slow.length], (x) => x <= 2, 1);
  add('active: longest front loop at most 30 min', active.map((r) => Math.max(...STRETCHES.flatMap((s) => roadLoops(r, s)).map((l) => l.sec / 60))), (x) => x <= 30);
  const wait = (r: SimReport) => (100 * Object.values(r.idle).reduce((a, b) => a + b, 0)) / 3600 / r.hours;
  add('active: % of the game without a house in front, at most 3', active.map(wait), (x) => x <= 3, 1);
  PERIODS.forEach(([name, , , unlock, moment], i) => {
    add(`active, ${name}: longest gap between unlocks at most ${unlock} h`, active.map((r) => gaps(r.seen.map((x) => x.t), r.hours * 3600)[i]!.hours), (x) => x <= unlock, 1);
    add(`active, ${name}: longest gap between decisions or goals at most ${moment} h`, active.map((r) => gaps([...r.seen, ...r.moments].map((x) => x.t), r.hours * 3600)[i]!.hours), (x) => x <= moment, 1);
  });
  add('house 1, active: under 60 min', active.map((r) => (r.houses[0]?.sec ?? 0) / 60), (x) => x > 0 && x < 60, 1);
  const old = active.flatMap((r) => r.houses.filter((x) => x.mode === 'oldAddress'));
  add('Old Address: median at most 15 min', [median(old.map((x) => x.sec / 60))], (x) => x <= 15, 1);
  const calls = active.flatMap((r) => r.houses.filter((x) => x.kind === 'call'));
  if (calls.length) {
    add('Quick Calls: median 3 to 8 min', [median(calls.map((x) => x.sec / 60))], (x) => x >= 3 && x <= 8, 1);
    add('Quick Calls: % lost, at most 5', [(100 * calls.filter((x) => x.lost).length) / calls.length], (x) => x <= 5, 1);
  }
  const strength = (s: Stretch) => active.flatMap((r) => r.houses.flatMap((x) => (x.stretch === s && x.strength ? [x.strength] : [])));
  // your kit: the time of a house without it against the time with it. In New Moon you put the tools away one by one
  const line = (['street', 'town', 'tour', 'eclipse'] as const).map(strength).filter((x) => x.length).map(median);
  if (line.length) out.push({ name: 'active: the strength line grows from era to era', says: line.map((x) => x.toFixed(1)).join(', '), ok: line.every((x, i) => !i || x > line[i - 1]!) });
  add('active, eclipse: strength line at least 2.7, median', strength('eclipse'), (x) => x >= 2.7, 1, false);
  // the same seeds without a single achievement that wants something of its own
  const poor = of('active:plain').flatMap((r) => { const rich = active.find((x) => x.seed === r.seed); return rich ? [(100 * r.hours) / rich.hours - 100] : []; });
  add('active without optional achievements: at most 10% slower, median', poor, (x) => x <= 10, 1, false);
  add('largest number inside the engine below 1e200', reports.map((r) => Math.log10(Math.max(1, ...r.loops.map((l) => l.peak)))), (x) => x < 200);
  add('front loops over an hour, % of all, at most 1', active.map((r) => { const l = STRETCHES.flatMap((s) => roadLoops(r, s)); return (100 * l.filter((x) => x.sec > 3600).length) / l.length; }), (x) => x <= 1, 2);
  add('longest front loop (99%), min', [quantile(active.flatMap((r) => STRETCHES.flatMap((s) => roadLoops(r, s))).map((l) => l.sec / 60), 0.99)], (x) => x <= 60);
  return out;
}

const saved = (name: string): SimReport[] =>
  (existsSync(file(name)) ? (JSON.parse(readFileSync(file(name), 'utf8')) as SimReport[]) : loadGames([name], true).map((x) => x.report));

if (isMain(import.meta.url)) {
  const { values } = parseArgs({ options: { seeds: { type: 'string', default: '6' }, load: { type: 'string' } } });
  const seeds = Array.from({ length: Number(values.seeds) }, (_, i) => i + 1);
  const reports = values.load ? values.load.split(',').flatMap(saved)
    : await play(Object.keys(PROFILES).reverse().flatMap((bot) => seeds.map((seed) => ({ bot, seed, hours: 2000, strength: 4 }))));
  reportStuck(reports);
  const list = targets(reports);
  for (const t of list) console.log(`${t.ok ? 'ok    ' : 'MISSED'} ${t.name}: ${t.says}`);
  const missed = list.filter((t) => !t.ok).length;
  console.log(missed ? `${missed} of ${list.length} targets missed` : `all ${list.length} targets met`);
  process.exitCode = missed ? 1 : 0;
}
