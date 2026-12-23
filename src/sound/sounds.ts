// The sound list: small, soft things in a flat with a cat. Nobody has listened to them yet; the levels are low on purpose.
// `peak` is the loudest sample at full volume. A gentle set stays far below 1: see BUDGET in player.ts.
import { hump, puff, Tape } from './synth.ts';

export interface Sound {
  seconds: number;
  peak: number;
  /** ms before the same sound may start again */
  gap: number;
  /** how many different takes there are */
  takes: number;
  draw: (tape: Tape) => void;
}

/** One cup, glass or plate. Higher and shorter when small. */
function china(t: Tape, at: number, hz: number, level: number): void {
  for (const [ratio, part, half] of [[1, 1, 0.05], [2.32, 0.5, 0.032], [4.25, 0.22, 0.018]] as const) {
    t.tone(at, hz * ratio * t.between(0.98, 1.02), level * part, half, { rise: 0.002 });
  }
}
const thud = (t: Tape, at: number, hz: number, level: number) => {
  t.tone(at, hz * 1.7, level, 0.07, { to: hz, glide: 0.06, rise: 0.005 }).noise(at, 0.08, level * 0.8, [60, 60], [500, 200], puff);
};
/** Something falls and goes to pieces; `size` 0..3. */
function smash(t: Tape, size: number): void {
  t.noise(0, 0.14 + size * 0.04, 0.5, [200, 120], [1800, 3000]); // the paw, and the way down
  const land = 0.12 + size * 0.04;
  thud(t, land, 120 - size * 15, 0.5 + size * 0.15);
  const pieces = 4 + size * 6;
  for (let i = 0; i < pieces; i++) {
    const late = t.random() ** 1.8;
    china(t, land + late * (0.16 + size * 0.17), t.between(900, 2300 - size * 200), 0.34 * (1 - late * 0.75));
  }
  t.noise(land, 0.2 + size * 0.12, 0.6, [900, 700], [4200, 1600], puff);
}
const smashOf = (size: number): Sound => ({ seconds: 0.5 + size * 0.25, peak: 0.2 + size * 0.05, gap: 110, takes: 3, draw: (t) => smash(t, size) });

/** A cat that is pleased: breath in and out, about 25 beats a second. */
function purr(t: Tape, from: number, seconds: number, level: number): void {
  let slow = 0;
  let slower = 0;
  t.each(from, seconds, (at) => {
    slow += 0.035 * (t.random() * 2 - 1 - slow);
    slower += 0.035 * (slow - slower);
    const beat = 0.5 + 0.5 * Math.sin(2 * Math.PI * (24 + 2 * Math.sin(at * 2.2)) * at);
    const breath = 0.65 + 0.35 * Math.sin(2 * Math.PI * at * 0.45);
    return level * 9 * slower * beat ** 2 * breath * Math.min(1, at * 4, (seconds - at) * 3);
  });
}
/** Notes of a small music box. */
const notes = (t: Tape, list: number[], step: number, half = 0.22) => {
  list.forEach((hz, i) => t.tone(i * step, hz, 0.8, half, { rise: 0.008 }).tone(i * step, hz * 2, 0.16, half / 2).tone(i * step, hz * 3.01, 0.05, half / 4));
};

