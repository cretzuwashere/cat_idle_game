// The whole game: one clock, up to three households (four in Fat Crescent), outer timers. See ARCHITECTURE 3.
// `s` is the save. Houses are rebuilt from it; nothing else is kept.
import { House } from './house/house.ts';
import { houseView } from './house/view.ts';
import { HANDLERS } from './meta/actions.ts';
import { restCats } from './meta/cats.ts';
import { afterHouseStep } from './meta/flow.ts';
import { newGame } from './meta/new-game.ts';
import { countEvent } from './meta/tally.ts';
import { OUTER_TIMERS } from './meta/timers.ts';
import { catchUp } from './meta/unlocks.ts';
import type { Action, GameEvent, GameState, Household, HouseholdId } from './meta-types.ts';
import { NEVER } from './sheet.ts';
import type { HabitId, HouseEvent, HouseSpec, HouseTime, HouseView, Plan, Result } from './types.ts';

/** What the comparison "without your kit" needs. */
export interface EndedHouse {
  spec: HouseSpec;
  habits: HabitId[];
  plan: Plan;
  sec: number;
}

export class Game {
  readonly s: GameState;
  /** running houses, same index as s.households */
  readonly houses: (House | null)[];
  /** Topples of the running houses that the outer game has seen */
  readonly loopsSeen: number[] = [];
  /** the last finished house of each household, for the strength line. Not saved */
  readonly ended: (EndedHouse | null)[] = [];
  /** cards without time estimates: only while `forceRun` passes over runs nobody plays */
  hurry = false;
  /** what an update has added behind the player, granted while loading: worth one quiet line. Not saved */
  caughtUp: readonly string[] = [];
  /** toasts, sounds, logs. Must not change the game. */
  onEvent: ((e: GameEvent) => void) | null = null;

  private constructor(state: GameState) {
    this.s = state;
    this.houses = state.households.map(() => null);
    state.households.forEach((h) => { if (h.house) this.attach(h.id, new House(h.house)); });
  }

  static create(seed: number): Game {
    const g = new Game(newGame(seed));
    newGame.start(g);
    return g;
  }

  /** Takes ownership of `state` (a decoded save). A save from before an update gets what it has already passed, without events. */
  static load(state: GameState): Game {
    const g = new Game(state);
    g.caughtUp = catchUp(g);
    if (g.caughtUp.length) restCats(g); // a new cat goes to the window
    return g;
  }

  // ---------------------------------------------------------------- time
  /**
   * Exact for any way of splitting the wait. Returns false when maxEvents ran out: call again with the same t.
   * Order at one moment: outer timers, then households by index.
   */
  advanceTo(t: number, maxEvents = Infinity): boolean {
    const { s } = this;
    for (;;) {
      let at = NEVER;
      let who = -1;
      let timer = -1;
      for (let i = 0; i < OUTER_TIMERS.length; i++) {
        const x = OUTER_TIMERS[i]!.next(this);
        if (x < at) { at = x; timer = i; }
      }
      for (let hh = 0; hh < this.houses.length; hh++) {
        const x = this.nextOf(hh);
        if (x < at) { at = x; who = hh; }
      }
      if (at > t || at === NEVER) break;
      if (maxEvents-- <= 0) return false;
      if (at > s.t) this.moveClock(at);
      if (who < 0) OUTER_TIMERS[timer]!.fire(this);
      else {
        this.houses[who]!.step();
        afterHouseStep(this, who as HouseholdId);
      }
    }
    if (t > s.t) this.moveClock(t);
    return true;
  }

  advance(dt: number, maxEvents = Infinity): boolean {
    return this.advanceTo(this.s.t + dt, maxEvents);
  }

  /** Game time of the next event of a household. */
  private nextOf(hh: number): number {
    const house = this.houses[hh];
    if (!house || house.next === NEVER) return NEVER;
    const { t, h, rate } = this.s.households[hh]!.clock;
    return t + (house.next - h) / rate;
  }

  private moveClock(t: number): void {
    const { s } = this;
    if (s.away) s.tAway += t - s.t;
    else s.tOnline += t - s.t;
    s.t = t;
  }

  /** House time of a household right now. */
  houseNow(hh: HouseholdId): HouseTime {
    const house = this.houses[hh];
    if (!house) return 0;
    const { t, h, rate } = this.s.households[hh]!.clock;
    return Math.max(house.s.at, Math.min(house.next, h + (this.s.t - t) * rate));
  }

  // ---------------------------------------------------------------- actions
  dispatch(a: Action): Result {
    const handler = HANDLERS[a.type] as unknown as ((g: Game, a: Action) => Result) | undefined;
    return handler ? handler(this, a) : { ok: false, why: 'notImplemented' };
  }

  /**
   * Change a running house from outside: brings it to the present first. Every handler uses this.
   * byPlayer = false for changes the game makes by itself; they do not spoil the hands-off bonus.
   */
  withHouse(hh: HouseholdId, change: (h: House) => Result, byPlayer = true): Result {
    const house = this.houses[hh];
    if (!house) return { ok: false, why: 'noHouse' };
    house.settle(this.houseNow(hh));
    const result = change(house);
    if (byPlayer && result.ok && house.s.at > 0) house.s.touched = true;
    afterHouseStep(this, hh);
    return result;
  }

  // ---------------------------------------------------------------- for the meta layers
  /** Make a house the running one of a household. */
  attach(hh: HouseholdId, house: House): void {
    this.houses[hh] = house;
    this.loopsSeen[hh] = house.s.log.length;
    house.emit = (e: HouseEvent) => {
      countEvent(this, house, e);
      this.emit({ ...e, hh, t: this.s.t });
    };
  }

  addHousehold(h: Household): void {
    this.s.households.push(h);
    this.houses.push(null);
  }

  detach(hh: HouseholdId): void {
    if (this.houses[hh]) this.houses[hh]!.emit = null;
    this.houses[hh] = null;
    this.s.households[hh]!.house = null;
  }

  /** Restart the household clock at the present with this speed (house seconds per game second). */
  setRate(hh: HouseholdId, rate: number): void {
    this.s.households[hh]!.clock = { t: this.s.t, h: this.houseNow(hh), rate };
  }

  emit(e: GameEvent): void { this.onEvent?.(e); }

  // ---------------------------------------------------------------- reading
  view(hh: HouseholdId): HouseView | null {
    const house = this.houses[hh];
    return house ? houseView(house, this.houseNow(hh)) : null;
  }
}
