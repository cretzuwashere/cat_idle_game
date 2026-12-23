// node sim/phases.ts --from <name of saved states, see tune.ts --keep>[:bot] [--phase ph_1,ph_3] [--style active] [--most 5] [--rounds 10] [--ropes] [--save name]
// node sim/phases.ts --from ... --again <name>    what those houses, which were played before, would need with the numbers of the files now
// --cards: a phase with one card is played with every trait
// How much push does every loop of a phase of New Moon need, with the kit that is left when you get there? Each phase is played once per
// game, by everybody with nearly the same kit, so its loops are measured one by one instead of read from the table: the house is played
// loop by loop, and each loop is repeated with more or less push until it takes BALANCE.loopSec. Prints decades to add to PhaseDef.push.
import { readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { BALANCE, PHASES, TRAITS } from '../src/content/index.ts';
import { cloneHouseState, Game, House, specOf, type GameState, type HouseSpec, type HouseState, type PhaseId, type ToolId, type TraitId } from '../src/engine/index.ts';
import type { Choice } from './reference.ts';
import { spare } from './fit.ts';
import { playLoop, STYLES, type Style } from './house-player.ts';
import { isMain, median, parallel, quantile } from './pool.ts';

/** what is missed least goes first, as the bots do it */
const ORDER: ToolId[] = ['tl_autos', 'tl_quirks', 'tl_stamps', 'tl_landmarks', 'tl_souvenirs', 'tl_stars', 'tl_instincts', 'tl_keys'];
const ROAD = Object.keys(PHASES) as PhaseId[];
const STEP = 1.5; // decades: the first step when a loop only waits for the Van or does not end
const WAITS = 70; // s; so short: only the Van was waited for, nobody knows how much push was too much

interface Job { state: string; phase: PhaseId; style: Style['id']; dice: number; rounds: number; rope?: boolean; card?: TraitId }
/** `total` = decades of push that every loop needed, whatever the files gave it */
interface Found { need: number[]; first: number[]; sec: number[]; total: number[]; cards: string }
/** The game in front of the house of a phase: all phases before it are done, their tools are away, `dice` chooses the cards. */
export function atPhase(state: string, phase: PhaseId, dice: number, card?: TraitId): Game {
  const s = JSON.parse(state) as GameState;
  s.moon.contract = null; // the state is kept when the first house of New Moon stands: send everybody home
  for (const h of s.households) Object.assign(h, { order: null, house: null, parked: null });
  const g = Game.load(s);
  const n = ROAD.indexOf(phase);
  g.s.moon.phases = ROAD.slice(0, n);
  g.s.moon.toolsAway = ORDER.slice(0, n);
  const hand = Object.keys(TRAITS) as TraitId[];
  let seed = dice * 7919 + n * 104729 + 13;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (let i = 0; i < 400; i++) {
    const cards = card ? [card] : [...hand].map((id) => [random(), id] as const).sort((a, b) => a[0] - b[0]).slice(0, PHASES[phase]!.cards ?? 0).map((x) => x[1]);
    const law = PHASES[phase]!.laws?.includes('choice') ? { law: (['law_dough', 'law_landing', 'law_up', 'law_nobreak'] as const)[Math.floor(random() * 4)]! } : {};
    if (g.dispatch({ type: 'contract', id: phase, tool: ORDER[n]!, cards, ...law } as never).ok) return g;
  }
  throw new Error(`no legal contract for ${phase}: ${JSON.stringify(g.dispatch({ type: 'contract', id: phase, tool: ORDER[n]!, cards: [] } as never))}`);
}
/** The state after a loop with so many decades more push than the table gives. */
export function tryLoop(from: HouseState, more: number, style: Style, known: Choice[]): { h: House; sec: number; choice: Choice | null } {
  const s = cloneHouseState(from);
  s.spec = { ...s.spec, loops: s.spec.loops.map((l, i) => (i === s.loop ? { ...l, boost: l.boost * 10 ** more } : l)) };
  const h = new House(s, true);
  const choice = playLoop(h, style, 1500, known);
  return { h, sec: choice ? h.s.log.at(-1)!.sec : 1500, choice };
}

function houseOf(j: Job): { g: Game; spec: HouseSpec } {
  const g = atPhase(j.state, j.phase, j.dice, j.card);
  const spec = specOf(g, 0, j.rope ? { kind: 'commission', job: 0 } : { kind: 'phase' });
  if (!spec) throw new Error(`${j.phase}: no such house`);
  return { g, spec };
}
const given = (spec: HouseSpec): number[] => spec.loops.map((l) => Math.log10(spec.push * l.boost * (l.weight ?? 1)));

const run = parallel('phases', import.meta.url, (j: Job): Found => {
  const { g, spec } = houseOf(j);
  const style = STYLES[j.style];
  let h = House.start(spec);
  const [need, first, sec]: number[][] = [[], [], []];
  let known: Choice[] = [];
  while (!h.s.done) {
    // one loop at a time: push up or down until it lasts as long as it should, then the next one starts from there
    let more = 0, best: { miss: number; more: number; got: ReturnType<typeof tryLoop> } | null = null;
    let high = Infinity, low = -Infinity; // too much push, too little
    for (let round = 0; round < j.rounds; round++) {
      const got = tryLoop(h.s, more, style, known);
      if (!round) first!.push(got.sec);
      const blind = got.sec < WAITS || !got.choice; // the time says only: too much, or too little
      const off = !blind ? spare(got.sec) : STEP * 2 ** round * (got.choice ? 1 : -1);
      const miss = !got.choice ? 100 : blind ? 50 : Math.abs(Math.log(got.sec / BALANCE.loopSec));
      if (got.choice && (!best || miss < best.miss)) best = { miss, more, got };
      if (miss < 0.12) break;
      if (off > 0) high = Math.min(high, more); else low = Math.max(low, more);
      const next = more - off;
      more = next < high && next > low ? next : high < Infinity && low > -Infinity ? (high + low) / 2 : next;
    }
    if (!best) throw new Error(`${j.phase}: loop ${h.s.loop} cannot be finished`);
    need!.push(best.more); sec!.push(best.got.sec);
    known = [best.got.choice!];
    h = best.got.h;
    h.s.spec = { ...h.s.spec, loops: h.s.spec.loops }; // the next loop has its own number
  }
  return { need: need!, first: first!, sec: sec!, total: given(spec).map((x, i) => x + need![i]!), cards: [...(g.s.moon.contract?.cards ?? []), g.s.moon.contract?.law ?? ''].filter(Boolean).join('+') };
});

if (isMain(import.meta.url)) {
  const { values } = parseArgs({ options: { from: { type: 'string', default: 'moon' }, phase: { type: 'string' }, style: { type: 'string', default: 'active' }, most: { type: 'string', default: '5' }, rounds: { type: 'string', default: '10' }, ropes: { type: 'boolean', default: false }, cards: { type: 'boolean', default: false }, save: { type: 'string' }, again: { type: 'string' } } });
  const cache = new URL(process.env.PTM_CACHE ?? '../node_modules/.cache/push-the-moon/', import.meta.url);
  const [name, bot] = values.from.split(':');
  const states = (JSON.parse(readFileSync(new URL(`states-${name}.json`, cache), 'utf8')) as { bot: string; states: Record<string, string> }[])
    .filter((x) => x.states.moon && (!bot || x.bot === bot)).slice(0, Number(values.most)).map((x) => x.states.moon!);
  const fileOf = (x: string) => new URL(`phases-${x}.json`, cache);
  const before = values.again ? JSON.parse(readFileSync(fileOf(values.again), 'utf8')) as Record<string, Found[]> : null;
  const kept: Record<string, Found[]> = {};
  for (const phase of (values.phase?.split(',') ?? ROAD) as PhaseId[]) {
    const def = PHASES[phase]!;
    const each = values.cards && def.cards === 1 ? (Object.keys(TRAITS) as TraitId[]).filter((id) => id.startsWith('tr_')) : null;
    const tries = each ? each.length : def.cards || def.laws?.includes('choice') ? 3 : 1;
    const jobs = states.flatMap((state) => Array.from({ length: tries }, (_, dice): Job => ({ state, phase, style: values.style as Style['id'], dice, rounds: Number(values.rounds), ...(values.ropes ? { rope: true } : {}), ...(each ? { card: each[dice]! } : {}) })));
    const out = before ? before[phase]!.map((x, i) => { const now = given(houseOf(jobs[i]!).spec); return { ...x, need: x.total.map((t, l) => t - now[l]!) }; }) : await run(jobs);
    kept[phase] = out;
    if (values.save) writeFileSync(fileOf(values.save), JSON.stringify(kept));
    const n = out[0]!.need.length;
    const at = (i: number, of: 'need' | 'sec' | 'first') => out.map((x) => x[of][i]!);
    const line = (f: (i: number) => string) => Array.from({ length: n }, (_, i) => (i === n / 2 ? '| ' : '') + f(i)).join(' ');
    console.log(`${values.ropes ? 'rope of ' : ''}${phase} (${out.length} houses): house min now ${line((i) => (median(at(i, 'first')) / 60).toFixed(1))}`);
    console.log(`  decades to add  ${line((i) => median(at(i, 'need')).toFixed(1).padStart(5))}`);
    console.log(`  10% to 90%      ${line((i) => `${quantile(at(i, 'need'), 0.1).toFixed(1)}..${quantile(at(i, 'need'), 0.9).toFixed(1)}`)}`);
    console.log(`  then house min  ${line((i) => (median(at(i, 'sec')) / 60).toFixed(1))}`);
    if (tries > 1) for (const x of out) console.log(`    ${x.cards.padEnd(50)} ${x.need.map((d) => d.toFixed(1)).join(' ')}`);
  }
}
