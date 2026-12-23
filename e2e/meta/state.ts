// The states the tests of the outer game start from. MILESTONES=<file.json> plays them on another set of milestones: an array of
// Checkpoint, see src/admin/checkpoints.ts.
import { readFileSync } from 'node:fs';
import { type Checkpoint, listCheckpoints, openCheckpoint } from '../../src/admin/checkpoints.ts';
import { type AutoId, type BylawId, defaultRun, estimateLoop, finishHouseNow, finishRunNow, forceRun, Game, type GameState, type HouseholdId, type HouseOrder, LOOKAHEAD, MANUAL, metaViews, type RunKind, type RunOption, type TraitId } from '../../src/engine/index.ts';
import { AUTOS } from '../../src/content/index.ts';
import { sanitize } from '../../src/save/sanitize.ts';

/** Stops the test before it starts: it could not be brought into the state it is about. */
export function need(ok: unknown, what: string): asserts ok {
  if (!ok) throw new Error(`The test cannot make its start: ${what}.`);
}
const where = (g: Game): string => `${g.s.run.kind} ${g.s.run.index}${g.s.run.complete ? ', finished' : ''}`;
const recorded = async (): Promise<Checkpoint[]> => (process.env.MILESTONES ? JSON.parse(readFileSync(process.env.MILESTONES, 'utf8')) as Checkpoint[] : listCheckpoints());

/** Nothing moves on before the test does: every bot and every choosing helper is off, nothing is planned or listed. */
function calmDown(g: Game, edit?: (g: Game) => void): GameState {
  g.s.auto = structuredClone(Game.create(1).s.auto);
  g.s.auto.on = { au_house: false, au_move: false };
  g.s.nextRuns = [];
  for (const h of g.s.households) { h.repeatTower = false; g.dispatch({ type: 'policy', hh: h.id, policy: MANUAL }); }
  edit?.(g);
  return g.s;
}
export async function milestone(id: string, edit?: (g: Game) => void): Promise<GameState> {
  const c = (await recorded()).find((x) => x.id === id);
  need(c, `there is no milestone ${id}`);
  const g = Game.load(sanitize(await openCheckpoint(c)).state); // the way every save goes, so older milestones get what is new
  const from = where(g);
  try { return calmDown(g, edit); } catch (err) { throw new Error(`Milestone ${id} (${from}): ${(err as Error).message}`, { cause: err }); }
}
/** House 1 has just been finished, nothing is chosen yet. Needs no milestone. */
export function firstKeys(edit?: (g: Game) => void): GameState {
  const g = Game.create(5);
  finishHouseNow(g, 0);
  need(g.s.run.kind === 'litter' && g.s.run.index === 1 && !g.houses[0], `house 1 should lead into street 1, but this is ${where(g)}`);
  need(metaViews(g).keys().left === 3, `house 1 should pay 3 Keys, it paid ${metaViews(g).keys().left}`);
  return calmDown(g, edit);
}

/** All queues empty, these households idle. Lots that were only queued are open again. */
export function clear(g: Game, also: HouseholdId[] = [0, 1, 2]): void {
  for (const h of g.s.households) if (h.id !== 3) g.dispatch({ type: 'queue', hh: h.id, orders: [] });
  for (const hh of also) {
    for (let i = 0; i < 3 && g.houses[hh]; i++) if (!g.dispatch({ type: 'leave', hh }).ok) finishHouseNow(g, hh);
    need(!g.houses[hh], `household ${hh} cannot be emptied, it goes on with ${g.s.households[hh]?.order?.kind}`);
  }
}
export function isRun(g: Game, kind: RunKind): void { need(g.s.run.kind === kind, `it is about a run of the kind ${kind}, but this is ${where(g)}`); }

/**
 * The run is finished and the next one only waits for the player. With `kind`: the next one of this kind; whatever the road has
 * before it is played too (milestones from a time with fewer districts still have some to do).
 */
