// Runs a bot against the engine without a clock and writes down what happened: loops, houses, unlocks, decisions, numbers.
// Used by run.ts (whole games on many threads), by tests, and for saves.
import { ACHIEVEMENTS, BALANCE, type TALLIES } from '../src/content/index.ts';
import {
  type HabitId, estimateHouse, Game, House, LOOKAHEAD, metaViews, withoutKit, type Action, type GameEvent, type HouseKind, type HouseSpec, type HouseholdId,
} from '../src/engine/index.ts';
import { OUTER_TIMERS } from '../src/engine/meta/timers.ts';
import type { Bot } from './bots.ts';

export interface SimOptions {
  seed: number;
  maxHours: number;
  /** start from here instead of a new game */
  from?: Game;
  stop?: (g: Game) => boolean;
  /** the bot keeps its visiting hours (bot.day). Without this everybody is always there */
  calendar?: boolean;
  /** compare every n-th house in front with the same house without the player's build; costs time. Default never */
  strength?: number;
  /** called after every step that brought news */
  watch?: (g: Game, news: GameEvent[]) => void;
  /** every event at its moment, before the next house begins */
  onEvent?: (g: Game, e: GameEvent) => void;
}

/** The stretch of the game a moment belongs to. */
export type Stretch = 'house1' | 'street' | 'town' | 'tour' | 'eclipse' | 'moon' | 'finale' | 'endless';
const STRETCH = { first: 'house1', litter: 'street', district: 'town', country: 'tour', eclipse: 'eclipse', moon: 'moon', finale: 'finale', endless: 'endless' } as const;

export interface LoopRow {
  t: number; // game seconds, at the Topple
  hh: HouseholdId;
  stretch: Stretch;
  kind: HouseKind;
  /** of its house, from 0 */
  loop: number;
  shelves: number;
  floor: number;
  sec: number; // game seconds at normal speed
  pace: number; // sec / pace = house seconds
  vanShare: number; // V / loop
  after: number; // share of the loop after the first top item
  peak: number;
  sweeps: number;
  majors: string;
}
export interface HouseRow {
  t: number; // game seconds, at the end
  hh: HouseholdId;
  stretch: Stretch;
  /** number of its run within the stretch */
  run: number;
  kind: HouseKind;
  mode: string; // stroll, rematch, oldAddress, or the id of a Dare or call
  address: number;
  sec: number;
  loops: number;
  stars: number;
  keys: number;
  moonlight: number;
  handsOff: boolean;
  majors: string;
  away: boolean;
  /** the strength line of the house-end card: time without the build / with it */
  strength?: number;
  /** the time limit ran out (Before Lunch) */
  lost?: true;
}
export interface RunRow { stretch: Stretch; index: number; start: number; end: number; rules: string }

export interface SimReport {
  bot: string;
  seed: number;
  hours: number;
  /** real time from the start, with absences */
  calendarDays: number;
  attendedHours: number;
  /** the Moon fell */
  finished: boolean;
  /** a fault, not slow play: six hours of presence without a Topple or a new house in front. `state` = the game as it stood then */
  stuck: string | null;
  state?: string;
  loops: LoopRow[];
  houses: HouseRow[];
  runs: RunRow[];
  /**
   * Unlocks: whatever enters GameState.seen for the first time (content, automations, landmarks, stamps, Boons, stars...), without mere text
   * and pictures; in New Moon also the farewells and the phases (D-017). day = real days until the player sees it
   */
  seen: { id: string; t: number; day: number }[];
  /** decisions and finished goals. ECONOMY E-11 */
  moments: { t: number; what: string; day: number }[];
  /** game seconds without a house in front, while the player was here */
  idle: Partial<Record<Stretch, number>>;
  peakLog10: number;
  refused: string[];
  actions: number;
  /**
   * What a player who plays like this bot presses, for every minute of game time he was here (null = away): Buy Max on a shelf, Sweep and
   * Topple until they are automated, every cat that is moved, every choice. The policies of the bots are no presses, what they do is.
   */
  taps: (number | null)[];
  /** what this player chose himself: Habits, seats, houses, districts, Keys, crews... Not what is only pressed (ROUTINE). hh = -1: outside the houses */
  chosen: { t: number; what: Action['type']; hh: number }[];
  /** every Habit draft of the front house: what lay on the table, what was taken and what was given up for it */
  drafts: { stretch: Stretch; cards: HabitId[]; took: HabitId | null; drop?: HabitId }[];
  ms: number;
}

