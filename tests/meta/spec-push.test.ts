// How heavy a house is: RunDef.side (D-019), BALANCE.toolWeight, and what goes up the stairs.
import { afterEach, describe, expect, it } from 'vitest';
import { listCheckpoints, openCheckpoint } from '../../src/admin/checkpoints.ts';
import { BALANCE, RUNS, STAIRS, TOOLS } from '../../src/content/index.ts';
import { Game, specOf, type HouseOrder, type HouseholdId, type ToolId } from '../../src/engine/index.ts';
import { Estimate } from '../../src/engine/meta/estimates.ts';
import { rowNow } from '../../src/engine/meta/base.ts';
import { allowNow } from '../../src/engine/meta/spec.ts';
import { sanitize } from '../../src/save/sanitize.ts';

const all = await listCheckpoints();
const at = async (id: string): Promise<Game> => Game.load(sanitize(await openCheckpoint(all.find((c) => c.id === id)!)).state);
const tools = Object.keys(TOOLS) as ToolId[];

const weights = { ...BALANCE.toolWeight };
const sides = Object.values(RUNS).flat().map((row) => [row!, row!.side] as const);
afterEach(() => {
  BALANCE.toolWeight = { ...weights };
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
    expect(heavy.push).toBe(light.push * 1e-3);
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
