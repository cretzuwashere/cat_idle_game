import { afterEach, describe, expect, it } from 'vitest';
import { fmt, fmtGain, fmtMul, fmtTime, setNotation } from '../../src/format.ts';

afterEach(() => setNotation('short'));

describe('numbers on the screen', () => {
  it('never says that something becomes nothing', () => {
    expect(fmtGain(1.352)).toBe('+35%');
    expect(fmtGain(0.8)).toBe('−20%');
    expect(fmtGain(1)).toBe('+0%');
    expect(fmtGain(0.0001)).toBe('÷10,000');
    expect(fmtGain(12)).toBe(fmtMul(12));
  });
  it('times: short, with the unit a player thinks in', () => {
    expect([4, 59.2, 87, 3600, 7980, 90_000, 1e30, Infinity].map(fmtTime)).toEqual(['4 s', '1:00', '1:27', '1 h 00', '2 h 13', '1 d 1 h', '99 d+', '-']);
  });
  it('every notation can write every size, one after the other without going back', () => {
    for (const n of ['short', 'scientific', 'engineering'] as const) {
      setNotation(n);
      for (let e = 0; e < 300; e += 7) expect(fmt(1.234 * 10 ** e)).toMatch(/^[\d.,]+( ?[A-Za-z]+|e\d+)?$/);
      expect(fmt(5, 400)).toMatch(/e/); // decades that the engine keeps apart
    }
  });
});
