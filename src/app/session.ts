// The only place that knows wall clock time. Owns the running game of one slot: ticking, absence, saving.
// API for the screens: ai-memory/reports/W9.md. The browser side (storage, locks, page events) is in browser.ts.
import { BALANCE } from '../content/index.ts';
import { countEstimates, Game, isCounting, type Action, type AwayReport, type GameEvent, type GameState, type Result, type RunKind } from '../engine/index.ts';
import { decode, encode, fromText, toText, type Loaded, type Owed } from '../save/envelope.ts';
import { SaveError, type SaveProblem } from '../save/error.ts';
import {
  ageOf, crowdedOut, erase, isOldGame, keyOf, oldGames, read, replaceGame, stored, storageError, tryPut, write, type CopyId, type Slot, type Store,
} from '../save/storage.ts';
import { tipFor } from './tip.ts';
import { tabLock, type Channel, type Locks, type TabLock } from './lock.ts';

const SAVE_EVERY = 10_000; // ms
/** A save would have to finish the times on new cards at once, so it waits for them: after so many ms they are counted faster... */
const SAVE_LATE = 10_000;
/** ...and after so many it waits no longer */
const SAVE_NOW = 50_000;
const DAY = 20 * 3_600_000; // ms, age at which the `day` copy is replaced
const CLOCK_BACK = 60; // s. Computers correct their clock by less all the time: not worth a word
const MAX_IMPORT = 8_000_000; // characters

export interface SessionOptions {
  slot: Slot;
  store: Store;
  now?: () => number; // ms; tests pass their own
  /** ms that only ever grow, whatever happens to the clock. Tests that pass `now` get the same clock for both. */
  mono?: () => number;
  /** hand control back to the browser between two pieces of a long catch-up */
  pause?: () => Promise<void>;
  /** ms of one such piece */
  piece?: () => number;
  /** ms per tick for the times on new cards; 0 = none, whoever has time calls count() */
  counting?: number;
  /** with this the session waits for its turn: one tab plays */
  locks?: Locks | null;
  channel?: Channel | null;
  /** share of an absence that counts, before the general maximum */
  credit?: (g: Game) => number;
}

export interface Absence {
  real: number; // s
  credited: number; // game seconds
}
export type State = 'starting' | 'running' | 'elsewhere' | 'stopped';
export type Problem = SaveProblem | 'crashed';
export type Notice = { kind: 'restored'; at: number } | { kind: 'lost' } | { kind: 'repaired'; count: number }
  /** the clock was turned back: this absence paid nothing, the next one will */
  | { kind: 'clock' };
export type Done = { ok: true } | { ok: false; why: Problem | 'stale' };
export interface Summary {
  at: number; // wall clock, ms
  t: number;
  tOnline: number;
  houses: number;
  address: number;
  runKind: RunKind;
  runIndex: number;
  finished: number;
}
/** A change that waits for a yes. */
export interface Offer {
  summary: Summary;
  /** replaced games that go for good with it, normally none: show them before the yes */
  drops: Summary[];
  confirm(how?: How): Done;
}
export interface How {
  /** give up the present game. The older ones stay */
  withoutCopy?: boolean;
}
export interface Copy {
  id: CopyId;
  /** null: kept, but this build cannot open it */
  summary: Summary | null;
  /** a game that an import, a reset or a restore replaced. The number in its id says nothing about its age */
  old: boolean;
  /** as in Offer, for restore() */
  drops: Summary[];
}
export type ImportOffer = (Offer & { ok: true; repairs: number }) | { ok: false; why: 'damaged' | 'newer' | 'unloadable' | 'tooLong' };
export interface ExportFile {
  name: string;
  text: string;
}
type Listener = (e: GameEvent, away: boolean) => void;

export class Session {
  /** Can be replaced (import, reset, take over): do not keep it. `epoch` counts that. */
  game!: Game;
  epoch = 0;
  /** speed of game time; the admin panel changes it */
  speed = 1;
  state: State = 'running';
  /** null = saving works */
  problem: Problem | null = null;
  /** for a bug report */
  detail = '';
  notice: Notice | null = null;
  /** 0..1 while an absence is being played, else null */
  progress: number | null = null;
  savedAt: number | null = null;
  onAbsence: ((a: Absence) => void) | null = null;

