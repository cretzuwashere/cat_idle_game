// Long counting beside the running page: times on cards, the end of a house, seats for a card. All of it shares one budget, so that three
// answers at once cost a frame no more than one. While the player does something, or something moves, it is a small one: numbers can wait.
/** Counts on as long as `more()` says yes, at least one piece. True = nothing is left. */
export type Work = (more: () => boolean) => boolean;
interface Job { rank: () => number; hurry: () => boolean }

const SLICE = 7; // ms in one go. The piece that is running then is still finished: mostly well under a millisecond
const GAP = 16; // ms between two of them at least, so that a frame lies between...
const CALM_GAP = 8; // ...and when nobody is there to notice
const CALM = 0.5; // share of the time when nobody is there to notice
const BUSY = 0.15; // ...and while the player is busy, or an animation runs
const HIDDEN = 200; // ms in one go on a hidden page: its timers come once a second at best
const HANDS_OFF = 1500; // ms after the last touch
const ARRIVAL = 10_000; // ms after the page has come up: everything is new, and everything loads
const LOOK = 250; // ms: how often to ask whether something moves

const jobs = new Map<Work, Job>();
let timer: ReturnType<typeof setTimeout> | null = null;
let restUntil = 0;

const page = typeof document === 'undefined' || !('addEventListener' in document) ? null : document; // tests have none, or half of one
const opened = performance.now();
let touched = -Infinity;
let held = false;
const touch = (e: Event): void => {
  touched = performance.now();
  if (e.type === 'pointerdown') held = true;
  else if (e.type === 'pointerup' || e.type === 'pointercancel') held = false;
};
for (const type of ['pointerdown', 'pointerup', 'pointercancel', 'keydown', 'wheel', 'touchmove', 'scroll']) page?.addEventListener(type, touch, { capture: true, passive: true });

let looked = -Infinity;
let moving = false;
/** Does anything move that also comes to an end? Lamps that flicker for ever do not count. */
function moves(now: number): boolean {
  if (now - looked > LOOK) {
    looked = now;
    moving = page!.getAnimations().some((a) => a.playState === 'running' && a.effect?.getTiming().iterations !== Infinity);
  }
  return moving;
}
const isBusy = (now: number): boolean => !!page && !page.hidden && (held || now - touched < HANDS_OFF || now - opened < ARRIVAL || moves(now));

function run(): void {
  timer = null;
  const from = performance.now();
  const end = from + (page?.hidden ? HIDDEN : SLICE);
  const more = (): boolean => performance.now() < end;
  let hurry = false;
  try {
    do {
      const [first] = [...jobs].sort(([, a], [, b]) => a.rank() - b.rank());
      if (!first) break;
      const [work, job] = first;
      hurry ||= job.hurry();
      let done = true; // should it break, then once
      try { done = work(more); } finally { if (done) jobs.delete(work); }
    } while (more());
  } finally {
    const now = performance.now();
    const [share, gap] = isBusy(now) && !hurry ? [BUSY, GAP] : [CALM, CALM_GAP];
    restUntil = now + Math.max(gap, (now - from) * (1 / share - 1)); // a slow device also rests longer
    if (jobs.size) timer = setTimeout(run, restUntil - now);
  }
}

/**
 * Has this counted when there is time, the lowest rank first. The same work twice is counted once. Returns: never mind.
 * `hurry` = it has waited long enough: as if the player were idle.
 */
export function spare(work: Work, rank: number | (() => number), hurry: () => boolean = () => false): () => void {
  if (!jobs.has(work)) jobs.set(work, { rank: typeof rank === 'number' ? () => rank : rank, hurry });
  timer ??= setTimeout(run, Math.max(0, restUntil - performance.now()));
  return () => { jobs.delete(work); };
}
/** What comes first: the clock of the house on the screen, the line on the card of a finished one, your seats on a card that can be seen, times on cards, your seats on the others. */
export const RANK = { clock: 0, line: 1, shown: 2, cards: 3, seats: 4 } as const;