export function nextRun(g: Game, kind?: RunKind): RunOption {
  for (let i = 0; ; i++) {
    if (!g.s.run.complete) {
      g.hurry = true; // nobody looks at the cards of these lots, and counting their times takes minutes
      const done = finishRunNow(g);
      g.hurry = false;
      need(done.ok, `the run cannot be finished: ${where(g)}, ${g.s.run.slots.filter((x) => x.state === 'done').length} lots and ${g.s.run.jobs.filter((x) => x.state === 'done').length} of ${g.s.run.jobs.length} jobs done`);
    }
    clear(g);
    const { options, why } = metaViews(g).run().next;
    const option = options.find((o) => !kind || o.kind === kind);
    if (option && !option.why && !why) return option;
    g.hurry = true;
    const go = i < 12 && g.dispatch({ type: 'startRun', order: defaultRun(g) }).ok;
    g.hurry = false;
    need(go, `the next run should be ${kind ?? 'known'} and free to start, but there is ${options.map((o) => `${o.kind} (${o.why ?? why ?? 'free'})`).join(', ')}`);
  }
}
/** A run of this kind with so many lots and jobs still open and nobody at work: the present one, else the next. */
export function roomy(g: Game, kind: RunKind, { lots = 1, jobs = 0 }: { lots?: number; jobs?: number } = {}): void {
  isRun(g, kind);
  clear(g);
  const { run } = g.s;
  const enough = (): boolean => {
    const now = g.s.run;
    return !now.complete && (now.total ?? Infinity) - now.slots.filter((x) => x.state === 'done').length >= lots
      && now.jobs.filter((x) => x.state === 'open').length >= jobs && metaViews(g).offers().length > 0;
  };
  if (enough()) return;
  nextRun(g, kind);
  need(g.dispatch({ type: 'startRun', order: defaultRun(g) }).ok && g.s.run !== run, `the next ${kind} does not start`);
  clear(g);
  need(enough(), `no ${kind} with ${lots} open lots and ${jobs} open jobs: ${where(g)}`);
}

/** A new house in this household, played by the hand that plays an absence until it stands in loop `loop` (0 = the first), not the last one. */
export function stand(g: Game, hh: HouseholdId, loop = 0): void {
  need(g.s.households[hh], `there is no household ${hh} yet`);
  clear(g, [hh]);
  const v = metaViews(g);
  const lots = v.offers().map(({ offer }): HouseOrder => ({ kind: 'lot', offer }));
  const jobs = g.s.run.jobs.map((_, job): HouseOrder => ({ kind: 'commission', job }));
  const last = g.s.history.findLast((x) => x.kind !== 'phase');
  const again: HouseOrder[] = last ? [{ kind: 'again', mode: 'stroll', lot: last.id }] : [];
  const order = (hh === 0 ? lots : [...jobs, { kind: 'tower' } as const, ...lots, ...again]).find((o) => !v.whyBuild(hh, o));
  need(order && g.dispatch({ type: 'build', hh, order }).ok, `household ${hh} has nothing it may build in ${where(g)}`);
  const house = g.houses[hh]!;
  need(house.spec.loops.length > loop + 1, `the ${order.kind} of household ${hh} has only ${house.spec.loops.length} loops`);
  if (loop) {
    g.dispatch({ type: 'presence', away: true });
    for (let sec = 0; sec < 400_000 && g.houses[hh] === house && house.s.loop < loop; sec += 5) g.advance(5);
    g.dispatch({ type: 'presence', away: false });
  }
  need(g.houses[hh] === house && house.s.loop === loop && !house.s.done, `household ${hh} should stand in loop ${loop + 1}, it is in ${house.s.loop + 1}${house.s.done ? ', finished' : ''}`);
}

/** The next district with this bylaw, just begun and nobody at work. */
export function district(g: Game, bylaw: BylawId): void {
  for (let i = 0; i < 12 && !(g.s.run.kind === 'district' && !g.s.run.complete && g.s.run.bylaw === bylaw); i++) {
    const { kind, plots } = nextRun(g);
    const plot = metaViews(g).town().findIndex((p) => p.bylaw === bylaw);
    const free = kind === 'district' && plots?.some((p) => p.plot === plot && !p.why);
    const order = defaultRun(g);
    if (free && order.kind === 'district') { delete order.uniform; order.plot = plot; }
    g.hurry = !free;
    const go = g.dispatch({ type: 'startRun', order });
    g.hurry = false;
    need(go.ok, `the next run does not start: ${where(g)}`);
  }
  clear(g);
  need(g.s.run.bylaw === bylaw, `no district with ${bylaw} is left: ${where(g)}`);
}

/** The Old Address at the start of the next run, whatever its kind: played with its own seats, beside the plan of the street. */
export function oldAddress(g: Game): void {
  nextRun(g);
  need(g.dispatch({ type: 'startRun', order: defaultRun(g) }).ok, 'the next run does not start');
  const old = metaViews(g).run().oldAddress;
  if (!g.houses[0] && old) g.dispatch({ type: 'build', hh: 0, order: { kind: 'again', mode: 'oldAddress', lot: old.lot.id } });
  const { order } = g.s.households[0]!;
  need(g.houses[0] && order?.kind === 'again' && order.mode === 'oldAddress', `the Old Address should stand, but there is ${order?.kind ?? 'nothing'}`);
}

