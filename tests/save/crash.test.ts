// "Progress is never lost": the machine dies at every single step, storage is damaged, full, blocked, or from the future.
import { describe, expect, it, vi } from 'vitest';
import { EngineError, Game } from '../../src/engine/index.ts';
import { decode, encode, open as openEnvelope, toText } from '../../src/save/envelope.ts';
import { erase, keyOf, put, read, stored, write, type CopyId } from '../../src/save/storage.ts';
import { automate, Disk, HOUR, MAIN, running, world } from './harness.ts';

const at = (disk: Disk) => { const r = read(disk.after(), 'play'); return r && r.at; };
/** `at` says which save it was. */
const saveNo = (n: number) => { const g = running(100 + n); return encode(g.s, n); };
const saves = [1, 2, 3, 4].map(saveNo);

describe('the machine dies while saving', () => {
  for (const torn of [false, true]) {
    it(`at every step, ${torn ? 'half of a text is written' : 'texts are whole'}: the last or the new save opens`, () => {
      for (let life = 0; life < 6; life++) {
        const disk = new Disk();
        write(disk, 'play', saves[0]!);
        write(disk, 'play', saves[1]!);
        disk.life = life;
        disk.torn = torn;
        let ok = true;
        try { write(disk, 'play', saves[2]!); } catch { ok = false; }
        expect([ok ? 3 : 2, 3]).toContain(at(disk));
      }
    });
  }

  it('at every step of opening a damaged slot', () => {
    for (let life = 0; life < 8; life++) {
      const disk = new Disk();
      write(disk, 'play', saves[0]!);
      write(disk, 'play', saves[1]!);
      disk.map.set(MAIN, saves[1]!.slice(0, 500));
      disk.life = life;
      try { read(disk, 'play'); } catch { /* dead */ }
      expect(at(disk)).toBe(1);
    }
  });

  it('at every step of import, reset and restore: one of the two games opens, and the old one still exists', () => {
    const other = toText(encode(running(777, 5).s, 1));
    const steps = {
      import: (s: ReturnType<ReturnType<typeof world>['open']>) => { const o = s.openImport(other); if (o.ok) o.confirm(); },
      reset: (s: ReturnType<ReturnType<typeof world>['open']>) => { s.askReset().confirm(); },
      restore: (s: ReturnType<ReturnType<typeof world>['open']>) => { s.restore('bak'); },
    };
    const before = world(); // two saves of one game; every try goes on from here on a disk of its own
    const first = before.open();
    automate(first);
    first.game.advance(3000);
    first.save();
    first.game.advance(10);
    first.save();
    for (const act of Object.values(steps)) {
      for (let life = 0; life < 9; life++) {
        const w = world(before.disk.after());
        const s = w.open();
        expect(s.game.s.t).toBe(first.game.s.t);
        const old = s.game.s.t;
        w.disk.life = life;
        try { act(s); } catch { /* dead */ }
        const disk = w.disk.after();
        const again = world(disk);
        again.clock.ms = w.clock.ms;
        const now = again.open();
        expect(now.problem).toBeNull();
        const all = [now.game.s.t, ...now.copies().map((c) => c.summary?.t)];
        expect(all).toContain(old);
      }
    }
  });
});

describe('damaged texts', () => {
  it('cut off anywhere, or one character changed: the backup opens and the damaged text is kept', () => {
    const good = saves[1]!;
    const damaged = [
      ...[0.01, 0.1, 0.5, 0.9, 0.999].map((x) => good.slice(0, Math.floor(good.length * x))),
      ...[12, 60, 400, 3000].map((i) => good.slice(0, i) + (good[i] === '1' ? '2' : '1') + good.slice(i + 1)),
      `${good}x`, 'null', '[]', '{}', '""', '0', 'undefined', '\u0000\u0000', good.replace(/"at":\d+/, '"at":9'),
    ];
    for (const text of damaged) {
      const disk = new Disk();
      disk.map.set(keyOf('play', 'bak'), saves[0]!);
      disk.map.set(MAIN, text);
      const r = read(disk, 'play')!;
      expect([r.at, r.copy]).toEqual([1, 'bak']);
      expect(disk.map.get(keyOf('play', 'corrupt'))).toBe(text);
      write(disk, 'play', saves[2]!, null);
      expect(disk.map.get(keyOf('play', 'bak'))).toBe(saves[0]); // the damage never reached the backup
    }
  });

  it('main and backup damaged: the copy of yesterday', () => {
    const w = world();
    const s = w.open();
    s.save();
    expect(w.disk.map.has(keyOf('play', 'day'))).toBe(true);
    w.disk.map.set(MAIN, 'x');
    w.disk.map.set(keyOf('play', 'bak'), 'y');
    const again = w.open();
    expect(again.notice).toMatchObject({ kind: 'restored' });
    expect(again.game.s.seed).toBe(s.game.s.seed);
  });

  it('the copy of yesterday is replaced after 20 hours, not before', async () => {
    const w = world();
    w.open().save();
    const day = () => decode(w.disk.map.get(keyOf('play', 'day'))!).at;
    const first = day();
    for (const [hours, same] of [[10, true], [11, false]] as const) {
      w.clock.ms += hours * HOUR;
      await w.open().tick();
      expect(day() === first).toBe(same);
    }
  });

  it('everything damaged: a new game, a notice, and the evidence', () => {
    const w = world();
    w.disk.map.set(MAIN, 'x');
    const s = w.open();
    expect(s.notice).toEqual({ kind: 'lost' });
    expect(s.save()).toBe(true);
    expect(s.copies()).toContainEqual({ id: 'corrupt', summary: null, old: false, drops: [] });
  });

  it('damaged, and no room to set it aside: nothing is overwritten', () => {
    const w = world();
    w.disk.map.set(MAIN, 'x'.repeat(50));
    w.disk.quota = 60;
    const s = w.open();
    expect(s.problem).toBe('full');
    expect(s.save()).toBe(false);
    expect(w.disk.map.get(MAIN)).toBe('x'.repeat(50));
  });

  it('the main save is damaged while the game runs: it is replaced, the backup stays good', () => {
    const w = world();
    const s = w.open();
    s.save();
    s.game.advance(1);
    s.save();
    w.disk.map.set(MAIN, 'oops');
    expect(s.save()).toBe(true);
    for (const copy of ['save', 'bak'] as CopyId[]) expect(() => openEnvelope(w.disk.map.get(keyOf('play', copy))!)).not.toThrow();
  });
});

