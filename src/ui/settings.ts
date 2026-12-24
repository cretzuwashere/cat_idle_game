// What belongs to this device, not to the save: looks, sound, which hints were read.
import { computed, effect, signal } from '@preact/signals';
import { setNotation, type Notation } from '../format.ts';

/** How a house is played (house/play.ts). */
export type Play = 'sweep' | 'alone' | 'own';
const isPlay = (x: unknown): x is Play => x === 'sweep' || x === 'alone' || x === 'own';

export interface Settings {
  sound: boolean;
  volume: number; // 0..1
  room: boolean; // quiet room: clock, air, a sleeping cat
  motion: 'system' | 'reduced' | 'full';
  notation: Notation;
  hints: string[]; // read already
  amount: 1 | 'max'; // items per purchase, the last choice
  play: Play; // the last answer at a door
  plays: Record<string, Play>; // the answer for these houses, by their seed, the newest last
}
const KEY = 'cat_idle_game:ui';
const FRESH: Settings = { sound: true, volume: 0.6, room: false, motion: 'system', notation: 'short', hints: [], amount: 1, play: 'sweep', plays: {} };

/** 0.6 and 0.7 had a switch (autoSeats) and one house played by hand ("household seed"). */
function plays(raw: Partial<Settings> & { autoSeats?: unknown; handSeats?: unknown }): Pick<Settings, 'play' | 'plays'> {
  const old = typeof raw.handSeats === 'string' ? /^\d+ (\d+)$/.exec(raw.handSeats)?.[1] : undefined;
  const known = Object.entries(raw.plays && typeof raw.plays === 'object' ? raw.plays : old ? { [old]: 'own' } : {});
  return { play: isPlay(raw.play) ? raw.play : raw.autoSeats === false ? 'own' : 'sweep', plays: Object.fromEntries(known.filter((x): x is [string, Play] => /^\d+$/.test(x[0]) && isPlay(x[1]))) };
}

function load(): Settings {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Settings>;
    return {
      sound: typeof raw.sound === 'boolean' ? raw.sound : FRESH.sound,
      volume: typeof raw.volume === 'number' && raw.volume >= 0 && raw.volume <= 1 ? raw.volume : FRESH.volume,
      room: raw.room === true,
      motion: raw.motion === 'reduced' || raw.motion === 'full' ? raw.motion : 'system',
      notation: raw.notation === 'scientific' || raw.notation === 'engineering' ? raw.notation : 'short',
      amount: raw.amount === 'max' ? raw.amount : 1,
      ...plays(raw),
      hints: Array.isArray(raw.hints) ? raw.hints.filter((x) => typeof x === 'string') : [],
    };
  } catch {
    return FRESH;
  }
}

export const settings = signal<Settings>(load());
export const change = (patch: Partial<Settings>): void => { settings.value = { ...settings.value, ...patch }; };

const query = matchMedia('(prefers-reduced-motion: reduce)');
const systemReduced = signal(query.matches);
query.addEventListener('change', (e) => { systemReduced.value = e.matches; });
/** true = nothing moves by itself */
export const calm = computed(() => settings.value.motion === 'reduced' || (settings.value.motion === 'system' && systemReduced.value));

effect(() => {
  setNotation(settings.value.notation);
  try { localStorage.setItem(KEY, JSON.stringify(settings.value)); } catch { /* blocked storage: the settings last until the page closes */ }
});
effect(() => { document.documentElement.dataset.motion = calm.value ? 'reduced' : 'full'; });
