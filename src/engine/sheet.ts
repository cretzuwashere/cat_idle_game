// Number sheets: base values and how mods change them. One mechanism for houses, cats and the outer game.
import type { CatSheet, Mods, Stats } from './types.ts';

/** Later than any game time, finite (survives JSON), exact as an integer. */
export const NEVER = Number.MAX_SAFE_INTEGER;

/** ECONOMY E-1 to E-3 at Pace 1. */
export const BASE_STATS: Stats = {
  push: 1,
  zoomSec: 150, zoomMin: 20, zoomBank: 2, zoomStart: 0, zoomRefill: 0, zoomPerBuy: 0,
  sweepCost: 1, chainCost: 0, chainSec: 20,
  sMul: 1, sAdd: 0, sFirst: 0, sHigh: 0, sUnderTop: 0, sStare: 0, sMax: 0.8,
  splashUp: 0, splashDown: 0, domino: 0, stacks: 0, phantom: 0, keepRubble: 0, keepMax: 0.7, pack: 0.5, keepItems: 0, vExp: 1,
  shove: 0.04, shoveCap: 60, shoveShelf: 0, shoveMemory: 0, shoveUp: 0, shoveTeam: 0,
  kneadStep: 0.3, kneadCap: 20, kneadEvery: 10, kneadStart: 0, kneadKeep: 0, kneadFree: 0, kneadPurr: 0,
  stare: 0.5, stareFar: 0, stareSelf: 0, stareShove: 0, stareStare: 0,
  napRate: 1.5, napHalf: 10, napFull: 0, napPush: 0, napPile: 0, napStare: 0,
  catItems: 0, alone: 1, perItem: 0, perItemSwept: 0, perSweep: 0, quartet: 1, oneMind: 0, dawn: 1, dawnSec: 60, earlySec: 120, lastLoop: 1,
  topCut: 1, stareCut: 1, allCut: 1, highCost: 1,
  vanSec: 100, leanAfter: 420, leanFalls: 720, leanEvery: 60, leanMul: 2,
};

/** A cat without any talent: every value means "no effect". */
export const BASE_CAT: CatSheet = {
  bonus: 1, shove: 1, kneadStep: 1, kneadEvery: 1, stare: 1, nap: 1, alone: 1, topTwo: 1, upperHalf: 1, early: 1,
  reach2: 0, shoveShelf: 0, kneadStart: 0, kneadKeep: 0, items: 0, friends: 0, sweepCost: 1, sweepRefund: 0, priceCut: 1,
  ignoreMajor: 0, copyBelow: 0,
};

export interface ModUse<T> {
  id: string;
  mods: Mods<T>;
  power: number;
}

/** power 2 doubles the distance from "no effect": add x2, mul 1.05 -> 1.10. */
const scaledMul = (m: number, power: number) => 1 + (m - 1) * power;

/** value = min(max((base + adds) * muls, ...max), ...min): the order of sources never matters. */
export function buildSheet<T extends object>(base: T, uses: readonly ModUse<T>[]): T {
  const out = { ...base } as Record<string, number>;
  const each = (op: keyof Mods<T>, fn: (key: string, v: number, power: number) => void) => {
    for (const u of uses) {
      const part = u.mods[op] as Record<string, number> | undefined;
      if (part) for (const key in part) fn(key, part[key]!, u.power);
    }
  };
  each('add', (k, v, p) => { out[k]! += v * p; });
  each('mul', (k, v, p) => { out[k]! *= scaledMul(v, p); });
  each('max', (k, v, p) => { out[k] = Math.max(out[k]!, v * p); });
  each('min', (k, v) => { out[k] = Math.min(out[k]!, v); });
  return out as T;
}

/** Which sources touch one number, for "Why this number". */
export function explainStat<T extends object>(key: keyof T, uses: readonly ModUse<T>[]): { id: string; op: keyof Mods<T>; value: number }[] {
  const out: { id: string; op: keyof Mods<T>; value: number }[] = [];
  for (const u of uses) {
    for (const op of ['add', 'mul', 'max', 'min'] as const) {
      const v = u.mods[op]?.[key] as number | undefined;
      if (v !== undefined) out.push({ id: u.id, op, value: op === 'mul' ? scaledMul(v, u.power) : op === 'min' ? v : v * u.power });
    }
  }
  return out;
}

/** The same mods, stronger or weaker (cat levels, quirk power). */
export function scaleMods<T>(mods: Mods<T>, power: number): Mods<T> {
  const map = (part: Partial<T> | undefined, fn: (v: number) => number) =>
    part && (Object.fromEntries(Object.entries(part).map(([k, v]) => [k, fn(v as number)])) as Partial<T>);
  return {
    add: map(mods.add, (v) => v * power),
    mul: map(mods.mul, (v) => scaledMul(v, power)),
    max: map(mods.max, (v) => v * power),
    min: mods.min,
  };
}
