// Small building blocks for sanitize(). A Check returns the value, a repaired value, or undefined = beyond repair;
// then the container decides: an object takes its default, a list or record drops the entry.
// Valid input comes back equal, so a healthy save is never changed. Every change is logged.

export interface Log {
  repairs: string[];
  /** fields nobody has written a rule for; they are kept */
  unknown: string[];
}
export interface Check<T> {
  (v: unknown, path: string, log: Log): T | undefined;
  optional?: boolean;
}

const has = (o: object, k: string) => Object.hasOwn(o, k);
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

function note(log: Log, path: string, what: string): void {
  if (log.repairs.length < 1000) log.repairs.push(`${path}: ${what}`);
}

/** A finite number. What should not be negative is lifted to `min`; anything else out of range is beyond repair. */
export const num = (min: number, max: number, whole = false): Check<number> => (v, path, log) => {
  if (typeof v !== 'number' || !(v <= max) || (v < min && min < 0)) return undefined;
  const fixed = Math.max(min, whole ? Math.trunc(v) : v);
  if (fixed !== v) note(log, path, `${v} -> ${fixed}`);
  return fixed;
};
export const int = (min: number, max: number) => num(min, max, true);
export const bool: Check<boolean> = (v) => (typeof v === 'boolean' ? v : undefined);
export const text: Check<string> = (v) => (typeof v === 'string' && v.length <= 200 ? v : undefined);
export const oneOf = <T extends string>(...all: T[]): Check<T> => (v) => (all.includes(v as T) ? (v as T) : undefined);
/** A key of a content table. */
export const id = <Id extends string>(...tables: Record<Id, unknown>[]): Check<Id> => (v) =>
  typeof v === 'string' && tables.some((t) => has(t, v)) ? (v as Id) : undefined;

export const orNull = <T>(check: Check<T>): Check<T | null> => (v, path, log) => {
  if (v === null) return null;
  const x = check(v, path, log);
  if (x === undefined && v !== undefined) note(log, path, 'dropped');
  return x ?? null;
};
/** May be missing. */
export function opt<T>(check: Check<T>): Check<T | undefined> {
  const c: Check<T | undefined> = (v, path, log) => (v === undefined ? undefined : check(v, path, log));
  c.optional = true;
  return c;
}

export const list = <T>(check: Check<T>, unique = false): Check<T[]> => (v, path, log) => {
  if (!Array.isArray(v)) return undefined;
  const out: T[] = [];
  v.forEach((x: unknown, i) => {
    const y = check(x, `${path}.${i}`, log);
    if (y === undefined || (unique && out.includes(y))) note(log, `${path}.${i}`, 'dropped');
    else out.push(y);
  });
  return out;
};

/** One entry per place, always `length` long; bad or missing entries become `fill`. */
export const row = <T>(check: Check<T>, length: number, fill: T): Check<T[]> => (v, path, log) => {
  if (!Array.isArray(v)) return undefined;
  if (v.length > length) note(log, path, 'too long');
  return Array.from({ length }, (_, i) => {
    const y = v[i] === undefined ? undefined : check(v[i], `${path}.${i}`, log);
    if (y === undefined && v[i] !== undefined) note(log, `${path}.${i}`, 'default');
    return y ?? fill;
  });
};

export const record = <K extends string, T>(key: Check<K>, check: Check<T>): Check<Record<K, T>> => (v, path, log) => {
  if (!isObject(v)) return undefined;
  const out = {} as Record<K, T>;
  for (const k of Object.keys(v)) {
    const y = k !== '__proto__' && key(k, path, log) !== undefined ? check(v[k], `${path}.${k}`, log) : undefined;
    if (y === undefined) note(log, `${path}.${k}`, 'dropped');
    else out[k as K] = y;
  }
  return out;
};

/** Anything without impossible numbers. For fields this build does not know: they are kept, not judged. */
export const plain: Check<unknown> = (v, path, log) => {
  if (typeof v === 'number') return Number.isFinite(v) ? v : undefined;
  if (Array.isArray(v)) return list(plain)(v, path, log);
  if (isObject(v)) return record(text, plain)(v, path, log);
  return v;
};

export type Fields<T> = { [K in keyof T]?: Check<T[K]> };
/** A missing field is filled in silently (the save is older than the field), a bad one is replaced and logged. */
export const obj = <T extends object>(fields: Fields<T>, defaults: () => Partial<T> = () => ({})): Check<T> => (v, path, log) => {
  if (!isObject(v)) return undefined;
  const out: Record<string, unknown> = {};
  let spare: Record<string, unknown> | null = null;
  const names = new Set([...Object.keys(v), ...Object.keys(fields)]);
  for (const k of names) {
    if (k === '__proto__') continue;
    const check: Check<unknown> = has(fields, k) ? (fields as Record<string, Check<unknown>>)[k]! : plain;
    const y = check(v[k], `${path}.${k}`, log);
    if (!has(fields, k)) log.unknown.push(`${path}.${k}`);
    if (y !== undefined) { out[k] = y; continue; }
    if (v[k] !== undefined) note(log, `${path}.${k}`, 'default');
    if (check.optional || !has(fields, k)) continue;
    spare ??= defaults() as Record<string, unknown>;
    if (spare[k] === undefined) return undefined; // needed, and nobody can say what it was
    out[k] = spare[k];
  }
  return out as T;
};

/** Tagged union: the field `kind` picks the check. */
export const byKind = <T extends { kind: string }>(kinds: { [K in T['kind']]: Check<Extract<T, { kind: K }>> }): Check<T> => (v, path, log) => {
  if (!isObject(v) || typeof v.kind !== 'string' || !has(kinds, v.kind)) return undefined;
  return (kinds as Record<string, Check<unknown>>)[v.kind]!(v, path, log) as T | undefined;
};
