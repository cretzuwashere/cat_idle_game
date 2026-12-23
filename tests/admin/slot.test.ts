// The promise of the test game: nothing it does ever writes to the real save.
import { expect, test } from 'vitest';
import { Autoplay } from '../../src/admin/autoplay.ts';
import { Driver } from '../../src/admin/driver.ts';
import { backdate, hasTestGame, readState, resume, startCopy, startFresh, trim } from '../../src/admin/slot.ts';
import { goTo } from '../../src/admin/tools.ts';
import { Game } from '../../src/engine/index.ts';
import { decode, encode } from '../../src/save/envelope.ts';
import type { Store } from '../../src/save/storage.ts';
import { automate, Disk, HOUR, world } from '../save/harness.ts';

const real = (d: Disk) => JSON.stringify([...d.map].filter(([k]) => !k.startsWith('cat_idle_game:admin:')).sort());

/** Everything goes through; a change to any key outside the admin slot is an error at once. */
class Guard implements Store {
  readonly disk: Disk;
  constructor(disk: Disk) { this.disk = disk; }
  private own(k: string): void { if (!k.startsWith('cat_idle_game:admin:')) throw new Error(`touched ${k}`); }
  getItem(k: string) { return this.disk.getItem(k); }
  setItem(k: string, v: string) { this.own(k); this.disk.setItem(k, v); }
  removeItem(k: string) { this.own(k); this.disk.removeItem(k); }
}

function realGame() {
  const w = world();
  w.disk.map.set('other_game:save', 'not ours');
  const s = w.open();
  automate(s);
  w.clock.ms += 5000;
  s.game.advance(900);
  s.save();
  return { ...w, s };
}

test('a whole visit: copy, jump, skip, import, reset, undo, absence, leave. The real slot stays as it was, byte by byte', async () => {
  const { disk, clock, open, s } = realGame();
  const text = s.exportFile().text;
  const t = s.game.s.t;
  s.close();
  const before = real(disk);
  const guard = new Guard(disk);

  startCopy(guard, text);
  const admin = () => open({ slot: 'admin', store: guard });
  let a = admin();
  expect(a.game.s.t).toBeCloseTo(t, 3);

  const jump = Game.create(3);
  goTo(jump, 'eclipse', 1);
  const offer = a.openImport(readState(JSON.stringify(jump.s), clock.ms));
  expect(offer.ok && offer.confirm().ok).toBe(true);
  expect(a.game.s.run.kind).toBe('eclipse');

  const d = new Driver(a, { pause: async () => {} });
  d.setAutoplay(new Autoplay());
  expect((await d.skip(3600))!.cancelled).toBe(false);
  d.setAutoplay(null);
  a.save();
  a.askReset().confirm();
  expect(a.game.s.run.kind).toBe('first');
  expect(a.restore('before').ok).toBe(true);
  expect(a.game.s.run.kind).toBe('eclipse');

  const { s: state } = a.game;
  const at = state.t;
  a.close();
  backdate(guard, state, clock.ms, 8);
  a = admin();
  await a.tick();
  expect(a.game.s.t - at).toBeGreaterThan(3600);
  expect(a.report).not.toBeNull();
  a.close();
  trim(guard);

  expect(real(disk)).toBe(before);
  const again = open();
  expect(again.game.s.t).toBeCloseTo(t, 3);
  expect(again.game.s.run.kind).toBe('first');
});

test('a closed test game saves no more: leaving cannot be overwritten', () => {
  const { disk, open } = world();
  startFresh(disk, 1_800_000_000_000, 7);
  const a = open({ slot: 'admin' });
  a.close();
  const raw = disk.map.get('cat_idle_game:admin:save');
  a.game.advance(60);
  expect(a.save()).toBe(false);
  expect(disk.map.get('cat_idle_game:admin:save')).toBe(raw);
});

test('going on with the last test game is no absence', () => {
  const { disk, clock, open } = world();
  expect(hasTestGame(disk)).toBe(false);
  startFresh(disk, clock.ms, 7);
  expect(hasTestGame(disk)).toBe(true);
  clock.ms += 72 * HOUR;
  resume(disk, clock.ms);
  const a = open({ slot: 'admin' });
  expect(a.game.s.seed).toBe(7);
  expect(a.game.s.t).toBeLessThan(1);
});

test('a damaged copy is refused before the admin slot changes', () => {
  const { disk, clock } = world();
  startFresh(disk, clock.ms, 7);
  const before = JSON.stringify([...disk.map]);
  expect(() => startCopy(disk, 'nonsense')).toThrow();
  expect(JSON.stringify([...disk.map])).toBe(before);
});

test('states are read as bare JSON, envelope or export', () => {
  const g = Game.create(5);
  g.advance(100);
  const raw = encode(g.s, 1000);
  const { open } = world();
  const a = open({ slot: 'admin' });
  for (const text of [JSON.stringify(g.s), raw, a.exportFile().text]) expect(a.openImport(readState(text, 1000)).ok).toBe(true);
  expect(decode(raw).state.seed).toBe(5);
  expect(() => readState('{ broken', 1000)).toThrow();
});
