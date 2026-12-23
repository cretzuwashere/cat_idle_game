import { beforeAll, describe, expect, it } from 'vitest';
import { PHASES } from '../../src/content/index.ts';
import { forceRun, Game, metaViews } from '../../src/engine/index.ts';
import { BASE_STATS } from '../../src/engine/sheet.ts';
import { ruleAt } from '../../src/text/content.ts';

// D-018 and D-032: in the phase Leaning Moon the Lean starts late and the tower falls late, times the Pace of the house.
describe('Leaning Moon', () => {
  const { leanAfter: wait = 0, leanFalls: falls = 0 } = PHASES.ph_6!.mods!.max!;
  let g: Game;
  beforeAll(() => {
    g = Game.create(5);
    expect(forceRun(g, { kind: 'moon', instincts: [] })).toMatchObject({ ok: true });
    const card = metaViews(g).moon().cards.find((id) => g.dispatch({ type: 'contract', id: 'ph_6', cards: [id], tool: 'tl_autos' }).ok);
    expect(card).toBeDefined();
    expect(g.dispatch({ type: 'build', hh: 0, order: { kind: 'phase' } })).toMatchObject({ ok: true });
  });

  it('starts the Lean later than any other house and lets the tower fall later', () => {
    const { spec, st } = g.houses[0]!;
    expect(spec.kind).toBe('phase');
    expect([st.leanAfter, st.leanFalls]).toEqual([wait, falls]);
    expect(st.leanMul).toBeGreaterThan(1);
    expect(wait).toBeGreaterThan(BASE_STATS.leanAfter);
    expect(falls).toBeGreaterThan(BASE_STATS.leanFalls);
  });
  it('still helps a weak kit within 45 real minutes', () => {
    expect((falls * g.houses[0]!.spec.pace) / 60).toBeLessThanOrEqual(45);
  });
  it('keeps to the clock of the house: nothing one second before its time x Pace, the first Lean one second after', () => {
    const { pace } = g.houses[0]!.spec;
    expect(pace).toBeGreaterThan(1.5);
    const from = g.s.t;
    expect(g.houses[0]!.s.loop).toBe(0);
    g.advanceTo(from + wait * pace - 1);
    expect(g.houses[0]!.s.loop).toBe(0); // nobody Topples by hand here
    expect(g.houses[0]!.s.lean).toBe(0);
    g.advanceTo(from + wait * pace + 1);
    expect(g.houses[0]!.s.lean).toBe(1);
  });
  it('tells the player the time he will see', () => {
    const { pace } = g.houses[0]!.spec;
    const minutes = Number(/after ([\d.]+) min/.exec(ruleAt('ph_6', pace))?.[1]);
    expect(Math.abs(minutes - (wait * pace) / 60)).toBeLessThanOrEqual(0.5); // rounded to whole minutes
  });
});
