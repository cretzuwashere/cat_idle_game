// node sim/strength.ts [--from <states of tune.ts --keep>,...] [--checkpoints town-1,town-4,...] [--style active] [--most 6]
// How many decades of push is the kit of a player worth in a loop with 4, 5, ... 12 shelves? Takes saved games, builds a house without
// traits and rules for them and makes it heavier step by step: the worth is where a loop lasts as long as the table says (300 s x Pace).
// One number per run (ALLOW) is only right if this is about the same for every number of shelves. ECONOMY E-6.
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { listCheckpoints, openCheckpoint } from '../src/admin/checkpoints.ts';
import { BALANCE } from '../src/content/index.ts';
import { Game, metaViews, specOf, type GameState, type HouseSpec, type ToolId } from '../src/engine/index.ts';
import { playHouse, STYLES, type Style } from './house-player.ts';
import { weigh } from './houses.ts';
import { isMain, median, parallel } from './pool.ts';

const FROM = 4;
const TO = 12;
interface Job { state: string; decades: number; style: Style['id'] }

/** The player's own spec, whatever he may build now, with nothing in it but himself. */
export function bareHouse(state: string, shelves: [number, number] = [FROM, TO], floors = 1): HouseSpec {
  const g = Game.load(JSON.parse(state) as GameState);
  const offer = metaViews(g).offers()[0]?.offer;
  let mine = g.houses[0]?.spec ?? (offer ? specOf(g, 0, { kind: 'lot', offer }) : null);
  if (!mine && g.s.run.kind === 'moon') {
    g.s.moon.contract = { id: 'ph_1', cards: [], tool: 'tl_autos' as ToolId } as never;
    mine = specOf(g, 0, { kind: 'phase' });
  }
  if (!mine) throw new Error(`nothing to build in run ${g.s.run.kind} ${g.s.run.index}`);
  const plain = weigh({ world: 'none', majors: [], posts: mine.loops[0]!.posts, shelves, floors, drafts: true, seed: g.s.seed % 1000 });
  return {
    ...mine, seed: plain.seed, loops: plain.loops, majors: [], minors: [], laws: [], customs: [], bylaw: null, reversed: false, push: 1,
    sources: mine.sources.filter((x) => x.kit), habits: [], drafts: { ...mine.drafts, atStart: Math.max(mine.drafts.atStart, 2), perTopple: 1, picks: 1 }, startZoom: 0,
  };
}
const run = parallel('strength', import.meta.url, ({ state, decades, style }: Job): number[] => {
  const spec = { ...bareHouse(state), push: 10 ** -decades };
  const p = playHouse(spec, { ...STYLES[style], react: 0 }, 6000);
  return Array.from({ length: TO - FROM + 1 }, (_, i) => p.loops[i]?.sec ?? Infinity);
});

if (isMain(import.meta.url)) {
  const { values } = parseArgs({ options: { from: { type: 'string', default: '' }, checkpoints: { type: 'string', default: '' }, style: { type: 'string', default: 'active' }, most: { type: 'string', default: '6' }, threads: { type: 'string', default: '14' } } });
  const cache = new URL(process.env.PTM_CACHE ?? '../node_modules/.cache/push-the-moon/', import.meta.url);
  const states: { name: string; state: string }[] = [];
  for (const name of values.from.split(',').filter(Boolean)) {
    const [file, kind = 'moon'] = name.split(':');
    const all = (JSON.parse(readFileSync(new URL(`states-${file}.json`, cache), 'utf8')) as { bot: string; seed: number; states: Record<string, string> }[]).filter((x) => x.states[kind] && x.bot === values.style);
    states.push(...all.slice(0, Number(values.most)).map((x) => ({ name, state: x.states[kind]! })));
  }
  const wanted = values.checkpoints.split(',').filter(Boolean);
  for (const c of await listCheckpoints()) if (wanted.includes(c.id)) states.push({ name: c.id, state: JSON.stringify(await openCheckpoint(c)) });
  const steps = Array.from({ length: 17 }, (_, i) => i - 1);
  const jobs = states.flatMap(({ state }) => steps.map((decades): Job => ({ state, decades, style: values.style as Style['id'] })));
  const out = await run(jobs, { threads: Number(values.threads) });
  const lines = new Map<string, number[][]>();
  states.forEach(({ name }, n) => {
    const mine = out.slice(n * steps.length, (n + 1) * steps.length);
    const worth = Array.from({ length: TO - FROM + 1 }, (_, i) => {
      const curve = mine.map((x) => x[i]!);
      const at = curve.findIndex((x) => x >= BALANCE.loopSec);
      if (at < 0) return steps.at(-1)!;
      if (at === 0) return steps[0]!;
      const [a, b] = [curve[at - 1]!, curve[at]!];
      return steps[at - 1]! + (Number.isFinite(b) ? Math.log(BALANCE.loopSec / a) / Math.log(b / a) : 0.5);
    });
    lines.set(name, [...(lines.get(name) ?? []), worth]);
  });
  console.log(`decades by shelves        ${Array.from({ length: TO - FROM + 1 }, (_, i) => String(FROM + i).padStart(6)).join('')}`);
  for (const [name, list] of lines) console.log(`${`${name} (${list.length})`.padEnd(26)}${list[0]!.map((_, i) => median(list.map((x) => x[i]!)).toFixed(2).padStart(6)).join('')}`);
}
