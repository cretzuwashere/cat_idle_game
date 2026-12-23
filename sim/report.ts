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
  out.push(`   largest number shown 1e${range(reports.map((r) => r.peakLog10))}, inside the engine 1e${range(reports.map((r) => Math.log10(Math.max(1, ...r.loops.map((l) => l.peak)))))}; refused actions ${range(reports.map((r) => r.refused.length))}`);
  return out.join('\n');
}

/** The slowest loops, to find what holds people up. */
export function slowest(reports: SimReport[], n = 12): string {
  return reports.flatMap((r) => r.loops.map((l) => ({ r, l }))).sort((a, b) => b.l.sec - a.l.sec).slice(0, n)
    .map(({ r, l }) => `   ${(l.sec / 60).toFixed(0).padStart(5)} min  seed ${r.seed} ${h(l.t)} h hh${l.hh} ${l.stretch} ${l.kind} ${l.majors || '-'} loop ${l.loop + 1}, ${l.shelves} shelves, floor ${l.floor}, first top after ${(100 * (1 - l.after)).toFixed(0)}%`)
    .join('\n');
}
