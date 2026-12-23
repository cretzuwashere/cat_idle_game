// The verb of the game. One tap on Push: a swipe, one thing slides off the lowest stocked shelf, falls and breaks, "+1".
// Pictures only, the engine knows nothing of it. Everything is a pool that lives as long as the wall: a tap reads four
// boxes, copies one small drawing and starts a few transform/opacity animations. Nothing is rendered, nothing is laid out.
import type { Fx } from '../../art/index.tsx';
import { fmt } from '../../format.ts';
import { sound } from '../../sound/index.ts';
import { house } from '../bridge.ts';
import { calm } from '../settings.ts';
import { running } from './model.ts';

const FALLING = 6; // at most so many in the air
const SWIPE = 170;
const FLOOR_Y = 64 / 84; // where things stand in the drawing of a shelf

/** The pieces that move. Mounted once inside the wall. */
export function PushLayer() {
  return (
    <div class="push-fx" aria-hidden="true">
      <div class="paw-arm"><svg viewBox="0 0 120 44">
        <path d="M-10 24Q50 14 96 21" stroke="#e2b868" stroke-width="27" stroke-linecap="round" fill="none" />
        <path d="M-10 21Q50 11 96 18" stroke="#f8dc97" stroke-width="24" stroke-linecap="round" fill="none" />
        <path d="M14 7 20 32M34 5 39 30" stroke="#b4602c" stroke-width="7" stroke-linecap="round" />
        <path d="M101 11 109 12M103 19H112M101 27 109 26" stroke="#b98a4c" stroke-width="2.4" stroke-linecap="round" />
      </svg></div>
      {Array.from({ length: FALLING }, (_, i) => <svg key={i} class="drop" viewBox="-22 -42 44 44" />)}
      {Array.from({ length: FALLING }, (_, i) => <b key={-1 - i} class="plus num" />)}
    </div>
  );
}

/** The lowest shelf with something on it. At the start of a loop there is always the one saucer. */
const lowest = (): number => {
  const shelves = house.peek()?.shelves ?? [];
  return shelves.find((s) => s.items > 0)?.goods ?? shelves[0]?.goods ?? 0;
};

let turn = 0;
const busy = new WeakMap<Element, Animation>();

