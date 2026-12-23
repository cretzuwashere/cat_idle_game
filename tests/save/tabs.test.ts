// Two tabs of the same game: only one plays and writes, and changing over loses nothing.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { tabLock, type Locks } from '../../src/app/lock.ts';
import type { Session } from '../../src/app/session.ts';
import { decode, fromText } from '../../src/save/envelope.ts';
import { automate, Disk, FakeChannel, FakeLocks, MAIN, rest, world } from './harness.ts';

let locks: FakeLocks;
beforeEach(() => { locks = new FakeLocks(); });
afterEach(() => { FakeChannel.all.clear(); });

async function browser() {
  const w = world();
  const channels: FakeChannel[] = [];
  const tab = async (disk = w.disk): Promise<Session> => {
    const channel = new FakeChannel();
    channels.push(channel);
    const s = w.open({ locks, channel, store: disk });
    await rest();
    return s;
  };
  return { ...w, tab, channels };
}

describe('with Web Locks', () => {
  it('the first plays, the second waits and touches nothing', async () => {
    const { tab, disk, clock } = await browser();
    const a = await tab();
    a.save();
    const b = await tab();
    expect([a.state, b.state]).toEqual(['running', 'elsewhere']);
    const raw = disk.map.get(MAIN);
    clock.ms += 5_000_000;
    await b.tick();
    expect(b.save()).toBe(false);
    expect(b.act({ type: 'push', hh: 0 }).ok).toBe(false);
    expect(b.askReset().confirm()).toEqual({ ok: false, why: 'otherTab' });
    expect(disk.map.get(MAIN)).toBe(raw);
  });

  it('"Play here": goes on from the very last moment of the other tab, which stops', async () => {
    const { tab, clock } = await browser();
    const a = await tab();
    automate(a);
    const b = await tab();
    clock.ms += 300_000;
    await a.tick();
    a.act({ type: 'push', hh: 0 }); // not saved yet
    await b.takeOver();
    await rest();
    expect([a.state, b.state]).toEqual(['elsewhere', 'running']);
    expect(b.game.s).toEqual(a.game.s);
    clock.ms += 1000;
    await a.tick();
    expect(a.save()).toBe(false);
    expect(a.game.s.t).toBe(300);
    await b.tick();
    expect(b.game.s.t).toBeCloseTo(301, 6);
  });

  it('back and forth several times', async () => {
    const { tab, clock } = await browser();
    const a = await tab();
    const b = await tab();
    for (const [i, s] of [b, a, b, a].entries()) {
      await s.takeOver();
      clock.ms += 1000;
      await s.tick();
      expect(s.game.s.t).toBeCloseTo(i + 1, 6);
      expect([a.state, b.state].filter((x) => x === 'running')).toHaveLength(1);
    }
  });

  it('the first tab closes: the waiting one starts by itself, with the last save', async () => {
    const { tab, clock } = await browser();
    const a = await tab();
    const b = await tab();
    clock.ms += 42_000;
    await a.tick();
    a.close();
    await rest(5);
    expect(b.state).toBe('running');
    expect(b.game.s.t).toBeCloseTo(42, 6);
  });

  it('a third tab does not push in between', async () => {
    const { tab } = await browser();
    const a = await tab();
    const c = await tab();
    const b = await tab();
    await b.takeOver();
    await rest(5);
    expect([a.state, b.state, c.state]).toEqual(['elsewhere', 'running', 'elsewhere']);
  });

  it('a frozen tab does not answer: the lock is taken away; when it wakes up it stops and writes nothing', async () => {
    const { tab, channels, clock, disk } = await browser();
    const a = await tab();
    a.save();
    channels[0]!.frozen = true;
    const b = await tab();
    await b.takeOver(); // patience
    clock.ms += 20_000;
    await b.tick();
    const raw = disk.map.get(MAIN);
    expect(b.game.s.t).toBeCloseTo(20, 6);
    expect(a.state).toBe('elsewhere');
    await a.tick();
    expect(a.save()).toBe(false);
    expect(disk.map.get(MAIN)).toBe(raw);
  });

  it('the storage of the old tab was full: its last state is handed over all the same', async () => {
    const { tab, clock, disk } = await browser();
    const a = await tab();
    a.save();
    const b = await tab();
    clock.ms += 60_000;
    await a.tick();
    disk.quota = 5;
    await b.takeOver();
    expect(b.game.s.t).toBeCloseTo(60, 6);
    disk.quota = Infinity;
    expect(b.save()).toBe(true);
    expect(decode(disk.map.get(MAIN)!).state.t).toBeCloseTo(60, 6);
  });

  it('taking over in the middle of an absence: the rest is played by the new tab', async () => {
    const { tab, clock, open, disk } = await browser();
    const a = await tab();
    automate(a);
    a.save();
    let stop = false;
    const slow = open({ locks: null, channel: null, piece: () => 0, pause: () => new Promise((r) => setTimeout(r, stop ? 0 : 1)) });
    a.close();
    clock.ms += 20 * 3_600_000;
    const playing = slow.tick();
    await rest(3);
    stop = true;
    slow.save();
    const half = decode(disk.map.get(MAIN)!);
    expect(half.owed).not.toBeNull();
    slow.state = 'elsewhere'; // what the lock does
    await playing;
    expect(slow.progress).toBeNull();
    const next = open();
    await next.tick();
    expect(next.game.s.t).toBeCloseTo(36_000, 3);
  });
});

