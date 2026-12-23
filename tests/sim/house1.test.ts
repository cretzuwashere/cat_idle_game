import { describe, expect, it } from 'vitest';
import { playHouse1 } from '../../sim/house1.ts';
import { STYLES } from '../../sim/house-player.ts';

// The first hour (ECONOMY E-10, E-14 no. 5 and 8). Nothing is automatic yet, so the player looks every few seconds and does all by hand.
const minutes = (sec: number) => sec / 60;

describe.each([1, 2, 3])('house 1 of the active player, seed %i', (seed) => {
  const r = playHouse1(STYLES.active, seed);
  it('starts quickly', () => {
    expect(r.firstBuy).toBeLessThan(60);
    expect(minutes(r.firstTopple)).toBeGreaterThan(4);
    expect(minutes(r.firstTopple)).toBeLessThan(6.5);
  });
  it('takes about half an hour', () => {
    expect(r.loops).toHaveLength(6);
    expect(minutes(r.sec)).toBeGreaterThan(27);
    expect(minutes(r.sec)).toBeLessThan(36);
  });
  it('never makes the player wait for longer than a minute and a half', () => {
    expect(Math.max(...r.pauses.map(([sec]) => sec))).toBeLessThan(95);
  });
  it('earns more than ever before after less than half a loop', () => {
    const parts = r.loops.slice(2).map(({ income, sec }) => income! / sec).sort((x, y) => x - y); // loops 3 to 6
    expect((parts[1]! + parts[2]!) / 2).toBeLessThan(0.5);
    expect(parts[3]).toBeLessThan(0.9);
  });
});

it('a casual player finishes house 1 within an hour', () => {
  const r = playHouse1(STYLES.casual, 1);
  expect(r.loops).toHaveLength(6);
  expect(minutes(r.sec)).toBeLessThan(60);
  expect(minutes(r.sec)).toBeGreaterThan(36);
});
