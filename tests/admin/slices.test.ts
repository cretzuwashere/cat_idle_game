// "Finish the run" from every checkpoint; "Go": go.test.ts, a file of its own so that both run at the same time. A clock that only runs with the work: a busy machine changes nothing.
import { describe, expect, test } from 'vitest';
import { listCheckpoints, openCheckpoint } from '../../src/admin/checkpoints.ts';
import { counted, inSlices } from '../../src/admin/slices.ts';
import { advice, finishRun } from '../../src/admin/tools.ts';
import { Game, isCounting } from '../../src/engine/index.ts';
import { decode, encode } from '../../src/save/envelope.ts';

const list = await listCheckpoints();
const open = async (id: string) => Game.load(decode(encode(await openCheckpoint(list.find((c) => c.id === id)!), 0)).state);
const pause = async () => {};

describe.each(list.map((c) => c.id))('from %s', (id) => {
  test('the run can be finished; a run that is over says so', async () => {
    const g = await open(id);
    const { kind, index, complete } = g.s.run;
    const r = (await inSlices(g, finishRun, { pause }))!;
    if (complete) {
      expect(r.result).toEqual({ ok: false, why: 'finished' });
      expect(advice(r.game, 'run', 'finished')).toMatch(/is finished already\. "Go"/);
      return;
    }
    expect(r.result).toEqual({ ok: true });
    // house 1 leads into the street by itself, and so does an autopilot
    if (r.game.s.run.kind === kind && r.game.s.run.index === index) expect(r.game.s.run.complete).toBe(true);
    expect(r.steps).toBeLessThan(80);
    expect(isCounting(r.game)).toBe(false);
    const cards = r.game.s.run.slots.filter((x) => x.state === 'open').flatMap((x) => x.offers);
    for (const o of cards) expect(o.estimate).toBeGreaterThan(0);
    const back = decode(encode(r.game.s, 0));
    expect(back.repairs).toEqual([]);
    Game.load(back.state).advance(60);
    expect(g.s.run.complete).toBe(false); // the running game has not noticed
  });
});

test('works in short pieces and can be stopped; the running game stays as it was', async () => {
  const g = await open('eclipse-4');
  const before = JSON.stringify(g.s);
  let ms = 0;
  let n = 0;
  const shown: number[] = [];
  const r = await inSlices(g, finishRun, { now: () => (ms += 10), pause, show: (_, steps) => { shown.push(steps); }, stopped: () => ++n > 4 });
  expect(r).toBeNull();
  expect(Math.max(...shown.map((x, i) => x - (shown[i - 1] ?? 0)))).toBeLessThanOrEqual(3);
  expect(JSON.stringify(g.s)).toBe(before);
  expect(await counted(g, { stopped: () => true })).toBe(false);
});
