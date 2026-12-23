// Time: absences, clocks that jump, pages that close in the middle of a catch-up.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BALANCE } from '../../src/content/index.ts';
import { Game } from '../../src/engine/index.ts';
import { decode, encode } from '../../src/save/envelope.ts';
import { copyOf, HOUR, MAIN, running, world } from './harness.ts';

const CREDIT = BALANCE.offline.credit;
const CAP = BALANCE.offline.capHours * 3600;
afterEach(() => { vi.restoreAllMocks(); });

/** A session with a game that plays by itself, saved at the present. */
async function playing() {
  const w = world();
  w.disk.map.set(MAIN, encode(running().s, w.clock.ms));
  const s = w.open();
  await s.tick();
  return { ...w, s };
}

describe('absence', () => {
  it('gives exactly what the engine gives for the credited seconds', async () => {
    const { s, clock } = await playing();
    const same = Game.load(copyOf(s.game.s));
    same.dispatch({ type: 'presence', away: true });
    same.advance(5 * 3600 * CREDIT);
    same.dispatch({ type: 'presence', away: false });
    clock.ms += 5 * HOUR;
    await s.tick();
    expect(s.game.s).toEqual(same.s);
    expect(s.game.s.tAway).toBeCloseTo(5 * 3600 * CREDIT, 6);
  });

  it('60 days: 36 hours count, the report says both, and the next tick is ordinary time', async () => {
    const { s, clock, disk } = await playing();
    const t = s.game.s.t;
    clock.ms += 60 * 24 * HOUR;
    await s.tick();
    expect(s.game.s.t - t).toBeCloseTo(CAP * CREDIT, 6);
    expect(s.report).toMatchObject({ real: 60 * 86_400, credited: CAP * CREDIT });
    expect(decode(disk.map.get(MAIN)!).state.t).toBe(s.game.s.t); // saved at once
    clock.ms += 100;
    await s.tick();
    expect(s.game.s.t - t - CAP * CREDIT).toBeCloseTo(0.1, 6);
  });

  it('exactly ten minutes are ordinary time, one millisecond more is an absence', async () => {
    const { s, clock } = await playing();
    clock.ms += 600_000;
    await s.tick();
    expect(s.report).toBeNull();
    clock.ms += 600_001;
    await s.tick();
    expect(s.report?.real).toBeCloseTo(600.001, 6);
  });

  it('two absences before anybody looked: one report with both', async () => {
    const { s, clock } = await playing();
    clock.ms += HOUR;
    await s.tick();
    clock.ms += 2 * HOUR;
    await s.tick();
    expect(s.report).toMatchObject({ real: 3 * 3600, credited: 3 * 3600 * CREDIT });
  });

  it('the credit can be raised, up to the general maximum', async () => {
    for (const [credit, given] of [[0.7, 0.7], [5, BALANCE.offline.creditMax]] as const) {
      const w = world();
      const s = w.open({ credit: () => credit });
      w.clock.ms += HOUR;
      await s.tick();
      expect(s.report?.credited).toBeCloseTo(3600 * given, 6);
    }
  });

  it('events of an absence are marked, and the player cannot act in the middle', async () => {
    const { s, clock } = await playing();
    const away: boolean[] = [];
    s.listen((_e, a) => {
      away.push(a);
      expect(s.act({ type: 'push', hh: 0 }).ok).toBe(!a);
    });
    clock.ms += 10 * HOUR;
    await s.tick();
    expect(away.length).toBeGreaterThan(0);
    expect(away.every(Boolean)).toBe(true);
    expect(s.act({ type: 'presence', away: false }).ok).toBe(true);
  });
});

