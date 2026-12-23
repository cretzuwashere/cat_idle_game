// node sim/branches.ts --from <saved states, see tune.ts --keep> [--bot active] [--most 5] [--draws 2] [--set key_a1.perItem=0.003,...]
// Are the two Keys branches of a pair worth the same? The next lots of whole games are given every combination of branches, everything else of
// the kit stays. For each the weight is searched (decades of push, by halving) at which the house lasts its nominal time: the worth of the kit.
// --time: how long the houses really take with each branch instead, everything as dealt: quicker, and it says what a branch does to the hours.
// --nodes: the worth of every single Key of the first pair instead (the whole branch against the branch without it).
// One pair is fair when its two branches differ by less than about 0.3 decades in every era (ECONOMY E-14.11).
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { BALANCE, BRANCH_PAIRS, KEYS } from '../src/content/index.ts';
import type { KeyId } from '../src/engine/index.ts';
import { playHouse, STYLES, type Style } from './house-player.ts';
import { lot, type Era } from './lots.ts';
import { isMain, median, parallel, quantile } from './pool.ts';

type Branch = (typeof BRANCH_PAIRS)[number][number];
interface Job { state: string; era: Era; draw: number; style: Style['id']; branches: Branch[]; without?: KeyId; set: [string, number][]; time?: boolean }
const ids = Object.keys(KEYS) as KeyId[];
/** The tree with these branches instead of the player's own, with as many nodes of every pair as he had bought. */
function swap(tree: readonly KeyId[], branches: Branch[]): KeyId[] {
  const trunk = tree.filter((id) => KEYS[id]!.branch === 'trunk');
  return [...trunk, ...BRANCH_PAIRS.flatMap((pair, i) => {
    const had = Math.max(...pair.map((b) => tree.filter((id) => KEYS[id]!.branch === b).length));
    return ids.filter((id) => KEYS[id]!.branch === branches[i]).slice(0, had);
  })];
}
const run = parallel('branches', import.meta.url, (j: Job): number | null => {
  for (const [path, value] of j.set) {
    const [id, stat] = path.split('.') as [KeyId, string];
    const mods = KEYS[id]!.mods as Record<string, Record<string, number>>;
    const kind = Object.keys(mods).find((k) => stat in mods[k]!);
    if (!kind) throw new Error(`${id} has no ${stat}`);
    mods[kind]![stat] = value;
  }
  const spec = lot({ state: j.state, era: j.era, trait: null, draw: j.draw, style: j.style, more: {} }, (g) => { g.s.run.tree = swap(g.s.run.tree, j.branches).filter((id) => id !== j.without); });
  if (!spec) return null;
  if (j.time) { const p = playHouse(spec, STYLES[j.style], 1e5); return p.finished ? p.sec : null; }
  const nominal = spec.loops.length * BALANCE.loopSec;
  let [low, high] = [-6, 6];
  while (high - low > 0.2) {
    const mid = (low + high) / 2;
    const p = playHouse({ ...spec, push: spec.push * 10 ** -mid }, { ...STYLES[j.style], react: 0 }, nominal);
    if (p.finished && p.sec <= nominal) low = mid; else high = mid;
  }
  return (low + high) / 2;
});