/** What lies open is answered with the first card. */
const answer = (g: Game, hh: HouseholdId): void => { while (g.houses[hh]?.s.drafts.length) if (!g.dispatch({ type: 'habit', hh, card: 0 }).ok) g.dispatch({ type: 'skipDraft', hh }); };

/**
 * A front house in its second loop or later, not the last, played by the helpers of this game: money is missing for the Topple, and no
 * van is on its way, now and for another minute. That the van has come for good and money is missing even then is luck: with good seats
 * the van is the last to come. But before the first box is ordered nobody waits for it, whatever house was dealt.
 */
export function onlyMoney(g: Game): void {
  stand(g, 0, 1);
  g.dispatch({ type: 'policy', hh: 0, policy: null });
  const house = g.houses[0]!;
  const quiet = (x: Game): boolean => x.houses[0]!.whyTopple() === 'needMore' && x.view(0)!.vanLeft <= 0;
  const holds = (): boolean => {
    if (!quiet(g) || !(estimateLoop(house, null, g.houseNow(0), LOOKAHEAD, 40_000).sec > 60)) return false;
    const ahead = Game.load(structuredClone(g.s));
    for (let i = 0; i < 60 && quiet(ahead); i++) ahead.advance(1);
    return quiet(ahead) && ahead.houses[0]!.s.loop === house.s.loop;
  };
  const last = house.spec.loops.length - 1;
  answer(g, 0);
  for (let i = 0; i < 2000 && !house.s.done && house.s.loop < last && !holds(); i++) { g.advance(10); answer(g, 0); }
  need(!house.s.done && house.s.loop < last && holds(), `in the front house of ${where(g)} the van is always on its way`);
}

/** New Moon between two phases, with an agreement that is signed or still to be made. The ropes are done. */
export function agreement(g: Game, signed: boolean): void {
  isRun(g, 'moon');
  const left = () => metaViews(g).moon().phases.filter((p) => !p.done);
  const ropes = () => { for (const j of g.s.run.jobs) j.state = 'done'; };
  clear(g);
  ropes();
  if (!signed && g.s.moon.contract) { // the phase of this agreement is won, then the next one waits
    need(g.dispatch({ type: 'build', hh: 0, order: { kind: 'phase' } }).ok, 'the phase of the present agreement does not start');
    finishHouseNow(g, 0);
    clear(g);
    ropes();
  }
  need(left().length > 0 && !g.s.run.complete, `all phases are won: ${where(g)}`);
  if (signed && !g.s.moon.contract) {
    const v = metaViews(g).moon();
    const phase = left().find((p) => !p.lawChoice);
    const tool = v.tools.find((x) => !x.away);
    need(phase && tool, 'no phase or no tool is left for an agreement');
    const pick = (cards: TraitId[], from: number): boolean => (cards.length === phase.cards
      ? g.dispatch({ type: 'contract', id: phase.id, tool: tool.id, cards }).ok
      : v.cards.slice(from).some((id, i) => pick([...cards, id], from + i + 1)));
    need(pick([], 0), `no cards fit ${phase.id}`);
  }
  ropes();
  need(!!g.s.moon.contract === signed, `the agreement should be ${signed ? 'signed' : 'open'}`);
}

/** The Moon lies at the edge and nobody has pushed yet. */
export function pushing(g: Game): void {
  need(forceRun(g, { kind: 'finale' }).ok, `the road does not lead from ${where(g)} to the finale`);
  if (g.houses[0]) finishHouseNow(g, 0);
  else if (g.dispatch({ type: 'build', hh: 0, order: { kind: 'finale' } }).ok) finishHouseNow(g, 0);
  need(g.s.lastPush === 0, `the Last Push should begin, but lastPush is ${g.s.lastPush}: ${where(g)}`);
  need(Object.keys(g.s.cats).length === 14, `14 cats should push, there are ${Object.keys(g.s.cats).length}`);
}
/** Everybody has pushed; no endless street has begun. */
export function ended(g: Game): void {
  pushing(g);
  for (let i = 0; i < 15; i++) g.dispatch({ type: 'pushMoon' });
  clear(g);
  need(g.s.finished === 1 && g.s.run.complete && g.s.run.kind === 'finale', `the Moon should have fallen: ${where(g)}`);
}
export const helpers = (g: Game): void => { g.s.autos = Object.keys(AUTOS) as AutoId[]; };