/** What everybody gets by simply going on. All other achievements want something of their own: Dares, Calls, Towers, stars, odd loops... */
const ON_THE_WAY = new Set<keyof typeof TALLIES>([
  'items', 'topples', 'house1', 'sweeps', 'itemsOneShelf', 'itemsAtOnce', 'kneadStep', 'lots', 'keysSpent', 'litters', 'cats', 'catLevels', 'districtsStarted', 'districts',
  'landmarkLevel', 'favours', 'stamps', 'postcards', 'eclipses', 'lawsFinished', 'boons', 'landmarksLit', 'phases', 'barePhases', 'moonFalls',
]);
/** The houses the road is made of. */
export const ROAD: ReadonlySet<HouseKind> = new Set<HouseKind>(['lot', 'corner', 'capital', 'exam', 'phase', 'finale']);
/** What makes a player look at the screen. */
const NEWS = new Set<GameEvent['type']>(['topple', 'houseStart', 'houseEnd', 'idle', 'choice', 'gain', 'level', 'seen', 'runStart', 'runEnd', 'draft', 'moonPush', 'moonFalls']);
/** Presses that need no thought, or are the business of an automation later. */
const ROUTINE = new Set<Action['type']>(['policy', 'auto', 'presence', 'stock', 'stockAll', 'sweep', 'dash', 'topple', 'treat', 'pushMoon']);
const DAY = 86400;
const STUCK = 6 * 3600;

/**
 * Handles the next event that is due by `until`, and leaves the clock there. False when there was none: then it is `until`.
 * Game.advanceTo(until, 1) would run on to `until` when nothing else is due after that event, and nobody could answer it in time.
 */
function step(g: Game, until: number): boolean {
  let at = Infinity;
  for (const timer of OUTER_TIMERS) at = Math.min(at, timer.next(g));
  g.houses.forEach((house, hh) => {
    const { t, h, rate } = g.s.households[hh]?.clock ?? { t: 0, h: 0, rate: 1 };
    if (house) at = Math.min(at, t + (house.next - h) / rate);
  });
  if (at > until) { g.advanceTo(until); return false; }
  g.advanceTo(Math.max(at, g.s.t), 1);
  return true;
}

/** How many times faster the last house in front was than the same house without Keys, souvenirs, stamps, levels... */
function strengthOf(g: Game): number {
  const { spec, plan, habits } = g.ended[0]!;
  const time = (x: HouseSpec): number => estimateHouse(House.start(x), plan, { ...LOOKAHEAD, stockEvery: 1 }, 4_000_000, habits).sec;
  return time(withoutKit(spec)) / time(spec);
}