if (isMain(import.meta.url)) {
  const { values } = parseArgs({ options: {
    from: { type: 'string', default: 'final' }, bot: { type: 'string', default: 'active' }, most: { type: 'string', default: '5' }, draws: { type: 'string', default: '2' }, set: { type: 'string', default: '' }, nodes: { type: 'boolean' }, time: { type: 'boolean' },
  } });
  const cache = new URL(process.env.PTM_CACHE ?? '../node_modules/.cache/push-the-moon/', import.meta.url);
  const games = (JSON.parse(readFileSync(new URL(`states-${values.from}.json`, cache), 'utf8')) as { bot: string; states: Record<string, string> }[]).filter((x) => x.bot === values.bot).slice(0, Number(values.most));
  const set = values.set.split(',').filter(Boolean).map((x) => { const [path, v] = x.split('='); return [path!, Number(v)] as [string, number]; });
  const eras: Era[] = ['district', 'country', 'eclipse'];
  const combos = BRANCH_PAIRS[0]!.flatMap((a) => BRANCH_PAIRS[1]!.map((b) => [a, b] as Branch[]));
  const houses = eras.flatMap((era) => games.filter((g) => g.states[era]).flatMap((g) => Array.from({ length: Number(values.draws) }, (_, draw) => ({ state: g.states[era]!, era, draw }))));
  if (values.time) {
    const all = await run(houses.flatMap((h) => combos.map((branches): Job => ({ ...h, style: values.bot as Style['id'], branches, set, time: true }))));
    console.log(`${values.bot}${values.set ? `, ${values.set}` : ''}: time of the same houses with the first branch of a pair against the second, all houses together (median house)`);
    for (const [a, b] of BRANCH_PAIRS) console.log(`${a} against ${b}`.padEnd(26), eras.map((era) => {
      const sum = (h: number, x: Branch) => combos.reduce((s, c, i) => s + (c.includes(x) ? all[h * combos.length + i] ?? NaN : 0), 0);
      const l = houses.flatMap((h, i) => (h.era === era ? [[sum(i, a), sum(i, b)] as const] : [])).filter(([x, y]) => !Number.isNaN(x + y));
      return `${era} ${(l.reduce((s, [x]) => s + x, 0) / l.reduce((s, [, y]) => s + y, 0)).toFixed(3)} (${median(l.map(([x, y]) => x / y)).toFixed(3)}, ${l.length} houses)`;
    }).join('   '));
    process.exit(0);
  }
  if (values.nodes) {
    const tries = BRANCH_PAIRS[0]!.flatMap((b) => [undefined, ...ids.filter((id) => KEYS[id]!.branch === b)].map((without) => ({ branches: [b, BRANCH_PAIRS[1]![0]!] as Branch[], without })));
    const out = await run(houses.flatMap((h) => tries.map((t): Job => ({ ...h, style: values.bot as Style['id'], ...t, set }))));
    console.log(`${values.bot}: decades of push that one Key is worth in its branch, median over the houses`);
    for (const [i, t] of tries.entries()) if (t.without) {
      const full = tries.findIndex((x) => x.branches[0] === t.branches[0]);
      console.log(`${t.without} (${t.branches[0]})`.padEnd(20), eras.map((era) => `${era} ${median(houses.flatMap((h, n) => (h.era === era ? [(out[n * tries.length + full] ?? NaN) - (out[n * tries.length + i] ?? NaN)] : [])).filter((x) => !Number.isNaN(x))).toFixed(2)}`).join('   '));
    }
    process.exit(0);
  }
  const out = await run(houses.flatMap((h) => combos.map((branches): Job => ({ ...h, style: values.bot as Style['id'], branches, set }))));
  const worth = (h: number, has: (c: Branch[]) => boolean) => { const l = combos.flatMap((c, i) => (has(c) ? [out[h * combos.length + i] ?? NaN] : [])); return l.reduce((a, b) => a + b, 0) / l.length; };
  console.log(`${values.bot}${values.set ? `, ${values.set}` : ''}: how much more the first branch of a pair is worth, decades of push, median (10% to 90% of the houses)`);
  for (const [a, b] of BRANCH_PAIRS) console.log(`${a} against ${b}`.padEnd(26), eras.map((era) => {
    const l = houses.flatMap((h, i) => (h.era === era ? [worth(i, (c) => c.includes(a)) - worth(i, (c) => c.includes(b))] : [])).filter((x) => !Number.isNaN(x));
    return `${era} ${median(l).toFixed(2)} (${quantile(l, 0.1).toFixed(2)} to ${quantile(l, 0.9).toFixed(2)}, ${l.length})`;
  }).join('   '));
}
