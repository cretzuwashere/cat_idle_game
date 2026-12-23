import { expect, test } from 'vitest';
import { Autoplay } from '../../src/admin/autoplay.ts';
import { Driver } from '../../src/admin/driver.ts';
import { goTo } from '../../src/admin/tools.ts';
import { Game } from '../../src/engine/index.ts';
import { encode } from '../../src/save/envelope.ts';
import { automate, world } from '../save/harness.ts';

function test_game(make?: (g: Game) => void) {
  const w = world();
  const s = w.open({ slot: 'admin' });
  if (make) { const g = Game.create(1); make(g); const o = s.openImport(encode(g.s, w.clock.ms)); expect(o.ok && o.confirm().ok).toBe(true); } else automate(s);
  return { ...w, s };
}

test('speeds: the driver moves the game, x1 is left to the session, pause stands still', () => {
  const { s } = test_game();
  let ms = 0;
  const d = new Driver(s, { now: () => ms });
  const run = (x: number) => { d.setSpeed(x); const t = s.game.s.t; for (let i = 0; i < 10; i++) { ms += 100; d.tick(); } return s.game.s.t - t; };
  expect(run(1)).toBe(0);
  expect(s.speed).toBe(1);
  expect(run(20)).toBeCloseTo(20, 3);
  expect(s.speed).toBe(0);
  expect(run(1000)).toBeCloseTo(1000, 1);
  expect(run(0)).toBe(0);
});

test('a page that slept does not catch up', () => {
  const { s } = test_game();
  let ms = 0;
  const d = new Driver(s, { now: () => ms });
  d.setSpeed(10);
  const t = s.game.s.t;
  ms += 3_600_000;
  d.tick();
  expect(s.game.s.t - t).toBeCloseTo(10, 3);
});

test('skips and high speeds work in small pieces, however slow the computer is', async () => {
  const { s } = test_game((g) => { goTo(g, 'district', 2); });
  // a clock that only runs when the engine works: 10 ms for every call. No real time in here, so a busy machine changes nothing.
  let ms = 0;
  let calls = 0;
  const most: number[] = [];
  const { game } = s;
  const real = game.advanceTo.bind(game);
  game.advanceTo = (t, max) => { ms += 10; calls++; expect(max).toBeLessThanOrEqual(40); return real(t, max); };
  const d = new Driver(s, { now: () => ms, pause: async () => { most.push(calls); calls = 0; } });
  d.setAutoplay(new Autoplay());
  const r = await d.skip(3600);
  expect(r!.sec).toBeCloseTo(3600, 0);
  expect(most.length).toBeGreaterThan(50);
  expect(Math.max(...most)).toBeLessThanOrEqual(3);

  // x1000 on this slow computer: a tick stops at its budget, and the panel can say how fast it really is
  d.setSpeed(1000);
  for (let i = 0; i < 20; i++) { ms += 100; calls = 0; d.tick(); expect(calls).toBeLessThanOrEqual(3); }
  expect(d.reached).toBeLessThan(1000);
  // Not covered: a single event cannot be cut. The end of a house deals and estimates the next offers (0.6 s seen in an Eclipse).
}, 60_000);

test('a skip can be stopped, and gives the events back to the screen', async () => {
  const { s } = test_game();
  let n = 0;
  const d = new Driver(s, { pause: async () => { if (++n === 1) d.cancel(); }, now: () => performance.now() * 1000 });
  const out = s.game.onEvent;
  const r = await d.skip(86_400);
  expect(r!.cancelled).toBe(true);
  expect(r!.sec).toBeLessThan(86_400);
  expect(d.progress).toBeNull();
  expect(s.speed).toBe(1);
  expect(s.game.onEvent).toBe(out);
});

test('an engine error stops the driver and is shown, not thrown', async () => {
  const { s } = test_game();
  const d = new Driver(s, { pause: async () => {} });
  s.game.advanceTo = () => { throw new Error('boom'); };
  expect((await d.skip(60))!.cancelled).toBe(true);
  expect(d.error).toContain('boom');
  expect(d.speed).toBe(1);
});

test.each([['first', 0], ['litter', 1], ['district', 1], ['country', 1], ['eclipse', 1], ['moon', 1], ['finale', 1], ['endless', 1]] as const)('autoplay moves %s along', async (kind, index) => {
  const { s } = test_game((g) => { if (kind !== 'first') goTo(g, kind, index); });
  const d = new Driver(s, { pause: async () => {} });
  d.setAutoplay(new Autoplay());
  const r = await d.skip(2 * 3600);
  expect(d.error).toBe('');
  expect(r!.topples, JSON.stringify(r)).toBeGreaterThan(0);
  d.setAutoplay(null);
  for (const h of s.game.s.households) if (s.game.houses[h.id]) expect(h.policy === null || h.order?.kind === 'finale').toBe(true);
}, 60_000);
