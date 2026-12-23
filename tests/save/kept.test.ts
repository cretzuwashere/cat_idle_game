// Replaced games: up to three are kept, the best one always, and the player hears beforehand which one goes.
import { describe, expect, it } from 'vitest';
import type { Session } from '../../src/app/session.ts';
import { decode, encode, toText } from '../../src/save/envelope.ts';
import { keyOf, stored } from '../../src/save/storage.ts';
import { Disk, HOUR, MAIN, running, world, type World } from './harness.ts';

const texts = new Map<number, string>();
/** An export of a game that has played `t` seconds. */
const textOf = (t: number) => { if (!texts.has(t)) texts.set(t, toText(encode(running(t, t).s, 1))); return texts.get(t)!; };
function bring(s: Session, w: World, t: number) {
  w.clock.ms += HOUR / 60;
  const o = s.openImport(textOf(t));
  if (!o.ok) throw new Error(o.why);
  return o;
}
const old = (s: Session) => s.copies().filter((c) => c.old).map((c) => c.summary!.t);

/** Present game 40; kept, newest first: 30, 900, 20. */
let made: { map: Map<string, string>; ms: number } | null = null;
function full(): World & { s: Session } {
  const w = world();
  if (made) {
    w.disk.map = new Map(made.map);
    w.clock.ms = made.ms;
    return { ...w, s: w.open() };
  }
  const s = w.open();
  for (const t of [20, 900, 30, 40]) expect(bring(s, w, t).confirm()).toEqual({ ok: true });
  const empty = s.copies().find((c) => c.summary?.t === 0);
  if (empty) s.forget(empty.id);
  s.save();
  made = { map: new Map(w.disk.map), ms: w.clock.ms };
  return { ...w, s };
}

describe('replaced games', () => {
  it('two imports or two resets in a row: the first game is still there', () => {
    for (const how of ['import', 'reset'] as const) {
      const w = world();
      const s = w.open();
      s.game.advance(5000);
      for (const t of [50, 60]) {
        w.clock.ms += 1000;
        const o = how === 'import' ? s.openImport(textOf(t)) : s.askReset();
        expect('confirm' in o && o.confirm()).toEqual({ ok: true });
      }
      expect(old(s)).toContain(5000);
      expect(s.restore(s.copies().find((c) => c.summary?.t === 5000)!.id)).toEqual({ ok: true });
      expect(w.open().game.s.t).toBe(5000);
    }
  });

  it('come with date and size, newest first', () => {
    const { s, clock } = full();
    expect(old(s)).toEqual([30, 900, 20]);
    const first = s.copies().find((c) => c.old)!;
    expect(first.summary).toMatchObject({ t: 30, houses: 0, address: 1 });
    expect(first.summary!.at).toBeLessThanOrEqual(clock.ms);
  });

  it('a fourth one: the oldest goes and the offer says so; the one with the most progress never goes', () => {
    const w = full();
    const { s } = w;
    for (const [next, goes, left] of [[50, 20, [40, 30, 900]], [60, 30, [50, 40, 900]], [70, 40, [60, 50, 900]]] as const) {
      const before = new Map(w.disk.map);
      const o = bring(s, w, next);
      expect(o.drops.map((d) => d.t)).toEqual([goes]);
      expect(w.disk.map).toEqual(before);
      expect(o.confirm()).toEqual({ ok: true });
      expect(old(s)).toEqual(left);
    }
    expect(s.askReset().drops.map((d) => d.t)).toEqual([50]);
  });

  it('opening one swaps: nothing has to go, however often', () => {
    const { s, clock } = full();
    for (const t of [900, 40, 900, 20, 30, 900]) {
      clock.ms += 1000;
      const c = s.copies().find((x) => x.summary?.t === t)!;
      expect(c.drops).toEqual([]);
      expect(s.restore(c.id)).toEqual({ ok: true });
      expect([s.game.s.t, ...old(s)].sort((a, b) => a - b)).toEqual([20, 30, 40, 900]);
    }
  });

  it('opening the save before, with three kept: the list says what goes', () => {
    const w = full();
    w.s.game.advance(1);
    w.s.save();
    const bak = w.s.copies().find((c) => c.id === 'bak')!;
    expect(bak.drops.map((d) => d.t)).toEqual([20]);
    expect(w.s.restore('bak')).toEqual({ ok: true });
    expect(old(w.s)).toEqual([41, 30, 900]);
  });

  it('an unreadable one is not taken for worthless', () => {
    const w = full();
    const id = w.s.copies().find((c) => c.summary?.t === 20)!.id;
    const newer = w.disk.map.get(keyOf('play', id))!.replace('"v":1', '"v":9');
    w.disk.map.set(keyOf('play', id), newer);
    const o = bring(w.s, w, 50);
    expect(o.drops.map((d) => d.t)).toEqual([30]);
    o.confirm();
    expect([...w.disk.map.values()]).toContain(newer);
  });

  it('the list has changed since the question: ask again', () => {
    const w = full();
    const o = bring(w.s, w, 50);
    w.s.forget(w.s.copies().find((c) => c.summary?.t === 20)!.id);
    expect(o.confirm()).toEqual({ ok: false, why: 'stale' });
    expect(old(w.s)).toEqual([30, 900]);
  });

  it('forget() deletes one copy, never the present save', () => {
    const { s, disk } = full();
    expect(s.forget('save').ok).toBe(false);
    expect(disk.map.has(MAIN)).toBe(true);
    expect(s.forget(s.copies().find((c) => c.summary?.t === 900)!.id)).toEqual({ ok: true });
    expect(old(s)).toEqual([30, 20]);
  });
});