export function playPush(wall: HTMLElement | null, fx: Fx | null): void {
  sound.cue('tap');
  if (!wall || document.hidden) return;
  const h = running();
  const layer = wall.querySelector('.push-fx');
  const goods = lowest();
  const art = wall.querySelector<HTMLElement>(`[data-goods="${goods}"] .shelf-art`);
  if (!h || !layer || !art) return;
  const n = turn++;
  const w = wall.getBoundingClientRect();
  const a = art.getBoundingClientRect();
  const unit = art.querySelector('svg')!.getBoundingClientRect().width / 240;
  // the first few columns stand next to the paw; take them in turn, so that a burst does not look like a machine
  const things = art.querySelectorAll<SVGGElement>('.good');
  const thing = things[(n * 5) % Math.min(6, things.length || 1)];
  const box = thing?.getBoundingClientRect();
  const x = (box ? box.left + box.width / 2 : a.left + a.width * 0.42) - w.left;
  const y = (box ? box.bottom : a.top + a.height * FLOOR_Y) - w.top;
  // the floor, or what can be seen of it above the bar on a small phone
  const floor = wall.querySelector('.floor')!.getBoundingClientRect();
  const bar = wall.nextElementSibling?.getBoundingClientRect().top ?? innerHeight;
  const ground = Math.min(floor.top + floor.height * (0.3 + (n % 3) * 0.16), bar - 5) - w.top;
  // ---- nothing is read from the page below this line, or every tap would lay it out again

  const plus = layer.querySelectorAll<HTMLElement>('.plus')[n % FALLING]!;
  plus.textContent = `+${fmt(h.spec.push * h.st.push, h.spec.decades)}`;
  const up = y - (box?.height ?? 14) - 20;
  if (calm.peek()) { // the still version: the number appears where it belongs, and goes
    plus.style.transform = `translate(${x - 8 + (n % 3) * 18}px, ${up}px)`;
    plus.animate([{ opacity: 1 }, { opacity: 1, offset: 0.7 }, { opacity: 0 }], 600);
    return;
  }
  const side = x + 4 + ((n * 7) % 5) * 5;
  plus.animate([
    { transform: `translate(${side}px, ${up + 8}px) scale(.7)`, opacity: 0 },
    { transform: `translate(${side}px, ${up}px) scale(1.12)`, opacity: 1, offset: 0.16 },
    { transform: `translate(${side}px, ${up - 14}px)`, opacity: 1, offset: 0.6 },
    { transform: `translate(${side}px, ${up - 26}px)`, opacity: 0 },
  ], { duration: 620, easing: 'ease-out' });

  // who pushes: the cat of this shelf, unless she sleeps; then a paw comes in from the side
  const cat = house.peek()?.cats.find((c) => house.peek()!.shelves[c.pos]?.goods === goods);
  const seat = cat && cat.posture !== 'nap' ? art.querySelector('.seat > svg') : null;
  if (seat) {
    seat.animate([{ transform: 'translateX(4px)' }, { transform: 'translateX(13px) rotate(5deg)', offset: 0.35 }, { transform: 'none' }], { duration: SWIPE, easing: 'ease-out' });
  } else {
    const arm = layer.querySelector<HTMLElement>('.paw-arm')!;
    const at = `translateY(${y - 34 * unit}px)`;
    const reach = x - (box?.width ?? 20) / 2;
    arm.animate([
      { transform: `translateX(${reach - 128}px) ${at}`, opacity: 1 },
      { transform: `translateX(${reach - 100}px) ${at} rotate(-2deg)`, opacity: 1, offset: 0.25 },
      { transform: `translateX(${reach - 92}px) ${at} rotate(-4deg)`, opacity: 1, offset: 0.45, easing: 'ease-in' },
      { transform: `translateX(${reach - 225}px) ${at}`, opacity: 1 },
    ], SWIPE + 90);
  }

  const drop = layer.querySelectorAll<SVGElement>('.drop')[n % FALLING]!;
  if (busy.get(drop)?.playState === 'running') return; // six are in the air: the number is enough
  if (thing) {
    const copy = thing.cloneNode(true) as SVGGElement;
    copy.removeAttribute('transform');
    drop.replaceChildren(copy);
    thing.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, easing: 'steps(3, jump-both)' }); // the next one is there at once; in steps, because it repaints the shelf
  }
  const size = 44 * unit;
  if (drop.style.width !== `${size}px`) { drop.style.width = `${size}px`; drop.style.height = `${size}px`; }
  const from = { x: x - size / 2, y: y - size * (42 / 44) };
  const go = 24 + ((n * 11) % 4) * 11;
  const deep = Math.max(20, ground - y);
  const spin = n % 2 ? 150 : 95;
  const time = Math.max(300, Math.min(520, Math.sqrt(deep) * 34));
  const place = (dx: number, dy: number, turned: number) => `translate(${from.x + dx}px, ${from.y + dy}px) rotate(${turned}deg)`;
  const fall = drop.animate([
    { transform: place(0, 0, 0), opacity: 1, easing: 'ease-out' },
    { transform: place(go * 0.5, -5, 12), opacity: 1, offset: 0.24, easing: 'cubic-bezier(.45, 0, .9, .55)' },
    { transform: place(go, deep, spin), opacity: 1 },
  ], time);
  busy.set(drop, fall);
  fall.onfinish = () => {
    if (!wall.isConnected) return;
    fx?.crack(x + go, ground, goods + 1);
    sound.cue('stock', 1.5 + (n % 3) * 0.12);
  };
}
