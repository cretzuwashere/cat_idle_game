// Draws the falling pieces beside the page: a canvas that changes in the page costs a whole frame of the main thread every time.
import { painter, type Job } from './fx-draw.ts';

export type Letter = { id: number; canvas: OffscreenCanvas } | { id: number; job: Job };
const layers = new Map<number, (job: Job) => void>();

addEventListener('message', ({ data }: MessageEvent<Letter>) => {
  if ('canvas' in data) { layers.set(data.id, painter(data.canvas)); return; }
  layers.get(data.id)?.(data.job);
  if (data.job.do === 'stop') layers.delete(data.id);
});
(globalThis as unknown as { postMessage(x: unknown): void }).postMessage('ready');
