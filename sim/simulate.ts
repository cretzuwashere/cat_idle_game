// Runs a bot against the engine without a clock and writes down what happened: loops, houses, unlocks, decisions, numbers.
// Used by run.ts (whole games on many threads), by tests, and for saves.
import { BALANCE } from '../src/content/index.ts';
import { Game, metaViews, type GameEvent, type HouseKind, type HouseholdId } from '../src/engine/index.ts';
import type { Bot } from './bots.ts';

export interface SimOptions {
  seed: number;
  maxHours: number;
  /** start from here instead of a new game */
  from?: Game;
  stop?: (g: Game) => boolean;
  /** the bot keeps its visiting hours (bot.day). Without this everybody is always there */
  calendar?: boolean;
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
  /** nothing happened in front for a day of game time */
  stuck: string | null;
  loops: LoopRow[];
  houses: HouseRow[];
  runs: RunRow[];
  /** unlocks, without mere text and pictures */
  seen: { id: string; t: number }[];
  /** decisions and finished goals. ECONOMY E-11 */
  moments: { t: number; what: string }[];
  /** game seconds without a house in front, while the player was here */
  idle: Partial<Record<Stretch, number>>;
  peakLog10: number;
  refused: string[];
  actions: number;
  ms: number;
}

/** What makes a player look at the screen. */
const NEWS = new Set<GameEvent['type']>(['topple', 'houseStart', 'houseEnd', 'idle', 'choice', 'gain', 'level', 'seen', 'runStart', 'runEnd', 'draft', 'moonPush', 'moonFalls']);
const DAY = 86400;
const STUCK = DAY;

export function simulate(bot: Bot, o: SimOptions): SimReport {
  const g = o.from ?? Game.create(o.seed);
  const started = performance.now();
  const r: SimReport = {
    bot: bot.id, seed: o.seed, hours: 0, calendarDays: 0, attendedHours: 0, finished: false, stuck: null, loops: [], houses: [], runs: [], seen: [], moments: [], idle: {},
    peakLog10: 0, refused: [], actions: 0, ms: 0,
  };
  let news: GameEvent[] = [];
  let lastTopple = g.s.t;
  let idleFrom: number | null = null;
  const open: ({ pace: number; kind: HouseKind; majors: string } | null)[] = [];
  const stretch = (): Stretch => STRETCH[g.s.run.kind];
  const look = (hh: HouseholdId) => {
    const { pace, kind, majors } = g.houses[hh]!.spec;
    return open[hh] = { pace, kind, majors: majors.join('+') };
  };
  const moment = (what: string) => r.moments.push({ t: g.s.t, what });

  g.onEvent = (e) => {
    o.onEvent?.(g, e);
    if (NEWS.has(e.type)) news.push(e);
    switch (e.type) {
      case 'seen':
        if (!/^(sc|lt|pc|fv)_/.test(e.id)) r.seen.push({ id: e.id, t: e.t });
        break;
      case 'houseStart':
        if (e.hh === 0 && idleFrom !== null) {
          if (!g.s.away) r.idle[stretch()] = (r.idle[stretch()] ?? 0) + e.t - idleFrom;
          idleFrom = null;
        }
        break;
      case 'topple': {
        const { record: x } = e;
        const { pace, kind, majors } = look(e.hh);
        if (e.hh === 0) lastTopple = e.t;
        r.loops.push({
          t: e.t, hh: e.hh, stretch: stretch(), kind, loop: e.loop, shelves: x.shelves, floor: x.floor, sec: x.sec * pace,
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
          keys: e.keys, moonlight: e.moonlight ?? 0, handsOff: e.handsOff, majors: open[e.hh]?.majors ?? '', away: g.s.away,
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

  const start = g.s.t;
  const end = start + o.maxHours * 3600;
  const going = () => g.s.t < end && !r.finished && !r.stuck && !o.stop?.(g);
  /** Lets the time pass; a player who is here reacts to what happens. */
  const pass = (to: number, here: boolean) => {
    let until = to;
    while (g.s.t < until && !r.finished) {
      const before = news.length;
      if (g.houses[0]) idleFrom = null; // the house that waited goes on
      if (g.advanceTo(until, 1)) break;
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
      news = [];
      r.actions++;
      const next = bot.decide(g, something);
      if (news.length) o.watch?.(g, news);
      // answers to what the bot itself has just caused come a moment later
      pass(Math.min(end, to, Math.max(next, g.s.t + 0.5), news.length ? g.s.t + bot.react : Infinity), true);
      if (g.s.t - lastTopple > STUCK && !g.s.away) r.stuck = `${(g.s.t / 3600).toFixed(1)} h, ${stretch()}: ${JSON.stringify(g.s.households.map((h) => h.order?.kind ?? null))}`;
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
        pass(Math.min(end, g.s.t + offlineSeconds(g, at - real)), false);
        real = at;
      }
      lastTopple = g.s.t;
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
  return r;
}

/** Credited game seconds for a real absence (ECONOMY E-9). */
const offlineSeconds = (g: Game, real: number): number => Math.min(BALANCE.offline.capHours * 3600, real) * metaViews(g).offlineCredit();
