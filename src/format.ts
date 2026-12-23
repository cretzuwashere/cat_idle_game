// Numbers as text. Engine values stay small; the display weight of a house (spec.decades) is added here and only here.

/** short: 12.3 M, 1.23e45. scientific: 1.23e7. engineering: 12.3e6. All of them write 1,234 below a million. */
export type Notation = 'short' | 'scientific' | 'engineering';
let notation: Notation = 'short';
export const setNotation = (n: Notation): void => { notation = n; };

/** 1,234 / 12.3 M / 1.23e45 / e1,234. `decades` moves the number up without ever leaving the range of a double. */
export function fmt(value: number, decades = 0): string { return write(value, decades, trim); }

/** For amounts that run: keeps its zeros and drops small change, so the text does not change length all the time. */
export function fmtRun(value: number, decades = 0): string {
  const v = value * 10 ** Math.min(decades, 20);
  if (v >= 0 && v < 1e6) return v < 10 ? (Math.floor(v * 10 + 1e-9) / 10).toFixed(1) : group(Math.floor(v + 1e-9));
  return write(value, decades, (t) => t);
}

function write(value: number, decades: number, tidy: (t: string) => string): string {
  if (!(value > 0)) return value === 0 ? '0' : '-';
  if (value === Infinity) return '-';
  const log = Math.log10(value) + decades;
  if (log < 6) {
    const v = value * 10 ** decades;
    return v < 10 ? tidy(v.toFixed(2)) : v < 1000 ? tidy(v.toFixed(1)) : group(Math.floor(v));
  }
  if (notation === 'short' && log < 15) {
    let unit = Math.floor(log / 3);
    let v = 10 ** (log - unit * 3);
    if (v >= 999.5) { v /= 1000; unit++; }
    if (unit < 5) return `${three(v, tidy)} ${['', '', 'M', 'B', 'T'][unit]}`;
  }
  const step = notation === 'engineering' ? 3 : 1;
  let exp = Math.floor((log + 1e-9) / step) * step;
  if (exp >= 1000) return `e${group(exp)}`;
  let m = 10 ** (log - exp);
  if (m >= (step === 3 ? 999.5 : 9.995)) { m /= 10 ** step; exp += step; }
  return `${step === 3 ? three(m, tidy) : m.toFixed(2)}e${exp}`;
}

/** 45 s / 3:20 / 2 h 05 / 3 d 4 h */
export function fmtTime(sec: number): string {
  if (!Number.isFinite(sec)) return '-';
  const s = Math.ceil(sec);
  if (s < 60) return `${s} s`;
  if (s < 3600) return `${Math.floor(s / 60)}:${two(s % 60)}`;
  if (s < 86_400) return `${Math.floor(s / 3600)} h ${two(Math.floor((s % 3600) / 60))}`;
  if (s >= 100 * 86_400) return '99 d+'; // nobody plans with more
  return `${Math.floor(s / 86_400)} d ${Math.floor((s % 86_400) / 3600)} h`;
}

/** ×1.35, ×12, ×1.2e6 */
export const fmtMul = (x: number): string => `×${x < 100 ? trim(x.toFixed(2)) : fmt(x)}`;

/** A factor as a change: +35%, −20%, ×12 from 10 on. */
export function fmtGain(x: number): string {
  if (!(x < 10)) return fmtMul(x);
  if (x > 0 && x < 0.02) return `÷${fmt(1 / x)}`; // "−100%" would be a lie
  const p = (x - 1) * 100;
  const a = Math.abs(p);
  if (a < 0.05) return '+0%';
  return `${p < 0 ? '−' : '+'}${a < 10 ? trim(a.toFixed(1)) : Math.round(a)}%`;
}

const two = (n: number) => String(n).padStart(2, '0');
const trim = (t: string) => (t.includes('.') ? t.replace(/\.?0+$/, '') : t);
const three = (v: number, tidy: (t: string) => string) => tidy(v.toFixed(v < 9.995 ? 2 : v < 99.95 ? 1 : 0));
const group = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, ',');
