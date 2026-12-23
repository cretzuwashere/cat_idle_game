// node sim/picks.ts <name of saved games> [--bot optimizer] [--only hb_sh7,hb_sh8]
// How often is a Habit taken when it lies on the table, and how often is it given up for another one? By stretch of the game, front houses.
// A draft shows 3 or 4 cards: 25-33% would be chance. Nothing should stay above 80%, nothing below 5% everywhere.
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { HABITS } from '../src/content/index.ts';
import type { SimReport } from './simulate.ts';

const { values, positionals } = parseArgs({ allowPositionals: true, options: { bot: { type: 'string', default: 'optimizer' }, only: { type: 'string' } } });
const CACHE = new URL(process.env.PTM_CACHE ?? '../node_modules/.cache/push-the-moon/', import.meta.url);
const reports = positionals.flatMap((name) => (JSON.parse(readFileSync(new URL(`tune-${name}.json`, CACHE), 'utf8')) as { report: SimReport }[]).map((x) => x.report))
  .filter((r) => r.bot === values.bot && r.drafts);
const eras = ['house1', 'street', 'town', 'tour', 'eclipse', 'moon'] as const;
const count = new Map<string, { shown: number; took: number; dropped: number }>();
const of = (era: string, id: string) => {
  const key = `${era} ${id}`;
  let row = count.get(key);
  if (!row) count.set(key, row = { shown: 0, took: 0, dropped: 0 });
  return row;
};
for (const r of reports) for (const d of r.drafts) {
  for (const id of d.cards) of(d.stretch, id).shown++;
  if (d.took) of(d.stretch, d.took).took++;
  if (d.drop) of(d.stretch, d.drop).dropped++;
}
console.log(`${values.bot}, ${reports.length} games: taken when shown (times shown), given up later\n${''.padEnd(9)}${eras.map((e) => e.padStart(18)).join('')}`);
for (const id of values.only?.split(',') ?? Object.keys(HABITS)) {
  console.log(id.padEnd(9) + eras.map((era) => {
    const { shown, took, dropped } = of(era, id);
    return (shown ? `${Math.round((100 * took) / shown)}% (${shown}) ${took ? Math.round((100 * dropped) / took) : 0}%` : '-').padStart(18);
  }).join(''));
}
