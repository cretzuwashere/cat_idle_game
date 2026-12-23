// Long work on a copy of the game, a little at a time, so that the page keeps answering and a button can stop it.
import { countEstimates, Game, type Result, type Steps } from '../engine/index.ts';

const PIECE = 24; // ms of work, then the page has its turn
export type Deed = (g: Game) => Steps | Result | void;
export interface SliceOptions {
  now?: () => number;
  pause?: () => Promise<void>;
  /** after every slice. `g` = the copy, null while the running game still counts; houses = steps done */
  show?: (g: Game | null, steps: number) => void;
  stopped?: () => boolean;
}

/** `part` works until it is done (true) or stopped (false), and gives the page its turn after every slice. */
async function all(o: SliceOptions, show: () => void, part: (more: () => boolean) => boolean): Promise<boolean> {
  const now = o.now ?? (() => performance.now());
  const pause = o.pause ?? (() => new Promise<void>((done) => setTimeout(done)));
  for (;;) {
    if (o.stopped?.()) return false;
    const from = now();
    const done = part(() => now() - from < PIECE);
    show();
    if (done) return true;
    await pause();
  }
}

/** Cards whose times are not counted yet cannot be copied or saved without counting them all in one go: up to 9 s in Eclipse 4. */
export const counted = (g: Game, o: SliceOptions = {}): Promise<boolean> => all(o, () => o.show?.(null, 0), (more) => countEstimates(g, more));

/** The changed copy, or null when stopped. `running` is `counted`, is not touched and should stand still meanwhile. Errors of the deed are thrown. */
export async function inSlices(running: Game, deed: Deed, o: SliceOptions = {}): Promise<{ game: Game; result: Result; steps: number } | null> {
  if (!await counted(running, o)) return null;
  const game = Game.load(structuredClone(running.s));
  let steps = 0;
  const show = () => o.show?.(game, steps);
  const work = deed(game);
  let result: Result = { ok: true };
  if (work && 'next' in work) {
    const done = await all(o, show, (more) => {
      do {
        const step = work.next();
        if (step.done) { result = step.value; return true; }
        steps++;
      } while (more());
      return false;
    });
    if (!done) return null;
  } else if (work) result = work;
  if (result.ok && !await all(o, show, (more) => countEstimates(game, more))) return null;
  return { game, result, steps };
}