export const SOUNDS = {
  /** a paw against something small */
  tap: { seconds: 0.16, peak: 0.13, gap: 45, takes: 4, draw: (t) => { t.tone(0, 250, 0.7, 0.022, { to: 150 }).noise(0, 0.05, 0.6, [150, 150], [1400, 500], puff); } },
  /** a thing is put on a shelf */
  stock: { seconds: 0.28, peak: 0.11, gap: 70, takes: 4, draw: (t) => { china(t, 0.004, t.between(1050, 1350), 0.5); t.tone(0, 190, 0.45, 0.025, { to: 140 }); } },
  smash0: smashOf(0),
  smash1: smashOf(1),
  smash2: smashOf(2),
  smash3: smashOf(3),
  /** the whole wall comes down */
  topple: {
    seconds: 2.2, peak: 0.42, gap: 900, takes: 2, draw(t) {
      t.noise(0, 1.5, 0.9, [40, 40], [260, 120], (x) => hump(Math.sqrt(x)));
      for (let i = 0; i < 6; i++) thud(t, 0.1 + i * 0.16 + t.between(0, 0.05), 95 - i * 7, 0.5 + i * 0.06);
      for (let i = 0; i < 26; i++) { const x = t.random(); china(t, 0.2 + x * 1.25, t.between(700, 2000), 0.22 * (1 - x * 0.6)); }
      t.noise(0.9, 1.1, 0.35, [500, 400], [2600, 700], puff);
    },
  },
  /** a cat takes a seat */
  mrrp: {
    seconds: 0.34, peak: 0.12, gap: 260, takes: 3, draw(t) {
      const base = t.between(370, 440);
      let phase = 0;
      t.each(0, 0.26, (at) => {
        phase += (2 * Math.PI * base * (1 + 0.55 * (at / 0.26) ** 1.5)) / 32_000;
        const roll = 0.72 + 0.28 * Math.sin(2 * Math.PI * 27 * at);
        return (Math.sin(phase) + 0.35 * Math.sin(2 * phase) + 0.12 * Math.sin(3 * phase)) * roll * hump(Math.min(1, at / 0.26));
      });
    },
  },
  purr: { seconds: 1.9, peak: 0.16, gap: 2500, takes: 2, draw: (t) => purr(t, 0, 1.9, 0.6) },
  /** something new */
  chime: { seconds: 1.3, peak: 0.13, gap: 1200, takes: 1, draw: (t) => notes(t, [659.3, 987.8], 0.13) },
  /** something earned */
  reward: { seconds: 1.8, peak: 0.15, gap: 1200, takes: 1, draw: (t) => notes(t, [523.3, 659.3, 784, 1046.5], 0.11, 0.26) },
  /** a house is finished: the last piece, then a purr */
  house: { seconds: 2.9, peak: 0.2, gap: 2000, takes: 1, draw: (t) => { notes(t, [392, 523.3, 659.3], 0.15, 0.32); purr(t, 0.7, 2.1, 0.5); } },
  /** a cat pushes the Moon: it moves a little */
  nudge: { seconds: 1.4, peak: 0.24, gap: 200, takes: 3, draw: (t) => { thud(t, 0, 70, 0.7); t.noise(0.02, 1.2, 0.8, [40, 40], [180, 90], puff).tone(0.05, 196, 0.12, 0.2, { rise: 0.05 }); } },
  /** the Moon leaves the table: a long slide, silence, one soft and very large landing, and the music box */
  moon: {
    seconds: 11, peak: 0.45, gap: 11_000, takes: 1, draw(t) {
      t.noise(0, 2.6, 0.9, [40, 40], [140, 320], (x) => x ** 1.5 * (1 - x) ** 0.3);
      for (const [i, hz] of [130.8, 196, 261.6, 329.6].entries()) t.tone(0.3 + i * 0.35, hz, 0.16, 0.5, { rise: 0.9 });
      t.tone(3.6, 62, 1, 0.42, { to: 34, glide: 0.6, rise: 0.012 }).noise(3.6, 2.4, 1.2, [30, 30], [420, 60], puff);
      for (let i = 0; i < 30; i++) china(t, 3.75 + t.random() ** 1.6 * 2.6, t.between(1100, 2600), 0.07);
      [523.3, 659.3, 784, 987.8, 1046.5, 784, 1318.5].forEach((hz, i) => t.tone(5.6 + i * 0.42, hz, 0.2, 0.4, { rise: 0.01 }));
      purr(t, 7.6, 3.3, 0.35);
    },
  },
} satisfies Record<string, Sound>;
export type SoundName = keyof typeof SOUNDS;

const AMBIENT_SEC = 16;
/** An evening room: air, a clock far away, a sleeping cat. The end runs into the beginning. Off unless the player wants it. */
export function ambient(): Float32Array<ArrayBuffer> {
  const over = 2;
  const t = new Tape(AMBIENT_SEC + over, 5);
  t.noise(0, AMBIENT_SEC + over, 1, [50, 50], [240, 240], () => 0.5);
  for (let s = 0.5; s < AMBIENT_SEC; s++) t.tone(s, s % 2 < 1 ? 900 : 760, 0.012, 0.012);
  purr(t, 4, 5.5, 0.05);
  const n = AMBIENT_SEC * 32_000;
  const out = t.data.slice(0, n);
  const m = over * 32_000;
  for (let i = 0; i < m; i++) out[i] = out[i]! * Math.sqrt(i / m) + t.data[n + i]! * Math.sqrt(1 - i / m); // equal power
  let max = 0;
  for (const x of out) max = Math.max(max, Math.abs(x));
  return out.map((x) => (x * 0.035) / max);
}

export function draw(name: SoundName, take: number): Float32Array<ArrayBuffer> {
  const sound: Sound = SOUNDS[name];
  const tape = new Tape(sound.seconds, take + 1);
  sound.draw(tape);
  return tape.finish(sound.peak);
}

/** One take of a sound, or the room. */
export type Take = `${SoundName}:${number}` | 'ambient';
export function drawn(take: Take): Float32Array<ArrayBuffer> {
  if (take === 'ambient') return ambient();
  const [name, no] = take.split(':') as [SoundName, string];
  return draw(name, Number(no));
}

/** In this order they are made ready: what a new player hears first, the first take of everything, then the variations. */
const FIRST: SoundName[] = ['tap', 'stock', 'smash0', 'topple', 'mrrp', 'smash1', 'chime', 'purr', 'smash2', 'reward', 'house', 'smash3', 'nudge', 'moon'];
export const TAKES: Take[] = [0, 1, 2, 3].flatMap((no) => FIRST.filter((name) => no < SOUNDS[name].takes).map((name): Take => `${name}:${no}`));