  private unread: AwayReport | null = null;
  private latest = 0; // wall clock up to which time has been paid or refused, ms
  private mono: number;
  private owed: Owed | null = null;
  private triedAt = 0; // last attempt to save
  private saveSoon = false;
  private dueAt: number | null = null; // since when a save has been waiting for the times on new cards, by the stopwatch
  private busy = false;
  /** what we read or wrote last in the main slot; undefined = we could not even look, so nothing may be written */
  private mine: string | null | undefined;
  private dayAt: number | null = null; // age of the `day` copy, null = not looked yet
  private listeners = new Set<Listener>();
  private readonly name = Math.random().toString(36).slice(2, 8);
  private readonly lock: TabLock | null = null;
  private readonly o: Required<SessionOptions>;

  constructor(options: SessionOptions) {
    this.o = {
      now: () => Date.now(), mono: options.now ?? (() => performance.now()), pause: () => new Promise((done) => setTimeout(done)), piece: () => 8, counting: 16,
      locks: null, channel: null, credit: () => BALANCE.offline.credit, ...options,
    };
    this.mono = this.o.mono();
    if (!this.o.locks && !this.o.channel) { this.load(); return; }
    // Something to look at until we know whose turn it is. It is not saved and does not run.
    this.setGame(Game.create(1));
    this.state = 'starting';
    this.lock = tabLock({
      name: `cat_idle_game:${this.o.slot}`, locks: this.o.locks, channel: this.o.channel,
      onMine: (handover) => this.load(handover),
      onElsewhere: () => { this.state = 'elsewhere'; },
      letGo: () => {
        if (this.state !== 'running') return null;
        this.save();
        try { return this.text(); } catch { return null; }
      },
    });
  }

  get slot(): Slot { return this.o.slot; }
  /** What the last absences brought. Saved with the game until the player closes it, that is: until a screen sets it to null. */
  get report(): AwayReport | null { return this.unread; }
  set report(r: AwayReport | null) {
    if (r === this.unread) return;
    this.unread = r;
    this.saveSoon = true;
  }

  // ---------------------------------------------------------------- opening
  private load(handover: string | null = null): void {
    const { store, slot } = this.o;
    const now = this.o.now();
    this.problem = null;
    this.detail = '';
    this.state = 'running';
    this.notice = null;
    this.dayAt = null;
    this.mine = undefined;
    this.mono = this.o.mono();
    try {
      const starts = (l: Loaded) => { startGame(structuredClone(l.state)); };
      let found = read(store, slot, starts, () => { this.notice = { kind: 'lost' }; });
      if (handover && handover !== found?.raw) { // the storage of the other tab was full, or its text has not arrived here yet
        try {
          const loaded = decode(handover);
          starts(loaded);
          found = { ...loaded, raw: handover, copy: 'save' };
        } catch { /* then the stored one */ }
      }
      this.mine = found?.copy === 'save' && found.raw !== handover ? found.raw : store.getItem(keyOf(slot));
      if (!found) { this.fresh(now); return; }
      if (found.copy !== 'save') this.notice = { kind: 'restored', at: found.at };
      else if (found.repairs.length) this.notice = { kind: 'repaired', count: found.repairs.length };
      if (found.repairs.length) this.detail = found.repairs.slice(0, 20).join('\n');
      this.begin(startGame(found.state), found.at, found.owed, found.report);
      this.savedAt = found.at;
    } catch (err) {
      const e = storageError(err);
      this.problem = e.problem;
      this.detail = e.message;
      this.fresh(now);
      // a save is there that this build must not touch; with 'blocked' and 'full' the player can at least play and export
      if (e.problem !== 'blocked' && e.problem !== 'full') this.state = 'stopped';
    }
  }

  private fresh(now: number): void { this.begin(Game.create(newSeed(now)), now, null); }