describe('a save this build must not touch', () => {
  it('from a newer build, in any copy: nothing in storage changes, whatever the session does', async () => {
    for (const copy of ['save', 'bak', 'day'] as CopyId[]) {
      const w = world();
      w.disk.map.set(keyOf('play', copy), saves[0]!.replace('"v":1', '"v":99'));
      if (copy !== 'save') w.disk.map.set(MAIN, 'damaged');
      const before = new Map(w.disk.map);
      const s = w.open();
      expect([s.state, s.problem]).toEqual(['stopped', 'newer']);
      await s.tick();
      s.save();
      s.close();
      expect(w.disk.map).toEqual(before);
      expect(s.exportStored()).not.toBeNull();
    }
  });

  it('undamaged but not runnable (a bug of this build): kept as it is', async () => {
    const w = world();
    w.open().save();
    const broken = running();
    const load = Game.load.bind(Game);
    const spy = vi.spyOn(Game, 'load').mockImplementation((s) => {
      if (s.t === broken.s.t) throw new EngineError('rule "x" is not implemented');
      return load(s);
    });
    const raw = encode(broken.s, 5);
    w.disk.map.set(MAIN, raw);
    w.disk.map.set(keyOf('play', 'bak'), raw);
    const before = new Map(w.disk.map);
    const s = w.open();
    expect([s.state, s.problem]).toEqual(['stopped', 'unloadable']);
    s.save();
    expect(w.disk.map).toEqual(before);
    expect(s.copies().find((c) => c.id === 'day')?.summary).toBeTruthy(); // the player may choose an older one
    expect(s.restore('day')).toEqual({ ok: true });
    expect(s.state).toBe('running');
    expect(w.disk.map.get(keyOf('play', 'before'))).toBe(raw);
    spy.mockRestore(); // the next build can do it
    expect(s.restore('before')).toEqual({ ok: true });
    expect(s.game.s.t).toBe(broken.s.t);
  });
});

describe('storage that refuses', () => {
  it('full: the old save stays, the problem shows, and saving goes on when there is room again', () => {
    const w = world();
    const s = w.open();
    s.save();
    const raw = w.disk.map.get(MAIN)!;
    s.game.advance(100);
    w.disk.quota = 10;
    expect(s.save()).toBe(false);
    expect(s.problem).toBe('full');
    expect(s.state).toBe('running');
    expect(w.disk.map.get(MAIN)).toBe(raw);
    w.disk.quota = Infinity;
    expect(s.save()).toBe(true);
    expect(s.problem).toBeNull();
  });

  it('room for one copy only: the current game wins over the backups', () => {
    const w = world();
    const s = w.open();
    s.save();
    const s2 = w.open();
    s2.game.advance(5);
    w.disk.quota = w.disk.map.get(MAIN)!.length * 1.5;
    expect(s2.save()).toBe(true);
    expect(decode(w.disk.map.get(MAIN)!).state.t).toBe(s2.game.s.t);
  });

  it('blocked: the game runs unsaved; a save that appears later is never overwritten unread', () => {
    const w = world();
    w.open().save();
    const raw = w.disk.map.get(MAIN);
    w.disk.blocked = true;
    const s = w.open();
    expect([s.state, s.problem]).toEqual(['running', 'blocked']);
    w.disk.blocked = false;
    expect(s.save()).toBe(false);
    expect(w.disk.map.get(MAIN)).toBe(raw);
  });

  it('blocked at the start, empty storage later: saving begins', () => {
    const w = world();
    w.disk.blocked = true;
    const s = w.open();
    w.disk.blocked = false;
    expect(s.save()).toBe(true);
  });

  it('accepts everything and keeps nothing: noticed', () => {
    const s = world().open({ store: { getItem: () => null, setItem: () => {}, removeItem: () => {} } });
    expect(s.save()).toBe(false);
    expect(s.problem).toBe('blocked');
  });
});

describe('foreign keys', () => {
  it('no action touches a key of another game', () => {
    const w = world();
    w.disk.map.set('idle-factory', 'theirs');
    w.disk.map.set('cat_idle', 'theirs too');
    const s = w.open();
    s.save();
    const text = s.exportFile().text;
    const o = s.openImport(text);
    if (o.ok) o.confirm();
    s.askReset().confirm({ withoutCopy: true });
    s.restore('before');
    erase(w.disk, 'play');
    erase(w.disk, 'admin');
    expect([...w.disk.map.entries()]).toEqual([['idle-factory', 'theirs'], ['cat_idle', 'theirs too']]);
  });

  it('play and admin have nothing in common', () => {
    const d = new Disk();
    put(d, 'admin', 'before', 'a');
    write(d, 'admin', saves[0]!);
    expect(stored(d, 'play')).toEqual([]);
    expect(stored(d, 'admin')).toHaveLength(2);
  });
});
