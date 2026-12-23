// node sim/audit.ts keep [--only tr_glass]          does every trait, custom and law ask for another way to play? (ECONOMY E-13)
// node sim/audit.ts gain [--only hb_] [--rough]      how much time does every single bonus save? (E-8)
// Both play whole floors with the calibrated table, so run them after `npm run calibrate`.
import { parseArgs } from 'node:util';
import { BALANCE, BOONS, BRANCH_PAIRS, CUSTOMS, HABITS, INSTINCTS, KEYS, LANDMARKS, LAWS, MINORS, QUIRKS, SOUVENIRS, STAMPS, STARS } from '../src/content/index.ts';
import { estimateLoop, House, type CatSheet, type HouseSpec, type Plan, type Policy, type SourceUse } from '../src/engine/index.ts';
// The audit takes away the advice that rules give to the machine, to see what somebody who ignores the rule would get.
import { RULES } from '../src/engine/house/rules.ts';
import { MAJORS, fits, type Case } from './cases.ts';
import { weigh } from './houses.ts';
import { isMain, mean, parallel } from './pool.ts';
import { bestChoice, FULL, label, playOut, QUICK, SWEEP_RULES, withLoop, type Choice, type Effort } from './reference.ts';

// ---------------------------------------------------------------- keep: is the old way good enough?
interface KeepJob { world: string; major: string; posts: number; from: number; to: number; quick?: boolean }
interface KeepCell { k: number; best: number; plan: number; rule: number; both: number; how: string; old: string }

const LIMIT = 4000;
/** Runs `fn` as if no rule told the machine to be careful. */
export function withoutAdvice<T>(fn: () => T): T {
  const rules = Object.values(RULES) as { sweepLate?: unknown; buyCare?: unknown; room?: unknown }[];
  const kept = rules.map(({ sweepLate, buyCare, room }) => ({ sweepLate, buyCare, room }));
  for (const r of rules) { delete r.sweepLate; delete r.buyCare; delete r.room; }
  try { return fn(); } finally {
    rules.forEach((r, i) => { for (const key of ['sweepLate', 'buyCare', 'room'] as const) if (kept[i]![key]) r[key] = kept[i]![key]; });
  }
}
/** The plan as far as this loop allows it: cats whose shelf does not exist take the nearest free one. */
export function bend(h: House, plan: Plan): Plan {
  const taken = new Set<number>();
  return plan.slice(0, h.loopSpec.posts).map((p) => {
    let pos = Math.min(p.pos, h.shelves - 1);
    while (taken.has(pos) && pos > 0) pos--;
    while (taken.has(pos)) pos++;
    taken.add(pos);
    return { ...p, pos };
  }).filter((p) => p.pos < h.shelves);
}
const time = (h: House, plan: Plan, policy: Policy): number => {
  const e = estimateLoop(h, plan, h.s.at, policy, LIMIT);
  return e.finished ? e.sec : LIMIT;
};

/** How far from the nominal time the best way may be, in decades of time: 1%. A loop that is 3% too long hides a trait that costs 26%. */
const EXACT = 0.0045;
/**
 * The same loop, as heavy as the game makes it: so that the best way takes the nominal time (E-5). The table alone does not give that here,
 * because it is made for a player with a kit (FIT) and for a floor that is played from its first loop.
 */
function atNominal(h: House, effort: Effort, hints: Choice[]): { h: House; best: Choice } {
  const at = (ease: number, known: Choice[]) => {
    const it = ease ? withLoop(h, { boost: h.loopSpec.boost * 10 ** ease }) : h;
    const best = bestChoice(it, effort, known);
    return { h: it, best, ease, miss: Math.log10(Math.min(best.sec, LIMIT) / BALANCE.loopSec) };
  };
  let now = at(0, hints);
  let good = now;
  let slope = 0.55; // decades of time for one decade of push; Thick Carpet: 0.06
  for (let i = 0; i < 10 && Math.abs(good.miss) > EXACT; i++) {
    const next = at(now.ease + Math.max(-3, Math.min(3, now.miss / slope)), good.best.sec < Infinity ? [good.best] : []);
    slope = Math.max(0.05, Math.min(1, (now.miss - next.miss) / (next.ease - now.ease)));
    now = next;
    if (Math.abs(next.miss) < Math.abs(good.miss)) good = next;
  }
  return good;
}

