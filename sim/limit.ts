// node sim/limit.ts [<name of saved games> ...]: what the line of D-035 in meta/ease.ts does (a pair of big traits without a measured cell keeps to
// the limit too, when three traits are put together from their pairs). Both rules are read from ease.ts itself, one with the line, one without.
// 1. Every legal mix of three traits: how many lie more than half a decade outside of their known parts?
// 2. The example in tests/meta/spec-ease.test.ts: measured again with the reference player, against both rules.
// 3. The front loops of saved games (node sim/tune.ts --gain 0 --save <name>): how many would get another Topple bonus?
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { EASE, LAWS, TRAITS } from '../src/content/index.ts';
import * as now from '../src/engine/meta/ease.ts';
import type { TraitId } from '../src/engine/index.ts';
import { fits } from './cases.ts';
import { calibrateRow } from './ease.ts';
import { loadGames } from './fit.ts';
import { frontHouses } from './given.ts';
import { fitOf } from './table.ts';

type Rule = typeof now.easeOf;
const WITH = '[...[[], ...sorted.map((a) => [a])].map((m) => mix(first, m, posts, k)), ...pairs.map((m) => easeOf([first], m, posts, k))]';
const WITHOUT = '[[], ...sorted.map((a) => [a]), ...pairs].map((m) => mix(first, m, posts, k))';

/** meta/ease.ts as it was before D-035: a copy in the folder for temporary files, with this one line changed back. */
async function before(): Promise<Rule> {
  const here = new URL('../src/engine/meta/ease.ts', import.meta.url);
  const text = readFileSync(here, 'utf8');
  if (text.split(WITH).length !== 2) throw new Error('The line of D-035 is not in meta/ease.ts any more');
  const copy = text.replace(WITH, () => WITHOUT).replace(/from '(\.[^']+)'/g, (_, path: string) => `from '${new URL(path, here).href}'`);
  const folder = mkdtempSync(join(tmpdir(), 'ptm-limit-'));
  const file = join(folder, 'ease-before.mts');
  writeFileSync(file, copy);
  const { easeOf } = (await import(pathToFileURL(file).href)) as typeof now;
  rmSync(folder, { recursive: true });
  return easeOf;
}

/** Decades by which a mix of three lies further outside of its known parts than allowed; NaN = the cards never deal it. */
function outside(rule: Rule, law: string[], mix: TraitId[], posts: number, k: number): number {
  const pairs = [[mix[0]!, mix[1]!], [mix[0]!, mix[2]!], [mix[1]!, mix[2]!]];
  const at = (m: string[]) => rule(law, m, posts, k);
  const parts = [[], ...mix.map((x) => [x]), ...pairs].map(at);
  const e = at(mix);
  return Math.max(e - Math.max(...parts), Math.min(...parts) - e) - 0.5;
}
function* mixes(): Generator<{ law: string[]; mix: TraitId[] }> {
  const ids = Object.keys(TRAITS) as TraitId[];
  for (const law of [[], ...Object.keys(LAWS).map((x) => [x])]) for (const [i, a] of ids.entries()) for (const [j, b] of ids.entries()) for (const c of ids.slice(j + 1)) {
    const mix = [a, b, c];
    const world = EASE[law[0] ?? 'none'];
    const rows = [...(law.length ? mix : []), `${a}+${b}`, `${a}+${c}`, `${b}+${c}`]; // no row = excluded by the law or by each other
    if (i < j && rows.every((x) => world?.[x]) && !mix.some((x) => TRAITS[x]!.excludes?.some((y) => mix.includes(y as TraitId)))) yield { law, mix };
  }
}

const old = await before();
for (const [name, rule] of [['before', old], ['now', now.easeOf]] as const) {
  let [all, bad, worst, where] = [0, 0, 0, ''];
  const byPosts: Record<number, number> = {};
  for (const { law, mix } of mixes()) for (const posts of [3, 5, 6]) for (const k of [2, 3, 4, 5, 6, 8, 10, 12]) {
    const x = outside(rule, law, mix, posts, k);
    all++;
    if (x <= 0.02) continue;
    bad++;
    byPosts[posts] = (byPosts[posts] ?? 0) + 1;
    if (x > worst) [worst, where] = [x, `; the worst by ${x.toFixed(2)} more: ${[...law, ...mix].join(' ')}, ${posts} posts, ${k} shelves`];
  }
  console.log(`${name}: ${bad} of ${all} mixes of three are more than 0.5 decades outside of their known parts${where}`, ...(bad ? ['by posts', byPosts] : []));
}

const [law, mix, posts] = ['law_dough', ['tr_clingy', 'tr_studio', 'tr_carpet'] as TraitId[], 6];
const need = calibrateRow({ c: { world: law, majors: mix, posts, shelves: [2, 4] } });
const line = (what: string, list: number[]) => console.log(`  ${what.padEnd(46)}${list.map((x) => x.toFixed(2).padStart(7)).join('')}`);
const row = need.map((x) => x.raw - fitOf(law, mix.join('+'), x.k));
console.log(`${[law, ...mix].join(' ')}, ${posts} posts, on ${need.map((x) => x.k).join(', ')} shelves (decades)`);
line('needed by the reference player', need.map((x) => x.raw));
line('as a row of the table, less its correction', row);
for (const [name, rule] of [['before', old], ['now', now.easeOf]] as const) {
  const got = need.map((x) => rule([law], mix, posts, x.k));
  line(name, got);
  console.log(`    at most ${Math.max(...got.map((x, i) => Math.abs(x - row[i]!))).toFixed(2)} off (the test allows 1.5)`);
}

const names = process.argv.slice(2);
if (names.length) {
  let [all, other] = [0, 0];
  for (const g of loadGames(names, true)) for (const h of frontHouses(g.report, g.seen)) {
    if (h.majors.length < 3 || h.turns || !fits([...h.worlds, ...h.majors])) continue;
    for (const l of h.loops) { all++; if (Math.abs(now.easeOf(h.worlds, h.majors, h.posts, l.k) - old(h.worlds, h.majors, h.posts, l.k)) > 0.001) other++; }
  }
  console.log(`${other} of ${all} front loops in houses with three and more big traits get another bonus (${names.join(', ')})`);
}
