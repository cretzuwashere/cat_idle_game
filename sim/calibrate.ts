// npm run calibrate -- [--groups base,laws] [--only tr_glass] [--write]
// Finds the Topple bonus of every kind of house (ECONOMY E-5, E-5.1) and writes src/content/calibration.gen.ts.
// Results of earlier runs are kept in node_modules/.cache, so groups can be calibrated one after another.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { calibrateRow, combine, type Cell, type RowJob } from './ease.ts';
import { isMain, parallel } from './pool.ts';
import { allRows, bylawRows, lawPairRows, pairRows, phaseRows, twoLaws, type Row } from './rows.ts';
import { writeTable } from './table.ts';

const run = parallel('calibrate', import.meta.url, (job: RowJob): Cell[] => calibrateRow(job));

/** key = world major posts */
export type Raw = Record<string, { group: string; world: string; major: string; posts: number; rows: Cell[][] }>;
/** PTM_CACHE = another folder, for a second copy of the project */
const CACHE = new URL(process.env.PTM_CACHE ?? '../node_modules/.cache/push-the-moon/', import.meta.url);
const FILE = new URL('calibration.json', CACHE);
export const loadRaw = (): Raw => (existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) as Raw : {});

if (isMain(import.meta.url)) {
  const { values } = parseArgs({
    options: { groups: { type: 'string', default: 'base,laws,customs,capitals,dares,calls,phases,bylaws,twolaws,pairs,lawpairs' }, only: { type: 'string' }, write: { type: 'boolean', default: false } },
  });
  const groups = values.groups.split(',').filter(Boolean);
  const rows: Row[] = [...allRows(), ...phaseRows(), ...bylawRows(), ...twoLaws(), ...pairRows(), ...lawPairRows()]
    .filter((r) => groups.includes(r.group) && (!values.only || `${r.world} ${r.major} ${r.posts}`.includes(values.only)));
  const jobs = rows.flatMap((r) => r.cases.map((c) => ({ row: r, job: { c, ...(r.target ? { target: r.target } : {}) } as RowJob })));
  // the long ones first, so that no thread works alone at the end
  jobs.sort((a, b) => b.job.c.posts * (b.job.c.shelves[1] ** 2) - a.job.c.posts * (a.job.c.shelves[1] ** 2));
  console.log(`${rows.length} rows, ${jobs.length} floors`);
  const start = performance.now();
  let last = start;
  const out = await run(jobs.map((x) => x.job), {
    onDone: (_cell, _i, left) => {
      if (performance.now() - last < 30_000) return;
      last = performance.now();
      console.log(`${((last - start) / 1000).toFixed(0)} s, ${left} floors left`);
    },
  });
  const raw = loadRaw();
  for (const r of rows) {
    raw[`${r.world} ${r.major} ${r.posts}`] = {
      group: r.group, world: r.world, major: r.major, posts: r.posts, rows: jobs.flatMap((x, i) => (x.row === r ? [out[i]!] : [])),
    };
  }
  mkdirSync(CACHE, { recursive: true });
  writeFileSync(FILE, JSON.stringify(raw));
  for (const r of rows) {
    const e = combine(raw[`${r.world} ${r.major} ${r.posts}`]!.rows);
    console.log(`${r.world.padEnd(12)} ${r.major.padEnd(24)} ${r.posts} | ${Object.entries(e).map(([k, x]) => `${k}:${x.toFixed(2)}`).join(' ')}`);
  }
  if (values.write) await writeTable(raw);
  console.log(`${((performance.now() - start) / 1000).toFixed(0)} s`);
}
