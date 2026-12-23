// How heavy a house is: RunDef.side (D-019), BALANCE.toolWeight, and what goes up the stairs.
import { afterEach, describe, expect, it } from 'vitest';
import { listCheckpoints, openCheckpoint } from '../../src/admin/checkpoints.ts';
import { BALANCE, PHASES, RUNS, STAIRS, TOOLS } from '../../src/content/index.ts';
import { Game, specOf, type HouseOrder, type HouseholdId, type ToolId } from '../../src/engine/index.ts';
import { Estimate } from '../../src/engine/meta/estimates.ts';
import { rowNow } from '../../src/engine/meta/base.ts';
import { allowNow } from '../../src/engine/meta/spec.ts';
import { sanitize } from '../../src/save/sanitize.ts';

const all = await listCheckpoints();
const at = async (id: string): Promise<Game> => Game.load(sanitize(await openCheckpoint(all.find((c) => c.id === id)!)).state);
const tools = Object.keys(TOOLS) as ToolId[];

const weights = { ...BALANCE.toolWeight };
const { allowSlope, allowShelves, newFloor, mixed } = BALANCE;
const sides = Object.values(RUNS).flat().map((row) => [row!, row!.side] as const);
afterEach(() => {
  BALANCE.toolWeight = { ...weights };
  Object.assign(BALANCE, { allowSlope, allowShelves, newFloor, mixed });
  for (const [row, side] of sides) if (side === undefined) delete row.side; else row.side = side;
});

describe('RunDef.side', () => {
  const orders = (g: Game): HouseOrder[] => [
    { kind: 'lot', offer: g.s.run.slots.at(-1)!.offers[0]! }, { kind: 'commission', job: 0 }, { kind: 'tower' },
    ...(['rematch', 'stroll', 'oldAddress'] as const).map((mode): HouseOrder => ({ kind: 'again', mode, lot: g.s.history.at(-1)!.id })),
  ];
  const push = (g: Game, hh: HouseholdId, o: HouseOrder) => specOf(g, hh, o)!.push;

  it('multiplies the push of everything households 1 and 2 build, and of nothing else', async () => {
    const g = await at('town-8');
    const row = rowNow(g);
    delete row.side;
    const before = orders(g).map((o) => [0, 1, 2].map((hh) => push(g, hh as HouseholdId, o)));
    row.side = 0.25;
    orders(g).forEach((o, i) => {
      expect(push(g, 0, o)).toBe(before[i]![0]);
      expect(push(g, 1, o)).toBe(before[i]![1]! * 0.25);
      expect(push(g, 2, o)).toBe(before[i]![2]! * 0.25);
    });
    // the same house for everybody stays the same for everybody
    expect(push(g, 1, { kind: 'free', seed: 3, address: 9 })).toBe(push(g, 0, { kind: 'free', seed: 3, address: 9 }));
  });
  it('is frozen in the spec, and the estimate counts with it', async () => {
    const g = await at('town-4');
    const row = rowNow(g);
    const o: HouseOrder = { kind: 'commission', job: 0 };
    delete row.side;
    const light = specOf(g, 1, o)!;
    row.side = 1e-3;
    const heavy = specOf(g, 1, o)!;
    row.side = 1;
    expect(heavy.push / light.push).toBeCloseTo(1e-3, 12);
    expect(new Estimate(heavy, null).finish()).toBeGreaterThan(new Estimate(light, null).finish());
  });
});

describe('BALANCE.toolWeight', () => {
  it('has a weight for every tool', () => expect(Object.keys(weights).sort()).toEqual([...tools].sort()));
  it('multiplies the allowance by the tools still in use, bit for bit the same after any order of farewells', async () => {
    const g = await at('moon-1');
    tools.forEach((id, i) => { BALANCE.toolWeight[id] = 1.1 + i / 7; });
    const { allow } = RUNS.moon![0]!;
    g.s.moon.contract = null;
    g.s.moon.toolsAway = [];
    expect(allowNow(g)).toBeCloseTo(allow * tools.reduce((x, id) => x * BALANCE.toolWeight[id]!, 1), 8);
    const [a, b, c, ...rest] = tools as [ToolId, ToolId, ToolId, ...ToolId[]];
    g.s.moon.toolsAway = [a, b, c];
    const once = allowNow(g);
    expect(once).toBeCloseTo(allow * rest.reduce((x, id) => x * BALANCE.toolWeight[id]!, 1), 8);
    g.s.moon.toolsAway = [c, a, b];
    expect(allowNow(g)).toBe(once);
    g.s.moon.toolsAway = [...tools];
    expect(allowNow(g)).toBe(allow);
  });
  it('counts the tool of a signed contract as put away', async () => {
    const g = await at('moon-1');
    const [a, b] = tools as [ToolId, ToolId];
    BALANCE.toolWeight[b] = 3;
    g.s.moon.toolsAway = [a, b];
    g.s.moon.contract = null;
    const both = allowNow(g);
    g.s.moon.toolsAway = [a];
    expect(allowNow(g)).toBeCloseTo(both * 3, 8);
    g.s.moon.contract = { id: 'ph_2', cards: [], tool: b, law: null, instincts: [] };
    expect(allowNow(g)).toBe(both);
  });
  it('means nothing outside New Moon', async () => {
    const g = await at('eclipse-2');
    const before = allowNow(g);
    BALANCE.toolWeight.tl_keys = 50;
    expect(allowNow(g)).toBe(before);
  });
});