/** What somebody does in a house without a trait, loop by loop. The same for every trait, so it is searched once. */
const ordinary = new Map<string, Choice[]>();
function ordinaryWay(posts: number, from: number, to: number): Choice[] {
  const key = `${posts} ${from} ${to}`;
  const known = ordinary.get(key);
  if (known) return known;
  let h = House.start(weigh({ world: 'none', majors: [], posts, shelves: [from, to], lean: true }));
  const out: Choice[] = [];
  for (let k = from; k <= to; k++) {
    const now = atNominal(h, QUICK, out.slice(-1));
    h = now.h;
    playOut(h, now.best);
    out.push(now.best);
  }
  ordinary.set(key, out);
  return out;
}

/** How much slower the ordinary way is than the best one, loop by loop, in loops of the nominal length and with the Lean of the game. */
export function keep({ world, major, posts, from, to, quick }: KeepJob): KeepCell[] {
  const majors = major === 'none' ? [] : [major as Case['majors'][number]];
  let h = House.start(weigh({ world, majors, posts, shelves: [from, to], lean: true }));
  const out: KeepCell[] = [];
  let known: Choice[] = [];
  for (const [i, old] of ordinaryWay(posts, from, to).entries()) {
    const now = atNominal(h, quick ? QUICK : FULL, known);
    const { best } = now;
    h = now.h;
    const bent = bend(h, old.plan);
    const plan = Math.min(...SWEEP_RULES.map((policy) => time(h, bent, policy)));
    const rule = withoutAdvice(() => time(h, best.plan, old.policy));
    const both = withoutAdvice(() => time(h, bent, old.policy));
    out.push({ k: from + i, best: best.sec, plan: plan / best.sec, rule: rule / best.sec, both: both / best.sec, how: label(best.plan), old: label(bent) });
    playOut(h, best);
    known = [best];
  }
  return out;
}

// ---------------------------------------------------------------- gain: what is a bonus worth?
export interface GainJob { id: string; posts: number; shelves: [number, number]; floors: number; kit: SourceUse[]; cat?: { mods: 'quirk'; id: string }; habits?: boolean; shift: number; rough: boolean }
interface Played { sec: number; loops: number[]; choices: Choice[] }

function playFloors(spec: HouseSpec, effort: Effort, hints: Choice[]): Played {
  const h = House.start(spec);
  const out: Played = { sec: 0, loops: [], choices: [] };
  while (!h.s.done) {
    const { loop } = h.s;
    const c = bestChoice(h, effort, [...(hints[loop] ? [hints[loop]!] : []), ...out.choices.slice(-1)]);
    const rec = playOut(h, c);
    if (!rec) throw new Error(`stuck in loop ${loop}`);
    out.loops.push(rec.sec);
    out.choices.push(c);
  }
  out.sec = h.s.log.reduce((x, l) => x + l.sec, 0);
  return out;
}
/** Every cat of the team learns the same trick. */
const taught = (spec: HouseSpec, id: string): HouseSpec => {
  const { temper } = QUIRKS[id as keyof typeof QUIRKS]!;
  const learn = (sheet: CatSheet): CatSheet => {
    const s: CatSheet = { ...sheet };
    for (const [key, v] of Object.entries(temper.add ?? {})) s[key as keyof CatSheet] += v as number;
    for (const [key, v] of Object.entries(temper.mul ?? {})) s[key as keyof CatSheet] *= v as number;
    for (const [key, v] of Object.entries(temper.max ?? {})) s[key as keyof CatSheet] = Math.max(s[key as keyof CatSheet], v as number);
    return s;
  };
  return { ...spec, cats: Object.fromEntries(Object.entries(spec.cats).map(([c, sheet]) => [c, learn(sheet)])) as HouseSpec['cats'] };
};

