// node sim/stairs.ts [--shift=-0.6] [--at=-0.5,-1,-1.5] [--only law_landing] [--majors tr_glass,tr_glass+tr_library]
// How many decades must every loop upstairs get less, so that the second floor is as long as the first? (ECONOMY C-12)
// One number for houses without a law and one per law. Upstairs you bring all Habits and the boxes of the last loop below.
import { parseArgs } from 'node:util';
import { LAWS } from '../src/content/index.ts';
import type { TraitId } from '../src/engine/index.ts';
import { fits, type Case } from './cases.ts';
import { weigh } from './houses.ts';
import { playHouse, STYLES, type Style } from './house-player.ts';
import { isMain, mean, parallel } from './pool.ts';

interface Job { c: Case; style: Style['id']; shift: number; stairs: number }
const run = parallel('stairs', import.meta.url, ({ c, style, shift, stairs }: Job): number => {
  const p = playHouse(weigh(c, shift, stairs), { ...STYLES[style], react: 0 }, 60_000);
  const half = c.shelves[1] - c.shelves[0] + 1;
  if (!p.finished) return NaN;
  return Math.log(mean(p.loops.slice(half).map((l) => l.sec)) / mean(p.loops.slice(0, half).map((l) => l.sec)));
});

if (isMain(import.meta.url)) {
  const { values } = parseArgs({ options: { shift: { type: 'string', default: '-0.6' }, at: { type: 'string', default: '-0.5,-1,-1.5' }, only: { type: 'string', default: '' }, majors: { type: 'string', default: 'none,tr_heatwave,tr_library,tr_restless,tr_doors,tr_clingy,tr_vacuum,tr_watched,tr_night' } } });
  const some = values.majors.split(',').map((x) => (x === 'none' ? [] : x.split('+') as TraitId[]));
  const at = values.at.split(',').map(Number);
  const groups = ['none', ...Object.keys(LAWS)].filter((id) => id.includes(values.only));
  const jobs: (Job & { group: string })[] = groups.flatMap((world) => at.flatMap((stairs) => some.filter((m) => fits([world, ...m]))
    .flatMap((majors) => ([[5, [5, 8]], [6, [5, 9]], [3, [5, 8]]] as [number, [number, number]][]).filter(([posts]) => world === 'none' || posts !== 5)
      .flatMap(([posts, shelves]) => (['optimizer', 'active'] as const).flatMap((style) => [1, 2].map((seed) => ({
        group: world, style, stairs, shift: Number(values.shift), c: { world, majors, posts, shelves, floors: 2, drafts: true, seed },
      })))))));
  const started = performance.now();
  const out = await run(jobs);
  console.log(`time upstairs / downstairs (geometric mean) at stairs = ${at.join(' / ')}`);
  for (const group of groups) {
    const line = (style: Style['id']) => at.map((stairs) => Math.exp(mean(out.filter((x, i) => !Number.isNaN(x) && jobs[i]!.group === group && jobs[i]!.style === style && jobs[i]!.stairs === stairs))).toFixed(2)).join(' ');
    console.log(`${group.padEnd(12)} optimizer ${line('optimizer')}   active ${line('active')}`);
  }
  console.log(`${jobs.length} houses, ${out.filter(Number.isNaN).length} not finished, ${((performance.now() - started) / 1000).toFixed(0)} s`);
}
