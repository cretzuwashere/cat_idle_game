// Short messages, all in one quiet place and one at a time. Two kinds of sender:
//   toast()  the answer to a tap: shown at once, takes the place of whatever is there
//   tell()   news of the game: 3 s each, one after the other, never while something big happens
// A refused purchase or Sweep has no message at all: its button shakes (bridge.ts, house/Shelf.tsx).
import { computed, effect, signal } from '@preact/signals';

export interface Toast {
  /** refused: why a tap did nothing. news: something new appeared. good: something went well. alert: needs attention. */
  kind: 'refused' | 'news' | 'good' | 'alert';
  text: string;
  title?: string;
  key?: string;
  ms?: number;
}
type Kept = Toast & { id: number };
const NEWS_MS = 3000;
const WAITING = 5; // more than that is not news, it is noise

/** true while a Topple or a falling house is on screen */
export const quiet = signal(false);
/** true while a hint stands where the news would be */
export const hinting = signal(false);
/** open dialogs: news would lie over their buttons */
export const dialogs = signal(0);

const answer = signal<Kept | null>(null);
const news = signal<Kept[]>([]);
/** The one message on screen. */
export const message = computed<Kept | null>(() => (quiet.value ? null : answer.value ?? (hinting.value || dialogs.value > 0 ? null : news.value[0] ?? null)));
let last = 0;

export function toast(t: Toast): void { answer.value = { ...t, id: ++last }; }

export function tell(t: Toast): void {
  const [now, ...rest] = news.value;
  const same = rest.find((x) => t.key && x.key === t.key);
  if (same) news.value = [now!, ...rest.map((x) => (x === same ? { ...x, text: `${x.text}, ${t.text}` } : x))];
  else news.value = [...news.value, { ...t, id: ++last }].slice(0, WAITING);
}
export const dropNews = (): void => { news.value = []; };

export function closeToast(id: number): void {
  if (answer.value?.id === id) answer.value = null;
  news.value = news.value.filter((x) => x.id !== id);
}
// the time runs only while it can be read
effect(() => {
  const m = message.value;
  if (!m) return;
  const long = m === answer.peek() ? m.ms ?? (m.kind === 'refused' ? 2400 : 4000) : m.ms ?? NEWS_MS;
  const timer = setTimeout(() => closeToast(m.id), long);
  return () => clearTimeout(timer);
});