export function gain(j: GainJob): { whole: number; best: number; plain: number } {
  const c: Case = { world: 'none', majors: [], posts: j.posts, shelves: j.shelves, floors: j.floors, lean: true };
  const effort: Effort = j.rough ? { ...QUICK, climb: 1 } : { ...FULL, plans: 40, climb: 2 };
  const plain = playFloors(weigh(c, j.shift), effort, []);
  const spec = weigh({ ...c, kit: j.habits ? [] : j.kit, habits: j.habits ? j.kit.map((x) => x.id as never) : [] }, j.shift);
  const rich = playFloors(j.cat ? taught(spec, j.cat.id) : spec, effort, plain.choices);
  return { whole: plain.sec / rich.sec, best: Math.max(...plain.loops.map((s, i) => s / rich.loops[i]!)), plain: plain.sec / plain.loops.length };
}

const runKeep = parallel('keep', import.meta.url, keep);
const runGain = parallel('gain', import.meta.url, gain);

interface Bonus { group: string; id: string; kit: SourceUse[]; habits?: boolean; cat?: { mods: 'quirk'; id: string }; low: number; high: number; minPosts?: number }
const use = (id: string, power = 1): SourceUse => ({ id, power, kit: true });
export function bonuses(): Bonus[] {
  const out: Bonus[] = [];
  for (const [id, d] of Object.entries(HABITS)) out.push({ group: 'habit', id, kit: [use(id)], habits: true, low: 1.05, high: 1.35, ...(d.minPosts ? { minPosts: d.minPosts } : {}) });
  for (const id of Object.keys(SOUVENIRS)) out.push({ group: 'souvenir', id, kit: [use(id)], low: 1, high: 1.35 });
  for (const id of Object.keys(MINORS)) out.push({ group: 'minor', id, kit: [use(id)], low: 0.7, high: 1.35 });
  for (const id of Object.keys(INSTINCTS)) out.push({ group: 'instinct', id, kit: [use(id)], low: 1.05, high: 1.55 });
  for (const pair of BRANCH_PAIRS) for (const b of pair) {
    out.push({ group: 'branch', id: b, kit: Object.entries(KEYS).filter(([, d]) => d.branch === b && d.mods).map(([id]) => use(id)), low: 1.05, high: 1.9 });
  }
  for (const [id, d] of Object.entries(LANDMARKS)) if (d.mods) out.push({ group: 'landmark level 3 beside its favourite', id, kit: [use(id, 6)], low: 1, high: 1.35 });
  for (const [id, d] of Object.entries(STAMPS)) if (d.mods || d.rules) out.push({ group: 'stamp', id, kit: [use(id)], low: 1, high: 1.35 });
  for (const id of Object.keys(BOONS)) out.push({ group: 'boon', id, kit: [use(id)], low: 1, high: 1.35 });
  for (const [id, d] of Object.entries(STARS)) if (d.mods) out.push({ group: 'star', id, kit: [use(id)], low: 1, high: 1.35 });
  for (const [id, d] of Object.entries(QUIRKS)) if (!d.onlyIn && !d.side) out.push({ group: 'quirk, on every cat', id, kit: [], cat: { mods: 'quirk', id }, low: 1, high: 1.9 });
  return out;
}