  private begin(game: Game, latest: number, owed: Owed | null, report: AwayReport | null = null): void {
    // an absence is owed only as long as the state says "away"
    if (owed && (!game.s.away || owed.until <= game.s.t)) owed = null;
    if (owed) owed.until = Math.min(owed.until, game.s.t + 7 * 86_400);
    if (!owed && game.s.away) game.dispatch({ type: 'presence', away: false });
    this.latest = latest;
    this.owed = owed;
    this.unread = report;
    this.setGame(game);
  }

  private setGame(game: Game): void {
    if (this.game) this.game.onEvent = null;
    this.game = game;
    this.dueAt = null;
    this.epoch++;
    game.onEvent = (e) => this.hear(e);
  }

  // ---------------------------------------------------------------- time
  /** Call about ten times a second, and once at the start. Returns after everything up to now has been played. */
  async tick(): Promise<void> {
    if (this.busy || this.state !== 'running') return;
    this.busy = true;
    try {
      await this.play();
    } catch (err) {
      this.crash(err);
    } finally {
      this.busy = false;
      this.progress = null;
    }
  }

  private async play(): Promise<void> {
    const now = this.o.now();
    const mono = this.o.mono();
    const wall = (now - this.latest) / 1000;
    const passed = Math.max(0, mono - this.mono) / 1000;
    this.mono = mono;
    const silent = Math.max(wall, passed) > BALANCE.offline.openGapSec;
    if (wall < 0) { // Clock turned back: nothing for the time that cannot be known, and from here on the present clock counts.
      this.latest = now;
      if (wall < -CLOCK_BACK) {
        this.notice ??= { kind: 'clock' };
        this.saveSoon = true;
      }
    } else if (silent) this.addAbsence(wall, now);
    const { game } = this;
    if (this.owed) await this.catchUp();
    if (this.state !== 'running' || this.game !== game) return; // another tab took over, or an import came in between
    if (!silent) {
      game.advance((wall > 0 ? wall : passed) * this.speed); // an open page goes on by its own stopwatch
      this.latest = now;
    }
    const { counting } = this.o;
    const end = performance.now() + counting;
    if (counting) this.count(() => performance.now() < end);
    const since = this.o.now() - this.triedAt;
    if (!this.saveSoon && since >= 0 && since < SAVE_EVERY) return;
    if (this.waiting) this.dueAt ??= mono;
    if (!this.waiting || mono - this.dueAt! >= SAVE_NOW) this.save();
  }
  /** Are there new cards whose times are not counted yet? They are counted while the game goes on. */
  get waiting(): boolean { return this.state === 'running' && !this.owed && isCounting(this.game); } // an absence counts for itself
  /** Is a save waiting for them for too long? */
  get late(): boolean { return this.dueAt !== null && this.o.mono() - this.dueAt >= SAVE_LATE; }
  /** These cards first: the ones on the screen. */
  first: (card: { seed: number }) => boolean = () => false;
  /** Counts them as long as `more()` says yes. True = nothing is left to count now. */
  count(more: () => boolean): boolean {
    if (!this.waiting) return true;
    try {
      return countEstimates(this.game, more, (o) => this.first(o));
    } catch (err) {
      this.crash(err);
      return true;
    }
  }

  /** E-9: at most 36 h, times the credit. */
  private addAbsence(gap: number, now: number): void {
    const { capHours, creditMax } = BALANCE.offline;
    const credited = Math.min(gap, capHours * 3600) * Math.min(creditMax, Math.max(0, this.o.credit(this.game)));
    const { t, away } = this.game.s;
    this.owed ??= { until: t, from: t, real: 0, credited: 0, houses: 0, gains: {} };
    this.owed.until += credited;
    this.owed.real += gap;
    this.owed.credited += credited;
    this.latest = now;
    if (!away) this.game.dispatch({ type: 'presence', away: true });
  }

