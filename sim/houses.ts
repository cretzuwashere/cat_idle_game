// node sim/houses.ts [--sets plain,laws,customs,majors,pairs] [--seeds 3] [--shift -0.6] [--stairs -0.4] [--habit 0.068] [--loops] [--quiet]
// Whole houses at hardness 1 without a kit, with Habits from the drafts: does the table give the nominal time, is the upper floor
// as long as the ground floor, and how far are the majors apart? (ECONOMY C-8, C-12, C-14)
import { parseArgs } from 'node:util';
import { BALANCE, CUSTOMS, LAWS } from '../src/content/index.ts';
import type { HabitId, HouseSpec, TraitId } from '../src/engine/index.ts';
import { fits, houseOf, idsOf, MAJORS, type Case } from './cases.ts';
import { easeOf } from './ease-rule.ts';
import { playHouse, STYLES, type Style } from './house-player.ts';
import { isMain, mean, median, parallel, quantile } from './pool.ts';
import { PAIRS } from './rows.ts';

/** The house of a case with the Topple bonus of the table. `stairs` = decades for every loop upstairs. */
export function weigh(c: Case, shift = 0, stairs = 0, perHabit = BALANCE.habitCorrection): HouseSpec {
  const [from, to] = c.shelves;
  const perFloor = to - from + 1;
  let least = -Infinity;
  return houseOf(c, (i, k) => {
    if (k === from) least = -Infinity;
    const floor = Math.floor(i / perFloor);
    const e = Math.max(least, easeOf(idsOf(c.world), c.turns ? [c.majors[i % c.majors.length]!] : c.majors, c.posts, k));
    least = e - BALANCE.minStepDown;
    const habits = !c.drafts ? 0 : floor ? to - 1 + (k - from) + (floor - 1) * perFloor : k - 2;
    return e + shift + (floor ? stairs : 0) - perHabit * Math.min(BALANCE.houseHabits, habits);
  });
}

interface Job { c: Case; style: Style['id']; shift: number; stairs: number; perHabit: number }
export interface HouseResult { sec: number; loops: number[]; firstTop: number[]; habits: HabitId[]; finished: boolean }
const run = parallel('houses', import.meta.url, ({ c, style, shift, stairs, perHabit }: Job): HouseResult => {
  const spec = weigh(c, shift, stairs, perHabit);
  // automation is owned from the third house on: everybody buys and Topples at once
  const p = playHouse(spec, { ...STYLES[style], react: 0 }, 60_000);
  return { sec: p.sec, loops: p.loops.map((l) => l.sec), firstTop: p.loops.map((l) => l.firstTop), habits: p.habits, finished: p.finished };
});

