// Whole games, one seed per thread: npm run sim -- --bot active,optimizer --seeds 9 [--hours 500] [--first 1] [--slow] [--save name]
// Results are kept in node_modules/.cache/push-the-moon/ (--save) and can be read again with --load name.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { BOTS } from './bots.ts';
import { isMain, parallel } from './pool.ts';
import { slowest, summary } from './report.ts';
import { simulate, type SimReport } from './simulate.ts';

interface Job { bot: string; seed: number; hours: number }
const play = parallel('game', import.meta.url, ({ bot, seed, hours }: Job): SimReport => simulate(BOTS[bot]!(seed), { seed, maxHours: hours, calendar: true }));

const CACHE = new URL('../node_modules/.cache/push-the-moon/', import.meta.url);
const file = (name: string) => new URL(`sim-${name}.json`, CACHE);

if (isMain(import.meta.url)) {
  const { values } = parseArgs({
    options: {
      bot: { type: 'string', default: 'optimizer,active' }, seeds: { type: 'string', default: '3' }, first: { type: 'string', default: '1' },
      hours: { type: 'string', default: '600' }, slow: { type: 'boolean', default: false }, save: { type: 'string' }, load: { type: 'string' }, threads: { type: 'string' },
    },
  });
  const bots = values.bot.split(',');
  for (const id of bots) if (!BOTS[id]) throw new Error(`no bot "${id}", have: ${Object.keys(BOTS).join(', ')}`);
  const started = performance.now();
  let reports: SimReport[];
  if (values.load) reports = JSON.parse(readFileSync(file(values.load), 'utf8')) as SimReport[];
  else {
    // the slow players first, so that no thread is left alone with one at the end
    const jobs = Array.from({ length: Number(values.seeds) }, (_, i) => bots.map((bot): Job => ({ bot, seed: Number(values.first) + i, hours: Number(values.hours) }))).flat()
      .sort((a, b) => Number(b.bot === 'optimizer') - Number(a.bot === 'optimizer'));
    reports = await play(jobs, {
      ...(values.threads ? { threads: Number(values.threads) } : {}),
      onDone: (r, _, left) => console.error(`${r.bot} seed ${r.seed}: ${r.hours.toFixed(0)} h, ${r.finished ? 'finished' : r.stuck ?? 'not finished'} (${(r.ms / 1000).toFixed(0)} s, ${left} left)`),
    });
    if (values.save) {
      mkdirSync(CACHE, { recursive: true });
      writeFileSync(file(values.save), JSON.stringify(reports));
    }
  }
  for (const bot of values.load ? [...new Set(reports.map((r) => r.bot))] : bots) {
    const mine = reports.filter((r) => r.bot === bot);
    console.log(summary(mine));
    if (values.slow) console.log(slowest(mine));
    const refused = [...new Set(mine.flatMap((r) => r.refused.map((x) => `seed ${r.seed} ${x}`)))];
    for (const x of refused.slice(0, 8)) console.log(`   refused: ${x}`);
  }
  console.log(`${((performance.now() - started) / 1000).toFixed(0)} s`);
}
