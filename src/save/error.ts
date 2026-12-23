/** Why a save could not be read or written. */
export type SaveProblem =
  | 'damaged' // unreadable text, wrong checksum
  | 'newer' // written by a newer build
  | 'invalid' // NaN, Infinity or no game in it
  | 'unloadable' // undamaged, but the engine cannot run it
  | 'full' // storage quota
  | 'blocked' // the browser refuses storage
  | 'otherTab'; // somebody else has written this slot
export class SaveError extends Error {
  readonly problem: SaveProblem;
  constructor(problem: SaveProblem, detail = '') {
    super(`${problem} ${detail}`.trim());
    this.problem = problem;
  }
}