describe('without Web Locks', () => {
  it('two tabs play; the one whose save was overwritten notices, stops, and destroys nothing', async () => {
    const w = world();
    const a = w.open();
    a.save();
    const b = w.open();
    b.game.advance(50);
    b.save();
    const raw = w.disk.map.get(MAIN);
    a.game.advance(1);
    expect(a.save()).toBe(false);
    expect(a.state).toBe('elsewhere');
    expect(w.disk.map.get(MAIN)).toBe(raw);
    await a.takeOver();
    expect(a.state).toBe('running');
    expect(a.game.s.t).toBe(50);
    expect(b.save()).toBe(false);
    expect(b.state).toBe('elsewhere');
  });

  it('with a channel the other tab is asked first', async () => {
    const w = world();
    const a = w.open({ channel: new FakeChannel() });
    const b = w.open({ channel: new FakeChannel() });
    a.game.advance(9);
    a.save();
    b.save(); // notices
    a.game.advance(9);
    await b.takeOver();
    expect([a.state, b.state]).toEqual(['elsewhere', 'running']);
    expect(b.game.s.t).toBe(18);
  });

  it('play and admin do not know each other', async () => {
    const w = world(new Disk());
    const a = w.open({ locks, channel: null });
    const admin = w.open({ slot: 'admin', locks: new FakeLocks(), channel: null });
    await rest();
    expect([a.state, admin.state]).toEqual(['running', 'running']);
    a.save();
    admin.save();
    expect([...w.disk.map.keys()].sort()).toEqual(['cat_idle_game:admin:save', 'cat_idle_game:admin:save.day', 'cat_idle_game:save', 'cat_idle_game:save.day']);
  });
});

describe('the browser refuses locks (site data blocked)', () => {
  const denied = () => Object.assign(new Error('denied'), { name: 'SecurityError' });
  const refusing: [string, Locks][] = [
    ['later', { request: () => Promise.reject(denied()) }],
    ['at once', { request: () => { throw denied(); } }],
  ];
  it.each(refusing)('%s: the game runs in memory, says so, and can be exported', async (_when, no) => {
    const w = world();
    w.disk.blocked = true;
    const s = w.open({ locks: no, channel: new FakeChannel() });
    await rest();
    expect([s.state, s.problem]).toEqual(['running', 'blocked']);
    w.clock.ms += 5000;
    await s.tick();
    expect(s.game.s.t).toBe(5);
    expect(s.save()).toBe(false);
    expect(decode(fromText(s.exportFile().text)).state.t).toBe(5);
    expect(s.copies()).toEqual([]);
  });

  it('only locks are refused, storage works: the game is saved', async () => {
    const w = world();
    const s = w.open({ locks: refusing[0]![1], channel: null });
    await rest();
    expect([s.state, s.problem, s.save()]).toEqual(['running', null, true]);
  });

  it('refused only when it is taken by force: "Play here" works all the same', async () => {
    const w = world();
    const a = w.open({ locks, channel: null });
    await rest();
    const b = w.open({ channel: null, locks: { request: (n, o, run) => (o.steal ? Promise.reject(denied()) : locks.request(n, o, run)) } });
    await rest();
    expect([a.state, b.state]).toEqual(['running', 'elsewhere']);
    await b.takeOver();
    expect(b.state).toBe('running');
    expect(a.save()).toBe(false); // the comparison before each write stops the other one
  });
});

it('a closed lock never calls back', async () => {
  const calls: string[] = [];
  const make = () => tabLock({ name: 'x', locks, channel: null, onMine: () => { calls.push('mine'); }, onElsewhere: () => { calls.push('elsewhere'); }, letGo: () => null });
  const a = make();
  await rest();
  const b = make();
  await rest();
  b.close();
  a.close();
  await rest(5);
  expect(calls).toEqual(['mine', 'elsewhere']);
});
