// npm-less: node sim/checkpoints.ts [--seed 3] [--bot active]
// Plays one whole game and writes src/admin/checkpoints.gen.ts: the state of the game at every milestone, for the admin panel.
import { readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { deflateRawSync } from 'node:zlib';
import type { Checkpoint } from '../src/admin/checkpoints.ts';
import { Game, metaViews, type GameEvent, type GameState, type HouseOrder } from '../src/engine/index.ts';
import { BOTS } from './bots.ts';
import { isMain } from './pool.ts';
import { simulate } from './simulate.ts';

interface Milestone {
  id: string;
  group: string;
  name: string;
  /** asked after every step that brought news, until it says yes */
  when: (g: Game, news: readonly GameEvent[]) => boolean;
}

const runStarts = (kind: string, index: number) => (_g: Game, news: readonly GameEvent[]) =>
  news.some((e) => e.type === 'runStart' && e.kind === kind && e.index === index);
/** a house of this sort has just begun in some household */
const builds = (test: (o: HouseOrder) => boolean) => (g: Game, news: readonly GameEvent[]) =>
  news.some((e) => e.type === 'houseStart') && g.s.households.some((h) => h.order && test(h.order));
const phasesDone = (n: number) => (g: Game) => g.s.run.kind === 'moon' && metaViews(g).moon().phases.filter((p) => p.done).length >= n;
const at = (group: string, id: string, name: string, when: Milestone['when']): Milestone => ({ id, group, name, when });

export const MILESTONES: Milestone[] = [
  at('House 1', 'house1-start', 'A new game', () => true),
  ...[1, 2, 3, 4, 5].map((n) => at('House 1', `house1-topple-${n}`, `After Topple ${n}`, (g) => g.s.run.kind === 'first' && (g.houses[0]?.s.log.length ?? 0) >= n)),
  at('New Litter', 'first-keys', 'House 1 finished, first Keys', (_g, news) => news.some((e) => e.type === 'houseEnd')),
  at('New Litter', 'first-trait', 'First house with a trait', (g, news) => news.some((e) => e.type === 'houseStart') && !!g.houses[0]?.spec.majors.length),
  at('New Litter', 'first-dare', 'First Dare', builds((o) => o.kind === 'dare')),
  ...[1, 2, 3].map((n) => at('New Litter', `litter-${n}`, `New Litter ${n}: street ${n + 1} begins`, runStarts('litter', n + 1))),
  ...[1, 4, 8].map((n) => at('Town', `town-${n}`, `Town, district ${n} begins`, runStarts('district', n))),
  at('Town', 'first-tower', 'First Tower', builds((o) => o.kind === 'tower')),
  ...[1, 3, 8].map((n) => at('Tour', `tour-${n}`, `Tour, country ${n} begins`, runStarts('country', n))),
  ...[1, 2, 3, 4].map((n) => at('Eclipse', `eclipse-${n}`, `Eclipse ${n} begins`, runStarts('eclipse', n))),
  at('Eclipse', 'first-exam', 'First exam', builds((o) => o.kind === 'designed' && o.use === 'exam')),
  at('New Moon', 'moon-1', 'New Moon, phase 1', runStarts('moon', 1)),
  at('New Moon', 'moon-4', 'New Moon, phase 4', phasesDone(3)),
  at('New Moon', 'moon-8', 'New Moon, phase 8', phasesDone(7)),
  at('End', 'finale', 'The last house', runStarts('finale', 1)),
  at('End', 'push', 'Everybody pushes', (g) => g.s.lastPush >= 0),
  at('End', 'after', 'The Moon has fallen', (_g, news) => news.some((e) => e.type === 'moonFalls')),
];

/** What a player would find: the switches of the bot are off again. */
function clean(s: GameState): GameState {
  const g = Game.load(structuredClone(s));
  for (const { id } of g.s.households) g.dispatch({ type: 'policy', hh: id, policy: null });
  g.dispatch({ type: 'auto', patch: { on: {} } });
  return g.s;
}
export const pack = (s: GameState): string => deflateRawSync(JSON.stringify(s), { level: 9 }).toString('base64');

export function collect(bot: string, seed: number, maxHours = 700): { found: Checkpoint[]; missing: string[]; hours: number } {
  const from = Game.create(seed);
  const found = new Map<string, Checkpoint>();
  const look = (g: Game, news: readonly GameEvent[]) => {
    for (const m of MILESTONES) {
      if (found.has(m.id) || !m.when(g, news)) continue;
      found.set(m.id, { id: m.id, group: m.group, name: m.name, hours: Math.round(g.s.t / 360) / 10, data: pack(clean(g.s)) });
    }
  };
  look(from, []);
  const r = simulate(BOTS[bot]!(seed), { seed, maxHours, from, watch: look });
  return { found: MILESTONES.flatMap((m) => found.get(m.id) ?? []).sort((a, b) => a.hours - b.hours), missing: MILESTONES.filter((m) => !found.has(m.id)).map((m) => m.id), hours: r.hours };
}

export const FILE = new URL('../src/admin/checkpoints.gen.ts', import.meta.url);
if (isMain(import.meta.url)) {
  const { values } = parseArgs({ options: { seed: { type: 'string', default: '3' }, bot: { type: 'string', default: 'active' }, hours: { type: 'string', default: '700' } } });
  const { found, missing, hours } = collect(values.bot, Number(values.seed), Number(values.hours));
  const rows = found.map((c) => `  { id: '${c.id}', group: '${c.group}', name: '${c.name}', hours: ${c.hours}, data: '${c.data}' },\n`);
  writeFileSync(FILE, `// Written by sim/checkpoints.ts (bot ${values.bot}, seed ${values.seed}, ${hours.toFixed(0)} h). Do not edit.
import type { Checkpoint } from './checkpoints.ts';

export const CHECKPOINTS: Checkpoint[] = [
${rows.join('')}];
`);
  console.log(`${found.length} checkpoints, ${(readFileSync(FILE).length / 1000).toFixed(0)} kB${missing.length ? `, missing: ${missing.join(', ')}` : ''}`);
  for (const c of found) console.log(`  ${c.id.padEnd(16)} ${String(c.hours).padStart(6)} h  ${(c.data.length / 1000).toFixed(1)} kB`);
}
