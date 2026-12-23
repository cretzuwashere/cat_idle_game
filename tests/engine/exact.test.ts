// The promise everything else rests on: how a wait is cut into pieces never changes the result, not in the last bit.
import { describe, expect, it } from 'vitest';
import { Game, type Action, type HouseSpec } from '../../src/engine/index.ts';
import { rng } from '../../src/engine/rng.ts';
import { AUTO, kit, played } from '../helpers.ts';

const HOUSES: [string, Partial<HouseSpec>][] = [
  ['plain', {}],
  ['music + follow-through', { sources: [kit('tr_restless')], habits: ['hb_sh5'] }],
  ['wobbly tower', { sources: [kit('tr_topheavy')] }],
  ['tide', { sources: [kit('cu_ferry')] }],
  ['echo + busy paws', { sources: [kit('cu_echo'), kit('in_busy')] }],
  ['duplex', { sources: [{ ...kit('tr_restless'), turn: { of: 2, is: 0 } }, { ...kit('tr_topheavy'), turn: { of: 2, is: 1 } }] }],
];

describe('house', () => {
  it.each(HOUSES)('%s: one long wait equals 5,000 random short ones', (_name, over) => {
    const a = played(over);
    const b = played(over);
    const r = rng('cuts');
    let t = 0;
    for (let i = 0; i < 5000; i++) {
      t += r.int(1000) / 997;
      b.runTo(t);
      if (i % 50 === 0) b.refresh(); // what a load does
    }
    a.runTo(t);
    expect(b.s).toEqual(a.s);
    expect(a.s.loop).toBeGreaterThan(0);
    expect(b.cashAt(t)).toBe(a.cashAt(t));
    expect(b.zoomAt(t)).toBe(a.zoomAt(t));
  });

  it('a fork plays the same future and leaves the original alone', () => {
    const a = played({ sources: [kit('cu_echo')] });
    a.runTo(500);
    const before = structuredClone(a.s);
    const copy = a.fork();
    copy.runTo(2000);
    expect(a.s).toEqual(before);
    a.runTo(2000);
    expect(copy.s).toEqual(a.s);
  });
});

describe('game', () => {
  const play = (cut: (g: Game, to: number) => void): Game => {
    const g = Game.create(5);
    const at: [number, Action][] = [
      [3.7, { type: 'place', hh: 0, cat: 'cat_pudding', pos: 0, posture: 'shove' }],
      [10, { type: 'policy', hh: 0, policy: AUTO }],
      [700.123, { type: 'presence', away: true }],
      [1500, { type: 'presence', away: false }],
    ];
    for (const [t, a] of at) {
      cut(g, t);
      expect(g.dispatch(a)).toEqual({ ok: true });
    }
    cut(g, 9000);
    return g;
  };

  it('any cut, any chunk size: the same save', () => {
    const whole = play((g, to) => { g.advanceTo(to); });
    const frames = play((g, to) => { while (g.s.t < to) g.advanceTo(Math.min(to, g.s.t + 0.1)); });
    const chunks = play((g, to) => { while (!g.advanceTo(to, 3)); });
    expect(frames.s.households).toEqual(whole.s.households);
    expect(chunks.s).toEqual(whole.s);
    expect({ ...frames.s, tOnline: 0, tAway: 0 }).toEqual({ ...whole.s, tOnline: 0, tAway: 0 });
    expect(whole.s.counters.T).toBeGreaterThan(1);
  });

  it('the same seed gives the same game', () => {
    const save = (seed: number) => {
      const g = Game.create(seed);
      g.dispatch({ type: 'policy', hh: 0, policy: AUTO });
      g.advanceTo(4000);
      return JSON.stringify(g.s);
    };
    expect(save(1)).toBe(save(1));
    expect(save(1)).not.toBe(save(2));
  });

  it('Pace is a pure slowdown', () => {
    const fast = played({ pace: 1 });
    const slow = played({ pace: 4 });
    fast.runTo(3000);
    slow.runTo(3000);
    expect({ ...slow.s, spec: null }).toEqual({ ...fast.s, spec: null });
  });
});