  /**
   * Plays what is owed in pieces of a few milliseconds. State and rest belong together in every save, so the page may close at any time:
   * the next start goes on from the last save with the same result.
   */
  private async catchUp(): Promise<void> {
    const owed = this.owed!;
    const { game } = this;
    this.progress = this.share(owed);
    for (;;) {
      const pieceEnd = performance.now() + this.o.piece();
      let done = false;
      const more = () => performance.now() < pieceEnd;
      // the absence is over when the cards it dealt are counted too, so that it can be saved at once
      while (!done && more()) if (countEstimates(game, more)) done = game.advanceTo(owed.until, 100) && countEstimates(game, more);
      if (done) break;
      this.progress = this.share(owed);
      if (this.o.now() - this.triedAt >= SAVE_EVERY) this.save();
      await this.o.pause();
      if (this.state !== 'running' || this.game !== game) return;
    }
    this.progress = null;
    this.report = reportOf(game, owed, this.report);
    this.owed = null;
    game.dispatch({ type: 'presence', away: false });
    this.saveSoon = true;
    this.onAbsence?.({ real: owed.real, credited: owed.credited });
  }

  private share({ from, until }: Owed): number { return until > from ? (this.game.s.t - from) / (until - from) : 1; }

  // ---------------------------------------------------------------- playing
  /** The only way for screens to change the game. */
  act(a: Action): Result {
    if (this.state !== 'running' || this.owed) return { ok: false, why: 'notNow' };
    try {
      return this.game.dispatch(a);
    } catch (err) {
      this.crash(err);
      return { ok: false, why: 'notNow' };
    }
  }

  /** Events of whatever game is running. `away` = part of an absence: no toasts, no sound. Must not change the game. */
  listen(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  }

  private hear(e: GameEvent): void {
    const { owed } = this;
    if (e.type === 'houseEnd' || e.type === 'runEnd' || e.type === 'moonFalls') this.saveSoon = true;
    if (owed) {
      const gain = (what: string, n: number) => { owed.gains[what] = (owed.gains[what] ?? 0) + n; };
      if (e.type === 'houseEnd' && !e.left) owed.houses++;
      if (e.type === 'gain') gain(e.what, e.n);
      if (e.type === 'level') gain('level', 1);
      if (e.type === 'achievement') gain('achievement', 1);
    }
    for (const fn of this.listeners) {
      try { fn(e, owed !== null); } catch (err) { console.error(err); } // a broken toast must not stop the game
    }
  }

  /** The engine broke a promise. Nothing is saved any more, so the last good save stays. */
  private crash(err: unknown): void {
    this.state = 'stopped';
    this.problem = err instanceof SaveError ? err.problem : 'crashed';
    this.detail = err instanceof Error ? `${err.message}\n${err.stack ?? ''}` : String(err);
  }

  // ---------------------------------------------------------------- saving
  private text(): string { return encode(this.game.s, this.latest, this.owed, this.name, this.unread); }

  /** Autosave, and on hiding the page. Right at any moment, also in the middle of an absence. */
  save(): boolean {
    if (this.state !== 'running') return false;
    const { store, slot } = this.o;
    this.triedAt = this.o.now();
    this.saveSoon = false;
    this.dueAt = null;
    try {
      if (this.mine === undefined) { // storage could not be read at the start
        if (store.getItem(keyOf(slot)) ?? store.getItem(keyOf(slot, 'bak'))) throw new SaveError(this.problem === 'full' ? 'full' : 'blocked', 'an unread save is there');
        this.mine = null;
      }
      const raw = this.text();
      write(store, slot, raw, this.mine);
      this.mine = raw;
      this.savedAt = this.triedAt;
      this.problem = null;
      this.keepDay(raw);
      return true;
    } catch (err) {
      const e = storageError(err);
      if (e.problem === 'otherTab') this.state = 'elsewhere';
      else if (e.problem === 'invalid' || e.problem === 'newer') this.crash(e);
      else { this.problem = e.problem; this.detail = e.message; }
      return false;
    }
  }

  /** One copy about a day old, for damage that is noticed late. */
  private keepDay(raw: string): void {
    const { store, slot } = this.o;
    if (this.dayAt === null) {
      const day = stored(store, slot).find((c) => c.copy === 'day');
      try { this.dayAt = day ? decode(day.raw).at : 0; } catch { this.dayAt = 0; }
    }
    if (Math.abs(this.latest - this.dayAt) < DAY) return;
    this.dayAt = this.latest;
    tryPut(store, slot, 'day', raw);
  }

