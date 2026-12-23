// The final confirmation (ECONOMY E-14.12): many whole games in groups, with seeds that nobody used for the fitting.
//   node sim/confirm.ts --save final [--groups optimizer=30,active=30,human=10] [--first 11] [--threads 10]    plays what is missing
//   node sim/confirm.ts --save final --report [--plus other]                                                   reads what is there
// Every finished game goes into a file of its own at once: a stopped run goes on with the same command and plays nothing twice. The files
// remember the code they were played with (a hash of the content, the engine and the bots); games of another version are refused.
// Play it from a copy of the tree when others are working on the files.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { botOf } from './bots.ts';
import { targets } from './check.ts';
import { isMain, mean, median } from './pool.ts';
import { fresh } from './report.ts';
import { play, reportStuck, type Job } from './run.ts';
import type { SimReport } from './simulate.ts';

/** Every profile, and an optimizer for each main branch of the Keys with either partner: three games a pair, six a branch. */
const ALL = 'optimizer=30,optimizer:hoarder-homebody=3,optimizer:hoarder-wanderer=3,optimizer:hooligan-homebody=3,optimizer:hooligan-wanderer=3,active=30,human=10,casual=10,offline=10';

/** Everything a game is played with: the simulator, the bots and whatever they import, in any order and with any line ends. */
export function version(): string {
  const files = new Map<string, string>();
  const visit = (at: URL): void => {
    const name = at.href.slice(new URL('../', import.meta.url).href.length);
    if (files.has(name)) return;
    const text = readFileSync(at, 'utf8').replaceAll('\r\n', '\n');
    files.set(name, text);
    for (const [, path] of text.matchAll(/(?:from|import\()\s*'(\.[^']+)'/g)) visit(new URL(path!, at));
  };
  for (const start of ['simulate.ts', 'bots.ts']) visit(new URL(start, import.meta.url));
  const hash = createHash('sha256');
  for (const name of [...files.keys()].sort()) hash.update(`${name}\n${files.get(name)}`);
  return hash.digest('hex').slice(0, 12);
}

const CACHE = new URL(process.env.PTM_CACHE ?? '../node_modules/.cache/push-the-moon/', import.meta.url);
const folder = (name: string) => new URL(`confirm-${name}/`, CACHE);
const fileOf = (name: string, j: Pick<Job, 'bot' | 'seed'>) => new URL(`${j.bot.replace(':', '--')}.${j.seed}.json`, folder(name));

interface Kept { version: string; report: SimReport }
export const kept = (name: string): Kept[] =>
  (existsSync(folder(name)) ? readdirSync(folder(name)).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(readFileSync(new URL(f, folder(name)), 'utf8')) as Kept) : []);

const three = (l: number[], digits = 0) => `${Math.min(...l).toFixed(digits)} / ${median(l).toFixed(digits)} / ${Math.max(...l).toFixed(digits)}`;
/** One line a group: shortest, median and longest game; below it every game under the floor. */
export function groupLines(reports: SimReport[], floor = 240): string[] {
  const out = ['group                          games  finished   game hours min / median / max   mean   calendar days'];
  for (const bot of [...new Set(reports.map((r) => r.bot))].sort()) {
    const mine = reports.filter((r) => r.bot === bot).sort((a, b) => a.hours - b.hours);
    out.push(`${bot.padEnd(30)} ${String(mine.length).padStart(5)} ${String(mine.filter((r) => r.finished).length).padStart(9)}   ${three(mine.map((r) => r.hours), 1).padStart(29)} ${mean(mine.map((r) => r.hours)).toFixed(1).padStart(6)}   ${three(mine.map((r) => r.calendarDays), 1)}`);
    if (/^(human|casual|offline)/.test(bot)) out.push(`   longest time without an unlock or a lasting choice, days: ${three(mine.map((r) => Math.max(0, ...fresh(r).map((x) => x.gap))))}`);
    for (const r of mine) if (r.hours < floor || !r.finished) out.push(`   ${r.finished ? `UNDER ${floor} h` : 'NOT FINISHED'}: seed ${r.seed}, ${r.hours.toFixed(1)} h`);
  }
  return out;
}

if (isMain(import.meta.url)) {
  const { values } = parseArgs({ options: {
    save: { type: 'string', default: 'final' }, groups: { type: 'string', default: ALL }, first: { type: 'string', default: '11' }, threads: { type: 'string' },
    report: { type: 'boolean', default: false }, plus: { type: 'string' }, hours: { type: 'string', default: '2000' },
  } });
  const now = version();
  if (!values.report) {
    const jobs = values.groups.split(',').flatMap((x): Job[] => {
      const [bot = '', n = '1'] = x.split('=');
      botOf(bot, 1); // throws when there is no such player
      return Array.from({ length: Number(n) }, (_, i) => ({ bot, seed: Number(values.first) + i, hours: Number(values.hours), strength: 4 }));
    });
    const other = kept(values.save).find((x) => x.version !== now);
    if (other) throw new Error(`the games in "${values.save}" were played with version ${other.version}, this is ${now}: take another name`);
    mkdirSync(folder(values.save), { recursive: true });
    const each = jobs.filter((j, i) => jobs.findIndex((x) => x.bot === j.bot && x.seed === j.seed) === i); // a group may be named twice: some first, the rest later
    const missing = each.filter((j) => !existsSync(fileOf(values.save, j)));
    console.log(`version ${now}: ${each.length} games, ${each.length - missing.length} are there`);
    await play(missing, {
      ...(values.threads ? { threads: Number(values.threads) } : {}),
      onDone: (r, i, left) => {
        reportStuck([r]);
        writeFileSync(fileOf(values.save, missing[i]!), JSON.stringify({ version: now, report: r } satisfies Kept));
        console.log(`${r.bot} seed ${r.seed}: ${r.hours.toFixed(1)} h, ${r.finished ? 'finished' : r.stuck ?? 'not finished'} (${(r.ms / 1000).toFixed(0)} s, ${left} left)`);
      },
    });
  }
  const games = [values.save, ...(values.plus?.split(',') ?? [])].flatMap(kept);
  const reports = games.map((x) => x.report);
  console.log(`\nversion ${[...new Set(games.map((x) => x.version))].join(', ')}`);
  for (const line of groupLines(reports)) console.log(line);
  console.log();
  const list = targets(reports);
  for (const t of list) console.log(`${t.ok ? 'ok    ' : 'MISSED'} ${t.name}: ${t.says}`);
}
