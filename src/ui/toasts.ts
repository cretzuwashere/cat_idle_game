// Short messages. At most two at a time; the same `key` replaces its message instead of stacking.
import { signal } from '@preact/signals';

export interface Toast {
  /** refused: why a tap did nothing. news: something new appeared. good: something went well. alert: needs attention. */
  kind: 'refused' | 'news' | 'good' | 'alert';
  text: string;
  title?: string;
  key?: string;
  ms?: number;
}
export const toasts = signal<(Toast & { id: number })[]>([]);
let last = 0;

export function toast(t: Toast): void {
  const id = ++last;
  const rest = toasts.value.filter((x) => !t.key || x.key !== t.key);
  toasts.value = [...rest, { ...t, id }].slice(-2);
  setTimeout(() => closeToast(id), t.ms ?? (t.kind === 'refused' ? 2400 : 5000));
}
export const closeToast = (id: number): void => { toasts.value = toasts.value.filter((x) => x.id !== id); };