if (isMain(import.meta.url)) {
  const { values, positionals } = parseArgs({ allowPositionals: true, options: { only: { type: 'string', default: '' }, rough: { type: 'boolean', default: false } } });
  const started = performance.now();
  const what = positionals[0];
  if (what === 'keep') {
    const jobs: KeepJob[] = [
      ...MAJORS.flatMap((major) => [3, 4, 5, 6].map((posts) => ({ world: 'none', major, posts, from: 5, to: posts === 6 ? 11 : 8 }))),
      ...Object.keys(CUSTOMS).filter((id) => CUSTOMS[id as keyof typeof CUSTOMS]!.rules || CUSTOMS[id as keyof typeof CUSTOMS]!.shelves).flatMap((world) => [3, 6].map((posts) => ({ world, major: 'none', posts, from: 5, to: posts === 6 ? 9 : 8 }))),
      ...Object.keys(LAWS).flatMap((world) => [3, 6].map((posts) => ({ world, major: 'none', posts, from: 5, to: posts === 6 ? 11 : 8 }))),
    ].filter((j) => `${j.world} ${j.major}`.includes(values.only) && fits([j.world, j.major]));
    const out = await runKeep(jobs);
    console.log('time of the old way / best time; "plan" = ordinary plan with the best Sweep rule, "rule" = best plan with ordinary Sweeping and buying');
    jobs.forEach((j, i) => {
      const cells = out[i]!;
      const flips = cells.filter((c) => Math.max(c.plan, c.rule) >= 1.25).length;
      const name = j.major === 'none' ? j.world : j.major;
      console.log(`${flips * 2 >= cells.length ? '  ' : 'x '}${name.padEnd(12)} ${j.posts} posts | ${cells.map((c) => `k${c.k} plan ${c.plan.toFixed(1)} rule ${c.rule.toFixed(1)} both ${c.both.toFixed(1)}`).join(' | ')} | k8 ${cells.find((c) => c.k === 8)?.how} (before: ${cells.find((c) => c.k === 8)?.old})`);
    });
  } else if (what === 'gain') {
    const list = bonuses().filter((b) => b.id.includes(values.only) || b.group.includes(values.only));
    // the four sizes of a household, houses as they are when it has that size
    const places: Pick<GainJob, 'posts' | 'shelves' | 'floors'>[] = [
      { posts: 3, shelves: [5, 8], floors: 1 }, { posts: 4, shelves: [4, 8], floors: 1 },
      { posts: 5, shelves: [5, 8], floors: 1 }, { posts: 6, shelves: [6, 10], floors: 1 },
    ];
    const shifts = values.rough ? [0] : [-0.2, 0, 0.2];
    const jobs = list.flatMap((b) => places.filter((p) => p.posts >= (b.minPosts ?? 0)).flatMap((p) => shifts.map((shift): GainJob => ({
      id: b.id, ...p, kit: b.kit, shift, rough: values.rough, ...(b.habits ? { habits: true } : {}), ...(b.cat ? { cat: b.cat } : {}),
    }))));
    const out = await runGain(jobs);
    let group = '';
    for (const b of list) {
      if (b.group !== group) { group = b.group; console.log(`${group} (whole floor at 3 / 4 / 5 / 6 posts, best single loop); wanted ${b.low}-${b.high}`); }
      const of = (posts: number) => out.filter((_, i) => jobs[i]!.id === b.id && jobs[i]!.posts === posts);
      const whole = places.map((p) => (of(p.posts).length ? mean(of(p.posts).map((x) => x.whole)) : NaN));
      const best = places.map((p) => (of(p.posts).length ? mean(of(p.posts).map((x) => x.best)) : NaN));
      const [top, topLoop] = [Math.max(...whole.filter((x) => !Number.isNaN(x))), Math.max(...best.filter((x) => !Number.isNaN(x)))];
      const mark = top > b.high ? 'HIGH' : topLoop < b.low ? 'low ' : '    ';
      console.log(`${mark} ${b.id.padEnd(16)} ${whole.map((x) => (Number.isNaN(x) ? ' -  ' : x.toFixed(2))).join(' ')}   loop ${best.map((x) => (Number.isNaN(x) ? ' -  ' : x.toFixed(2))).join(' ')}`);
    }
  } else console.log('keep or gain?');
  console.log(`${((performance.now() - started) / 1000).toFixed(0)} s`);
}
