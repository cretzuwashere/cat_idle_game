// What the report of a finished house needs and the engine does not keep: the best income, and the news that came with the end.
import { effect, signal } from '@preact/signals';
import { useEffect } from 'preact/hooks';
import { House, type GameEvent } from '../../engine/index.ts';
import { frame, game, onGame } from '../bridge.ts';
import { toStep } from './steps.ts';

export interface Rise { from: number; to: number; most: number; decades: number }
export const rise = signal<Rise | null>(null);
/** Everything that happened since the front house fell, until the next one starts. */
export const news = signal<GameEvent[]>([]);
const NEWS = new Set<GameEvent['type']>(['seen', 'achievement', 'level']);

let best = { house: '', income: 0 };
/** The highest income of the front house so far. A stopped house does not lower it, a reload starts again. */
export function watch(): void {
  const h = game().houses[0];
  if (!h) return;
  const house = `${game().s.seed} ${h.spec.seed} ${h.spec.address}`;
  if (best.house !== house) best = { house, income: 0 };
  best.income = Math.max(best.income, h.income / h.spec.pace);
}

let recent: GameEvent[] = [];
let over = false;
export function hear(e: GameEvent): void {
  if (e.type === 'topple' && e.hh === 0) watch(); // the last moment of the loop, before the shelves are empty
  if (e.type === 'houseStart' && e.hh === 0) { over = false; recent = []; news.value = []; rise.value = null; return; }
  if (NEWS.has(e.type) || (e.type === 'houseEnd' && e.hh !== 0)) {
    recent = [...recent.filter((x) => over || x.t === e.t), e]; // an achievement can arrive just before the end that brought it
    if (over) news.value = recent;
  }
  if (e.type !== 'houseEnd' || e.hh !== 0) return;
  over = true;
  toStep('result');
  recent = recent.filter((x) => x.t === e.t);
  news.value = recent;
  const spec = game().ended[0]?.spec;
  rise.value = !spec || e.left ? null
    : { from: House.start(spec).income / spec.pace, to: best.income, most: Math.max(0, ...e.log.map((l) => l.maxItems)), decades: spec.decades };
}

/** Listens as long as the app is on screen. */
export function Recorder() {
  useEffect(() => {
    const stop = [onGame(hear), effect(() => { frame.value; watch(); })];
    return () => stop.forEach((f) => f());
  }, []);
  return null;
}
