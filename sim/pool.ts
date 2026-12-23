// Many independent jobs on several threads. A job file says once
//   const run = parallel('name', import.meta.url, (input: In): Out => ...)
// and calls run(inputs) from its command line part, which must stand inside `if (isMain(import.meta.url))`.
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';

/** Two cores stay free for the person at the machine. PTM_THREADS = fewer, when several scripts run at once. */
export const THREADS = Math.max(1, Math.min(Number(process.env.PTM_THREADS ?? 14), availableParallelism() - 2));

export const isMain = (url: string): boolean => isMainThread && process.argv[1] === fileURLToPath(url);

export interface RunOptions<Out> {
  threads?: number;
  /** as results arrive, in any order */
  onDone?: (out: Out, index: number, left: number) => void;
}

export function parallel<In, Out>(name: string, url: string, work: (input: In) => Out): (inputs: In[], o?: RunOptions<Out>) => Promise<Out[]> {
  if (!isMainThread && (workerData as { job?: string } | null)?.job === name) {
    parentPort!.on('message', ({ i, input }: { i: number; input: In }) => {
      try {
        parentPort!.postMessage({ i, out: work(input) });
      } catch (e) {
        parentPort!.postMessage({ i, error: `${(e as Error).stack ?? e}\ninput: ${JSON.stringify(input)?.slice(0, 600)}` });
      }
    });
  }
  return (inputs, { threads = THREADS, onDone } = {}) => new Promise((resolve, reject) => {
    const out: Out[] = new Array(inputs.length);
    let next = 0;
    let left = inputs.length;
    if (!left) { resolve(out); return; }
    const workers = Array.from({ length: Math.min(threads, inputs.length) }, () => new Worker(new URL(url), { workerData: { job: name } }));
    const end = () => { for (const w of workers) void w.terminate(); };
    for (const w of workers) {
      const give = () => { if (next < inputs.length) { w.postMessage({ i: next, input: inputs[next] }); next++; } };
      w.on('message', (m: { i: number; out: Out; error?: string }) => {
        if (m.error) { end(); reject(new Error(m.error)); return; }
        out[m.i] = m.out;
        left--;
        onDone?.(m.out, m.i, left);
        if (left) give();
        else { end(); resolve(out); }
      });
      w.on('error', (e) => { end(); reject(e); });
      give();
    }
  });
}

export const median = (list: readonly number[]): number => quantile(list, 0.5);
export function quantile(list: readonly number[], q: number): number {
  const s = [...list].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(s.length * q))] ?? NaN;
}
export const mean = (list: readonly number[]): number => list.reduce((a, b) => a + b, 0) / list.length;
