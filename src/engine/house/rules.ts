// Implementations of the named rules in RuleParams. Content chooses a name and gives numbers.
//
// State belongs to the rule (`st`, saved). Timers: set st.at; fire() must move it on. onLoopStart must be safe to call twice.
// Which row uses which rule: ai-memory/reports/W1-rules.md.
import { NEVER } from '../sheet.ts';
import type { PostState, Placement, Rule, RuleName, RuleParams, RuleState } from '../types.ts';
import type { House } from './house.ts';

/** Dough older than this many steps is stale under every kit. */
const STALE = 80;
/** Rounds of buying where every purchase action hurts: house seconds between two of them. */
const ROUND = 20;

export const RULES: { [K in RuleName]: Rule<RuleParams[K]> } = {
  // ---------------------------------------------------------------- majors
  // Heatwave: too few Naps, almost no push.
  heat: {
    push: (h, p) => (h.countPosture('nap') < p.napShare * h.s.posts.length ? p.push : 1),
  },

  // Wobbly Tower (from the top), Step by step and Long Mile (from the bottom): Sweeps go in order, then again from the start.
  sweepOrder: {
    onLoopStart(_h, _p, st) { st.turn = 0; },
    blockSweep: (h, p, st, g, how) => (how === 'chain' || h.placeOf[g] === turnPlace(h, p, st) ? null : 'turn'),
    onSweep(h, _p, st, _g, _items, how) {
      if (how === 'chain') return;
      st.turn = (st.turn as number) + 1;
      if (st.turn < h.shelves - 1) return;
      st.turn = 0;
      h.s.rec.rounds++;
    },
    mark: (h, p, st, g) => (h.placeOf[g] === turnPlace(h, p, st) ? 'next' : null),
  },

  // Library Below: every Sweep of your own is followed by silence. Echoes and Dominoes are somebody else's fault.
  sweepStop: {
    onSweep(h, p, _st, _g, _items, how) { if (how !== 'chain') h.stopPushing(p.sec); },
    sweepStops: (_h, p) => p.sec,
  },
  idle: {
    voids: (_h, p) => [p.posture],
    catWorks: (_h, p, _st, post) => post.posture !== p.posture,
  },

  // Glass House: a fixed, high exponent, once per shelf.
  glass: {
    voids: () => ['sMul', 'sAdd', 'sFirst', 'sHigh', 'sUnderTop', 'sStare', 'sMax'],
    rubbleExp: (_h, p) => p.exp,
    onSweep(h, _p, _st, g) { h.s.closed[g] = true; },
    sweepLate: () => 60,
  },
  noPack: {
    blockPack: () => true,
    voids: () => ['pack'],
  },

  // Musical Shelves: every 45 s all cats move up one shelf; Knead restarts.
  music: {
    onLoopStart(h, p, st) { st.at = h.s.at + p.every; },
    fire(h, p, st) {
      st.at! += p.every;
      h.moveCats((post) => (post.pos + 1) % h.shelves);
    },
    flip(h) { h.moveCats((post) => (post.pos + (h.shelves >> 1)) % h.shelves); },
  },

  doors: {
    shelfCounts: (h, _p, _st, g) => h.catOnGoods(g) !== undefined,
  },
  wetPaint: {
    shelfCounts: (h, _p, _st, g) => h.catOnGoods(g) === undefined,
  },

  // Vacuum Day. The noise is anchored like money: `v` at time `t`, falling in a straight line.
  noise: {
    onLoopStart(h, _p, st) { st.v = 0; st.t = h.s.at; st.at = NEVER; },
    onBuy(h, p, st) {
      if (h.s.at < st.at! && st.at !== NEVER) return; // it rests
      st.v = noise(p, st, h.s.at) + 1;
      st.t = h.s.at;
      if (st.v < p.limit) return;
      st.v = 0;
      st.at = h.s.at + p.rest;
      h.s.rubble.fill(1);
      for (const post of h.s.posts) h.restartKnead(post);
      h.stopPushing(p.stop);
      h.s.rec.vacuums++;
      h.tell('noise', 'vacuum');
    },
    fire(h, _p, st) { st.at = NEVER; st.v = 0; st.t = h.s.at; },
    // a round of batches, then wait until it is quiet again; always leave room for one goal item
    buyCare(h, p, st) {
      const now = noise(p, st, h.s.at);
      const go = st.at !== NEVER || now === 0 || (h.s.at === st.t && now + 2 < p.limit);
      return { from: go ? h.s.at : h.s.at + now * p.decay };
    },
    gauge: (_h, p, st, now) => ({ value: noise(p, st, now), max: p.limit }),
  },

  // Stage Fright, Reversed: no audience, no show. The audience needs one too.
  watched: {
    voids: () => ['alone'],
    catWorks: (h, _p, _st, post) => h.neighbours(post).some((q) => q.posture === 'stare' && h.works(q, 'watched')),
  },

  // Night Shift: `used` = shelves swept today.
  night: {
    voids: () => ['paid'], // every Sweep of your own is free
    onLoopStart(h, p, st) {
      st.day = !p.startNight;
      st.at = h.s.at + (st.day ? p.day : p.night);
      st.used = [];
    },
    fire(h, p, st) {
      st.day = !st.day;
      st.at! += st.day ? p.day : p.night;
      st.used = [];
      h.tell('night', st.day ? 'day' : 'night');
    },
    push: (_h, _p, st) => (st.day ? 0 : 1),
    sweepIsFree: (_h, _p, st) => st.day === true,
    blockSweep: (_h, _p, st, g, how) => (how === 'chain' ? null : !st.day ? 'night' : (st.used as number[]).includes(g) ? 'limit' : null),
    onSweep(h, _p, st, g) {
      const used = st.used as number[];
      if (!st.day || used.includes(g)) return;
      used.push(g);
      if (used.length === 3) h.s.rec.dawns3++;
    },
  },

  // ---------------------------------------------------------------- minors
  // Rival Tom takes the biggest rubble; at half power its square root stays.
  tom: {
    onLoopStart(h, p, st) { st.at = h.s.at + p.every; },
    fire(h, p, st, power) {
      st.at! += p.every;
      const { rubble } = h.s;
      const g = rubble.indexOf(Math.max(...rubble));
      if (rubble[g]! <= 1) return;
      rubble[g] = rubble[g]! ** Math.max(0, 1 - power);
      h.tell('tom', 'tom');
    },
  },

  // ---------------------------------------------------------------- laws and boons
  dash: {
    onLoopStart(_h, _p, st) { st.until = 0; st.at = NEVER; },
    onDash(h, p, st) { st.until = h.s.at + p.sec; st.at = st.until; },
    fire(_h, _p, st) { st.at = NEVER; },
    push: (h, p, st) => (h.s.at < (st.until as number) ? p.push : 1),
  },
  noSweep: {
    voids: () => ['sweep'],
    blockSweep: () => 'rule',
  },
  landing: {
    voids: () => ['charge'],
    onTopple(h, p) { h.s.zoom = Math.max(h.s.zoom, Math.min(p.cap, h.s.zoom + p.perTopple)); },
    charge: () => 0,
    zoomCap: (_h, p) => p.cap,
  },
  // Fresh Dough: how many steps the dough on each shelf has faded, and when the next one goes.
  dough: {
    voids: () => ['kneadEvery'],
    onLoopStart(h, p, st) {
      st.faded = h.s.items.map(() => 0);
      st.due = h.s.items.map(() => h.s.at + p.every);
      st.at = h.s.at + p.every;
    },
    onSweep(h, p, st, g) {
      (st.faded as number[])[g] = 0;
      (st.due as number[])[g] = h.s.at + p.every;
      st.at = Math.min(...(st.due as number[]));
      h.syncKnead();
    },
    fire(h, p, st) {
      const faded = st.faded as number[];
      const due = st.due as number[];
      for (let g = 0; g < due.length; g++) if (due[g]! <= h.s.at) due[g] = ++faded[g]! < STALE ? due[g]! + p.every : NEVER;
      st.at = Math.min(...due);
      h.syncKnead();
    },
    kneadLost: (_h, _p, st, g) => (st.faded as number[] | undefined)?.[g] ?? 0,
  },

  // ---------------------------------------------------------------- customs, capitals, Dares, Quick Calls
  // Winterland, Early Night: Zoomies never charge, each loop starts with some.
  rations: {
    voids: () => ['charge'],
    onLoopStart(h, p) { h.s.zoom = Math.max(h.s.zoom, p.perLoop + h.st.zoomStart); },
    charge: () => 0,
  },

  // Ferry Coast: half of the shelves is under water, first the upper half. The goal shelf stays dry.
  tide: {
    onLoopStart(h, p, st) { st.at = h.s.at + p.every; st.upper = true; },
    fire(h, p, st) { st.at! += p.every; st.upper = !st.upper; h.tell('tide', st.upper ? 'upper' : 'lower'); },
    shelfCounts: (h, _p, st, g) => !flooded(h, st, g),
    catWorks: (h, _p, st, post) => !flooded(h, st, h.goodsAt[post.pos]!),
    blockBuy: (h, _p, st, g) => (flooded(h, st, g) ? 'flooded' : null),
    blockSweep: (h, _p, st, g) => (flooded(h, st, g) ? 'flooded' : null),
    mark: (h, _p, st, g) => (flooded(h, st, g) ? 'flooded' : null),
    flip(_h, _p, st) { st.upper = !st.upper; },
  },

  // Echo Valley: a Sweep travels to the next shelf after a while. It keeps its direction. Several can be under way:
  // echo i reaches place to[i] at when[i] and goes on by dir[i]. All delays are equal, so the lists stay in order.
  echo: {
    onLoopStart(_h, _p, st) { st.at = NEVER; st.when = []; st.to = []; st.dir = []; },
    onSweep(h, p, st, g, _items, how) {
      if (how === 'chain') return;
      send(h, st, h.placeOf[g]!, 1, p.delay);
      if (p.down) send(h, st, h.placeOf[g]!, -1, p.delay);
    },
    fire(h, p, st) {
      const pos = (st.to as number[]).shift()!;
      const dir = (st.dir as number[]).shift()!;
      (st.when as number[]).shift();
      h.chainSweep(h.goodsAt[pos]!); // passes over empty, closed and flooded shelves
      send(h, st, pos, dir, p.delay);
      st.at = (st.when as number[])[0] ?? NEVER;
    },
  },

  itemLimit: {
    blockBuy: (h, p, _st, g) => (g !== h.top && roomLeft(h, p) <= 0 ? 'limit' : null),
    room: (h, p) => ({ left: roomLeft(h, p), all: p.perShelf * h.shelves }),
    gauge: (h, p) => ({ value: p.perShelf * h.shelves - roomLeft(h, p), max: p.perShelf * h.shelves }),
  },

  // Merry-go-round: `past` = one entry per finished loop, "|cat pos posture|cat pos posture|".
  rotation: {
    onTopple(h, p, st) {
      const now = `|${h.s.posts.map(seat).join('|')}|`;
      st.past = [...((st.past as string[] | undefined) ?? []), now].slice(-p.loops);
    },
    blockPlace: (_h, _p, st, q) => ((st.past as string[] | undefined)?.some((loop) => loop.includes(`|${seat(q)}|`)) ? 'rule' : null),
  },

  // Union Rules. `now` = who works since `since`; only time counts, not a cat that was put down by mistake.
  rest: {
    onLoopStart(h, _p, st) { st.worked = []; clockIn(h, st); },
    onPlace(h, _p, st) { clockOut(h, st); clockIn(h, st); },
    onTopple(h, _p, st) { clockOut(h, st); st.tired = st.worked; },
    blockPlace: (_h, _p, st, q) => ((st.tired as string[] | undefined)?.includes(q.cat) ? 'rule' : null),
  },

  buyStop: {
    onLoopStart(_h, _p, st) { st.last = -NEVER; },
    onBuy(h, p, st) { st.last = h.s.at; h.stopPushing(p.sec); },
    buyCare: (h, _p, st) => ({ from: h.s.at === st.last ? h.s.at : (st.last as number) + ROUND }),
  },
  buyLimit: {
    onLoopStart(_h, _p, st) { st.n = 0; },
    onBuy(h, _p, st, g) { if (g !== h.top) st.n = (st.n as number) + 1; },
    blockBuy: (h, p, st, g) => (g !== h.top && (st.n as number) >= p.perLoop ? 'limit' : null),
    buyCare: (h, p, st) => ({ from: h.s.at, left: p.perLoop - (st.n as number) }),
    gauge: (_h, p, st) => ({ value: st.n as number, max: p.perLoop }),
  },
  buyCooldown: {
    onLoopStart(_h, _p, st) { st.at = NEVER; },
    onBuy(h, p, st) { st.at = h.s.at + p.sec; },
    fire(_h, _p, st) { st.at = NEVER; },
    blockBuy: (h, _p, st) => (st.at !== NEVER && h.s.at < st.at! ? 'cooldown' : null),
    buyCare: (h) => ({ from: h.s.at, left: Infinity }),
  },

  onePosture: {
    voids: () => ['mixed', 'four'],
    blockPlace: (_h, _p, _st, q, plan) => (plan.some((x) => x.posture !== q.posture) ? 'rule' : null),
  },
  noPosture: {
    voids: (_h, p) => [p.posture, 'four'],
    blockPlace: (_h, p, _st, q) => (q.posture === p.posture ? 'rule' : null),
  },
  fixedPlan: {
    voids(h) {
      const missing = (['shove', 'knead', 'stare', 'nap'] as const).filter((x) => h.spec.fixedPlan?.every((q) => q.posture !== x));
      return missing.length ? [...missing, 'four'] : [];
    },
    blockPlace: (h, _p, _st, q) => (h.spec.fixedPlan?.some((x) => seat(x) === seat(q)) ? null : 'rule'),
  },
  exactSweeps: {
    blockSweep: (h, p) => (h.s.rec.sweeps >= p.count ? 'limit' : null),
    blockTopple: (h, p) => (h.s.rec.sweeps < p.count ? 'order' : null),
    sweepsOwed: (h, p) => p.count - h.s.rec.sweeps,
    gauge: (h, p) => ({ value: h.s.rec.sweeps, max: p.count }),
  },
  timeLimit: {
    onLoopStart(h, p, st) { st.at = h.s.at + p.sec; },
    fire(h, _p, st) { st.at = NEVER; h.lose(); },
  },

  // ---------------------------------------------------------------- Habits and stamps
  // Follow-Through: Shove effects are stronger for a while after a Sweep.
  afterSweepShove: {
    needs: ['sweep', 'shove'],
    onLoopStart(_h, _p, st) { st.until = 0; st.at = NEVER; },
    onSweep(h, p, st) { st.until = h.s.at + p.sec; st.at = st.until; },
    fire(_h, _p, st) { st.at = NEVER; }, // the deadline has passed; the house recomputes after every event
    effect: (h, p, st, post) => (post.posture === 'shove' && h.s.at < (st.until as number) ? p.mul : 1),
  },
  afterSweepCut: {
    needs: ['sweep'],
    onLoopStart(_h, _p, st) { st.until = 0; st.at = NEVER; },
    onSweep(h, p, st) { st.until = h.s.at + p.sec; st.at = st.until; },
    fire(_h, _p, st) { st.at = NEVER; },
    priceCut: (h, p, st) => (h.s.at < (st.until as number) ? p.cut : 1),
  },
  // Merry-go-round stamp. `was` = "cat posture" at the end of the last loop.
  changedPosture: {
    onTopple(h, _p, st) { st.was = h.s.posts.map((q) => `${q.cat} ${q.posture}`); },
    bonus: (_h, p, st, post) => ((st.was as string[] | undefined)?.some((x) => x.startsWith(`${post.cat} `) && x !== `${post.cat} ${post.posture}`) ? p.bonus : 1),
  },
};