if (isMain(import.meta.url)) {
  const { values } = parseArgs({ options: {
    sets: { type: 'string', default: 'plain,laws,customs,majors' }, seeds: { type: 'string', default: '3' }, stairs: { type: 'string', default: '0' }, shift: { type: 'string', default: '0' },
    habit: { type: 'string', default: `${BALANCE.habitCorrection}` },
    styles: { type: 'string', default: 'optimizer,active,casual' }, loops: { type: 'boolean', default: false }, quiet: { type: 'boolean', default: false },
  } });
  const seeds = Array.from({ length: Number(values.seeds) }, (_, i) => i + 1);
  const styles = values.styles.split(',') as Style['id'][];
  const list: { set: string; name: string; c: Case }[] = [];
  const add = (set: string, name: string, c: Omit<Case, 'drafts' | 'floors'> & { floors?: number }) => {
    if (values.sets.split(',').includes(set)) list.push({ set, name, c: { floors: 2, drafts: true, ...c } });
  };
  add('plain', 'street 1', { world: 'none', majors: [], posts: 4, shelves: [3, 8], floors: 1 });
  add('plain', 'litter 4', { world: 'none', majors: [], posts: 5, shelves: [4, 8], floors: 1, van: 100 });
  add('plain', 'district', { world: 'none', majors: [], posts: 5, shelves: [5, 8] });
  add('plain', 'district, side', { world: 'none', majors: [], posts: 3, shelves: [5, 8] });
  add('plain', 'stop', { world: 'none', majors: [], posts: 6, shelves: [5, 9] });
  for (const law of Object.keys(LAWS)) {
    add('laws', law, { world: law, majors: [], posts: 6, shelves: [5, 10] });
    add('laws', `${law}, lamp`, { world: law, majors: [], posts: 3, shelves: [5, 8] });
  }
  for (const id of Object.keys(CUSTOMS)) if (CUSTOMS[id as keyof typeof CUSTOMS]!.rules || CUSTOMS[id as keyof typeof CUSTOMS]!.shelves) add('customs', id, { world: id, majors: [], posts: 6, shelves: [5, 9] });
  for (const major of MAJORS) {
    add('majors', `${major} 4`, { world: 'none', majors: [major], posts: 4, shelves: [4, 8], floors: 1 });
    add('majors', `${major} 5`, { world: 'none', majors: [major], posts: 5, shelves: [5, 8] });
    add('majors', `${major} 6`, { world: 'none', majors: [major], posts: 6, shelves: [5, 9] });
  }
  PAIRS.forEach((pair, i) => {
    const majors = pair.split('+') as TraitId[];
    if (i % 4 === 0) add('pairs', `${pair} 5`, { world: 'none', majors, posts: 5, shelves: [5, 10] });
    const law = Object.keys(LAWS)[i % 4]!;
    if (fits([law, ...majors])) add('pairs', `${law} ${pair} 6`, { world: law, majors, posts: 6, shelves: [5, 10] });
  });
  const jobs = list.flatMap(({ c }) => styles.flatMap((style) => seeds.map((seed): Job => ({ c: { ...c, seed }, style, shift: Number(values.shift), stairs: Number(values.stairs), perHabit: Number(values.habit) }))));
  const started = performance.now();
  const out = await run(jobs);
  const all = new Map<string, number[]>();
  console.log('house time / nominal time (upper floor / ground floor); median over the seeds');
  list.forEach((x, i) => {
    const cells = styles.map((style, j) => {
      const mine = seeds.map((_, n) => out[(i * styles.length + j) * seeds.length + n]!);
      const loops = mine[0]!.loops.length;
      const ratio = median(mine.map((r) => (r.finished ? r.sec / (loops * BALANCE.loopSec) : 99)));
      const up = median(mine.map((r) => mean(r.loops.slice(loops / 2)) / mean(r.loops.slice(0, loops / 2))));
      const key = `${x.set} ${style}`;
      all.set(key, [...(all.get(key) ?? []), ratio]);
      const longest = median(mine.map((r) => Math.max(...r.loops)));
      return `${ratio.toFixed(2)}${x.c.floors === 2 ? ` (${up.toFixed(2)})` : '       '} longest ${longest.toFixed(0).padStart(4)}`;
    });
    if (!values.quiet) console.log(`${x.name.padEnd(34)} ${cells.join('  | ')}`);
  });
  // loop by loop: a flat line means that the correction per Habit is right, a level step at the stairs is what `stairs` is for
  if (values.loops) {
    for (const set of new Set(list.map((x) => x.set))) {
      for (const [j, style] of styles.entries()) {
        const by = new Map<string, number[]>();
        list.forEach((x, i) => {
          if (x.set !== set) return;
          const perFloor = x.c.shelves[1] - x.c.shelves[0] + 1;
          for (let n = 0; n < seeds.length; n++) out[(i * styles.length + j) * seeds.length + n]!.loops.forEach((sec, l) => {
            const key = `${Math.floor(l / perFloor)} ${l % perFloor}`;
            by.set(key, [...(by.get(key) ?? []), Math.log(sec / BALANCE.loopSec)]);
          });
        });
        const line = (floor: number) => [...by].filter(([key]) => key.startsWith(`${floor} `)).map(([, l]) => Math.exp(mean(l)).toFixed(2)).join(' ');
        console.log(`${set.padEnd(8)} ${style.padEnd(10)} below: ${line(0)}   above: ${line(1)}`);
      }
    }
  }
  for (const [key, l] of all) console.log(`${key.padEnd(20)} median ${median(l).toFixed(2)}, 10%-90% ${quantile(l, 0.1).toFixed(2)}-${quantile(l, 0.9).toFixed(2)}`);
  console.log(`${((performance.now() - started) / 1000).toFixed(0)} s`);
}
