// node sim/lag.ts [--hours 2] [--only eclipse-2,moon-1] [--limit 50] [--top 3] [--repeat 3]
// How long does the longest single piece of work take? One engine event or one action cannot be cut, so the page stands still for it.
// 'cards' = estimates on new cards, 'strength' = the line on the card of a finished house: a piece per frame where the engine can cut them.
// Starts at every milestone of the admin panel, lets the active bot play on, and times each event and action.
// A computer that is busy with something else adds time, never takes any away: each stretch is played --repeat times and the fastest counts.
import { parseArgs } from 'node:util';
import { listCheckpoints, openCheckpoint } from '../src/admin/checkpoints.ts';
import { countEstimates, Game, metaViews, type GameState } from '../src/engine/index.ts';
import { sanitize } from '../src/save/sanitize.ts';
import { BOTS } from './bots.ts';
import { isMain } from './pool.ts';
import { simulate } from './simulate.ts';

interface Piece { what: string; t: number; ms: number }

/** Every piece of work of this stretch, in order. The same in every repetition, because the game is deterministic. */
export function pieces(state: GameState, hours: number): Piece[] {
  const g = Game.load(structuredClone(state));
  const out: Piece[] = [];
  let inside = 0;
  let seen: string[] = [];
  const timed = <A extends unknown[], R>(name: string, work: (...a: A) => R) => (...a: A): R => {
    if (inside++) try { return work(...a); } finally { inside--; }
    seen = [];
    const from = performance.now();
    try { return work(...a); } finally {
      const ms = performance.now() - from;
      inside--;
      out.push({ what: `${name}${name === 'action' ? ` ${(a[0] as { type: string }).type}` : ''}: ${[...new Set(seen)].join(' ') || '-'}`, t: g.s.t, ms });
      if (name !== 'cards') while (!piece());
    }
  };
  /** what the page does with new cards: a piece per frame */
  const piece = timed('cards', () => countEstimates(g, () => false));
  g.advanceTo = timed('event', g.advanceTo.bind(g));
  g.dispatch = timed('action', g.dispatch.bind(g));
  simulate(BOTS.active!(3), {
    seed: 3, maxHours: hours, from: g,
    onEvent: (_g, e) => { if (e.type !== 'seen') seen.push(e.type === 'gain' ? `gain-${e.what}` : e.type); },
    watch: (now, news) => {
      if (!news.some((e) => e.type === 'houseEnd' && e.hh === 0)) return;
      timed('screen', () => metaViews(now).offers())();
      const strength = metaViews(now).strength as (hh: 0, more: () => boolean) => unknown;
      const part = timed('strength', () => { let one = true; return strength(0, () => one && !(one = false)); });
      while (part() === undefined);
    },
  });
  return out;
}

if (isMain(import.meta.url)) {
  const { values } = parseArgs({ options: {
    hours: { type: 'string', default: '2' }, only: { type: 'string', default: '' }, limit: { type: 'string', default: '50' },
    top: { type: 'string', default: '3' }, repeat: { type: 'string', default: '3' },
  } });
  const only = values.only.split(',').filter(Boolean);
  let worst = 0;
  for (const c of await listCheckpoints()) {
    if (only.length ? !only.includes(c.id) : c.group === 'House 1' && c.id !== 'house1-topple-5') continue;
    const { state } = sanitize(await openCheckpoint(c)); // fields that are newer than the checkpoint
    const runs = Array.from({ length: Number(values.repeat) }, () => pieces(state, Number(values.hours)));
    const best = runs[0]!.map((x, i) => ({ ...x, ms: Math.min(...runs.map((r) => r[i]!.ms)) }));
    if (runs.some((r) => r.length !== best.length)) throw new Error(`${c.id}: two runs of the same game differ`);
    const over = best.filter((x) => x.ms > Number(values.limit));
    console.log(`${c.id.padEnd(15)} ${best.length} pieces, ${over.length} over ${values.limit} ms`);
    for (const x of best.sort((a, b) => b.ms - a.ms).slice(0, Number(values.top))) console.log(`   ${x.ms.toFixed(0).padStart(5)} ms  ${x.what}`);
    worst = Math.max(worst, ...over.map((x) => x.ms));
  }
  console.log(worst ? `Longest piece: ${worst.toFixed(0)} ms` : 'All pieces below the limit');
}
