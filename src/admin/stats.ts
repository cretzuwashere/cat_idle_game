// Everything the statistics part of the panel shows, as plain rows. Reads only.
import { SOURCES } from '../content/index.ts';
import { BASE_STATS, explainIncome, explainStat, metaViews, NEVER, type Factor, type Game, type HouseholdId, type Stats } from '../engine/index.ts';
import { fmt, fmtMul, fmtTime } from '../format.ts';
import { name } from '../text/index.ts';

export type Row = [label: string, value: string, note?: string];

const num = (x: number) => (Math.abs(x) >= 1e15 ? 'none' : String(+x.toPrecision(4)));
const OPS = { add: '+', mul: '×', max: 'at least ', min: 'at most ' } as const;

function labelOf(f: Factor): string {
  const shelf = f.goods === undefined ? '' : name(`sh_${f.goods + 1}`);
  switch (f.kind) {
    case 'push': return 'Push of the house';
    case 'extra': return 'EXTRA (your progress)';
    case 'loop': return 'Topples so far';
    case 'lean': return 'Lean';
    case 'shelf': return `${shelf}: items`;
    case 'rubble': return `${shelf}: rubble`;
    case 'cat': return name(f.cat ?? f.id);
    default: return name(f.id);
  }
}

/** Income as a product, strongest factor first. */
export function income(g: Game, hh: HouseholdId): Row[] {
  const h = g.houses[hh];
  const v = g.view(hh);
  if (!h || !v) return [];
  const size = (x: number) => Math.abs(Math.log(x || 1e-99));
  return [
    ['Income per second', fmt(v.income, v.spec.decades), `engine ${v.income.toExponential(2)}, shown with +${+v.spec.decades.toFixed(2)} decades`],
    ...explainIncome(h).sort((a, b) => size(b.value) - size(a.value)).map((f): Row => [labelOf(f), fmtMul(f.value), f.kind]),
  ];
}

/** `shove ×1.3, stare +0.1, rule tide` */
function effects(id: string, power: number): string {
  const def = SOURCES[id];
  const mods = [def?.mods, def?.meta].flatMap((m) => (['add', 'mul', 'max', 'min'] as const).flatMap((op) => Object.entries(m?.[op] ?? {}).map(([k, x]) => {
    const v = x as number;
    return `${k} ${OPS[op]}${num(op === 'mul' ? 1 + (v - 1) * power : op === 'min' ? v : v * power)}`;
  })));
  return [...mods, ...Object.keys(def?.rules ?? {}).map((r) => `rule ${r}`)].join(', ') || 'no numbers';
}

/** Who brings what into this house. */
export function sources(g: Game, hh: HouseholdId): Row[] {
  const h = g.houses[hh];
  if (!h) return [];
  return [
    ...h.spec.sources.map((x): Row => [
      name(x.id), effects(x.id, x.power), [x.id, x.kit && 'your kit', x.power !== 1 && `power ${num(x.power)}`, x.turn && `turn ${x.turn.is + 1} of ${x.turn.of}`].filter(Boolean).join(', '),
    ]),
    ...h.s.habits.map((id): Row => [name(id), effects(id, 1), id]),
  ];
}

/** Every number of the house that is not at its base value, and who changed it. */
export function sheet(g: Game, hh: HouseholdId): Row[] {
  const h = g.houses[hh];
  if (!h) return [];
  return (Object.keys(BASE_STATS) as (keyof Stats)[]).filter((k) => h.st[k] !== BASE_STATS[k]).map((k): Row => [
    k, `${num(BASE_STATS[k])} → ${num(h.st[k])}`, explainStat(k, h.uses).map((x) => `${name(x.id)} ${OPS[x.op]}${num(x.value)}`).join(', ') || 'set by this kind of house',
  ]);
}

export const extra = (g: Game): Row[] => metaViews(g).extra().map((x): Row => [x.id, fmtMul(x.value)]);

