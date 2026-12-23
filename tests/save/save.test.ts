import { beforeEach, describe, expect, it } from 'vitest';
import { Game } from '../../src/engine/index.ts';
import { decode, encode, fromText, toText } from '../../src/save/envelope.ts';
import { erase, read, write, type Store } from '../../src/save/storage.ts';
import { AUTO } from '../helpers.ts';

class MemoryStore implements Store {
  map = new Map<string, string>();
  getItem(k: string) { return this.map.get(k) ?? null; }
  setItem(k: string, v: string) { this.map.set(k, v); }
  removeItem(k: string) { this.map.delete(k); }
}
let store: MemoryStore;
beforeEach(() => { store = new MemoryStore(); });

function running(): Game {
  const g = Game.create(11);
  g.dispatch({ type: 'place', hh: 0, cat: 'cat_pudding', pos: 0, posture: 'shove' });
  g.dispatch({ type: 'policy', hh: 0, policy: AUTO });
  g.advanceTo(1234.5678);
  return g;
}

describe('save', () => {
  it('a loaded game goes on exactly like the one that was saved', () => {
    const a = running();
    const b = Game.load(decode(encode(a.s, 42)).state);
    expect(b.s).toEqual(a.s);
    a.advanceTo(6000);
    b.advanceTo(6000);
    expect(b.s).toEqual(a.s);
  });

  it('survives export and import as text', () => {
    const raw = encode(running().s, 42);
    expect(fromText(toText(raw))).toBe(raw);
  });

  it('refuses to write a broken state', () => {
    const g = running();
    g.s.households[0]!.house!.cash = Number.NaN;
    expect(() => encode(g.s, 0)).toThrow(/invalid cash is NaN/);
  });

  it('damaged main slot: the backup loads, the damaged text is kept', () => {
    write(store, 'play', encode(running().s, 1));
    write(store, 'play', encode(running().s, 2));
    store.setItem('cat_idle_game:save', 'garbage');
    expect(read(store, 'play')!.at).toBe(1);
    expect(store.getItem('cat_idle_game:save.corrupt')).toBe('garbage');
  });

  it('a save from a newer version is never touched', () => {
    const raw = encode(running().s, 1).replace('"v":1', '"v":999');
    store.setItem('cat_idle_game:save', raw);
    expect(() => read(store, 'play')).toThrow(/newer/);
    expect(store.getItem('cat_idle_game:save')).toBe(raw);
  });

  it('play and admin never mix, and foreign keys stay', () => {
    store.setItem('other_game', 'x');
    write(store, 'admin', encode(running().s, 1));
    expect(read(store, 'play')).toBeNull();
    erase(store, 'admin');
    expect([...store.map.keys()]).toEqual(['other_game']);
  });
});
