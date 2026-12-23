export type SaveProblem = 'damaged' | 'newer' | 'invalid';
export class SaveError extends Error {
  readonly problem: SaveProblem;
  constructor(problem: SaveProblem, detail = '') {
    super(`${problem} ${detail}`.trim());
    this.problem = problem;
  }
}