describe('the page closes during a catch-up', () => {
  /** Runs an absence in tiny pieces and stops after n of them, as if the tab had been closed right after a save. */
  async function killed(pieces: number) {
    const { s, clock, disk, open } = await playing();
    let left = pieces;
    clock.ms += 20 * HOUR;
    const dying = open({ piece: () => 0, pause: () => {
      if (left-- > 0) return Promise.resolve();
      dying.save();
      return new Promise(() => {}); // never comes back
    } });
    void dying.tick();
    for (let i = 0; i < 50 && left >= 0; i++) await new Promise((r) => setTimeout(r));
    return { start: copyOf(s.game.s), clock, disk, open };
  }

  it('at any point: the next start ends with the same game, and nothing is paid twice', async () => {
    const whole = await playing();
    whole.clock.ms += 20 * HOUR;
    await whole.s.tick();
    vi.spyOn(performance, 'now').mockReturnValue(0); // every piece = one call of 100 events, see `piece`
    for (const pieces of [0, 1, 3, 10]) {
      vi.restoreAllMocks();
      const { open, disk } = await killed(pieces);
      const half = decode(disk.map.get(MAIN)!);
      expect(half.owed).not.toBeNull();
      const s = open();
      await s.tick();
      expect(s.game.s).toEqual(whole.s.game.s);
      expect(s.report).toMatchObject({ real: 20 * 3600, credited: 20 * 3600 * CREDIT, houses: whole.s.report!.houses });
      expect(s.report!.seen).toEqual(whole.s.report!.seen);
    }
  });

  it('another game comes in during the catch-up: it does not get the time of the old one', async () => {
    const { open, clock } = await killed(1);
    clock.ms += 300_000;
    let go = () => {};
    const s = open({ piece: () => 0, pause: () => new Promise((r) => { go = r; }) });
    const ticking = s.tick();
    s.askReset().confirm();
    go();
    await ticking;
    expect([s.game.s.t, s.report, s.progress]).toEqual([0, null, null]);
  });

  it('and stays closed for another night: both absences are paid, each with its own limit', async () => {
    const { open, clock, start } = await killed(2);
    clock.ms += 100 * HOUR;
    const s = open();
    await s.tick();
    expect(s.game.s.t - start.t).toBeCloseTo((20 * 3600 + CAP) * CREDIT, 3);
    expect(s.game.s.away).toBe(false);
  });

  it('and only for a minute: the minute is ordinary time after the absence', async () => {
    const { open, clock, start } = await killed(2);
    clock.ms += 60_000;
    const s = open();
    await s.tick();
    expect(s.game.s.t - start.t).toBeCloseTo(20 * 3600 * CREDIT + 60, 3);
    expect(s.game.s.tOnline - start.tOnline).toBeCloseTo(60, 3);
  });

  it('without any save in between: the whole absence is played again', async () => {
    const { s, clock, open } = await playing();
    s.save();
    const { t } = s.game.s;
    clock.ms += 20 * HOUR;
    const dying = open({ piece: () => 0, pause: () => new Promise(() => {}) });
    void dying.tick();
    const next = open();
    await next.tick();
    expect(next.game.s.t - t).toBeCloseTo(20 * 3600 * CREDIT, 6);
  });

  it('a short silence that has not been played yet is not lost by a save in between', async () => {
    const { open, clock, disk, start } = await killed(1);
    clock.ms += 300_000;
    const s = open({ piece: () => 0, pause: () => { s.save(); return new Promise(() => {}); } });
    void s.tick();
    await new Promise((r) => setTimeout(r, 5));
    expect(decode(disk.map.get(MAIN)!).owed).not.toBeNull();
    const last = open();
    await last.tick();
    expect(last.game.s.t - start.t).toBeCloseTo(20 * 3600 * CREDIT + 300, 3);
  });
});

describe('clock', () => {
  /** A real clock that nobody can turn, a wall clock that jumps. */
  async function twoClocks() {
    const w = world();
    const real = { ms: 0 };
    const s = w.open({ mono: () => real.ms });
    await s.tick();
    const pass = async (ms: number, jump = 0) => { real.ms += ms; w.clock.ms += ms + jump; await s.tick(); };
    return { ...w, real, s, pass };
  }

  it('turned back with the page open: the game goes on at its normal speed', async () => {
    const { s, pass } = await twoClocks();
    const t = s.game.s.t;
    await pass(100, -2 * HOUR);
    for (let i = 0; i < 100; i++) await pass(100);
    expect(s.game.s.t - t).toBeCloseTo(10.1, 6);
    expect(s.clockAhead).toBeGreaterThan(HOUR);
    expect(s.report).toBeNull();
  });

  it('back and forth in any order, open or closed, never pays more than the time that has passed', async () => {
    let seed = 7;
    const random = (n: number) => { seed = (seed * 48271) % 2147483647; return seed % n; };
    for (let round = 0; round < 20; round++) {
      const w = world();
      const start = w.clock.ms;
      const real = { ms: 0 };
      let s = w.open({ mono: () => real.ms });
      let highest = start; // the only thing that can be faked is a clock that runs ahead while nobody looks
      for (let i = 0; i < 25; i++) {
        const passed = random(HOUR / 4);
        real.ms += passed;
        w.clock.ms = start + real.ms - random(5 * HOUR); // anywhere in the last five hours, never in the future
        highest = Math.max(highest, w.clock.ms);
        await s.tick();
        if (random(3) === 0) { s.save(); s = w.open({ mono: () => real.ms }); }
      }
      expect(s.game.s.t).toBeLessThanOrEqual((real.ms / 1000) * (1 + 1e-9));
    }
  });

  it('a jump forward is paid once, with the usual limit; going back and forward again pays nothing', async () => {
    const { s, pass, clock } = await twoClocks();
    await pass(100, 400 * 24 * HOUR);
    const paid = s.game.s.t;
    expect(paid).toBeCloseTo(CAP * CREDIT, 0);
    clock.ms -= 400 * 24 * HOUR;
    await pass(100);
    await pass(100, 399 * 24 * HOUR);
    expect(s.game.s.t - paid).toBeCloseTo(0.2, 3);
  });

  it('an import or a reset does not turn the latest clock value back', async () => {
    const { s, clock, open } = await twoClocks();
    const old = s.exportFile().text;
    clock.ms += 10 * HOUR;
    await s.tick();
    clock.ms -= 10 * HOUR;
    const o = s.openImport(old);
    expect(o.ok && o.confirm()).toEqual({ ok: true });
    s.askReset().confirm();
    const t = s.game.s.t;
    clock.ms += 10 * HOUR;
    const next = open();
    await next.tick();
    expect(next.game.s.t).toBe(t);
    expect(next.report).toBeNull();
  });
});
