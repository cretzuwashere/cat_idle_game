// Fakes for the save tests: a storage that can die or fill up, a clock, tab locks and a channel.
import { Session, type SessionOptions } from '../../src/app/session.ts';
import type { Channel, Locks } from '../../src/app/lock.ts';
import { Game, type GameState } from '../../src/engine/index.ts';
import type { Store } from '../../src/save/storage.ts';
import { AUTO } from '../helpers.ts';

export const MAIN = 'cat_idle_game:save';
export const HOUR = 3_600_000;

export class Disk implements Store {
  map = new Map<string, string>();
  /** changes left before the power goes; every call after that throws */
  life = Infinity;
  /** the change that dies leaves half of its text behind */
  torn = false;
  /** characters that fit, keys not counted */
  quota = Infinity;
  /** the browser refuses everything */
  blocked = false;
  changes = 0;

  private touch(): void {
    if (this.blocked) throw Object.assign(new Error('denied'), { name: 'SecurityError' });
    if (this.life < 0) throw new Error('dead');
  }
  getItem(k: string): string | null { this.touch(); return this.map.get(k) ?? null; }
  setItem(k: string, v: string): void {
    this.touch();
    if (--this.life < 0) {
      if (this.torn) this.map.set(k, v.slice(0, v.length >> 1));
      throw new Error('dead');
    }
    let used = v.length;
    for (const [key, text] of this.map) if (key !== k) used += text.length;
    if (used > this.quota) throw Object.assign(new Error('full'), { name: 'QuotaExceededError' });
    this.changes++;
    this.map.set(k, v);
  }
  removeItem(k: string): void {
    this.touch();
    if (--this.life < 0) throw new Error('dead');
    this.changes++;
    this.map.delete(k);
  }
  /** the same content on a healthy machine */
  after(): Disk {
    const d = new Disk();
    d.map = new Map(this.map);
    return d;
  }
}

export interface World {
  disk: Disk;
  clock: { ms: number };
  open: (o?: Partial<SessionOptions>) => Session;
}
export function world(disk = new Disk()): World {
  const clock = { ms: 1_800_000_000_000 };
  return { disk, clock, open: (o) => new Session({ slot: 'play', store: disk, now: () => clock.ms, pause: async () => {}, ...o }) };
}

/** A game that is well under way: automation on, Habits, a few loops. */
export function running(until = 1234.5678, seed = 11): Game {
  const g = Game.create(seed);
  g.dispatch({ type: 'place', hh: 0, cat: 'cat_pudding', pos: 0, posture: 'shove' });
  g.dispatch({ type: 'policy', hh: 0, policy: AUTO });
  g.advanceTo(until);
  return g;
}
/** Makes the session play by itself. */
export function automate(s: Session): void {
  s.act({ type: 'place', hh: 0, cat: 'cat_pudding', pos: 0, posture: 'shove' });
  s.act({ type: 'policy', hh: 0, policy: AUTO });
}
export const copyOf = (s: GameState): GameState => structuredClone(s);

/** Web Locks as the specification describes them: a queue, ifAvailable, steal, abort. Callbacks come later, not at once. */
export class FakeLocks implements Locks {
  private held: { reject: (e: Error) => void } | null = null;
  private queue: (() => void)[] = [];

  request(_name: string, o: { ifAvailable?: boolean; steal?: boolean; signal?: AbortSignal }, run: (lock: unknown) => unknown): Promise<unknown> {
    return new Promise((resolve, reject) => {
      const grant = () => {
        const me = { reject };
        this.held = me;
        Promise.resolve(run({})).then((x) => { if (this.held === me) this.free(); resolve(x); }, reject);
      };
      queueMicrotask(() => {
        if (o.steal) { this.held?.reject(new Error('stolen')); grant(); return; }
        if (!this.held) { grant(); return; }
        if (o.ifAvailable) { resolve(run(null)); return; }
        this.queue.push(grant);
        o.signal?.addEventListener('abort', () => {
          this.queue = this.queue.filter((g) => g !== grant);
          reject(new Error('aborted'));
        });
      });
    });
  }
  private free(): void { this.held = null; this.queue.shift()?.(); }
}

export class FakeChannel implements Channel {
  static all = new Set<FakeChannel>();
  onmessage: Channel['onmessage'] = null;
  /** a frozen tab hears nothing */
  frozen = false;
  constructor() { FakeChannel.all.add(this); }
  postMessage(data: unknown): void {
    for (const c of FakeChannel.all) if (c !== this) queueMicrotask(() => { if (!c.frozen) c.onmessage?.({ data }); });
  }
  close(): void { FakeChannel.all.delete(this); }
}
export const rest = (ms = 0) => new Promise((done) => setTimeout(done, ms));
