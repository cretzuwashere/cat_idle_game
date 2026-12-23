// npm run sim -- --bot active --seeds 9 --hours 3
import { parseArgs } from 'node:util';
import { BOTS } from './bots.ts';
import { simulate } from './simulate.ts';

const { values } = parseArgs({
  options: { bot: { type: 'string', default: 'optimizer,active,casual' }, seeds: { type: 'string', default: '3' }, hours: { type: 'string', default: '3' } },
});
const median = (list: number[]) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)] ?? NaN;

for (const id of values.bot.split(',')) {
  const make = BOTS[id];
  if (!make) throw new Error(`no bot "${id}", have: ${Object.keys(BOTS).join(', ')}`);
  const start = performance.now();
  const runs = Array.from({ length: Number(values.seeds) }, (_, i) =>
    simulate(make(i + 1), { seed: i + 1, maxHours: Number(values.hours), stop: (g) => !g.houses[0] })); // until the outer game exists: house 1
  const minutes = runs.map((r) => (r.houses[0]?.sec ?? NaN) / 60);
  console.log(`${id}: house 1 median ${median(minutes).toFixed(1)} min (${Math.min(...minutes).toFixed(1)}-${Math.max(...minutes).toFixed(1)}),`
    + ` loops of seed 1: ${runs[0]!.loops.map((l) => Math.round(l.sec)).join(', ')} s,`
    + ` Van share ${Math.round(100 * median(runs.flatMap((r) => r.loops.map((l) => l.vanShare))))}%,`
    + ` ${((performance.now() - start) / runs.length).toFixed(0)} ms per run`);
}
