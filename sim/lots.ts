// node sim/lots.ts --from <saved states, see tune.ts --keep> [--bot active] [--most 5] [--draws 2] [--traits tr_carpet,tr_glass] [--more tr_carpet:-5,...]
// Are houses with a certain big trait too quick or too slow with the numbers of the files now? Lots with it, and with as many other traits as
// the run asks for, are played with the kits that whole games had at the start of an era. One line per trait: house minutes of a loop and
// decades to spare (curve.ts), by era and shelves. About three minutes instead of the forty of whole games. --more tries other corrections.
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { TRAITS } from '../src/content/index.ts';
import { Game, rng, specOf, type GameState, type HouseSpec, type TraitId } from '../src/engine/index.ts';
import { LEAN_420, spareOn } from './curve.ts';
import { playHouse, STYLES, type Style } from './house-player.ts';
import { isMain, median, parallel } from './pool.ts';

const ERAS = { district: 1, country: 2, eclipse: 3 } as const; // state at the start of it: big traits of a lot
export type Era = keyof typeof ERAS;
export interface Job { state: string; era: Era; trait: TraitId | null; draw: number; style: Style['id']; more: Record<string, number> }
interface Out { loops: { shelves: number; floor: number; sec: number }[]; majors: TraitId[] }
/** A lot of the run that the state is in, with this trait and others that go with it. */
export function lot(j: Job, change: (g: Game) => void = () => {}): HouseSpec | null {
  const s = JSON.parse(j.state) as GameState;
  for (const h of s.households) Object.assign(h, { order: null, house: null, parked: null });
  const g = Game.load(s);
  change(g);
  const r = rng(g.s.seed, 'lots', j.era, j.trait ?? '', j.draw);
  const legal = (list: TraitId[]) => list.every((a) => list.every((b) => a === b || !(TRAITS[a]!.excludes ?? []).includes(b as never)));
  const rules = [g.s.run.law, ...g.s.run.customs, g.s.run.bylaw].filter(Boolean) as string[];
  const all = (Object.keys(TRAITS) as TraitId[]).filter((id) => !rules.some((x) => (TRAITS[id]!.excludes ?? []).includes(x as never)));
  if (j.trait && !all.includes(j.trait)) return null;
  const majors: TraitId[] = j.trait ? [j.trait] : [];
  for (const id of r.sample(all, all.length)) if (majors.length < ERAS[j.era] && !majors.includes(id) && legal([...majors, id])) majors.push(id);
  const slot = g.s.run.slots.findIndex((x) => x.state === 'open');
  const offer = { lot: Math.max(0, slot), card: 0, kind: 'lot' as const, seed: r.int(2 ** 31), name: [0, 0, 0] as [number, number, number], majors, turns: false, minors: [], pips: 0, estimate: 0, keys: 1 };
  const spec = specOf(g, 0, { kind: 'lot', offer });
  const more = 10 ** majors.reduce((sum, id) => sum + (j.more[id] ?? 0), 0);
  return spec && { ...spec, loops: spec.loops.map((l) => ({ ...l, boost: l.boost * more })) };
}
const run = parallel('lots', import.meta.url, (j: Job): Out | null => {
  const spec = lot(j);
  if (!spec) return null;
  const p = playHouse(spec, STYLES[j.style], 3000);
  return p.finished ? { loops: p.loops.map((l, i) => ({ shelves: spec.loops[i]!.shelves, floor: spec.loops[i]!.floor, sec: l.sec })), majors: spec.majors as TraitId[] } : null;
});

if (isMain(import.meta.url)) {
  const { values } = parseArgs({ options: {
    from: { type: 'string', default: 'final' }, bot: { type: 'string', default: 'active' }, most: { type: 'string', default: '5' }, draws: { type: 'string', default: '2' },
    traits: { type: 'string' }, more: { type: 'string', default: '' },
  } });
  const cache = new URL(process.env.PTM_CACHE ?? '../node_modules/.cache/push-the-moon/', import.meta.url);
  const games = (JSON.parse(readFileSync(new URL(`states-${values.from}.json`, cache), 'utf8')) as { bot: string; states: Record<string, string> }[])
    .filter((x) => x.bot === values.bot).slice(0, Number(values.most));
  const more = Object.fromEntries(values.more.split(',').filter(Boolean).map((x) => { const [id, d] = x.split(':'); return [id!, Number(d)]; }));
  const ids = (values.traits?.split(',') ?? Object.keys(TRAITS).filter((id) => id.startsWith('tr_'))) as TraitId[];
  const jobs = ids.flatMap((trait) => (Object.keys(ERAS) as Era[]).flatMap((era) => games.filter((g) => g.states[era]).flatMap((g) =>
    Array.from({ length: Number(values.draws) }, (_, draw): Job => ({ state: g.states[era]!, era, trait, draw, style: values.bot as Style['id'], more })))));
  const out = await run(jobs);
  const groups: [string, (k: number) => boolean][] = [['to 6', (k) => k <= 6], ['7-8', (k) => k === 7 || k === 8], ['9 on', (k) => k >= 9]];
  console.log(`${values.bot}: house minutes of a loop, median (decades to spare)`);
  console.log(''.padEnd(12), (Object.keys(ERAS) as Era[]).flatMap((era) => groups.map(([g]) => `${era} ${g}`.padStart(15))).join(''));
  const line = (name: string, pick: (i: number) => boolean) => console.log(name.padEnd(12), (Object.keys(ERAS) as Era[]).flatMap((era) => groups.map(([, has]) => {
    const l = out.flatMap((o, i) => (o && pick(i) && jobs[i]!.era === era ? o.loops.filter((x) => has(x.shelves)) : []));
    return (l.length > 4 ? `${(median(l.map((x) => x.sec)) / 60).toFixed(1)} (${median(l.map((x) => spareOn(LEAN_420, x.sec))).toFixed(1)})` : '-').padStart(15);
  })).join(''));
  for (const id of ids) line(id, (i) => jobs[i]!.trait === id);
  line('all', () => true);
}