  /** "Play here": the other tab saves and stops, this one goes on from its last second. */
  async takeOver(): Promise<void> {
    if (this.state !== 'elsewhere') return;
    await this.lock?.take();
    if ((this.state as State) === 'elsewhere') this.load(); // no locks, or somebody wrote the slot without asking for one
    if ((this.state as State) === 'running') this.save(); // from now on the other tab sees that the slot is not its own any more
  }

  /** From the last save, without reloading the page. */
  reopen(): void {
    if (this.state === 'stopped') this.load();
  }

  close(): void {
    this.save();
    this.state = 'stopped';
    this.lock?.close();
  }

  // ---------------------------------------------------------------- export, import, reset, copies
  exportFile(): ExportFile {
    const now = () => fileOf(this.text(), this.o.now());
    if (this.state === 'running') try { return now(); } catch { /* broken numbers: the last good save instead */ }
    return this.exportStored() ?? now();
  }

  /** What is in storage, unopened: also a save this build cannot read. */
  exportStored(): ExportFile | null {
    const first = stored(this.o.store, this.o.slot).find((c) => !isOldGame(c.copy));
    return first ? fileOf(first.raw, this.o.now()) : null;
  }

  /** Reads and checks the text. Nothing changes before confirm(). */
  openImport(text: string): ImportOffer {
    if (text.length > MAX_IMPORT) return { ok: false, why: 'tooLong' };
    try {
      const loaded = decode(fromText(text));
      startGame(structuredClone(loaded.state)); // does the engine take it?
      return { ok: true, repairs: loaded.repairs.length, summary: summaryOf(loaded), ...this.offer(loaded.state) };
    } catch (err) {
      const why = err instanceof SaveError ? err.problem : 'unloadable';
      return { ok: false, why: why === 'newer' || why === 'unloadable' ? why : 'damaged' };
    }
  }

  askReset(): Offer {
    const first = this.state === 'stopped' ? stored(this.o.store, this.o.slot)[0] : undefined;
    let now: Loaded | { at: number; state: GameState } = { at: this.o.now(), state: this.game.s };
    try { if (first) now = decode(first.raw); } catch { /* unreadable: the summary of the empty game has to do */ }
    return { summary: summaryOf(now), ...this.offer(null) };
  }

  /** Older saves: of this game, then the replaced ones, newest first, then what is left of damaged ones. */
  copies(): Copy[] {
    const { store, slot } = this.o;
    const games = oldGames(store, slot);
    const ages = games.map((g) => g.copy);
    const now = this.progressNow();
    return stored(store, slot).filter((c) => c.copy !== 'save' || this.state === 'stopped')
      .sort((a, b) => (isOldGame(a.copy) && isOldGame(b.copy) ? ages.indexOf(a.copy) - ages.indexOf(b.copy) : 0))
      .map(({ copy, raw }) => ({
        id: copy, summary: summaryIn(raw), old: isOldGame(copy), drops: this.summaries(crowdedOut(slot, games, now, copy)),
      }));
  }

  /** Swaps: the current game joins the old ones, and the opened one leaves them. */
  restore(id: CopyId, how?: How): Done {
    const copy = stored(this.o.store, this.o.slot).find((c) => c.copy === id);
    if (!copy) return { ok: false, why: 'stale' };
    try {
      return this.replace(decode(copy.raw).state, how, id);
    } catch (err) {
      return { ok: false, why: err instanceof SaveError ? err.problem : 'unloadable' };
    }
  }

  /** Deletes one copy for good. */
  forget(id: CopyId): Done {
    if (id === 'save' || this.state === 'elsewhere' || this.state === 'starting') return { ok: false, why: id === 'save' ? 'stale' : 'otherTab' };
    try {
      erase(this.o.store, this.o.slot, [id]);
      return { ok: true };
    } catch (err) {
      return { ok: false, why: storageError(err).problem };
    }
  }

  /** An answer counts once, only for the game it was asked about, and only while it drops what it said it would. */
  private offer(state: GameState | null): Pick<Offer, 'drops' | 'confirm'> {
    const { epoch } = this;
    const { store, slot } = this.o;
    const plan = () => crowdedOut(slot, oldGames(store, slot), this.progressNow(), null);
    const asked = plan();
    return {
      drops: this.summaries(asked),
      confirm: (how = {}) => {
        if (epoch !== this.epoch || (!how.withoutCopy && plan().join() !== asked.join())) return { ok: false, why: 'stale' };
        return this.replace(state, how);
      },
    };
  }

