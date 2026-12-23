// Saves at the milestones of the game, played by the active bot. The data is written by sim/checkpoints.ts.
import type { GameState } from '../engine/index.ts';

export interface Checkpoint {
  /** never changes between builds of the data: 'house1-topple-3', 'town-4', 'moon-8' */
  id: string;
  /** heading in a list */
  group: string;
  name: string;
  /** game hours the bot needed to get here */
  hours: number;
  /** JSON of GameState, raw deflate, base64 */
  data: string;
}

/** About 200 kB of data, so it is only loaded when somebody opens the list. */
export const listCheckpoints = async (): Promise<Checkpoint[]> => (await import('./checkpoints.gen.ts')).CHECKPOINTS;

/** A new copy on every call, because `Game.load` takes ownership. For a session: `openImport(encode(state, Date.now()))`. */
export async function openCheckpoint(c: Checkpoint): Promise<GameState> {
  const packed = Uint8Array.from(atob(c.data), (x) => x.charCodeAt(0));
  const plain = new Blob([packed]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return JSON.parse(await new Response(plain).text()) as GameState;
}