export function simulate(bot: Bot, o: SimOptions): SimReport {
  const g = o.from ?? Game.create(o.seed);
  const started = performance.now();
  const r: SimReport = {
    bot: bot.id, seed: o.seed, hours: 0, calendarDays: 0, attendedHours: 0, finished: false, stuck: null, loops: [], houses: [], runs: [], seen: [], moments: [], idle: {},
    peakLog10: 0, refused: [], actions: 0, taps: [], chosen: [], drafts: [], ms: 0,
  };
  const start = g.s.t;
  let news: GameEvent[] = [];
  let waited = 0; // seconds of presence since the last Topple or new house in front
  let idleFrom: number | null = null;
  const open: ({ pace: number; kind: HouseKind; majors: string } | null)[] = [];
  const stretch = (): Stretch => STRETCH[g.s.run.kind];
  const look = (hh: HouseholdId) => {
    const { pace, kind, majors } = g.houses[hh]!.spec;
    return open[hh] = { pace, kind, majors: majors.join('+') };
  };
  /** real seconds: attended time runs with the game, and what happens in an absence is seen at the next visit */
  let clock = { real: 0, t: g.s.t, back: null as number | null };
  const today = (): number => (clock.back ?? clock.real + g.s.t - clock.t) / DAY;
  const moment = (what: string) => r.moments.push({ t: g.s.t, what, day: today() });
  const unlock = (id: string) => r.seen.push({ id, t: g.s.t, day: today() });
  const known = new Set(Object.keys(g.s.seen));
  const lookAround = () => {
    if (Object.keys(g.s.seen).length === known.size) return;
    for (const id of Object.keys(g.s.seen)) if (!known.has(id)) { known.add(id); if (!/^(sc|lt|pc|fv)_/.test(id)) unlock(id); }
  };
  let signed = 0;
  let phases = g.s.moon.phases.length;
  /** New Moon has little to unlock: what counts there is the tool you give up and the phase you win */
  const moonNews = () => {
    const { contract, phases: won } = g.s.moon;
    if (won.length > phases) { phases = won.length; unlock(`phase ${won.at(-1)}`); }
    if (contract && won.length + 1 > signed) { signed = won.length + 1; unlock(`farewell ${contract.tool}`); }
  };
  let fronts = 0;
  const minute = () => Math.floor(g.s.t / 60);
  const tap = (n: number) => { if (!g.s.away) r.taps[minute()] = (r.taps[minute()] ?? 0) + n; };
  const byHand = (id: 'au_stock' | 'au_sweep') => !g.s.autos.includes(id) || g.s.run.kind === 'finale';
  bot.onAct = (a) => {
    if (a.type === 'policy' || a.type === 'auto' || a.type === 'presence') return;
    if ((a.type === 'habit' || a.type === 'skipDraft') && a.hh === 0) {
      const cards = g.houses[0]?.s.drafts[0]?.cards ?? [];
      r.drafts.push({ stretch: stretch(), cards: [...cards], took: a.type === 'habit' ? cards[a.card] ?? null : null, ...(a.type === 'habit' && a.drop ? { drop: a.drop } : {}) });
    }
    const now = a.type === 'plan' ? g.houses[a.hh]?.s.plan ?? [] : [];
    const n = a.type === 'plan' ? a.plan.filter((p) => !now.some((q) => q.cat === p.cat && q.pos === p.pos && q.posture === p.posture)).length : 1;
    tap(n);
    if (n && !ROUTINE.has(a.type) && !g.s.away) r.chosen.push({ t: g.s.t, what: a.type, hh: 'hh' in a ? a.hh : -1 });
  };

  g.onEvent = (e) => {
    o.onEvent?.(g, e);
    if ((e.type === 'buy' && byHand('au_stock')) || (e.type === 'sweep' && byHand('au_sweep'))) tap(1);
    if (NEWS.has(e.type)) { news.push(e); lookAround(); moonNews(); }
    switch (e.type) {
      case 'houseStart':
        if (e.hh === 0) waited = 0;
        if (e.hh === 0 && idleFrom !== null) {
          if (!g.s.away) r.idle[stretch()] = (r.idle[stretch()] ?? 0) + e.t - idleFrom;
          idleFrom = null;
        }
        break;
      case 'topple': {
        const { record: x } = e;
        const { pace, kind, majors } = look(e.hh);
        if (e.hh === 0) waited = 0;
        r.loops.push({
          t: e.t, hh: e.hh, stretch: stretch(), kind, loop: e.loop, shelves: x.shelves, floor: x.floor, sec: x.sec * pace, pace,
          vanShare: g.houses[e.hh]!.st.vanSec / x.sec, after: x.firstTop ? 1 - x.firstTop / x.sec : 0, peak: x.peak, sweeps: x.sweeps, majors,
        });
        break;
      }
      case 'houseEnd': {
        const { order } = e;
        if (e.hh === 0) idleFrom = e.t;
        if (e.left) break;
        const kind = e.kind ?? open[e.hh]!.kind;
        r.houses.push({
          t: e.t, hh: e.hh, stretch: stretch(), run: g.s.run.index, kind, address: e.address ?? 0, sec: e.sec, loops: e.log.length, stars: e.stars,
          mode: order?.kind === 'again' ? order.mode : order?.kind === 'dare' || order?.kind === 'call' ? order.id : order?.kind === 'designed' ? order.use : '',
          keys: e.keys, moonlight: e.moonlight ?? 0, handsOff: e.handsOff, majors: open[e.hh]?.majors ?? '', away: g.s.away, ...(e.lost ? { lost: true as const } : {}),
          ...(o.strength && e.hh === 0 && ROAD.has(kind) && fronts++ % o.strength === 0 ? { strength: strengthOf(g) } : {}),
        });
        moment(`house ${kind}`);
        break;
      }
      case 'runStart': {
        const { run } = g.s;
        r.runs.push({ stretch: STRETCH[e.kind], index: e.index, start: e.t, end: 0, rules: [run.bylaw, ...run.customs, run.law].filter(Boolean).join('+') });
        moment('run');
        break;
      }
      case 'runEnd': { const row = r.runs.at(-1); if (row) row.end = e.t; break; }
      case 'habit': moment('habit'); break;
      case 'gain': if (['landmark', 'raise', 'stamp', 'boon', 'lamp', 'auto'].includes(e.what)) moment(e.what); break;
      case 'moonFalls': r.finished = true; break;
      default:
    }
  };

  if (o.from && g.s.run.kind !== 'first') r.runs.push({ stretch: stretch(), index: g.s.run.index, start, end: 0, rules: '' });
  const end = start + o.maxHours * 3600;
  const going = () => g.s.t < end && !r.finished && !r.stuck && !o.stop?.(g);
  /** Lets the time pass; a player who is here reacts to what happens. */
  const pass = (to: number, here: boolean) => {
    let until = to;
    while (g.s.t < until && !r.finished) {
      const before = news.length;
      if (g.houses[0]) idleFrom = null; // the house that waited goes on
      if (!step(g, until)) break;
      if (news.length > before) {
        o.watch?.(g, news.slice(before));
        if (here) until = Math.min(until, g.s.t + bot.react);
        if (o.stop?.(g)) return;
      }
    }
  };
  const attend = (to: number) => {
    while (going() && g.s.t < to) {
      const something = news.length > 0 || !r.actions;
      const from = minute();
      const since = g.s.t;
      news = [];
      r.actions++;
      if (bot.plain) g.s.achievements = g.s.achievements.filter((id) => ON_THE_WAY.has(ACHIEVEMENTS[id]!.need[0]));
      const next = bot.decide(g, something);
      if (something) { lookAround(); moonNews(); }
      if (news.length) o.watch?.(g, news);
      // answers to what the bot itself has just caused come a moment later
      pass(Math.min(end, to, Math.max(next, g.s.t + 0.5), news.length ? g.s.t + bot.react : Infinity), true);
      for (let i = from; i <= minute(); i++) r.taps[i] ??= 0;
      waited += g.s.t - since;
      if (waited > STUCK && !g.s.away) {
        const h = g.houses[0];
        r.stuck = `${(g.s.t / 3600).toFixed(1)} h, ${stretch()}: ${h ? `${h.spec.kind} ${[...h.spec.majors, ...h.spec.laws, ...h.spec.customs].join('+')}, loop ${h.s.loop + 1}` : 'no house in front'}`;
        r.state = JSON.stringify(g.s);
      }
    }
  };

  if (!bot.day || !o.calendar) {
    attend(end);
    r.calendarDays = (g.s.t - start) / DAY;
    r.attendedHours = (g.s.t - start) / 3600;
  } else {
    // visits spread over a waking day of 14 hours, the first one at its start
    const { visits, minutes } = bot.day;
    const between = visits > 1 ? (14 * 3600) / (visits - 1) : DAY;
    let real = 0;
    for (let n = 0; going(); n++) {
      const at = Math.floor(n / visits) * DAY + (n % visits) * between;
      if (at > real) {
        clock.back = at;
        pass(Math.min(end, g.s.t + offlineSeconds(g, at - real)), false);
        real = at;
      }
      clock = { real, t: g.s.t, back: null };
      const here = g.s.t;
      attend(here + minutes * 60);
      real += g.s.t - here;
      r.attendedHours += (g.s.t - here) / 3600;
      if (going()) bot.leave?.(g);
    }
    r.calendarDays = real / DAY;
  }
  r.hours = g.s.t / 3600;
  r.peakLog10 = g.s.peakLog10;
  r.refused = (bot as { refused?: string[] }).refused ?? [];
  r.ms = performance.now() - started;
  g.onEvent = null;
  bot.onAct = null;
  return r;
}

/** Credited game seconds for a real absence (ECONOMY E-9). */
const offlineSeconds = (g: Game, real: number): number => Math.min(BALANCE.offline.capHours * 3600, real) * metaViews(g).offlineCredit();