  /** How far the game is that would be kept. */
  private progressNow(): number {
    if (this.state === 'running') return this.game.s.t;
    const present = stored(this.o.store, this.o.slot).find((c) => c.copy === 'save');
    return (present && ageOf(present.raw).t) ?? 0;
  }
  private summaries(ids: CopyId[]): Summary[] {
    if (!ids.length) return [];
    return stored(this.o.store, this.o.slot).flatMap(({ copy, raw }) => (ids.includes(copy) ? summaryIn(raw) ?? [] : []));
  }

  /** Puts another game in place of this one; null = a new game. Either everything has worked, or nothing has changed. */
  private replace(state: GameState | null, how: How = {}, from: CopyId | null = null): Done {
    const { store, slot } = this.o;
    if (this.state === 'elsewhere' || this.state === 'starting') return { ok: false, why: 'otherTab' };
    try {
      const now = this.o.now();
      const game = state ? startGame(state) : Game.create(newSeed(now));
      if (game.s.away) game.dispatch({ type: 'presence', away: false });
      const running = this.state === 'running';
      const raw = encode(game.s, now, null, this.name); // no credit for the time since the export
      try {
        const there = store.getItem(keyOf(slot));
        if (running && this.mine !== undefined && there !== null && there !== this.mine) throw new SaveError('otherTab');
        const old = how.withoutCopy ? null : running ? this.text() : there;
        const gone = old ? crowdedOut(slot, oldGames(store, slot), this.progressNow(), from) : [];
        if (from && isOldGame(from)) gone.push(from);
        replaceGame(store, slot, raw, old, gone);
        this.mine = raw;
        this.dayAt = 0;
        this.problem = null;
      } catch (err) {
        const e = storageError(err);
        if (e.problem !== 'blocked' || !how.withoutCopy) throw e; // without any storage the other game can still be played
        this.problem = 'blocked';
      }
      this.state = 'running';
      this.notice = null;
      this.savedAt = this.triedAt = now;
      this.mono = this.o.mono();
      this.begin(game, now, null);
      return { ok: true };
    } catch (err) {
      return { ok: false, why: err instanceof SaveError ? err.problem : storageError(err).problem };
    }
  }
}

function startGame(state: GameState): Game {
  const game = Game.load(state);
  for (const h of state.households) game.view(h.id); // broken houses show here, not on the first frame
  return game;
}

function reportOf(game: Game, owed: Owed, before: AwayReport | null): AwayReport {
  const gains = new Map(before?.gains.map((x) => [x.what, x.n]));
  for (const [what, n] of Object.entries(owed.gains)) gains.set(what, (gains.get(what) ?? 0) + n);
  const seen = Object.keys(game.s.seen).filter((id) => game.s.seen[id]! > owed.from);
  return {
    real: owed.real + (before?.real ?? 0),
    credited: owed.credited + (before?.credited ?? 0),
    houses: owed.houses + (before?.houses ?? 0),
    seen: [...new Set([...(before?.seen ?? []), ...seen])],
    gains: [...gains].map(([what, n]) => ({ what, n })),
    tip: tipFor(game),
  };
}

const summaryOf = ({ at, state: s }: { at: number; state: GameState }): Summary => ({
  at, t: s.t, tOnline: s.tOnline, houses: s.counters.H ?? 0, address: s.bestAddress, runKind: s.run.kind, runIndex: s.run.index, finished: s.finished,
});

function summaryIn(raw: string): Summary | null {
  try { return summaryOf(decode(raw)); } catch { return null; }
}

const fileOf = (raw: string, now: number): ExportFile => ({ name: `push-the-moon-${new Date(now).toISOString().slice(0, 10)}.txt`, text: toText(raw) });

/** Any number will do; the engine itself never asks for one. */
const newSeed = (now: number) => (now ^ (Math.random() * 0x7fffffff)) >>> 0;
