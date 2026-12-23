// How the time of a loop answers to push in real houses with the kit of whole games: medians of 192 loops of saved games, each repeated with
// 19 pushes (sim/tmp-curve.ts). Decades of push to spare against a loop of 300 s -> seconds of house time.
export const LEAN_300: readonly (readonly [spare: number, sec: number])[] = [
  [-6.2, 720], [-5, 636], [-4, 564], [-3.5, 530], [-3, 499], [-2.5, 473], [-2, 448], [-1.5, 419], [-1, 392], [-0.75, 379], [-0.5, 360], [-0.25, 343],
  [0, 300], [0.25, 248], [0.5, 214], [0.75, 192], [1, 169], [1.5, 142], [2, 122], [2.5, 109], [3, 100], [4, 82], [5, 68], [6, 63],
];
export const LEAN_420: readonly (readonly [spare: number, sec: number])[] = [
  [-6, 800], [-5, 739], [-4, 672], [-3.5, 642], [-3, 609], [-2.5, 581], [-2, 549], [-1.5, 512], [-1, 485], [-0.75, 464], [-0.5, 442], [-0.25, 385],
  [0, 300], [0.25, 246], [0.5, 213], [0.75, 191], [1, 174], [1.5, 142], [2, 120], [2.5, 108], [3, 99], [4, 82], [5, 68], [6, 63],
];
type Curve = typeof LEAN_300;
/** Decades to spare in a loop of so many seconds. */
export function spareOn(curve: Curve, sec: number): number {
  if (sec >= curve[0]![1]) return curve[0]![0] - (sec - curve[0]![1]) / 17; // the tower falls
  for (let i = 1; i < curve.length; i++) {
    const [s1, t1] = curve[i - 1]!, [s2, t2] = curve[i]!;
    if (sec >= t2) return s1 + ((s2 - s1) * Math.log(t1 / sec)) / Math.log(t1 / t2);
  }
  return curve.at(-1)![0];
}
export function secOn(curve: Curve, spare: number): number {
  if (spare <= curve[0]![0]) return curve[0]![1] + (curve[0]![0] - spare) * 7;
  for (let i = 1; i < curve.length; i++) {
    const [s1, t1] = curve[i - 1]!, [s2, t2] = curve[i]!;
    if (spare <= s2) return t1 * (t2 / t1) ** ((spare - s1) / (s2 - s1));
  }
  return curve.at(-1)![1];
}