const when = (sec: number) => (sec < 1e12 ? fmtTime(Math.max(0, sec)) : 'never');

export function soon(g: Game): Row[] {
  const { s } = g;
  const out: Row[] = [];
  for (const { id, clock, treatUntil } of s.households) {
    const v = g.view(id);
    const h = g.houses[id];
    const who = id ? `Household ${id}: ` : '';
    if (!v || !h) { out.push([`${who}no house`, '-']); continue; }
    out.push([`${who}next engine event`, h.next >= NEVER ? 'never' : when(clock.t + (h.next - clock.h) / clock.rate - s.t)]);
    out.push([`${who}Topple`, v.toppleWhy === null ? 'now' : when(v.goalEta), `loop ${v.loop + 1} of ${v.loops}, floor ${v.floor + 1} of ${v.floors}`]);
    if (v.vanLeft > 0) out.push([`${who}Van`, when(v.vanLeft)]);
    if (v.leanIn < 1e12) out.push([`${who}Lean`, when(v.leanIn), `leaned ${v.lean} times`]);
    if (v.zoomEta < Infinity) out.push([`${who}Zoomie`, when(v.zoomEta), `${v.zoom.toFixed(1)} of ${v.zoomBank}`]);
    for (const c of v.clocks) out.push([`${who}${name(c.source)}`, when(c.left)]);
    if (treatUntil > s.t) out.push([`${who}Treat ends`, when(treatUntil - s.t)]);
  }
  const v = metaViews(g);
  const calls = v.calls();
  if (calls.nextIn !== null) out.push(['Quick Call', when(calls.nextIn), `${calls.stored.length} of ${calls.max} waiting`]);
  for (const x of v.goals()) out.push([`Unlock: ${name(x.id)}`, x.eta === null ? 'depends on you' : when(x.eta), `${num(x.have)} of ${num(x.need)}`]);
  for (const p of v.pending()) out.push([`Waits for you: ${p.what}`, p.id ? name(p.id) : '', p.hh ? `household ${p.hh}` : '']);
  return out;
}

export function info(g: Game): Row[] {
  const { s } = g;
  const { run } = s;
  const spec = s.households[0]!.house?.spec;
  const names = (ids: (string | null)[]) => ids.filter((x) => x !== null).map(name).join(', ');
  const done = (list: { state: string }[]) => list.filter((x) => x.state === 'done').length;
  return [
    ['Save seed', String(s.seed)],
    ['Game time', `${(s.t / 3600).toFixed(2)} h`, `here ${(s.tOnline / 3600).toFixed(2)} h, away ${(s.tAway / 3600).toFixed(2)} h`],
    ['Run', `${run.kind} ${run.index}${run.complete ? ', complete' : ''}`, names([run.bylaw, ...run.customs, run.law, run.uniform])],
    ['Lots', `${done(run.slots)} of ${run.total ?? 'open end'}`, `jobs ${done(run.jobs)} of ${run.jobs.length}`],
    ['Best address', String(s.bestAddress), `highest amount 1e${Math.floor(s.peakLog10)}`],
    ...(spec ? [
      ['House', `${spec.kind}, address ${spec.address}`, names([...spec.majors, ...spec.minors, ...spec.laws, ...spec.customs, spec.bylaw])],
      ['House seed', String(spec.seed), `pace ${spec.pace}, push ${num(spec.push)}, extra ${num(spec.extra)}`],
    ] as Row[] : []),
    ['Waiting house', s.households[0]!.parked ? 'yes' : 'no'],
    ['Counters', Object.entries(s.counters).map(([k, n]) => `${k}${n}`).join(' ')],
    ['Seen', `${Object.keys(s.seen).length} things`, `${s.autos.length} automations, ${s.achievements.length} achievements`],
    ['Offline credit', `${Math.round(metaViews(g).offlineCredit() * 100)}%`],
  ];
}
