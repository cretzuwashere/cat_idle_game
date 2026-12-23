// What the screens use: export, import, reset, copies, restore, notices, events, engine errors.
import { describe, expect, it, vi } from 'vitest';
import type { GameEvent } from '../../src/engine/index.ts';
import { decode, encode, fromText, toText } from '../../src/save/envelope.ts';
import { keyOf } from '../../src/save/storage.ts';
import { automate, MAIN, running, world } from './harness.ts';

const textOf = (t = 777, seed = 5) => toText(encode(running(t, seed).s, 1));

describe('import', () => {
  it('shows what is in it first, and changes nothing before the yes', () => {
    const w = world();
    const s = w.open();
    s.save();
    const before = new Map(w.disk.map);
    const { epoch } = s;
    const o = s.openImport(`\n  ${textOf().replace(/(.{76})/g, '$1\r\n')}  `); // as a mail program returns it
    expect(o).toMatchObject({ ok: true, repairs: 0, summary: { t: 777, houses: 0, runKind: 'first', at: 1 } });
    expect(w.disk.map).toEqual(before);
    expect(s.epoch).toBe(epoch);
    if (!o.ok) return;
    expect(o.confirm()).toEqual({ ok: true });
    expect(s.game.s.t).toBe(777);
    expect(s.epoch).toBe(epoch + 1);
    expect(decode(w.disk.map.get(MAIN)!).state.t).toBe(777);
    expect(o.confirm()).toEqual({ ok: false, why: 'stale' });
  });

  it('earns no absence for the time since the export', async () => {
    const w = world();
    const s = w.open();
    const o = s.openImport(textOf());
    if (o.ok) o.confirm();
    await s.tick();
    expect([s.game.s.t, s.report]).toEqual([777, null]);
  });

  it('can be undone, and the undo too', () => {
    const s = world().open();
    s.game.advance(123);
    const o = s.openImport(textOf());
    if (o.ok) o.confirm();
    expect(s.copies()).toMatchObject([{ id: 'before', summary: { t: 123 } }]);
    expect(s.restore('before')).toEqual({ ok: true });
    expect(s.game.s.t).toBe(123);
    expect(s.copies()).toMatchObject([{ summary: { t: 777 } }]); // swapped, not one more
    s.restore(s.copies()[0]!.id);
    expect(s.game.s.t).toBe(777);
    expect(s.copies()).toMatchObject([{ summary: { t: 123 } }]);
  });

  it('says why a text is no good', () => {
    const s = world().open();
    const good = textOf();
    expect(s.openImport('hello')).toEqual({ ok: false, why: 'damaged' });
    expect(s.openImport('')).toEqual({ ok: false, why: 'damaged' });
    expect(s.openImport(good.slice(0, 2000))).toEqual({ ok: false, why: 'damaged' });
    expect(s.openImport(toText(fromText(good).replace('"v":1', '"v":7')))).toEqual({ ok: false, why: 'newer' });
    expect(s.openImport('x'.repeat(8_000_001))).toEqual({ ok: false, why: 'tooLong' });
    expect(s.openImport(fromText(good)).ok).toBe(true); // the bare envelope works as well
  });

  it('is refused when the old game cannot be kept, unless the player gives it up', () => {
    const w = world();
    const s = w.open();
    s.save();
    w.disk.quota = fromText(textOf()).length + 100; // less than two games
    const o = s.openImport(textOf());
    if (!o.ok) throw new Error();
    expect(o.confirm()).toEqual({ ok: false, why: 'full' });
    expect(s.game.s.t).toBe(0);
    expect(decode(w.disk.map.get(MAIN)!).state.t).toBe(0);
    expect(o.confirm({ withoutCopy: true })).toEqual({ ok: true });
    expect(s.game.s.t).toBe(777);
  });

  it('works for playing even where nothing can be stored', () => {
    const w = world();
    w.disk.blocked = true;
    const s = w.open();
    const o = s.openImport(textOf());
    if (!o.ok) throw new Error();
    expect(o.confirm()).toEqual({ ok: false, why: 'blocked' });
    expect(o.confirm({ withoutCopy: true })).toEqual({ ok: true });
    expect([s.game.s.t, s.state, s.problem]).toEqual([777, 'running', 'blocked']);
    expect(decode(fromText(s.exportFile().text)).state.t).toBe(777);
  });
});

