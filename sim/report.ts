// What a set of finished games says about the targets of ECONOMY E-10 and E-11.
import { median, quantile } from './pool.ts';
import type { LoopRow, SimReport, Stretch } from './simulate.ts';

export const STRETCHES: Stretch[] = ['house1', 'street', 'town', 'tour', 'eclipse', 'moon', 'finale'];
const h = (sec: number) => (sec / 3600).toFixed(1);
const range = (list: number[], digits = 0): string =>
  list.length ? `${median(list).toFixed(digits)}${list.length > 1 ? ` (${Math.min(...list).toFixed(digits)}-${Math.max(...list).toFixed(digits)})` : ''}` : '-';

/** Loops of the houses the road is made of: no Dares, calls and replays, which run at Pace 1. */
export const roadLoops = (r: SimReport, stretch: Stretch): LoopRow[] =>
  r.loops.filter((l) => l.hh === 0 && l.stretch === stretch && !['dare', 'call', 'stroll', 'rematch', 'oldAddress', 'again', 'free'].includes(l.kind));

/** The slowest loop of every front house: against the median loop of the same house, and in minutes of house time and of real time. */
export interface Evenness { ratio: number; house: number; real: number; major: string; at: number }
export function evenness(r: SimReport, stretch: Stretch): Evenness[] {
  const houses: LoopRow[][] = [];
  for (const l of roadLoops(r, stretch)) if (!l.loop || !houses.length) houses.push([l]); else houses.at(-1)!.push(l);
  return houses.filter((x) => x.length > 1).map((x) => {
    const slow = x.reduce((a, b) => (b.sec > a.sec ? b : a));
    return { ratio: slow.sec / median(x.map((l) => l.sec)), house: slow.sec / slow.pace / 60, real: slow.sec / 60, major: slow.majors, at: slow.loop + 1 };
  });
}
/** Even enough (D-021): no loop over three times the median, or none that is long. */
export const isEven = (x: Evenness): boolean => x.ratio <= 3 || x.house <= 10;

/** Longest time without one of these moments, by the stretches of E-11. */
export const PERIODS: [name: string, from: number, to: number, unlockLimit: number, momentLimit: number][] = [
  ['0-2 h', 0, 2, 1, 1], ['2-24 h', 2, 24, 4, 1.5], ['24-72 h', 24, 72, 7, 5], ['72 h-end', 72, Infinity, 8, 5.5],
];
export function gaps(times: number[], end: number): { at: number; hours: number }[] {
  const list = [...new Set(times)].sort((a, b) => a - b);
  return PERIODS.map(([, from, to]) => {
    let best = { at: 0, hours: 0 };
    let last = 0;
    for (const t of [...list, end]) {
      // a gap counts where it ends
      if (t / 3600 > from && t / 3600 <= to && t - last > best.hours * 3600) best = { at: last / 3600, hours: (t - last) / 3600 };
      last = t;
    }
    return best;
  });
}

/** Lasting things a player gets or decides: no Habits, no ordinary houses. */
const LASTING = new Set(['run', 'raise', 'lamp']);
/** The days on which a visitor finds something new, each with the empty days before it. */
export function fresh(r: SimReport): { from: number; gap: number }[] {
  const days = [...new Set([...r.seen, ...r.moments.filter((m) => LASTING.has(m.what))].map((x) => Math.floor(x.day)))].sort((a, b) => a - b);
  return days.map((day, i) => ({ from: i ? days[i - 1]! : 0, gap: i ? day - days[i - 1]! - 1 : day }));
}

/** From where to where a stretch lasted, in game seconds. */
function within(r: SimReport, stretch: Stretch): [from: number, to: number] {
  const mine = r.runs.filter((x) => x.stretch === stretch);
  const end = r.hours * 3600;
  if (stretch === 'house1') return [0, r.runs[0]?.start ?? end];
  return mine.length ? [mine[0]!.start, r.runs[r.runs.indexOf(mine.at(-1)!) + 1]?.start ?? end] : [0, 0];
}

/** Presses a minute in every ten minutes of a stretch, while the player was here. */
export function presses(r: SimReport, stretch: Stretch): number[] {
  const [from, to] = within(r, stretch);
  const minutes = r.taps.slice(Math.ceil(from / 60), Math.floor(to / 60)).filter((x) => x !== null && x !== undefined);
  return Array.from({ length: Math.floor(minutes.length / 10) }, (_, i) => minutes.slice(10 * i, 10 * i + 10).reduce((a, b) => a + b, 0) / 10);
}

/**
 * Decisions while the player was here. Whatever is chosen within ten seconds is one occasion, however many cats and Keys it takes.
 * empty = the minutes between two occasions
 */
