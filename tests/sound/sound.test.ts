// Nobody here can listen, so the tests measure: loudness, length, clipping, silence at both ends, and how often anything sounds.
import { describe, expect, it } from 'vitest';
import type { GameEvent } from '../../src/engine/index.ts';
import { AUTO_GAP, BUDGET, createSound, VOICES } from '../../src/sound/player.ts';
import { ambient, draw, SOUNDS, type Sound, type SoundName } from '../../src/sound/sounds.ts';
import { RATE } from '../../src/sound/synth.ts';

const names = Object.keys(SOUNDS) as SoundName[];
const peakOf = (x: Float32Array) => x.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
const rms = (x: Float32Array) => Math.sqrt(x.reduce((s, v) => s + v * v, 0) / x.length);

describe('every sound, every take', () => {
  it.each(names)('%s: finite, at its level, within its time, silent at both ends, no hum', (name) => {
    const def: Sound = SOUNDS[name];
    for (let take = 0; take < def.takes; take++) {
      const x = draw(name, take);
      expect(x.every(Number.isFinite)).toBe(true);
      expect(peakOf(x)).toBeCloseTo(def.peak, 5);
      expect(x.length / RATE).toBeCloseTo(def.seconds, 3);
      expect(Math.abs(x[0]!)).toBeLessThan(0.001);
      expect(Math.abs(x[x.length - 1]!)).toBeLessThan(0.001);
      expect(Math.abs(x.reduce((s, v) => s + v, 0) / x.length)).toBeLessThan(0.005); // no constant offset
      expect(rms(x)).toBeGreaterThan(0.002); // there is something to hear
      expect(rms(x)).toBeLessThan(0.12);
      expect(draw(name, take)).toEqual(x); // the same take sounds the same
    }
  });

  it('is conservative: nothing above half of full scale', () => {
    for (const name of names) expect(SOUNDS[name].peak).toBeLessThanOrEqual(0.5);
  });

  it('a bigger pile is louder and longer', () => {
    const sizes = (['smash0', 'smash1', 'smash2', 'smash3'] as const).map((n) => draw(n, 0));
    for (let i = 1; i < 4; i++) {
      expect(peakOf(sizes[i]!)).toBeGreaterThan(peakOf(sizes[i - 1]!));
      expect(sizes[i]!.length).toBeGreaterThan(sizes[i - 1]!.length);
    }
  });

  it('is soft: most of the energy lies below 5 kHz', () => {
    for (const name of names) {
      const x = draw(name, 0);
      // first difference = weight on high frequencies; white noise would give 2, a tone of 5 kHz about 0.89
      let diff = 0;
      for (let i = 1; i < x.length; i++) diff += (x[i]! - x[i - 1]!) ** 2;
      expect(diff / x.reduce((s, v) => s + v * v, 0), name).toBeLessThan(0.89);
    }
  });

  it('the room is very quiet and its loop has no seam', () => {
    const x = ambient();
    expect(x.every(Number.isFinite)).toBe(true);
    expect(peakOf(x)).toBeLessThan(0.036);
    let step = 0;
    for (let i = 1; i < x.length; i++) step = Math.max(step, Math.abs(x[i]! - x[i - 1]!));
    expect(Math.abs(x[0]! - x[x.length - 1]!)).toBeLessThanOrEqual(step);
  });
});

// ---------------------------------------------------------------- the player on a stage of cardboard
/** `gain` is live: a voice that was faded out counts as gone, its last 50 ms are not measured */
interface Played { at: number; data: Float32Array; rate: number; readonly gain: number }
function stage() {
  const clock = { ms: 0 };
  const played: Played[] = [];
  let contexts = 0;
  const context = () => {
    contexts++;
    const node = () => ({ connect: (x: unknown) => x, disconnect() {} });
    return {
      state: 'running', currentTime: 0, destination: {}, resume: async () => {}, suspend: async () => {},
      createGain: () => ({ ...node(), gain: { value: 1, setTargetAtTime(v: number) { this.value = v; } } }),
      createBuffer: (_c: number, n: number) => ({ data: new Float32Array(n) as Float32Array, copyToChannel(d: Float32Array) { this.data = d; } }),
      createBufferSource() {
        const s = {
          buffer: null as { data: Float32Array } | null, playbackRate: { value: 1 }, loop: false, onended: null, to: null as { gain?: { value: number } } | null,
          connect(x: { gain?: { value: number } }) { s.to = x; return x; }, disconnect() {}, stop() {},
          start() {
            const volume = s.to!.gain!;
            if (!s.loop) played.push({ at: clock.ms, data: s.buffer!.data, rate: s.playbackRate.value, get gain() { return volume.value; } });
          },
        };
        return s;
      },
    } as unknown as AudioContext;
  };
  const sound = createSound({ context, now: () => clock.ms });
  const page = Object.assign(new EventTarget(), { hidden: false }) as unknown as Document;
  sound.listen(page);
  const touch = () => page.dispatchEvent(new Event('pointerdown'));
  return { clock, played, sound, touch, contexts: () => contexts };
}
const T = { hh: 0 as const, t: 0 };
const buy = (auto: boolean): GameEvent => ({ type: 'buy', goods: 1, count: 1, auto, ...T });
const sweep = (how: 'player' | 'auto' | 'chain', items = 20): GameEvent => ({ type: 'sweep', goods: 2, items, gain: 2, how, ...T });
const topple = { type: 'topple', loop: 1, record: {}, upstairs: false, ...T } as unknown as GameEvent;