const seat = (q: Placement): string => `${q.cat} ${q.pos} ${q.posture}`;

/** Tide: is this shelf in the half that is under water? Lower half = the first floor((k - 1) / 2) below the goal shelf. */
function flooded(h: House, st: RuleState, g: number): boolean {
  return g !== h.top && h.rank(g) >= (h.shelves - 1) >> 1 === st.upper;
}

/** Echo: from this place to the next one. It ends at the goal shelf and at the edges. */
function send(h: House, st: RuleState, from: number, dir: number, delay: number): void {
  const pos = from + dir;
  if (pos < 0 || pos >= h.shelves || h.goodsAt[pos] === h.top) return;
  (st.when as number[]).push(h.s.at + delay);
  (st.to as number[]).push(pos);
  (st.dir as number[]).push(dir);
  st.at = (st.when as number[])[0];
}

/** Ordered Sweeps: the place whose turn it is. With step 2 the skipped shelves follow after the others. */
function turnPlace(h: House, p: RuleParams['sweepOrder'], st: RuleState): number {
  const n = h.shelves - 1; // the goal shelf is never swept
  const turn = Math.min(st.turn as number, n - 1);
  let rank = turn * p.step;
  for (let lane = 1; rank >= n; lane++) rank = (turn - laneStart(n, p.step, lane)) * p.step + lane;
  if (p.from === 'top') rank = n - 1 - rank;
  return h.placeOf[h.top] === 0 ? rank + 1 : rank;
}
/** How many shelves the lanes before this one hold. */
function laneStart(n: number, step: number, lane: number): number {
  let sum = 0;
  for (let i = 0; i < lane; i++) sum += Math.ceil((n - i) / step);
  return sum;
}

function roomLeft(h: House, p: RuleParams['itemLimit']): number {
  let left = p.perShelf * h.shelves;
  for (const n of h.s.items) left -= n;
  return left;
}

function noise(p: RuleParams['noise'], st: RuleState, now: number): number {
  return Math.max(0, (st.v as number) - (now - (st.t as number)) / p.decay);
}

function clockIn(h: House, st: RuleState): void {
  st.now = h.s.posts.map((p: PostState) => p.cat);
  st.since = h.s.at;
}
function clockOut(h: House, st: RuleState): void {
  if (h.s.at > (st.since as number)) st.worked = [...new Set([...(st.worked as string[]), ...(st.now as string[])])];
}
