// node sim/kits.ts [--tries 98] [--rounds 3] [--posts 6] [--world none]
// How strong can a whole late kit become? Draws legal kits, keeps the strongest, changes one thing at a time.
// Worth = decades of push that can be taken away until a floor lasts as long as without the kit. ECONOMY E-8.
import { parseArgs } from 'node:util';
import { BALANCE, BOONS, BRANCH_PAIRS, HABITS, INSTINCTS, KEYS, LANDMARKS, QUIRKS, SOUVENIRS, STAMPS, STARS } from '../src/content/index.ts';
import { House, rng, type CatSheet, type HabitId, type HouseSpec, type InstinctId, type LandmarkId, type QuirkId, type SourceUse, type SouvenirId } from '../src/engine/index.ts';
import { rosterOf } from './cases.ts';
import { weigh } from './houses.ts';
import { isMain, median, parallel, quantile } from './pool.ts';
import { bestChoice, playOut, SWEEP_RULES, type Choice, type Effort } from './reference.ts';

interface Kit { habits: HabitId[]; souvenirs: SouvenirId[]; instincts: InstinctId[]; branches: [number, number]; landmarks: LandmarkId[]; quirks: QuirkId[]; rest: boolean }
interface Job { kit: Kit; posts: number; world: string }
interface Worth { decades: number; sec: number; peak: number }

const EFFORT: Effort = { plans: 20, climb: 0, rules: SWEEP_RULES.slice(0, 3), limit: 4000 };
const use = (id: string, power = 1): SourceUse => ({ id, power, kit: true });
const ids = <T extends string>(table: Partial<Record<T, unknown>>): T[] => Object.keys(table) as T[];
const actsAlone = (d: { mods?: unknown; rules?: unknown }) => !!(d.mods || d.rules);

const fight = (a: InstinctId, b: InstinctId): boolean => !!(INSTINCTS[a]!.excludes?.includes(b) || INSTINCTS[b]!.excludes?.includes(a));
/** Capacity 8, +2 from Keys, +1 per mastery above six from a star: seven souvenirs. Four Instincts, eight landmarks. */
const SIZE = { souvenirs: 7, instincts: 4, landmarks: 8, habits: 8, quirks: 2 };

function draw(...key: (string | number)[]): Kit {
  const r = rng('kit', ...key);
  const instincts: InstinctId[] = [];
  for (const id of r.sample(ids<InstinctId>(INSTINCTS), 99)) if (instincts.length < SIZE.instincts && !instincts.some((x) => fight(x, id))) instincts.push(id);
  return {
    habits: r.sample(ids<HabitId>(HABITS), SIZE.habits), souvenirs: r.sample(ids<SouvenirId>(SOUVENIRS), SIZE.souvenirs), instincts, branches: [r.int(2), r.int(2)],
    landmarks: r.sample(ids<LandmarkId>(LANDMARKS).filter((id) => LANDMARKS[id]!.mods), SIZE.landmarks), quirks: r.sample(ids<QuirkId>(QUIRKS).filter((id) => !QUIRKS[id]!.onlyIn && !QUIRKS[id]!.side), SIZE.quirks), rest: true,
  };
}
/** The same kit with one part drawn anew. */
function change(kit: Kit, ...key: (string | number)[]): Kit {
  const r = rng('change', ...key);
  const other = draw('other', ...key);
  const out = structuredClone(kit);
  const swap = <T extends string>(mine: T[], all: T[]): void => {
    const spare = all.filter((x) => !mine.includes(x));
    if (spare.length) mine[r.int(mine.length)] = spare[r.int(spare.length)]!;
  };
  switch (r.int(6)) {
    case 0: case 1: swap(out.habits, ids(HABITS)); break;
    case 2: swap(out.souvenirs, ids(SOUVENIRS)); break;
    case 3: {
      swap(out.instincts, ids(INSTINCTS));
      if (out.instincts.some((a, i) => out.instincts.slice(i + 1).some((b) => fight(a, b)))) out.instincts = other.instincts;
      break;
    }
    case 4: out.branches = other.branches; break;
    default: out.quirks = other.quirks;
  }
  return out;
}