/** All voices added up as the loudspeaker gets them at full volume. */
function mix(played: Played[], seconds: number): Float32Array {
  const out = new Float32Array(seconds * RATE);
  for (const p of played) {
    const from = Math.floor((p.at / 1000) * RATE);
    for (let i = 0; i * p.rate < p.data.length - 1 && from + i < out.length; i++) out[from + i]! += p.data[Math.floor(i * p.rate)]! * p.gain;
  }
  return out;
}

describe('player', () => {
  it('nothing exists before the first touch, and nothing is played for what happened earlier', () => {
    const { sound, played, touch, contexts } = stage();
    sound.play(sweep('player'));
    expect(contexts()).toBe(0);
    touch();
    expect(contexts()).toBe(1);
    expect(played).toHaveLength(0);
    sound.play(sweep('player'));
    expect(played).toHaveLength(1);
  });

  it('muted: no sound, and not even a sound device is opened', () => {
    const { sound, played, touch, contexts } = stage();
    sound.set({ muted: true });
    touch();
    sound.cue('tap');
    expect(contexts()).toBe(0);
    sound.set({ muted: false, volume: 0 });
    touch();
    sound.cue('tap');
    expect(played).toHaveLength(0);
  });

  it('an absence is silent', () => {
    const { sound, played, touch } = stage();
    touch();
    for (const e of [sweep('player'), topple, { type: 'seen', id: 'x', t: 0 } as GameEvent]) sound.play(e, true);
    expect(played).toHaveLength(0);
  });

  it('an hour of three fully automatic households: a few quiet sounds a minute, never clipping', () => {
    const { sound, played, touch, clock } = stage();
    touch();
    clock.ms = 10_000;
    for (let i = 0; i < 36_000; i++) {
      clock.ms += 100;
      for (let hh = 0; hh < 3; hh++) {
        sound.play(buy(true));
        if (i % 7 === hh) sound.play(sweep('auto'));
        if (i % 11 === hh) sound.play(sweep('chain'));
        if (i % 600 === hh) sound.play(topple);
      }
    }
    expect(played.length).toBeGreaterThan(100);
    expect(played.length).toBeLessThanOrEqual(3_600_000 / AUTO_GAP + 1);
    expect(Math.max(...played.map((p) => p.gain * peakOf(p.data)))).toBeLessThan(0.16);
    expect(peakOf(mix(played.filter((p) => p.at < 130_000), 130))).toBeLessThan(0.3);
  });

  it('a player who hits everything at once: voices are limited and the sum never clips', () => {
    const { sound, played, touch, clock } = stage();
    const all: GameEvent[] = [
      buy(false), sweep('player', 1), sweep('player', 8), sweep('player', 20), sweep('player', 50), topple, sweep('auto'),
      { type: 'seen', id: 'x', t: 0 }, { type: 'moonFalls', t: 0 }, { type: 'runEnd', t: 0, kind: 'litter', index: 1 },
    ];
    for (let i = 0; i < 1500; i++) {
      clock.ms += 20;
      touch();
      sound.cue('tap');
      for (const e of all) sound.play(e);
      const now = played.filter((p) => p.gain > 0 && clock.ms - p.at < (p.data.length / RATE / p.rate) * 1000);
      expect(now.length).toBeLessThanOrEqual(VOICES);
    }
    expect(played.length).toBeGreaterThan(50);
    expect(peakOf(mix(played, 31))).toBeLessThanOrEqual(BUDGET);
  });

  it('the last scene is heard whatever else is going on', () => {
    const { sound, played, touch } = stage();
    touch();
    for (const name of ['topple', 'smash3', 'house'] as const) sound.cue(name);
    sound.play({ type: 'moonFalls', t: 0 });
    expect(played.at(-1)!.data.length / RATE).toBeCloseTo(SOUNDS.moon.seconds, 3);
    expect(played.map((p) => p.gain)).toEqual([0, 0, 1]); // the third was already over the budget
  });

  it('twenty things unlocked in one moment ring once', () => {
    const { sound, played, touch } = stage();
    touch();
    for (let i = 0; i < 20; i++) sound.play({ type: 'seen', id: `x${i}`, t: 0 });
    expect(played).toHaveLength(1);
  });

  it('a machine without sound does not disturb the game', () => {
    const sound = createSound({ context: () => { throw new Error('no device'); } });
    const page = Object.assign(new EventTarget(), { hidden: false }) as unknown as Document;
    const stop = sound.listen(page);
    page.dispatchEvent(new Event('keydown'));
    page.dispatchEvent(new Event('visibilitychange'));
    expect(() => { sound.cue('tap'); sound.play(topple); sound.set({ ambient: true }); }).not.toThrow();
    stop();
  });
});
