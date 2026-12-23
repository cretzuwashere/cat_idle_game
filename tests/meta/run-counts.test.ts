// How much a run asks for stands in its row (content/runs.ts). A run that has begun keeps what it began with, also over a save.
import { afterEach, expect, it } from 'vitest';
import { listCheckpoints, openCheckpoint } from '../../src/admin/checkpoints.ts';
import { BALANCE, CUSTOMS, LAWS, RUNS } from '../../src/content/index.ts';
import { Game, metaViews, type CustomId, type LawId } from '../../src/engine/index.ts';
import { ropesNeeded } from '../../src/engine/meta/lots.ts';
import { beginRun, lampsNeeded, whyCustom } from '../../src/engine/meta/runs.ts';
import { sanitize } from '../../src/save/sanitize.ts';

const all = await listCheckpoints();
const load = (state: unknown): Game => { const r = sanitize(state); expect(r.repairs).toEqual([]); return Game.load(r.state); };
const at = async (id: string): Promise<Game> => load(await openCheckpoint(all.find((c) => c.id === id)!));
const copy = (g: Game) => JSON.parse(JSON.stringify(g.s)) as Record<string, unknown> & { run: Record<string, unknown> };

const rows = RUNS.eclipse!.map((x) => ({ ...x }));
const { goal } = BALANCE.moonlight;
afterEach(() => { RUNS.eclipse!.forEach((x, i) => { delete x.moonlight; Object.assign(x, rows[i]); }); BALANCE.moonlight.goal = goal; });

/** The Eclipse after this one, begun now. */
function next(g: Game) {
  beginRun(g, { kind: 'eclipse', law: (Object.keys(LAWS) as LawId[]).find((id) => id !== g.s.run.law)!, instincts: [] });
  return g.s.run;
}

it('lamps and Moonlight come from the row of the Eclipse, each its own', async () => {
  const g = await at('eclipse-2');
  const { index } = g.s.run;
  Object.assign(RUNS.eclipse![index]!, { commissions: 3, moonlight: 24 });
  const run = next(g);
  expect(run.index).toBe(index + 1);
  expect([run.jobs.length, run.moonlightGoal]).toEqual([3, 24]);
  const v = metaViews(g).run();
  expect(v.moonlight).toEqual({ have: 0, need: 24 });
  expect(v.lamps).toEqual({ lit: 0, need: lampsNeeded(g) });
  expect(lampsNeeded(g)).toBeLessThanOrEqual(3);
  const goals = metaViews(g).goals();
  expect(goals.find((x) => x.id === 'moonlight')!.need).toBe(24);
  expect(goals.find((x) => x.id === 'lamps')!.need).toBe(lampsNeeded(g));
});

it('an Eclipse that has begun keeps its numbers when the row changes, also over a save', async () => {
  const g = await at('eclipse-2');
  const before = metaViews(g).run();
  for (const x of RUNS.eclipse!) Object.assign(x, { commissions: 7, moonlight: 99 });
  BALANCE.moonlight.goal = 88;
  for (const later of [g, load(copy(g))]) {
    expect(metaViews(later).run().moonlight).toEqual(before.moonlight);
    expect(metaViews(later).run().lamps).toEqual(before.lamps);
  }
});

it('a save from before the number was kept asks for the 20 it began with, without a repair', async () => {
  const old = copy(await at('eclipse-2'));
  delete old.run.moonlightGoal;
  BALANCE.moonlight.goal = 24;
  expect(metaViews(load(old)).run().moonlight!.need).toBe(20);
});

it('ropes come from the row of New Moon', async () => {
  const g = await at('moon-4');
  const row = RUNS.moon![0]!;
  const { commissions } = row;
  expect(ropesNeeded(g)).toBe(commissions);
  row.commissions = 5;
  try { expect(ropesNeeded(g)).toBe(5); } finally { row.commissions = commissions; }
});

it('a country that was open once stays open when an update moves its place further away', async () => {
  const g = await at('tour-1');
  const id = (Object.keys(CUSTOMS) as CustomId[]).find((x) => whyCustom(g, x) === null)!;
  const { from } = CUSTOMS[id]!;
  try {
    CUSTOMS[id]!.from = 'G:8';
    g.s.seen[id] ??= 0;
    expect(whyCustom(g, id)).toBeNull();
    delete g.s.seen[id];
    expect(whyCustom(g, id)).toBe('locked');
  } finally { CUSTOMS[id]!.from = from; }
});