function specOf(j: Job, decades: number): HouseSpec {
  const { kit } = j;
  const branches = kit.branches.map((n, i) => BRANCH_PAIRS[i]![n]!);
  const sources = [
    ...kit.souvenirs.map((id) => use(id)), ...kit.instincts.map((id) => use(id)), ...kit.landmarks.map((id) => use(id, 2 * BALANCE.landmarkMax)),
    ...ids(KEYS).filter((id) => KEYS[id]!.mods && (KEYS[id]!.branch === 'trunk' || branches.includes(KEYS[id]!.branch as never))).map((id) => use(id)),
    ...(kit.rest ? [...ids(STAMPS).filter((id) => actsAlone(STAMPS[id]!)), ...ids(BOONS).filter((id) => actsAlone(BOONS[id]!)), ...ids(STARS).filter((id) => STARS[id]!.mods)].map((id) => use(id)) : []),
  ];
  const spec = weigh({ world: j.world, majors: [], posts: j.posts, shelves: [6, 10], kit: sources, habits: kit.habits, cats: rosterOf(6) }, 0);
  const grow = (sheet: CatSheet): CatSheet => {
    const s = { ...sheet };
    const level = BALANCE.catLevelPower ** 5;
    for (const id of kit.quirks) {
      const { temper } = QUIRKS[id]!;
      for (const [key, v] of Object.entries(temper.add ?? {})) s[key as keyof CatSheet] += (v as number) * 1.25;
      for (const [key, v] of Object.entries(temper.mul ?? {})) s[key as keyof CatSheet] *= 1 + ((v as number) - 1) * 1.25;
    }
    for (const key of ['shove', 'knead', 'stare', 'nap'] as const) if (key in s) (s as unknown as Record<string, number>)[key]! *= level;
    return s;
  };
  return { ...spec, push: 10 ** -decades, cats: Object.fromEntries(Object.entries(spec.cats).map(([id, sheet]) => [id, grow(sheet)])) as HouseSpec['cats'] };
}

function floor(spec: HouseSpec, hints: Choice[]): { sec: number; peak: number; choices: Choice[] } {
  const h = House.start(spec);
  const choices: Choice[] = [];
  let peak = 0;
  while (!h.s.done) {
    const c = bestChoice(h, EFFORT, hints[h.s.loop] ? [hints[h.s.loop]!] : []);
    const rec = playOut(h, c);
    if (!rec) return { sec: Infinity, peak, choices };
    peak = Math.max(peak, rec.peak);
    choices.push(c);
  }
  return { sec: h.s.at, peak, choices };
}

function worth(j: Job): Worth {
  const nothing: Kit = { habits: j.kit.habits, souvenirs: [], instincts: [], branches: [0, 0], landmarks: [], quirks: [], rest: false };
  const bare = specOf({ ...j, kit: nothing }, 0);
  const plain = floor({ ...bare, sources: bare.sources.filter((x) => !x.kit) }, []);
  const rich = floor(specOf(j, 0), plain.choices);
  let lo = 0;
  let hi = 4;
  let hints = rich.choices;
  while (hi < 60) { const x = floor(specOf(j, hi), hints); if (x.sec > plain.sec) break; hints = x.choices; lo = hi; hi *= 1.6; }
  for (let i = 0; i < 5; i++) {
    const mid = (lo + hi) / 2;
    const x = floor(specOf(j, mid), hints);
    if (x.sec > plain.sec) hi = mid; else { lo = mid; hints = x.choices; }
  }
  return { decades: (lo + hi) / 2, sec: rich.sec / plain.sec, peak: rich.peak };
}
const run = parallel('kits', import.meta.url, worth);
const tell = (k: Kit): string => [k.branches.map((n, i) => BRANCH_PAIRS[i]![n]).join('+'), k.instincts.join(' '), k.souvenirs.join(' '), k.habits.join(' '), k.quirks.join(' ')].join(' | ');

if (isMain(import.meta.url)) {
  const { values } = parseArgs({ options: { tries: { type: 'string', default: '98' }, rounds: { type: 'string', default: '3' }, posts: { type: 'string', default: '6' }, world: { type: 'string', default: 'none' } } });
  const started = performance.now();
  const posts = Number(values.posts);
  const { world } = values;
  let pool = Array.from({ length: Number(values.tries) }, (_, i) => draw(i));
  let best = (await run(pool.map((kit) => ({ kit, posts, world })))).map((w, i) => ({ w, kit: pool[i]! }));
  const all = best.map((x) => x.w.decades);
  console.log(`random kits: worth ${median(all).toFixed(1)} decades (10%-90% ${quantile(all, 0.1).toFixed(1)}-${quantile(all, 0.9).toFixed(1)}, most ${Math.max(...all).toFixed(1)})`);
  for (let round = 0; round < Number(values.rounds); round++) {
    best = best.sort((a, b) => b.w.decades - a.w.decades).slice(0, 7);
    pool = best.flatMap(({ kit }, i) => Array.from({ length: 6 }, (_, n) => change(kit, round, i, n)));
    const next = await run(pool.map((kit) => ({ kit, posts, world })));
    best.push(...next.map((w, i) => ({ w, kit: pool[i]! })));
    console.log(`after round ${round + 1}: most ${Math.max(...best.map((x) => x.w.decades)).toFixed(1)} decades`);
  }
  for (const { w, kit } of best.sort((a, b) => b.w.decades - a.w.decades).slice(0, 4)) console.log(`  ${w.decades.toFixed(1)} decades, time x${w.sec.toFixed(2)}, largest number 1e${Math.log10(w.peak).toFixed(0)}: ${tell(kit)}`);
  console.log(`${((performance.now() - started) / 1000).toFixed(0)} s`);
}
