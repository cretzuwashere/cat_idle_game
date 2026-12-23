// A save from before an update: what the player has already passed is his after loading, once, in order, and nothing is taken away.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { listCheckpoints, openCheckpoint } from '../../src/admin/checkpoints.ts';
import * as content from '../../src/content/index.ts';
import { finishHouseNow, Game, type GameState, metaViews } from '../../src/engine/index.ts';
import { sanitize } from '../../src/save/sanitize.ts';
import { play, shortHouses, WHOLE_GAME } from './player.ts';

const copy = (s: GameState): GameState => JSON.parse(JSON.stringify(s)) as GameState;
const { BASICS, BYLAWS, CALLS, CATS, CUSTOMS, DARES, HABITS, MINORS, SCENES, SYSTEMS, TRAITS } = content;
const FROM = Object.assign({}, ...[SYSTEMS, BASICS, HABITS, TRAITS, MINORS, CATS, DARES, CALLS, BYLAWS, CUSTOMS, SCENES]) as Record<string, { from: string }>;
/** Written down again by hand. For states after house 1. */
function due(s: GameState, id: string): boolean {
  const [counter, amount] = FROM[id]!.from.split(':') as [keyof GameState['counters'], string];
  if (counter === 'X' || counter === 'T') return true;
  if (counter === 'ST') return Object.values(CUSTOMS).some((c) => c.habit === id && c.stamp in s.stamps);
  return counter in s.counters && s.counters[counter]! >= Number(amount);
}

describe('a save of this version', () => {
  it('is not changed by a single bit, at any moment of a whole game', () => {
    shortHouses();
    const p = play(12, { extras: true });
    let n = 0;
    p.until((g) => {
      if (n++ % 20 === 0) {
        const before = JSON.stringify(g.s);
        const again = Game.load(JSON.parse(before) as GameState);
        expect(again.caughtUp).toEqual([]);
        expect(JSON.stringify(again.s) === before, `${g.s.run.kind} ${g.s.run.index}, t ${g.s.t}`).toBe(true);
      }
      return g.s.run.kind === 'endless' && g.s.run.complete;
    });
    expect(n).toBeGreaterThan(500);
  }, WHOLE_GAME);
});

it('house 1 done before its last minutes: nothing is left behind, so loading has nothing to add', () => {
  const g = Game.create(3);
  finishHouseNow(g);
  expect(g.s.t).toBeLessThan(120);
  for (const id in BASICS) if (/^[XT]:/.test(BASICS[id as keyof typeof BASICS]!.from)) expect(id in g.s.seen, id).toBe(true);
  const before = JSON.stringify(g.s);
  expect(JSON.stringify(Game.load(JSON.parse(before) as GameState).s)).toBe(before);
});

describe('the milestones, with holes', () => {
  it('get back what is missing, in the order of the game, and nothing else changes', async () => {
    const list = (await listCheckpoints()).filter((c) => c.group !== 'House 1');
    expect(list.length).toBeGreaterThan(15);
    for (const [no, c] of list.entries()) {
      const whole = Game.load(sanitize(await openCheckpoint(c)).state).s; // in step with this version
      const s = copy(whole);
      const missing = Object.keys(FROM).filter((id, i) => id in s.seen && due(s, id) && (i + no) % 4 === 0);
      expect(missing.length).toBeGreaterThan(5);
      for (const id of missing) delete s.seen[id];
      const g = Game.load(copy(s));
      expect([...g.caughtUp].sort(), c.id).toEqual([...missing].sort());
      const road = g.caughtUp.map((id) => FROM[id]!.from).filter((x) => x.startsWith('H:')).map((x) => Number(x.slice(2)));
      expect(road).toEqual([...road].sort((a, b) => a - b));
      for (const id of missing) expect(g.s.seen[id]).toBe(s.t); // new, not old news
      expect({ ...g.s, seen: 0, counters: 0 }).toEqual({ ...whole, seen: 0, counters: 0 });
      expect(Object.keys(g.s.seen).sort()).toEqual(Object.keys(whole.seen).sort());
      expect(metaViews(g).pending()).toEqual(metaViews(Game.load(copy(whole))).pending()); // no choice was made or lost
      const once = JSON.stringify(g.s);
      const twice = Game.load(JSON.parse(once) as GameState);
      expect(twice.caughtUp).toEqual([]);
      expect(JSON.stringify(twice.s)).toBe(once);
    }
  });
});

