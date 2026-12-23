// Seeded randomness without stored generator state. A draw is addressed by what it is for, for example
// rng(seed, 'draft', 3, 0), so the order in which things happen can never shift another draw. Integer maths only:
// Math.pow and friends may differ between browsers, these do not.

/** 32-bit hash of any mix of numbers and strings (FNV-1a with a final mix). */
export function hash(...key: (number | string)[]): number {
  let h = 0x811c9dc5;
  for (const part of key) {
    const text = String(part);
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
    h = Math.imul(h ^ 0xff, 0x01000193); // separator: ('a','b') differs from ('ab')
  }
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

export interface Rng {
  /** integer in 0..n-1 */
  int(n: number): number;
  /** up to n different items, in drawn order */
  sample<T>(list: readonly T[], n: number): T[];
}

/** mulberry32 seeded by hash(...key). */
export function rng(...key: (number | string)[]): Rng {
  let a = hash(...key);
  const next = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return (t ^ (t >>> 14)) >>> 0;
  };
  const int = (n: number) => next() % n; // bias below 1e-6 for our list sizes
  return {
    int,
    sample(list, n) {
      const rest = [...list];
      const out = [];
      while (out.length < n && rest.length) out.push(rest.splice(int(rest.length), 1)[0]!);
      return out;
    },
  };
}