describe('no room for one more', () => {
  it('refused before anything changes; giving up the present game leaves the kept ones alone', () => {
    const w = full();
    w.disk.map.set(keyOf('play', 'corrupt'), 'evidence');
    w.disk.map.set(keyOf('play', 'bak'), w.disk.map.get(keyOf('play', 'corrupt'))!); // too small to make room, and must come back
    w.disk.map.delete(keyOf('play', 'day'));
    w.disk.quota = [...w.disk.map.values()].reduce((n, x) => n + x.length, 0) + 200;
    const before = new Map(w.disk.map);
    const o = bring(w.s, w, 40); // as large as the present one
    expect(o.confirm()).toEqual({ ok: false, why: 'full' });
    expect(new Map([...w.disk.map].sort())).toEqual(new Map([...before].sort()));
    expect(w.s.game.s.t).toBe(40);
    expect(o.confirm({ withoutCopy: true })).toEqual({ ok: true });
    expect(old(w.s)).toEqual([30, 900, 20]);
    expect(w.disk.map.get(keyOf('play', 'corrupt'))).toBe('evidence');
  });

  it('the room of bak and day is used before the player is troubled', () => {
    const w = world();
    const s = w.open();
    s.game.advance(20);
    s.save();
    s.game.advance(1);
    s.save();
    expect(w.disk.map.size).toBe(3);
    w.disk.quota = [...w.disk.map.values()].reduce((n, x) => n + x.length, 0) + 500;
    expect(s.askReset().confirm()).toEqual({ ok: true });
    expect(old(s)).toEqual([21]);
  });
});

it('the machine dies at any step, with three kept games: all of them, the old and the new one or all but the announced one', () => {
  const acts: [string, (s: Session, w: World) => void, number[]][] = [
    ['import', (s, w) => { bring(s, w, 50).confirm(); }, [40, 30, 900]],
    ['open an old one', (s) => { s.restore(s.copies().find((c) => c.summary?.t === 900)!.id); }, [40, 30, 900, 20]],
    ['give up the present one', (s, w) => { bring(s, w, 50).confirm({ withoutCopy: true }); }, [30, 900, 20]],
  ];
  for (const [name, act, safe] of acts) {
    for (const torn of [false, true]) {
      for (let life = 0; life < 10; life++) {
        const w = full();
        w.disk.life = life;
        w.disk.torn = torn;
        try { act(w.s, w); } catch { /* dead */ }
        const next = world(w.disk.after());
        next.clock.ms = w.clock.ms;
        const s = next.open();
        const all = [s.game.s.t, ...s.copies().map((c) => c.summary?.t)];
        for (const t of safe) expect(all, `${name}, step ${life}`).toContain(t);
        s.save(); // autosaves after the restart must not eat anything either
        s.save();
        const later = [s.game.s.t, ...s.copies().filter((c) => c.old).map((c) => c.summary?.t)];
        for (const t of safe) expect(later, `${name}, step ${life}, later`).toContain(t);
      }
    }
  }
});

it('a random life of imports, resets and swaps: the best game is never gone, at most three are kept', () => {
  let seed = 3;
  const random = (n: number) => { seed = (seed * 48271) % 2147483647; return seed % n; };
  const w = world();
  const s = w.open();
  let best = 0;
  for (let i = 0; i < 100; i++) {
    w.clock.ms += random(3) ? 60_000 : -HOUR; // the clock may be wrong as well
    const kept = s.copies().filter((c) => c.old);
    const doing = random(3);
    if (doing === 0) bring(s, w, 10 + random(30)).confirm();
    else if (doing === 1) s.askReset().confirm();
    else if (kept.length) s.restore(kept[random(kept.length)]!.id);
    s.game.advance(random(40));
    s.save();
    best = Math.max(best, s.game.s.t);
    expect(old(s).length).toBeLessThanOrEqual(3);
    expect(Math.max(s.game.s.t, ...old(s))).toBe(best);
  }
});

it('a test game keeps one, under the name the panel knows, and never touches the real slot', () => {
  const w = world(new Disk());
  const real = w.open();
  real.save();
  const before = stored(w.disk, 'play');
  const s = w.open({ slot: 'admin' });
  for (const t of [20, 30, 40]) bring(s, w, t).confirm();
  expect(s.copies().filter((c) => c.old)).toMatchObject([{ id: 'before', summary: { t: 30 } }]);
  expect(s.restore('before')).toEqual({ ok: true });
  expect(s.game.s.t).toBe(30);
  s.restore('before');
  expect(s.game.s.t).toBe(40);
  expect(stored(w.disk, 'play')).toEqual(before);
  expect(decode(before[0]!.raw).state.t).toBe(0);
});