describe('export', () => {
  it('is the present, not the last save, and has a file name without anything private', () => {
    const s = world().open();
    s.save();
    s.game.advance(5);
    const f = s.exportFile();
    expect(decode(fromText(f.text)).state.t).toBe(5);
    expect(f.name).toBe('push-the-moon-2027-01-15.txt');
  });
  it('with broken numbers in the running game: the last good save', () => {
    const s = world().open();
    s.save();
    s.game.s.tally.x = Number.NaN;
    expect(decode(fromText(s.exportFile().text)).state.t).toBe(0);
  });
});

describe('reset', () => {
  it('a new game, saved at once; the old one can come back', async () => {
    const w = world();
    const s = w.open();
    s.game.advance(500);
    const { seed } = s.game.s;
    const ask = s.askReset();
    expect(ask.summary.t).toBe(500);
    expect(s.game.s.t).toBe(500);
    expect(ask.confirm()).toEqual({ ok: true });
    s.save();
    expect(w.open().game.s.t).toBe(0);
    expect(s.restore('before')).toEqual({ ok: true });
    expect([s.game.s.t, s.game.s.seed]).toEqual([500, seed]);
  });

  it('also out of a save from a newer build, which is kept', () => {
    const w = world();
    const raw = encode(running().s, 1).replace('"v":1', '"v":9');
    w.disk.map.set(MAIN, raw);
    const s = w.open();
    expect(s.askReset().confirm()).toEqual({ ok: true });
    expect(s.state).toBe('running');
    expect(w.disk.map.get(keyOf('play', 'before'))).toBe(raw);
  });
});

describe('errors of the engine', () => {
  it('while playing: the session stops, the last good save stays, and it can be opened again', async () => {
    const w = world();
    const s = w.open();
    s.save();
    const raw = w.disk.map.get(MAIN);
    vi.spyOn(s.game, 'advance').mockImplementation(() => { throw new Error('timer stands still'); });
    w.clock.ms += 1000;
    await s.tick();
    expect([s.state, s.problem]).toEqual(['stopped', 'crashed']);
    expect(s.detail).toContain('timer stands still');
    expect(s.save()).toBe(false);
    expect(w.disk.map.get(MAIN)).toBe(raw);
    s.reopen();
    await s.tick();
    expect([s.state, s.problem, s.game.s.t]).toEqual(['running', null, 1]);
  });

  it('in an action: refused instead of thrown', () => {
    const s = world().open();
    vi.spyOn(s.game, 'dispatch').mockImplementation(() => { throw new Error('x'); });
    expect(s.act({ type: 'push', hh: 0 }).ok).toBe(false);
    expect(s.state).toBe('stopped');
  });

  it('NaN in the state: never written, and the game does not go on with it', () => {
    const w = world();
    const s = w.open();
    s.save();
    const raw = w.disk.map.get(MAIN);
    s.game.s.tally.x = Number.NaN;
    expect(s.save()).toBe(false);
    expect([s.state, s.problem]).toEqual(['stopped', 'invalid']);
    expect(w.disk.map.get(MAIN)).toBe(raw);
    s.reopen();
    expect(s.game.s.tally.x).toBeUndefined();
  });
});

describe('events and autosave', () => {
  it('listeners survive a replaced game; a broken one does not stop the others', () => {
    const s = world().open();
    const heard: GameEvent[] = [];
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
    s.listen(() => { throw new Error('toast'); });
    const stop = s.listen((e) => { heard.push(e); });
    s.askReset().confirm();
    automate(s);
    expect(heard.some((e) => e.type === 'place')).toBe(true);
    expect(quiet).toHaveBeenCalled();
    stop();
    const n = heard.length;
    s.act({ type: 'unplace', hh: 0, cat: 'cat_pudding' });
    expect(heard).toHaveLength(n);
    quiet.mockRestore();
  });

  it('every ten seconds, also when the clock is behind', async () => {
    const w = world();
    const s = w.open();
    await s.tick();
    const times = () => decode(w.disk.map.get(MAIN)!).state.t;
    for (let i = 0; i < 300; i++) { w.clock.ms += 100; await s.tick(); }
    expect(s.game.s.t - times()).toBeLessThanOrEqual(10);
    w.clock.ms -= 7_200_000;
    await s.tick();
    expect(times()).toBe(s.game.s.t);
  });
});