export function decisions(r: SimReport, stretch: Stretch): { hours: number; occasions: number; each: Record<string, number>; empty: number[] } {
  const [from, to] = within(r, stretch);
  const here = (t: number) => r.taps[Math.floor(t / 60)] != null;
  let hours = 0;
  for (let m = Math.ceil(from / 60); m < Math.floor(to / 60); m++) if (r.taps[m] != null) hours += 1 / 60;
  const each: Record<string, number> = {};
  const empty: number[] = [];
  let occasions = 0;
  let last = from;
  for (const c of [...r.chosen, { t: to, what: 'end', hh: -1 }]) {
    if (c.t < from || c.t > to) continue;
    if (c.what !== 'end') {
      const name = c.hh > 0 && c.hh < 3 ? `${c.what} (side)` : c.what;
      each[name] = (each[name] ?? 0) + 1;
    }
    if (c.t - last > 10) {
      occasions++;
      let minutes = 0; // an absence is no empty time
      for (let m = Math.floor(last / 60); m < Math.floor(c.t / 60); m++) if (here(m * 60)) minutes++;
      empty.push(Math.min(minutes, (c.t - last) / 60));
    }
    last = c.t;
  }
  return { hours, occasions, each, empty };
}

export function summary(reports: SimReport[]): string {
  const out: string[] = [];
  const done = reports.filter((r) => r.finished);
  const first = reports[0]!;
  out.push(`== ${first.bot}: ${done.length} of ${reports.length} finished; game time h ${range(reports.map((r) => r.hours))}; calendar days ${range(reports.map((r) => r.calendarDays), 1)};`
    + ` attended h ${range(reports.map((r) => r.attendedHours))}; ${range(reports.map((r) => r.ms / 1000))} s of computing`);
  for (const r of reports) if (r.stuck) out.push(`   STUCK seed ${r.seed}: ${r.stuck}`);
  out.push('   stretch   starts at h        lasts h            loop min median   p90    max    V/loop  after top  front idle h   houses');
  for (const s of STRETCHES) {
    const runs = reports.map((r) => r.runs.filter((x) => x.stretch === s)).filter((x) => x.length);
    if (!runs.length && s !== 'house1') continue;
    const start = s === 'house1' ? [0] : runs.map((x) => x[0]!.start / 3600);
    const last = reports.flatMap((r) => {
      const mine = r.runs.filter((x) => x.stretch === s);
      const next = s === 'house1' ? r.runs[0]?.start : r.runs[r.runs.indexOf(mine.at(-1)!) + 1]?.start ?? (r.finished ? r.hours * 3600 : undefined);
      return next === undefined || (!mine.length && s !== 'house1') ? [] : [(next - (mine[0]?.start ?? 0)) / 3600];
    });
    const loops = reports.flatMap((r) => roadLoops(r, s));
    const min = loops.map((l) => l.sec / 60);
    const houses = reports.map((r) => r.houses.filter((x) => x.hh === 0 && x.stretch === s).length);
    out.push(`   ${s.padEnd(9)} ${range(start, 1).padEnd(18)} ${range(last, 1).padEnd(18)} ${median(min).toFixed(1).padStart(10)} ${quantile(min, 0.9).toFixed(1).padStart(12)} ${Math.max(0, ...min).toFixed(0).padStart(6)}`
      + ` ${(100 * median(loops.map((l) => l.vanShare))).toFixed(0).padStart(6)}% ${(100 * median(loops.map((l) => l.after))).toFixed(0).padStart(8)}%   ${range(reports.map((r) => (r.idle[s] ?? 0) / 3600), 1).padEnd(14)} ${range(houses)}`);
  }
  out.push(`   even loops, % of front houses (slowest <= 3x the median, or <= 10 min of house time): ${STRETCHES.flatMap((s) => {
    const list = reports.flatMap((r) => evenness(r, s));
    return list.length ? [`${s} ${((100 * list.filter(isEven).length) / list.length).toFixed(1)} (<= 3x ${((100 * list.filter((x) => x.ratio <= 3).length) / list.length).toFixed(0)}; slowest ${Math.max(...list.map((x) => x.real)).toFixed(0)} min)`] : [];
  }).join(', ')}`);
  const kinds = [...new Set(reports.flatMap((r) => r.houses.map((x) => x.kind)))];
  out.push(`   houses by kind (all households): ${kinds.map((k) => `${k} ${range(reports.map((r) => r.houses.filter((x) => x.kind === k).length))}`).join(', ')}`);
  const unlocks = reports.map((r) => gaps(r.seen.map((x) => x.t), r.hours * 3600));
  const moments = reports.map((r) => gaps([...r.seen, ...r.moments].map((x) => x.t), r.hours * 3600));
  PERIODS.forEach(([name, , , unlockLimit, momentLimit], i) => {
    const u = unlocks.map((x) => x[i]!);
    const m = moments.map((x) => x[i]!);
    const worst = u.reduce((a, b) => (b.hours > a.hours ? b : a));
    const flag = (list: { hours: number }[], limit: number) => (Math.max(...list.map((x) => x.hours)) > limit ? ' OVER' : '');
    out.push(`   gaps ${name.padEnd(9)} unlock ${range(u.map((x) => x.hours), 1)} h, limit ${unlockLimit}${flag(u, unlockLimit)} (worst after ${worst.at.toFixed(1)} h);`
      + ` any decision or goal ${range(m.map((x) => x.hours), 2)} h, limit ${momentLimit}${flag(m, momentLimit)}`);
  });
  const era = (value: (r: SimReport, s: Stretch) => number[], digits: number) => STRETCHES.flatMap((s) => {
    const list = reports.flatMap((r) => value(r, s)).sort((a, b) => a - b);
    return list.length ? [`${s} ${median(list).toFixed(digits)} (${quantile(list, 0.1).toFixed(digits)}-${quantile(list, 0.9).toFixed(digits)})`] : [];
  }).join(', ');
  const stronger = era((r, s) => r.houses.flatMap((x) => (x.stretch === s && x.strength ? [x.strength] : [])), 1);
  if (stronger) out.push(`   strength line, times faster than without the build (10%-90%): ${stronger}`);
  out.push(`   Old Address, minutes (10%-90%): ${era((r, s) => r.houses.filter((x) => x.stretch === s && x.mode === 'oldAddress').map((x) => x.sec / 60), 1)}`);
  out.push(`   presses a minute, median of ten minutes (10%-90%): ${era((r, s) => presses(r, s), 1)}; most in ten minutes ${STRETCHES.map((s) => `${s} ${Math.max(0, ...reports.flatMap((r) => presses(r, s))).toFixed(0)}`).join(', ')}`);
  for (const s of STRETCHES) {
    const list = reports.map((r) => decisions(r, s)).filter((x) => x.hours > 0.05);
    if (!list.length) continue;
    const all = list.reduce((a, x) => a + x.hours, 0);
    const each = new Map<string, number>();
    for (const x of list) for (const [k, n] of Object.entries(x.each)) each.set(k, (each.get(k) ?? 0) + n);
    const empty = list.map((x) => Math.max(0, ...x.empty));
    const long = list.flatMap((x) => x.empty.filter((m) => m > 30)).reduce((a, m) => a + m / 60, 0);
    out.push(`   decisions ${s.padEnd(8)} occasions an hour ${range(list.map((x) => x.occasions / x.hours), 1)}, longest stretch without ${range(empty)} min, ${((100 * long) / all).toFixed(1)}% of the time in stretches over 30 min;`
      + ` an hour: ${[...each].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, n]) => `${k} ${(n / all).toFixed(1)}`).join(', ')}`);
  }
  if (reports.some((r) => r.calendarDays > r.hours / 24 + 1)) {
    const days = reports.map((r) => fresh(r));
    const worst = days.map((list) => list.reduce((a, b) => (b.gap > a.gap ? b : a), { from: 0, gap: 0 }));
    out.push(`   days without an unlock or a lasting choice, longest: ${range(worst.map((x) => x.gap))} (seed by seed after day ${worst.map((x) => x.from).join(', ')}); days with something new ${range(reports.map((r, i) => (100 * days[i]!.length) / Math.ceil(r.calendarDays)))}%`);
  }
  out.push(`   largest number shown 1e${range(reports.map((r) => r.peakLog10))}, inside the engine 1e${range(reports.map((r) => Math.log10(Math.max(1, ...r.loops.map((l) => l.peak)))))}; refused actions ${range(reports.map((r) => r.refused.length))}`);
  return out.join('\n');
}

/** The slowest loops, to find what holds people up. */
export function slowest(reports: SimReport[], n = 12): string {
  return reports.flatMap((r) => r.loops.map((l) => ({ r, l }))).sort((a, b) => b.l.sec - a.l.sec).slice(0, n)
    .map(({ r, l }) => `   ${(l.sec / 60).toFixed(0).padStart(5)} min  seed ${r.seed} ${h(l.t)} h hh${l.hh} ${l.stretch} ${l.kind} ${l.majors || '-'} loop ${l.loop + 1}, ${l.shelves} shelves, floor ${l.floor}, first top after ${(100 * (1 - l.after)).toFixed(0)}%`)
    .join('\n');
}
