import { describe, expect, it } from 'vitest';
import { Session, type SessionOptions } from '../../src/app/session.ts';
import type { Store } from '../../src/save/storage.ts';
import { AUTO } from '../helpers.ts';

function setup() {
  const map = new Map<string, string>();
  const store: Store = { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => void map.set(k, v), removeItem: (k) => void map.delete(k) };
  const clock = { ms: 1_000_000 };
  const open = (more: Partial<SessionOptions> = {}) => new Session({ slot: 'play', store, now: () => clock.ms, pause: async () => {}, ...more });
  return { store, map, clock, open };
}

describe('session', () => {
  it('counts time with the page open in full, a silence over 10 minutes at the offline credit', async () => {
    const { clock, open } = setup();
    const s = open();
    clock.ms += 600_000;
    await s.tick();
    expect(s.game.s.t).toBeCloseTo(600, 6);
    let seen: unknown;
    s.onAbsence = (a) => { seen = a; };
    clock.ms += 3_600_000;
    await s.tick();
    expect(seen).toEqual({ real: 3600, credited: 1800 });
    expect(s.game.s.t).toBeCloseTo(2400, 6);
    expect(s.game.s.away).toBe(false);
  });

  it('at most 36 hours count', async () => {
    const { clock, open } = setup();
    const s = open();
    clock.ms += 100 * 3_600_000;
    await s.tick();
    expect(s.game.s.t / 3600).toBeCloseTo(18, 6);
  });

  // D-025 changed this: before, nothing was paid until the clock had caught up with the latest value ever seen.
  it('a clock turned back pays nothing for that step, and counts normally from there, also across a reload', async () => {
    const { clock, open } = setup();
    let s = open();
    clock.ms += 7_200_000;
    await s.tick();
    for (const [move, pays] of [[-7_200_000, 0], [3_600_000, 1800], [3_600_000, 1800]] as const) {
      const { t } = s.game.s;
      clock.ms += move;
      await s.tick();
      s.save();
      s = open();
      await s.tick();
      expect(s.game.s.t - t).toBeCloseTo(pays, 6);
    }
  });

  it('a save from a newer version is left alone', () => {
    const { map, open } = setup();
    open().save();
    const raw = map.get('cat_idle_game:save')!.replace('"v":1', '"v":2');
    map.set('cat_idle_game:save', raw);
    const s = open();
    expect(s.problem).toBe('newer');
    s.save();
    expect(map.get('cat_idle_game:save')).toBe(raw);
  });
});

describe('new cards whose times are still being counted', () => {
  /** A session at the moment new cards have been dealt, whose times nobody has counted. */
  async function dealt() {
    const { map, clock, open } = setup();
    const s = open({ counting: 0 });
    const g = s.game;
    g.dispatch({ type: 'policy', hh: 0, policy: AUTO });
    g.dispatch({ type: 'place', hh: 0, cat: 'cat_pudding', pos: 0, posture: 'shove' });
    for (let i = 0; i < 5000 && !s.waiting; i++) g.advance(60);
    expect(s.waiting).toBe(true);
    const wait = async (sec: number) => { for (let i = 0; i < sec; i++) { clock.ms += 1000; await s.tick(); } };
    return { s, map, wait };
  }
  it('a save waits for them, grows impatient, and in the end does not wait', async () => {
    const { s, map, wait } = await dealt();
    await wait(5);
    expect([s.waiting, s.late, map.size]).toEqual([true, false, 0]);
    await wait(10);
    expect([s.waiting, s.late, map.size]).toEqual([true, true, 0]);
    await wait(40);
    expect([s.waiting, s.late]).toEqual([true, false]); // saved: whatever was needed is counted by now, this session only has not looked
    expect(map.size).toBeGreaterThan(0);
  });
  it('and comes as soon as they are there', async () => {
    const { s, map, wait } = await dealt();
    await wait(3);
    expect(map.size).toBe(0);
    expect(s.count(() => true)).toBe(true);
    expect(s.waiting).toBe(false);
    await wait(1);
    expect(map.size).toBeGreaterThan(0);
  });
});
