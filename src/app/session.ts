// The only place that knows wall clock time. Owns the running game of one slot: ticking, absence, saving.
import { BALANCE } from '../content/index.ts';
import { Game } from '../engine/index.ts';
import { encode } from '../save/envelope.ts';
import { SaveError } from '../save/error.ts';
import { read, write, type Slot, type Store } from '../save/storage.ts';

const SAVE_EVERY = 10_000; // ms

export interface SessionOptions {
  slot: Slot;
  store: Store;
  now?: () => number; // ms; tests pass their own
  /** hand control back to the browser between two pieces of a long catch-up */
  pause?: () => Promise<void>;
}

export interface Absence {
  real: number; // s
  credited: number; // game seconds
}

export class Session {
  game: Game;
  /** speed of game time; the admin panel changes it */
  speed = 1;
  /** null = saving works */
  problem: string | null = null;
  /** 0..1 while an absence is being played, else null */
  progress: number | null = null;
  onAbsence: ((a: Absence) => void) | null = null;
  private latest: number; // latest wall clock value ever seen, ms. Never goes back.
  private savedAt = 0;
  private readonly o: Required<SessionOptions>;

  constructor(options: SessionOptions) {
    this.o = { now: Date.now, pause: () => new Promise((done) => setTimeout(done)), ...options };
    this.latest = this.o.now();
    try {
      const saved = read(this.o.store, this.o.slot);
      this.game = saved ? Game.load(saved.state) : Game.create(newSeed(this.latest));
      if (saved) this.latest = saved.at;
    } catch (err) {
      this.game = Game.create(newSeed(this.latest)); // not saved: the slot belongs to a newer version or storage is blocked
      this.problem = err instanceof SaveError ? err.problem : 'blocked';
    }
  }

  /** Call about ten times a second, and once at the start. Returns after everything up to now has been played. */
  async tick(): Promise<void> {
    if (this.progress !== null) return;
    const now = this.o.now();
    const gap = Math.max(0, now - this.latest) / 1000; // the clock was turned back: nothing until it passes its latest value
    if (gap <= BALANCE.offline.openGapSec) this.game.advance(gap * this.speed);
    else await this.catchUp(gap);
    this.latest = Math.max(this.latest, now);
    if (now - this.savedAt >= SAVE_EVERY) this.save();
  }

  /** Plays an absence in pieces of a few milliseconds. Nothing is saved until it is complete, so closing the page loses nothing. */
  private async catchUp(gap: number): Promise<void> {
    const { credit, capHours } = BALANCE.offline; // later: MetaStats.offlineCredit
    const { game } = this;
    const from = game.s.t;
    const credited = Math.min(gap, capHours * 3600) * credit;
    game.dispatch({ type: 'presence', away: true });
    this.progress = 0;
    try {
      for (;;) {
        const pieceEnd = performance.now() + 8;
        let done = false;
        while (!done && performance.now() < pieceEnd) done = game.advanceTo(from + credited, 100);
        if (done) break;
        this.progress = (game.s.t - from) / credited;
        await this.o.pause();
      }
    } finally {
      this.progress = null;
      game.dispatch({ type: 'presence', away: false });
    }
    this.onAbsence?.({ real: gap, credited });
  }

  /** Autosave, and on hiding the page. Never overwrites a save that could not be read because it is newer. */
  save(): void {
    if (this.progress !== null || this.problem === 'newer') return;
    this.savedAt = this.o.now();
    try {
      write(this.o.store, this.o.slot, encode(this.game.s, this.latest));
      this.problem = null;
    } catch (err) {
      this.problem = err instanceof SaveError ? err.problem : 'full';
    }
  }
}

/** Any number will do; the engine itself never asks for one. */
const newSeed = (now: number) => (now ^ (Math.random() * 0x7fffffff)) >>> 0;
