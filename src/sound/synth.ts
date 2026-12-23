// Draws sounds as plain numbers. No WebAudio in here, so tests measure exactly what the player hears.
export const RATE = 32_000; // samples per second; the browser converts

/** What a recipe draws on. Times in seconds, frequencies in Hz. */
export class Tape {
  readonly data: Float32Array<ArrayBuffer>;
  private seed: number;

  constructor(seconds: number, seed: number) {
    this.data = new Float32Array(Math.ceil(seconds * RATE));
    this.seed = seed * 7919 + 1;
  }

  /** 0..1, the same for the same seed */
  random(): number {
    let t = (this.seed = (this.seed + 0x6d2b79f5) | 0);
    t = Math.imul(t ^ (t >>> 15), 1 | t);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  between(a: number, b: number): number { return a + (b - a) * this.random(); }

  /** A tone that fades by itself: china, wood, a bell. `to` = where the pitch glides, `half` = seconds to half loudness. */
  tone(at: number, hz: number, level: number, half: number, { to = hz, rise = 0.004, glide = half } = {}): this {
    let phase = 0;
    this.each(at, rise + half * 8, (t) => {
      const f = to + (hz - to) * 2 ** (-t / (glide / 4));
      phase += (2 * Math.PI * f) / RATE;
      return Math.sin(phase) * level * bell(t, rise, half);
    });
    return this;
  }

  /** Air: noise between two moving corners. For paws, fur, dust and things that slide. */
  noise(at: number, seconds: number, level: number, low: [number, number], high: [number, number], shape: (x: number) => number = hump): this {
    let a = 0;
    let b = 0;
    let c = 0;
    this.each(at, seconds, (t) => {
      const x = t / seconds;
      const kHigh = corner(high[0] + (high[1] - high[0]) * x);
      const kLow = corner(low[0] + (low[1] - low[0]) * x);
      a += kHigh * (this.random() * 2 - 1 - a); // two steps down above `high`
      b += kHigh * (a - b);
      c += kLow * (b - c); // one step down below `low`
      return (b - c) * level * shape(x);
    });
    return this;
  }

  /** Free shape: f(t) is added to what is there. */
  each(at: number, seconds: number, f: (t: number) => number): void {
    const first = Math.floor(at * RATE);
    const last = Math.min(this.data.length, first + Math.floor(seconds * RATE));
    for (let i = Math.max(0, first); i < last; i++) this.data[i]! += f((i - first) / RATE);
  }

  /** Exactly this loud at the loudest point, silent at both ends. */
  finish(peak: number, fadeOut = 0.03): Float32Array<ArrayBuffer> {
    const { data } = this;
    const fade = Math.min(data.length, Math.floor(fadeOut * RATE));
    for (let i = 0; i < fade; i++) data[data.length - 1 - i]! *= i / fade;
    data[0] = 0;
    let max = 0;
    for (const x of data) max = Math.max(max, Math.abs(x));
    if (max > 0) for (let i = 0; i < data.length; i++) data[i]! *= peak / max;
    return data;
  }
}

export const hump = (x: number) => Math.sin(Math.PI * x) ** 2;
/** quick start, long fade */
export const puff = (x: number) => Math.min(1, x * 20) * (1 - x) ** 2;
const bell = (t: number, rise: number, half: number) => (t < rise ? t / rise : 2 ** (-(t - rise) / half));
const corner = (hz: number) => 1 - Math.exp((-2 * Math.PI * hz) / RATE);
