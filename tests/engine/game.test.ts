import { describe, expect, it } from 'vitest';
import { estimateHouse, Game, House, withoutKit, type Result } from '../../src/engine/index.ts';
import { AUTO, kit, PLAN, spec } from '../helpers.ts';

const OK: Result = { ok: true };

describe('game', () => {
  it('a Treat doubles the clock of one household for 12 minutes, wherever the wait is cut', () => {
    const play = (cuts: number[]) => {
      const g = Game.create(3);
      g.s.treats = 1;
      expect(g.dispatch({ type: 'policy', hh: 0, policy: AUTO })).toEqual(OK);
      expect(g.dispatch({ type: 'treat', hh: 0 })).toEqual(OK);
      expect(g.dispatch({ type: 'treat', hh: 0 })).toEqual({ ok: false, why: 'cost' });
      for (const t of cuts) g.advanceTo(t);
      return g;
    };
    const g = play([2000]);
    expect(g.houseNow(0)).toBeCloseTo(2000 + 720, 6);
    expect(play([1, 719.9, 720, 720.1, 2000]).s.households).toEqual(g.s.households);
  });

  it('knows whether the player lifted a paw after the start', () => {
    const touched = (g: Game) => g.houses[0]!.s.touched;
    const g = Game.create(3);
    g.dispatch({ type: 'policy', hh: 0, policy: AUTO }); // set up at the very start: fine
    g.advanceTo(500);
    g.dispatch({ type: 'presence', away: true });
    g.dispatch({ type: 'presence', away: false });
    g.dispatch({ type: 'topple', hh: 0 }); // refused
    expect(touched(g)).toBe(false);
    g.dispatch({ type: 'push', hh: 0 });
    expect(touched(g)).toBe(true);
  });

  it('an unknown or missing action is refused, not thrown', () => {
    const g = Game.create(3);
    expect(g.dispatch({ type: 'noSuchThing' } as never)).toEqual({ ok: false, why: 'notImplemented' });
    expect(g.dispatch({ type: 'buyDust' })).toEqual({ ok: false, why: 'locked' }); // nobody has seen the sky yet
    expect(g.dispatch({ type: 'push', hh: 2 })).toEqual({ ok: false, why: 'noHouse' });
  });

  it('without your kit the same house takes longer', () => {
    const mine = spec({ extra: 2, sources: [kit('key_a1'), kit('in_keepsake'), { ...kit('tr_restless'), kit: false }] });
    const you = estimateHouse(House.start(mine), PLAN);
    const without = estimateHouse(House.start(withoutKit(mine)), PLAN);
    expect(you.finished && without.finished).toBe(true);
    expect(withoutKit(mine).sources.map((x) => x.id)).toEqual(['tr_restless']);
    expect(without.sec).toBeGreaterThan(you.sec * 1.05);
  });
});