describe('an older version of the content', () => {
  afterEach(() => { vi.resetModules(); });

  /** Plays the game with other tables, in modules of its own, up to the third district. */
  async function oldSave(change: (c: typeof content) => void): Promise<GameState> {
    vi.resetModules();
    change(await import('../../src/content/index.ts'));
    const old = await import('./player.ts');
    old.shortHouses();
    const p = old.play(12, { extras: true });
    p.until((g) => g.s.run.kind === 'district' && g.s.run.index === 3 && g.s.dares.includes('da_butter'));
    return copy(p.g.s);
  }

  it('content that is new or has moved to the front arrives; content that has moved away stays', async () => {
    const catId = (Object.keys(CATS) as (keyof typeof CATS)[]).filter((id) => /^[HLV]:/.test(CATS[id]!.from)).sort((a, b) => Number(CATS[a]!.from.slice(2)) - Number(CATS[b]!.from.slice(2)))[0]!;
    const at = (id: keyof typeof MINORS) => (MINORS[id]!.from.startsWith('H:') ? Number(MINORS[id]!.from.slice(2)) : 0);
    const late = (Object.keys(MINORS) as (keyof typeof MINORS)[]).reduce((a, b) => (at(b) > at(a) ? b : a)); // the last one of all
    const s = await oldSave((c) => {
      delete (c.CATS as Record<string, unknown>)[catId]; // not invented yet
      c.HABITS.hb_sw2!.from = 'H:200'; // was much later
      c.SYSTEMS.sy_corner.from = 'E:1';
      c.MINORS[late]!.from = 'H:9'; // was much earlier
      c.DARES.da_swap!.from = 'H:3';
      delete c.DARES.da_butter!.reward;
    });
    expect(s.cats[catId]).toBeUndefined();
    expect(s.autos).not.toContain('au_stock');
    expect(late in s.seen && 'da_swap' in s.seen).toBe(true);
    expect([due(s, late), due(s, 'da_swap')]).toEqual([false, false]); // ahead of their place in this version

    const g = Game.load(copy(s));
    expect([...g.caughtUp].sort()).toEqual([catId, 'au_stock', 'hb_sw2', 'sy_corner'].sort());
    expect(g.s.cats[catId]).toMatchObject({ level: 0 });
    expect(g.s.sill).toContain(catId); // without work: to the window, like any other
    expect(g.s.autos).toContain('au_stock');
    expect(g.s.seen).toMatchObject(s.seen);
    expect(metaViews(g).dares().map((d) => d.id)).toContain('da_swap');
    for (const id in FROM) if (due(g.s, id)) expect(id in g.s.seen, id).toBe(true);
    const from = g.s.t;
    g.advance(3600);
    expect(g.s.t).toBeCloseTo(from + 3600, 3);
  }, WHOLE_GAME);

  it('house 1 still stands: what its clock has passed comes, the rest waits for its minute', async () => {
    vi.resetModules();
    const c = await import('../../src/content/index.ts');
    c.BASICS.ba_product!.from = 'X:30';
    c.BASICS.ba_topplecard!.from = 'X:30';
    const old = await import('../../src/engine/index.ts');
    const o = old.Game.create(3);
    o.advance(200);
    const g = Game.load(copy(o.s as GameState));
    expect(g.caughtUp).toEqual(['ba_product']); // X:2; ba_panel and ba_topplecard are due after 4 and 5 minutes
    g.advance(101);
    expect('ba_topplecard' in g.s.seen).toBe(true);
  });
});