it('loops upstairs carry what the table says for their rules', async () => {
  const g = await at('town-1');
  const offer = g.s.run.slots[0]!.offers[0]!;
  const boosts = (majors: (typeof offer)['majors']) => {
    const { loops } = specOf(g, 0, { kind: 'lot', offer: { ...offer, majors, minors: [] } })!;
    const half = loops.length / 2;
    return loops.slice(0, half).map((l, i) => Math.log10(loops[half + i]!.boost / l.boost));
  };
  // a Habit more on every loop counts too: compare two houses that differ in nothing but the rule
  const [plain, glass] = [boosts(['tr_heatwave']), boosts(['tr_glass'])];
  glass.forEach((x, i) => expect(x - plain[i]!).toBeCloseTo(STAIRS.noPack! - STAIRS.none!, 9));
});

describe('LoopSpec.weight', () => {
  const zero = { allowSlope: 0, newFloor: [[[0, 0]], [[0, 0], [0, 0]]], mixed: [0, 0, 0, 0, 0] };
  const lot = (g: Game): HouseOrder => ({ kind: 'lot', offer: g.s.run.slots.at(-1)!.offers[0]! });
  const weightsOf = (g: Game, o: HouseOrder) => specOf(g, 0, o)!.loops.map((x) => x.weight!);

  it('is 1 everywhere while the numbers are neutral', async () => {
    Object.assign(BALANCE, zero);
    const g = await at('town-8');
    for (const o of [lot(g), { kind: 'tower' } as const]) expect(weightsOf(g, o).every((x) => x === 1)).toBe(true);
  });
  it('makes a loop heavier with every shelf when allowSlope is above 0, by the root of the decades allowed', async () => {
    Object.assign(BALANCE, zero, { allowSlope: 0.1 });
    const g = await at('town-8');
    const loops = specOf(g, 0, lot(g))!.loops.filter((x) => x.floor === 0);
    expect(new Set(loops.map((x) => x.shelves)).size).toBeGreaterThan(1);
    const slope = 0.1 * Math.sqrt(Math.log10(allowNow(g)));
    expect(slope).toBeGreaterThan(0);
    for (const x of loops) expect(Math.log10(x.weight!)).toBeCloseTo(slope * (BALANCE.allowShelves - x.shelves), 9);
  });
  it('adds newFloor to the first loops of a floor, only in houses that begin with your Keys', async () => {
    Object.assign(BALANCE, zero, { newFloor: [[[1, 2]], [[1, 2], [3, 4]]] });
    const g = await at('town-8');
    const { loops } = specOf(g, 0, lot(g))!;
    const table = BALANCE.newFloor[loops.some((x) => x.floor) ? 1 : 0];
    const nth = new Map<number, number>();
    for (const x of loops) {
      const n = nth.get(x.floor) ?? 0;
      nth.set(x.floor, n + 1);
      expect(Math.log10(x.weight!)).toBeCloseTo(table[Math.min(x.floor, 1)]?.[n] ?? 0, 9);
    }
    expect(weightsOf(g, { kind: 'tower' }).every((x) => x === 1)).toBe(true);
  });
  it('adds mixed by the number of big traits', async () => {
    Object.assign(BALANCE, zero, { mixed: [1, 2, 3, 4, 5] });
    const g = await at('town-8');
    const o = lot(g);
    const majors = specOf(g, 0, o)!.majors.length;
    expect(majors).toBeGreaterThan(0);
    expect(Math.max(...weightsOf(g, o).map(Math.log10))).toBeCloseTo(BALANCE.mixed[majors]!, 9);
    expect(weightsOf(g, { kind: 'tower' }).every((x) => x === 10)).toBe(true); // no trait
  });
  it('comes back from a save, and a house without it stays without', async () => {
    Object.assign(BALANCE, zero, { allowSlope: 0.1 });
    const g = await at('town-8');
    const hh = g.s.households.find((h) => h.house)!;
    hh.house!.spec = { ...hh.house!.spec, loops: specOf(g, 0, lot(g))!.loops };
    const { loops } = hh.house!.spec;
    const back = () => sanitize(JSON.parse(JSON.stringify(g.s))).state.households.find((h) => h.house)!.house!.spec.loops;
    expect(back()).toEqual(loops);
    hh.house!.spec.loops = loops.map(({ weight: _, ...x }) => x);
    expect(back().some((x) => 'weight' in x)).toBe(false);
  });
});

describe('PhaseDef.hard', () => {
  const phase = PHASES.ph_6!;
  const { hard } = phase;
  afterEach(() => { if (hard === undefined) delete phase.hard; else phase.hard = hard; });

  it('multiplies the push of the phase house and of its ropes; the late Lean is for the house only', async () => {
    const g = await at('moon-1');
    g.s.moon.contract = { id: 'ph_6', cards: ['tr_library'], law: null, tool: tools[0]!, instincts: [] };
    const both = () => [specOf(g, 0, { kind: 'phase' })!, specOf(g, 0, { kind: 'commission', job: 0 })!] as const;
    phase.hard = 1;
    const before = both();
    phase.hard = 0.25;
    const after = both();
    after.forEach((x, i) => expect(x.push / before[i]!.push).toBeCloseTo(0.25, 12));
    const [house, rope] = after;
    const late = (x: typeof house) => x.sources.some((s) => s.id === 'ph_6');
    expect(phase.mods!.max!.leanAfter).toBeGreaterThan(0);
    expect(late(house)).toBe(true);
    expect(late(rope)).toBe(false);
  });
});
