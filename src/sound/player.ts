// Plays the sounds. Silent until the first touch or key, and careful that a house that plays by itself never becomes noise.
import type { GameEvent } from '../engine/index.ts';
import { cueOf, type Cue } from './cues.ts';
import { ambient, draw, SOUNDS, type SoundName } from './sounds.ts';
import { RATE } from './synth.ts';

export interface SoundSettings {
  volume: number; // 0..1
  muted: boolean;
  ambient: boolean;
}

/** The loudest samples of everything that sounds at once add up to at most this, so the sum can never clip. */
export const BUDGET = 0.95;
export const VOICES = 6;
/** At most one sound in this many ms from things that happen by themselves, at this share of the level. */
export const AUTO_GAP = 4000;
export const AUTO_LEVEL = 0.35;
const TOUCH = 600; // ms after a touch in which events count as caused by it
const AMBIENT_PEAK = 0.035;
/** On a touch screen only the end of a touch may start audio. */
const TOUCHES = ['pointerdown', 'pointerup', 'keydown'];

export interface SoundPlayer {
  readonly settings: Readonly<SoundSettings>;
  /** For every GameEvent. `away` = part of an absence: silent. */
  play(e: GameEvent, away?: boolean): void;
  /** For things that are no event: `cue('tap')` on the Push button. */
  cue(name: SoundName, pitch?: number): void;
  set(patch: Partial<SoundSettings>): void;
  /** Waits for the first touch or key, follows the page when it is hidden. Returns the way to undo that. */
  listen(page: Document): () => void;
}

interface Options {
  context?: () => AudioContext;
  now?: () => number; // ms
}

export function createSound({ context = () => new AudioContext(), now = () => performance.now() }: Options = {}): SoundPlayer {
  const settings: SoundSettings = { volume: 0.6, muted: false, ambient: false };
  const buffers = new Map<string, AudioBuffer>();
  const lastAt = new Map<SoundName, number>();
  let voices: { until: number; peak: number; volume: GainNode }[] = [];
  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;
  let room: AudioBufferSourceNode | null = null;
  let touchedAt = -Infinity;
  let autoAt = -Infinity;
  let count = 0;

  const buffer = (key: string, make: () => Float32Array<ArrayBuffer>): AudioBuffer => {
    let b = buffers.get(key);
    if (!b) {
      const data = make();
      b = ctx!.createBuffer(1, data.length, RATE);
      b.copyToChannel(data, 0);
      buffers.set(key, b);
    }
    return b;
  };
  /** The ear hears doubling, not adding: half way up should sound half as loud. */
  const level = () => (settings.muted ? 0 : Math.min(1, Math.max(0, settings.volume)) ** 2);

  function apply(): void {
    if (!ctx || !master) return;
    master.gain.setTargetAtTime(level(), ctx.currentTime, 0.03); // no click
    if (settings.ambient && !room) {
      room = ctx.createBufferSource();
      room.buffer = buffer('ambient', ambient);
      room.loop = true;
      room.connect(master);
      room.start();
    } else if (!settings.ambient && room) {
      room.stop();
      room = null;
    }
  }

  function touch(): void {
    touchedAt = now();
    if (settings.muted) return;
    try {
      if (!ctx) {
        ctx = context();
        master = ctx.createGain();
        master.gain.value = level();
        master.connect(ctx.destination);
        apply();
      }
      if (ctx.state !== 'running') void ctx.resume().catch(() => {});
    } catch { /* no sound device: the game is complete without it */ }
  }

  function start({ sound, pitch, auto }: Cue): void {
    if (!ctx || !master || ctx.state !== 'running' || level() === 0) return;
    const t = now();
    const def = SOUNDS[sound];
    if (t - (lastAt.get(sound) ?? -Infinity) < def.gap || (auto && t - autoAt < AUTO_GAP)) return;
    const gain = auto ? AUTO_LEVEL : 1;
    const peak = def.peak * gain;
    voices = voices.filter((v) => v.until > t);
    if (sound === 'moon') { // the end of the game: everything else steps back, and it is never refused
      for (const v of voices) v.volume.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
      voices = [];
    }
    if (voices.length >= VOICES || voices.reduce((sum, v) => sum + v.peak, AMBIENT_PEAK + peak) > BUDGET) return;
    lastAt.set(sound, t);
    if (auto) autoAt = t;
    const take = count++ % def.takes;
    const source = ctx.createBufferSource();
    source.buffer = buffer(`${sound}:${take}`, () => draw(sound, take));
    const rate = pitch * (0.97 + 0.012 * (count % 6)); // never twice the same
    source.playbackRate.value = rate;
    const volume = ctx.createGain();
    volume.gain.value = gain;
    source.connect(volume).connect(master);
    source.onended = () => { source.disconnect(); volume.disconnect(); };
    source.start();
    voices.push({ until: t + (def.seconds / rate) * 1000 + 50, peak, volume });
  }

  return {
    settings,
    play(e, away = false) {
      const cue = away ? null : cueOf(e, now() - touchedAt < TOUCH);
      if (cue) start(cue);
    },
    cue: (name, pitch = 1) => start({ sound: name, pitch, auto: false }),
    set(patch) {
      Object.assign(settings, patch);
      apply();
    },
    listen(page) {
      const hide = () => {
        if (page.hidden) void ctx?.suspend().catch(() => {});
        else if (ctx) void ctx.resume().catch(() => {});
      };
      for (const type of TOUCHES) page.addEventListener(type, touch, true);
      page.addEventListener('visibilitychange', hide);
      return () => {
        for (const type of TOUCHES) page.removeEventListener(type, touch, true);
        page.removeEventListener('visibilitychange', hide);
      };
    },
  };
}
