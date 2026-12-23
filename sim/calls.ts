// node sim/calls.ts --from <saved states, see tune.ts --keep> [--bot active] [--most 4] [--dares] [--want 270] [--only qc_short]
// How long do Quick Calls (or Dares) take with the kits of whole games? One table row per call, one column per era: minutes at Pace 1,
// and the decades of push its loops have to spare (curve.ts). A call is one loop with four posts and dealt Habits, so the kit of the run is
// worth less there than JOBS.call.hard = 1 would say. Before Lunch is played without its time limit, to see how much is missing.
// --want: the decades of push, by halving, that may still be taken away (+) or are missing (-) until a loop takes that many seconds: add them
// to the number of the call in FIT (sim/table.ts). Better than the estimate from the times, because a call has other time limits than a lot.
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { CALLS, DARES } from '../src/content/index.ts';
import { Game, specOf, type GameState, type HouseOrder } from '../src/engine/index.ts';
import { LEAN_420, spareOn } from './curve.ts';
import { playHouse, STYLES, type Style } from './house-player.ts';
import { isMain, median, parallel } from './pool.ts';

interface Job { state: string; order: HouseOrder; style: Style['id']; want: number }
interface Out { sec: number; loops: number[]; spare: number }
const run = parallel('calls', import.meta.url, (j: Job): Out | null => {
  Reflect.deleteProperty(CALLS.qc_short!.rules ?? {}, 'timeLimit');
  const g = Game.load(JSON.parse(j.state) as GameState);
  const spec = specOf(g, 0, j.order);
  if (!spec) return null;
  const p = playHouse(spec, STYLES[j.style], 3000);
  let [low, high] = [-6, 6];
  while (j.want && high - low > 0.1) {
    const mid = (low + high) / 2;
    const x = playHouse({ ...spec, push: spec.push * 10 ** -mid }, STYLES[j.style], j.want * spec.loops.length);
    if (x.finished && x.sec <= j.want * spec.loops.length) low = mid; else high = mid;
  }
  return p.finished ? { sec: p.sec, loops: p.loops.map((l) => l.sec), spare: (low + high) / 2 } : null;
});

if (isMain(import.meta.url)) {
  const { values } = parseArgs({ options: { from: { type: 'string', default: 'final' }, bot: { type: 'string', default: 'active' }, most: { type: 'string', default: '4' }, dares: { type: 'boolean' }, want: { type: 'string', default: '0' }, only: { type: 'string', default: '' } } });
  const cache = new URL(process.env.PTM_CACHE ?? '../node_modules/.cache/push-the-moon/', import.meta.url);
  const games = (JSON.parse(readFileSync(new URL(`states-${values.from}.json`, cache), 'utf8')) as { bot: string; states: Record<string, string> }[])
    .filter((x) => x.bot === values.bot).slice(0, Number(values.most));
  const eras = ['litter', 'district', 'country', 'eclipse', 'moon'];
  const kind = values.dares ? 'dare' : 'call';
  const want = Number(values.want);
  const ids = Object.keys(values.dares ? DARES : CALLS).filter((id) => !values.only || values.only.split(',').includes(id));
  const jobs = ids.flatMap((id) => eras.flatMap((era) => games.filter((g) => g.states[era]).map((g) => ({ id, era, job: { state: g.states[era]!, order: { kind, id } as HouseOrder, style: values.bot as Style['id'], want } }))));
  const out = await run(jobs.map((x) => x.job));
  console.log(`${kind}s, ${values.bot}: minutes (decades to spare${want ? ` against loops of ${want} s, measured` : ''})`);
  console.log(''.padEnd(12), eras.map((e) => e.padStart(16)).join(''));
  for (const id of ids) console.log(id.padEnd(12), eras.map((era) => {
    const l = out.filter((o, i) => o && jobs[i]!.id === id && jobs[i]!.era === era) as Out[];
    return (l.length ? `${(median(l.map((x) => x.sec)) / 60).toFixed(1)} (${median(want ? l.map((x) => x.spare) : l.flatMap((x) => x.loops.map((s) => spareOn(LEAN_420, s)))).toFixed(1)})` : '-').padStart(16);
  }).join(''), want ? `  all ${median(out.flatMap((o, i) => (o && jobs[i]!.id === id ? [o.spare] : []))).toFixed(2)}` : '');
}
