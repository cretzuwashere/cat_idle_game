// Time in the test game: speeds up to x1000, skips with progress, autoplay. Works in small pieces, so the page never freezes.
// At x1 the session keeps its own time; at any other speed it stands still (speed 0) and the driver moves the game.
import type { Session } from '../app/session.ts';
import { countEstimates, type Game, type GameEvent } from '../engine/index.ts';
import type { Autoplay } from './autoplay.ts';

export const SPEEDS = [0, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000];
const PIECE = 24; // ms of work per tick or per slice of a skip
const EVENTS = 40; // engine events between two looks at the clock
const LOOK = 15; // game seconds between two decisions of the autoplay
/** what a fast game would only make noise with */
const SMALL = new Set<GameEvent['type']>(['buy', 'sweep', 'dash', 'place', 'rule', 'topple', 'habit', 'draft']);

export interface SkipReport { sec: number; ms: number; topples: number; houses: number; runs: number; seen: number; cancelled: boolean }
export interface DriverOptions {
  now?: () => number; // ms, monotonic
  pause?: () => Promise<void>;
}

export class Driver {
  speed = 1;
  /** what the computer really manages, averaged; for the display */
  reached = 1;
  /** 0..1 during a skip */
  progress: number | null = null;
  error = '';
  /** the game stands still while something else works on a copy of it */
  private held = false;
  autoplay: Autoplay | null = null;
  private readonly session: Session;
  private readonly now: () => number;
  private readonly pause: () => Promise<void>;
  private last: number;
  private stop = false;
  private lookAt = 0;
  private epoch = -1;
  private counts = { topples: 0, houses: 0, runs: 0, seen: 0 };

  constructor(session: Session, o: DriverOptions = {}) {
    this.session = session;
    this.now = o.now ?? (() => performance.now());
    this.pause = o.pause ?? (() => new Promise((done) => setTimeout(done)));
    this.last = this.now();
  }

  setSpeed(x: number): void {
    this.speed = this.reached = x;
    this.last = this.now();
    this.hold();
  }
  setAutoplay(a: Autoplay | null): void {
    if (!a && this.autoplay && this.ready()) this.autoplay.release(this.session.game);
    this.autoplay = a;
    this.epoch = -1;
  }
  cancel(): void { this.stop = true; }

  get busy(): boolean { return this.held || this.progress !== null; }
  setHeld(on: boolean): void { this.held = on; this.last = this.now(); this.hold(); }

  private hold(): void { this.session.speed = !this.busy && this.speed === 1 ? 1 : 0; }
  private ready(): boolean { return this.session.state === 'running' && this.session.progress === null && !this.session.game.s.away; }

  /** About ten times a second. */
  tick(): void {
    const now = this.now();
    // a page that slept does not catch up: time that was not played is lost, not owed
    const passed = Math.min(1000, now - this.last) / 1000;
    this.last = now;
    if (this.busy || !this.ready()) return;
    this.guard(() => {
      const { game } = this.session;
      if (this.speed === 1) { this.look(game); return; }
      if (!this.speed || passed <= 0) return;
      const from = game.s.t;
      const to = from + passed * this.speed;
      while (!this.piece(game, to, this.speed >= 50, now) && this.now() - now < PIECE);
      this.reached += ((game.s.t - from) / passed - this.reached) * 0.2;
    });
  }

  /** Plays `sec` game seconds as fast as possible. The player is "here": only owned automations and the autoplay act. */
  async skip(sec: number): Promise<SkipReport | null> {
    if (this.busy || !this.ready()) return null;
    const { game } = this.session;
    const from = game.s.t;
    const started = this.now();
    this.stop = false;
    this.progress = 0;
    this.counts = { topples: 0, houses: 0, runs: 0, seen: 0 };
    this.hold();
    let done = false;
    while (!done && !this.stop && this.session.game === game && this.ready()) {
      const slice = this.now();
      const fine = this.guard(() => { while (!done && this.now() - slice < PIECE) done = this.piece(game, from + sec, true, slice); });
      if (!fine) break;
      this.progress = Math.min(1, (game.s.t - from) / sec);
      await this.pause();
    }
    // the save needs the times on new cards: also those in pieces
    for (let left = this.session.game === game; left; await this.pause()) { const slice = this.now(); left = !countEstimates(game, () => this.now() - slice < PIECE); }
    this.progress = null;
    this.last = this.now();
    this.hold();
    if (this.session.game === game) this.session.save();
    return { sec: game.s.t - from, ms: this.now() - started, ...this.counts, cancelled: !done };
  }

  /** At most EVENTS events towards `to`; true = there. */
  private piece(game: Game, to: number, quiet: boolean, started: number): boolean {
    if (!countEstimates(game, () => this.now() - started < PIECE)) return false; // new cards first, or the end of this house waits for them
    this.look(game, quiet);
    const until = this.autoplay ? Math.min(to, this.lookAt) : to;
    return this.hushed(game, quiet, () => game.advanceTo(until, EVENTS)) && until >= to;
  }

  private look(game: Game, quiet = false): void {
    if (!this.autoplay) return;
    if (this.epoch !== this.session.epoch) { this.epoch = this.session.epoch; this.lookAt = 0; }
    if (game.s.t < this.lookAt) return;
    this.hushed(game, quiet, () => this.autoplay!.play(game));
    this.lookAt = game.s.t + LOOK;
  }

  /** Counts what happens; when quiet, small events reach neither sounds nor animations. */
  private hushed<T>(game: Game, quiet: boolean, run: () => T): T {
    const out = game.onEvent;
    game.onEvent = (e) => {
      if (e.type === 'topple') this.counts.topples++;
      if (e.type === 'houseEnd' && !e.left) this.counts.houses++;
      if (e.type === 'runEnd') this.counts.runs++;
      if (e.type === 'seen') this.counts.seen++;
      if (!quiet || (this.progress === null ? !SMALL.has(e.type) : e.type === 'houseStart')) out?.(e);
    };
    try { return run(); } finally { game.onEvent = out; }
  }

  /** The engine is deterministic: at x1 the session meets the same error and shows its own report. */
  private guard(run: () => void): boolean {
    try { run(); return true; } catch (err) {
      this.error = err instanceof Error ? err.message : String(err);
      this.progress = null;
      this.setSpeed(1);
      return false;
    }
  }
}
