// node sim/ignore.ts --from fix5 [--kinds district,country,eclipse] [--most 4] [--only tr_glass,tr_doors] [--laws]
// What does it cost to play every house the same way? Takes saved games, builds houses as the road deals them (hardness, shelves, kit, Habits
// from the drafts, the Lean of the game) with one trait each, and plays them twice: by somebody who looks at the trait, and by somebody who
// picks seats, Habits and Sweeps as if it were not there. Prints how many times longer the second one takes (ECONOMY E-14.9).
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { BALANCE } from '../src/content/index.ts';
import { cloneHouseState, Game, House, metaViews, specOf, type GameState, type HouseSpec, type TraitId } from '../src/engine/index.ts';
import { BASE_STATS } from '../src/engine/sheet.ts';
import { bend, withoutAdvice } from './audit.ts';
import { MAJORS } from './cases.ts';
import { choose, chooseHabit, playLoop, STYLES, type Style } from './house-player.ts';
import { isMain, median, parallel, quantile } from './pool.ts';
import type { Choice } from './reference.ts';

export interface Lean { after: number; falls: number; ramp: number }
interface Job { state: string; major: TraitId; style: Style['id']; lean?: Lean; shift?: number }
export interface Cost { seen: number; ignored: number; loops: number[]; dull: number[] }

/** The next lot of a saved game, with this trait alone. */
export function lotWith(state: string, major: TraitId): HouseSpec | null {
  const g = Game.load(JSON.parse(state) as GameState);
  const offer = metaViews(g).offers().find((o) => o.offer.kind === 'lot')?.offer;
  return offer ? specOf(g, 0, { kind: 'lot', offer: { ...offer, majors: [major], minors: [], turns: false } }) : null;
}
/** The house as somebody sees it who has not read what is special about it. */
function twinOf(h: House, major: TraitId): House {
  const s = cloneHouseState(h.s);
  s.spec = { ...s.spec, majors: [], sources: s.spec.sources.filter((x) => x.id !== major) };
  return new House(s, true);
}
/** One loop played with the choices made for the twin. False: not finished in `limit` seconds. */
function dullLoop(h: House, major: TraitId, style: Style, limit: number, known: Choice[]): Choice | null {
  const { loop } = h.s;
  let choice = choose(twinOf(h, major), style, `${loop}`, known);
  let took = false;
  while (h.s.drafts.length) {
    const pick = chooseHabit(twinOf(h, major), style, choice.plan);
    if (pick && h.pickHabit(pick.card, pick.drop).ok) took = true;
    else h.skipDraft();
  }
  if (took) choice = choose(twinOf(h, major), style, `${loop}b`, [choice]);
  h.s.policy = { ...choice.policy, stockEvery: style.react };
  h.refresh();
  h.setPlan(bend(h, choice.plan));
  const end = h.s.at + limit;
  return withoutAdvice(() => { while (h.s.loop === loop && !h.s.done && h.next <= end) h.step(); return h.s.loop === loop && !h.s.done ? null : choice; });
}

const LIMIT = 20_000;
export function costOf({ state, major, style: id, lean, shift = 0 }: Job): Cost | null {
  if (lean) { Object.assign(BASE_STATS, { leanAfter: lean.after, leanFalls: lean.falls }); Object.assign(BALANCE, { leanRamp: lean.ramp }); }
  const spec = lotWith(state, major);
  if (!spec) return null;
  spec.push *= 10 ** shift;
  const style = STYLES[id];
  const play = (one: (h: House, known: Choice[]) => Choice | null): number[] => {
    const h = House.start(spec);
    let known: Choice[] = [];
    while (!h.s.done) { const c = one(h, known); if (!c) return [...h.s.log.map((l) => l.sec), LIMIT]; known = [c]; }
    return h.s.log.map((l) => l.sec);
  };
  const loops = play((h, known) => playLoop(h, style, LIMIT, known));
  const dull = play((h, known) => dullLoop(h, major, style, LIMIT, known));
  const sum = (l: number[]) => l.reduce((a, b) => a + b, 0);
  return { seen: sum(loops), ignored: sum(dull), loops, dull };
}
const run = parallel('ignore', import.meta.url, costOf);

if (isMain(import.meta.url)) {
  const { values } = parseArgs({ options: {
    from: { type: 'string', default: '' }, kinds: { type: 'string', default: 'district,country,eclipse' }, most: { type: 'string', default: '4' }, only: { type: 'string' },
    style: { type: 'string', default: 'active' }, lean: { type: 'string', multiple: true, default: [''] }, shift: { type: 'string', default: '' }, threads: { type: 'string', default: '8' },
  } });
  const cache = new URL(process.env.PTM_CACHE ?? '../node_modules/.cache/push-the-moon/', import.meta.url);
  const saved = JSON.parse(readFileSync(new URL(`states-${values.from}.json`, cache), 'utf8')) as { bot: string; seed: number; states: Record<string, string> }[];
  const kinds = values.kinds.split(',');
  const majors = (values.only?.split(',') ?? MAJORS) as TraitId[];
  const shifts = values.shift.split(',').map(Number);
  for (const text of values.lean) {
    const [after, ramp, falls] = text.split('/').map(Number);
    const lean = text ? { after: after!, ramp: ramp!, falls: falls! } : undefined;
    const jobs = kinds.flatMap((kind, n) => saved.filter((x) => x.states[kind]).slice(0, Number(values.most)).flatMap((x) => majors.map((major) => ({ kind, job: { state: x.states[kind]!, major, style: values.style as Style['id'], shift: shifts[n] ?? shifts[0] ?? 0, ...(lean ? { lean } : {}) } satisfies Job }))));
    const out = await run(jobs.map((x) => x.job), { threads: Number(values.threads) });
    console.log(`\nLean ${text || 'of the game'}; push ${values.shift || 0} decades; ${values.style}: time without looking at the trait / with it (minutes a loop with it)`);
    console.log(`${''.padEnd(14)}${kinds.map((k) => k.padStart(18)).join('')}`);
    const all = kinds.map(() => [] as number[]);
    for (const major of majors) {
      const cells = kinds.map((kind, n) => {
        const list = out.filter((_, i) => jobs[i]!.kind === kind && jobs[i]!.job.major === major).filter((x): x is Cost => !!x);
        if (!list.length) return ''.padStart(18);
        const r = median(list.map((x) => x.ignored / x.seen));
        all[n]!.push(r);
        return `${r.toFixed(2)} (${median(list.map((x) => median(x.loops) / 60)).toFixed(1)})`.padStart(18);
      });
      console.log(`${major.padEnd(14)}${cells.join('')}`);
    }
    console.log(`${'middle, lowest'.padEnd(14)}${all.map((l) => `${median(l).toFixed(2)}, ${quantile(l, 0).toFixed(2)}`.padStart(18)).join('')}`);
  }
}
