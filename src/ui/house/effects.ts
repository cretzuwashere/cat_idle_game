// Things that move because something happened. Driven by events only, transform and opacity only, silent in calm mode.
import type { Fx } from '../../art/index.tsx';
import type { GameEvent } from '../../engine/index.ts';
import { calm } from '../settings.ts';

let layer: Fx | null = null;
export const attachFx = (fx: Fx | null): void => { layer = fx; };
const last = new Map<string, number>();
/** at most one of a kind per 180 ms, or automation would keep the whole wall shaking */
const often = (key: string): boolean => {
  const now = performance.now();
  if (now - (last.get(key) ?? -1e9) < 180) return true;
  last.set(key, now);
  return false;
};

export function playEvent(e: GameEvent, wall: HTMLElement): void {
  if (calm.peek() || document.hidden) return;
  const shelf = (goods: number) => wall.querySelector<HTMLElement>(`[data-goods="${goods}"] .shelf-art`);
  /** where the goods of a shelf stand, in the pixels of the layer */
  const spot = (goods: number) => {
    const [a, b] = [shelf(goods)?.getBoundingClientRect(), wall.getBoundingClientRect()];
    return a && { x: a.left - b.left + a.width * 0.6, y: a.top - b.top + a.height * 0.6 };
  };
  if (e.type === 'buy') {
    if (!often(`buy${e.goods}`)) shelf(e.goods)?.animate([{ transform: 'translateY(-5px)' }, { transform: 'none' }], { duration: 240, easing: 'cubic-bezier(.34,1.5,.6,1)' });
  } else if (e.type === 'sweep') {
    const at = spot(e.goods);
    if (at) layer?.smash(at.x, at.y, e.goods + 1, e.items);
    shelf(e.goods)?.animate([{ transform: 'none' }, { transform: 'translateX(7px) rotate(.6deg)' }, { transform: 'translateX(-3px)' }, { transform: 'none' }], { duration: 380 });
  } else if (e.type === 'topple') {
    layer?.topple(wall.querySelectorAll('.shelf').length);
    wall.querySelector('.shelves')?.animate(
      [{ transform: 'none', opacity: 1 }, { transform: 'translate(10px, 26px) rotate(1.6deg)', opacity: 0.25, offset: 0.45 }, { transform: 'translateY(-14px)', opacity: 0.6, offset: 0.55 }, { transform: 'none', opacity: 1 }],
      { duration: 700, easing: 'ease-in-out' },
    );
  }
}
