// How heavy a house is: RunDef.side (D-019), BALANCE.toolWeight, and what goes up the stairs.
import { afterEach, describe, expect, it } from 'vitest';
import { listCheckpoints, openCheckpoint } from '../../src/admin/checkpoints.ts';
import { BALANCE, PHASES, RUNS, STAIRS, TOOLS } from '../../src/content/index.ts';
import { Game, specOf, type HouseOrder, type HouseholdId, type LoopSpec, type ToolId } from '../../src/engine/index.ts';
import { Estimate } from '../../src/engine/meta/estimates.ts';
import { rowNow } from '../../src/engine/meta/base.ts';
import { allowNow } from '../../src/engine/meta/spec.ts';
import { sanitize } from '../../src/save/sanitize.ts';

const all = await listCheckpoints();
const at = async (id: string): Promise<Game> => Game.load(sanitize(await openCheckpoint(all.find((c) => c.id === id)!)).state);
const tools = Object.keys(TOOLS) as ToolId[];

/** Decades of push that a loop has in all: the bonuses shown so far and what the house grew heavier. */
const decades = (l: LoopSpec): number => Math.log10(l.boost * l.weight!);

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
    return loops.slice(0, half).map((l, i) => decades(loops[half + i]!) - decades(l));
  };
  // a Habit more on every loop counts too: compare two houses that differ in nothing but the rule
  const [plain, glass] = [boosts(['tr_heatwave']), boosts(['tr_glass'])];
  glass.forEach((x, i) => expect(x - plain[i]!).toBeCloseTo(STAIRS.noPack! - STAIRS.none!, 9));
});

describe('what a Topple shows (D-033)', () => {
  it('is what it does to the push; only where that is less than minBonus the house grows heavier', async () => {
    let heavier = 0;
    for (const id of ['litter-3', 'town-8', 'tour-3', 'eclipse-2', 'moon-1']) {
      const g = await at(id);
      const orders: HouseOrder[] = [...g.s.run.slots.flatMap((x) => x.offers.map((offer) => ({ kind: 'lot', offer }) as const)), { kind: 'tower' }, { kind: 'commission', job: 0 }];
      for (const o of orders) specOf(g, 0, o)?.loops.forEach((l, i, all) => {
        const before = all[i - 1];
        if (!before || before.floor !== l.floor) return expect(l.weight).toBe(1); // nothing is promised for the stairs
        const [shown, real] = [l.boost / before.boost, decades(l) - decades(before)];
        expect(shown).toBeGreaterThan(BALANCE.minBonus - 1e-9);
        expect(Math.log10(shown) + Math.log10(l.weight! / before.weight!)).toBeCloseTo(real, 9);
        if (l.weight === before.weight) return;
        heavier++;
        expect(l.weight!).toBeLessThan(before.weight!);
        expect(shown).toBeCloseTo(BALANCE.minBonus, 9);
      });
    }
    expect(heavier).toBeGreaterThan(0);
  });
});

describe('what a loop weighs', () => {
  const zero = { allowSlope: 0, newFloor: [[[0, 0]], [[0, 0], [0, 0]]], mixed: [0, 0, 0, 0, 0] };
  const lot = (g: Game): HouseOrder => ({ kind: 'lot', offer: g.s.run.slots.at(-1)!.offers[0]! });
  /** decades that these numbers add to every loop, compared with neutral ones */
  const added = (g: Game, o: HouseOrder, numbers: Partial<typeof BALANCE>): { loops: LoopSpec[]; add: number[] } => {
    Object.assign(BALANCE, zero);
    const plain = specOf(g, 0, o)!.loops;
    Object.assign(BALANCE, numbers);
    const { loops } = specOf(g, 0, o)!;
    return { loops, add: loops.map((x, i) => decades(x) - decades(plain[i]!)) };
  };

  it('is more with every shelf when allowSlope is above 0, by the root of the decades allowed', async () => {
    const g = await at('town-8');
    const { loops, add } = added(g, lot(g), { allowSlope: 0.1 });
    expect(new Set(loops.map((x) => x.shelves)).size).toBeGreaterThan(1);
    const slope = 0.1 * Math.sqrt(Math.log10(allowNow(g)));
    expect(slope).toBeGreaterThan(0);
    loops.forEach((x, i) => expect(add[i]!).toBeCloseTo(slope * (BALANCE.allowShelves - x.shelves), 9));
  });
  it('is less by newFloor in the first loops of a floor, only in houses that begin with your Keys', async () => {
    const g = await at('town-8');
    const numbers = { newFloor: [[[1, 2]], [[1, 2], [3, 4]]] as unknown as typeof BALANCE.newFloor };
    const { loops, add } = added(g, lot(g), numbers);
    const table = numbers.newFloor[loops.some((x) => x.floor) ? 1 : 0];
    const nth = new Map<number, number>();
    loops.forEach((x, i) => {
      const n = nth.get(x.floor) ?? 0;
      nth.set(x.floor, n + 1);
      expect(add[i]!).toBeCloseTo(table[Math.min(x.floor, 1)]?.[n] ?? 0, 9);
    });
    for (const x of added(g, { kind: 'tower' }, numbers).add) expect(x).toBeCloseTo(0, 9);
  });
  it('changes by mixed with the number of big traits', async () => {
    const g = await at('town-8');
    const o = lot(g);
    const majors = specOf(g, 0, o)!.majors.length;
    expect(majors).toBeGreaterThan(0);
    for (const x of added(g, o, { mixed: [1, 2, 3, 4, 5] }).add) expect(x).toBeCloseTo(majors + 1, 9);
    for (const x of added(g, { kind: 'tower' }, { mixed: [1, 2, 3, 4, 5] }).add) expect(x).toBeCloseTo(1, 9); // no trait
  });
  it('comes back from a save, and a house without it stays without', async () => {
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
