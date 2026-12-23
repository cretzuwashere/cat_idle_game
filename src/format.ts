// Numbers as text. Engine values stay small; the display weight of a house (spec.decades) is added here and only here.

/** 1,234 / 12.3 M / 1.23e45 / e1,234. `decades` moves the number up without ever leaving the range of a double. */
export function fmt(value: number, decades = 0): string {
  if (!(value > 0)) return value === 0 ? '0' : '-';
  if (value === Infinity) return '-';
  const log = Math.log10(value) + decades;
  if (log < 6) {
    const v = value * 10 ** decades;
    return v < 10 ? trim(v.toFixed(2)) : v < 1000 ? trim(v.toFixed(1)) : group(Math.floor(v));
  }
  if (log < 15) {
    const unit = Math.floor(log / 3);
    return `${three(10 ** (log - unit * 3))} ${['', '', 'M', 'B', 'T'][unit]}`;
  }
  let exp = Math.floor(log + 1e-9);
  if (exp >= 1000) return `e${group(exp)}`;
  let m = 10 ** (log - exp);
  if (m >= 9.995) { m /= 10; exp++; }
  return `${m.toFixed(2)}e${exp}`;
}

/** 45 s / 3:20 / 2 h 05 / 3 d 4 h */
export function fmtTime(sec: number): string {
  if (!Number.isFinite(sec)) return '-';
  const s = Math.ceil(sec);
  if (s < 60) return `${s} s`;
  if (s < 3600) return `${Math.floor(s / 60)}:${two(s % 60)}`;
  if (s < 86_400) return `${Math.floor(s / 3600)} h ${two(Math.floor((s % 3600) / 60))}`;
  return `${Math.floor(s / 86_400)} d ${Math.floor((s % 86_400) / 3600)} h`;
}

/** x1.35, x12, x1.2e6 */
export const fmtMul = (x: number): string => `x${x < 100 ? trim(x.toFixed(2)) : fmt(x)}`;

const two = (n: number) => String(n).padStart(2, '0');
const trim = (t: string) => (t.includes('.') ? t.replace(/\.?0+$/, '') : t);
const three = (v: number) => trim(v.toFixed(v < 9.995 ? 2 : v < 99.95 ? 1 : 0));
const group = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, ',');
