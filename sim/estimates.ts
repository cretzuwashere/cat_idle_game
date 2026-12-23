// Are the times on the offer cards true? Lets the active bot play from every milestone and compares each finished house with its card.
// node sim/estimates.ts [--hours 40] [--houses 6] [--only town-4,tour-3] [--seed 5]      one line per milestone, then all together
import { parseArgs } from 'node:util';
import { listCheckpoints, openCheckpoint } from '../src/admin/checkpoints.ts';
import { Game } from '../src/engine/index.ts';
import { sanitize } from '../src/save/sanitize.ts';
import { BOTS } from './bots.ts';
import { simulate } from './simulate.ts';

const { values } = parseArgs({ options: { hours: { type: 'string', default: '40' }, houses: { type: 'string', default: '6' }, only: { type: 'string', default: '' }, seed: { type: 'string', default: '5' } } });
const only = values.only.split(',').filter(Boolean);
const seed = Number(values.seed);

const quantile = (list: number[], p: number): number => [...list].sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(p * list.length))]!;
function line(name: string, ratios: number[]): void {
  const errors = ratios.map((x) => Math.abs(x - 1));
  const near = ratios.filter((x) => x < 1.5 && x > 1 / 1.5).length;
  console.log(`${name.padEnd(14)} ${String(ratios.length).padStart(3)} houses | card / real: ${quantile(ratios, 0.5).toFixed(2)} (${quantile(ratios, 0.05).toFixed(2)} to ${quantile(ratios, 0.95).toFixed(2)})`
    + ` | median error ${(100 * quantile(errors, 0.5)).toFixed(0)}% | within a factor of 1.5: ${((100 * near) / ratios.length).toFixed(0)}%`);
}

const all: number[] = [];
for (const c of await listCheckpoints()) {
  if (only.length ? !only.includes(c.id) : c.group === 'House 1') continue;
  const g = Game.load(sanitize(await openCheckpoint(c)).state);
  const ratios: number[] = [];
  let card: number | null = null;
  simulate(BOTS.active!(seed), {
    seed, maxHours: Number(values.hours), from: g, stop: () => ratios.length >= Number(values.houses),
    watch: (now, news) => {
      for (const e of news) {
        if (!('hh' in e) || e.hh !== 0) continue;
        if (e.type === 'houseEnd') {
          if (card !== null && !e.left && now.ended[0]) ratios.push(card / now.ended[0].sec);
          card = null;
        }
        if (e.type === 'houseStart') {
          const { order } = now.s.households[0]!;
          card = order?.kind === 'lot' ? order.offer.estimate : null;
        }
      }
    },
  });
  if (ratios.length) line(c.id, ratios);
  all.push(...ratios);
}
line('all', all);
