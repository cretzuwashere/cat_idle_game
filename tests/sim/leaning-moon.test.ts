import { beforeAll, describe, expect, it } from 'vitest';
import { PHASES } from '../../src/content/index.ts';
import { forceRun, Game, metaViews } from '../../src/engine/index.ts';
import { ruleAt } from '../../src/text/content.ts';

// D-018: in the phase Leaning Moon the Lean starts after 30 minutes of a loop, times the Pace of the house, instead of never.
describe('Leaning Moon', () => {
  const wait = PHASES.ph_6!.mods!.max!.leanAfter!;
  let g: Game;
  beforeAll(() => {
    g = Game.create(5);
    expect(forceRun(g, { kind: 'moon', instincts: [] })).toMatchObject({ ok: true });
    const card = metaViews(g).moon().cards.find((id) => g.dispatch({ type: 'contract', id: 'ph_6', cards: [id], tool: 'tl_autos' }).ok);
    expect(card).toBeDefined();
    expect(g.dispatch({ type: 'build', hh: 0, order: { kind: 'phase' } })).toMatchObject({ ok: true });
  });

  it('delays the first Lean to half an hour of house time', () => {
    expect(wait).toBe(1800);
    expect(g.houses[0]!.spec.kind).toBe('phase');
    expect(g.houses[0]!.st.leanAfter).toBe(wait);
    expect(g.houses[0]!.st.leanMul).toBeGreaterThan(1);
  });
  it('keeps to the clock of the house: nothing one second before 30 min x Pace, the first Lean one second after', () => {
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
