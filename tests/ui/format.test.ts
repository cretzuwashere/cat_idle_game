import { afterEach, describe, expect, it } from 'vitest';
import { fmt, fmtGain, fmtMul, fmtRun, fmtTime, setNames, setNotation } from '../../src/format.ts';

afterEach(() => { setNotation('short'); setNames(true); });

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
  it('keeps its digits above 1e1000, so a price can be held against the money', () => {
    expect(fmt(4.27, 1131)).toBe('4.27e1131');
    expect(fmtRun(4.27, 1131)).toBe('4.27e1131');
    expect(fmt(4.27 * 1.15, 1131)).toBe('4.91e1131');
    expect(fmt(9.999, 999)).toBe('1.00e1000');
    setNotation('engineering');
    expect(fmt(4.27, 1132)).toBe('42.7e1131');
  });
  it('has names up to 1e33, each three decades above the last', () => {
    expect([1.5e6, 1.5e9, 1.5e12, 1.5e15, 1.5e18, 1.5e21, 1.5e24, 1.5e27, 1.5e30].map((x) => fmt(x))).toEqual(['M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'Non'].map((u) => `1.5 ${u}`));
    expect(fmt(1e15)).toBe('1 Qa');
    expect(fmt(999.9e12)).toBe('1 Qa');
    expect(fmt(5, 20)).toBe('500 Qi'); // the display weight counts too
  });
  it('writes one way at a time: names or e, for amounts, running amounts and factors alike', () => {
    for (const x of [1.57e14, 1.49e15, 2e32, 4e34]) for (const write of [fmt, fmtRun, fmtMul]) {
      setNames(true);
      expect(write(x)).not.toMatch(/e\d/); // also a little above 1e33: the format may not change before the Topple
      setNames(false);
      expect(write(x)).toMatch(/e\d+$/);
    }
    expect(fmt(123_456)).toBe('123,456');
  });
});
