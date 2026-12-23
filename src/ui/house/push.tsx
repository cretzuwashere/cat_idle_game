// The verb of the game. One tap on Push: a swipe, one thing slides off the lowest stocked shelf, falls and breaks, "+1".
// Pictures only, the engine knows nothing of it. Everything is a pool that lives as long as the wall: a tap reads four
// boxes, copies one small drawing and starts a few transform/opacity animations. Nothing is rendered, nothing is laid out.
import type { Fx } from '../../art/index.tsx';
import { BALANCE } from '../../content/index.ts';
import { fmt, fmtMul } from '../../format.ts';
import { sound } from '../../sound/index.ts';
import { house } from '../bridge.ts';
import { calm } from '../settings.ts';
import { running } from './model.ts';

const FALLING = 6; // at most so many in the air
const SWIPE = 170;
const PLUS = 620;
/** In the last 40 ms of any movement Chrome runs the whole page in every frame, eight times a second for each piece. So none of them
 *  ends while somebody is pushing: the pieces come to rest, invisible, and are taken back together when it has been quiet for a while. */
const HOLD = 60_000;
const QUIET = 700;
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
const moving = new Set<Element>();
const landing = new WeakMap<Element, number>();
const drawing = new WeakMap<Element, string>();
/** One animation per piece, for ever: with a second one on the same piece, even a finished one, Chrome moves both on the
 *  main thread, frame by frame. */
function move(el: Element, frames: Keyframe[], time: KeyframeAnimationOptions): void {
  const a = busy.get(el);
  if (!a) { busy.set(el, el.animate(frames, time)); return; }
  a.cancel();
  (a.effect as KeyframeEffect).setKeyframes(frames);
  a.effect!.updateTiming({ easing: 'linear', ...time } as OptionalEffectTiming);
  a.play();
}
let rest: ReturnType<typeof setTimeout>;
function takeBack(): void {
  for (const el of moving) busy.get(el)?.cancel();
  moving.clear();
}
/** A movement of `ms`; then the piece rests like `after`. Its progress stands at 1 while it rests, and that costs no frame anything. */
function brief(el: Element, frames: Keyframe[], ms: number, after: Keyframe): void {
  moving.add(el);
  move(el, [...frames, after], { duration: HOLD, easing: `linear(0, 1 ${100 * ms / HOLD}%, 1)` });
}

/** Where everything stands, relative to the wall. Asking makes the browser lay out the page at once, so a burst asks once a second. */
interface Places { art: Element; key: string; until: number; unit: number; floor: number; deep: number; bar: number; things: Element[]; at: { x: number; y: number; w: number; h: number }[] }
let places: Places | null = null;
function measure(wall: HTMLElement, art: HTMLElement): Places {
  const things = [...art.querySelectorAll('.good')].slice(0, 6); // the first few columns stand next to the paw
  const key = `${things.length} ${scrollY} ${innerWidth} ${innerHeight}`;
  const now = performance.now();
  if (places?.art === art && places.key === key && now < places.until && things.every((x, i) => x === places!.things[i])) return places;
  const w = wall.getBoundingClientRect();
  const a = art.getBoundingClientRect();
  const floor = wall.querySelector('.floor')!.getBoundingClientRect();
  const boxes = things.map((x) => x.getBoundingClientRect());
  return places = {
    art, key, until: now + 1000, things, unit: art.querySelector('svg')!.getBoundingClientRect().width / 240,
    floor: floor.top - w.top, deep: floor.height,
    bar: (wall.nextElementSibling?.getBoundingClientRect().top ?? innerHeight) - w.top,
    at: boxes.length ? boxes.map((b) => ({ x: b.left + b.width / 2 - w.left, y: b.bottom - w.top, w: b.width, h: b.height }))
      : [{ x: a.left + a.width * 0.42 - w.left, y: a.top + a.height * FLOOR_Y - w.top, w: 20, h: 14 }],
  };
}

export function playPush(wall: HTMLElement | null, fx: Fx | null): void {
  sound.cue('tap');
  if (!wall || document.hidden) return;
  const h = running();
  const layer = wall.querySelector('.push-fx');
  const goods = lowest();
  const art = wall.querySelector<HTMLElement>(`[data-goods="${goods}"] .shelf-art`);
  if (!h || !layer || !art) return;
  const n = turn++;
  const { unit, things, at: boxes, floor, deep: floorHeight, bar } = measure(wall, art);
  const turnOf = (n * 5) % boxes.length; // in turn, so that a burst does not look like a machine
  const thing = things[turnOf];
  const { x, y, w: width, h: height } = boxes[turnOf]!;
  const ground = Math.min(floor + floorHeight * (0.3 + (n % 3) * 0.16), bar - 5); // the floor, or what can be seen of it above the bar on a small phone
  // ---- nothing is read from the page below this line, or every tap would lay it out again

  const plus = layer.querySelectorAll<HTMLElement>('.plus')[n % FALLING]!;
  // in the first loop the piece itself counts; later it is the warm paws that matter
  const text = h.spec.kind === 'first' && h.s.loop === 0 ? `+${fmt(h.spec.push * h.st.push, h.spec.decades)}` : fmtMul(1 + BALANCE.paws.step * h.s.paws);
  if (plus.textContent !== text) plus.textContent = text;
  const up = y - height - 20;
  if (calm.peek()) { // the still version: the number appears where it belongs, and goes
    plus.style.transform = `translate(${x - 8 + (n % 3) * 18}px, ${up}px)`;
    move(plus, [{ opacity: 1 }, { opacity: 1, offset: 0.7 }, { opacity: 0 }], { duration: 600 });
    return;
  }
  const side = x + 4 + ((n * 7) % 5) * 5;
  brief(plus, [
    { transform: `translate(${side}px, ${up + 8}px) scale(.7)`, opacity: 0 },
    { transform: `translate(${side}px, ${up}px) scale(1.12)`, opacity: 1, offset: 0.1 },
    { transform: `translate(${side}px, ${up - 14}px)`, opacity: 1, offset: 0.41, easing: 'ease-out' },
  ], PLUS, { transform: `translate(${side}px, ${up - 26}px)`, opacity: 0 });
  clearTimeout(rest);
  rest = setTimeout(takeBack, QUIET);

  // who pushes: the cat of this shelf, unless she sleeps; then a paw comes in from the side
  const cat = house.peek()?.cats.find((c) => house.peek()!.shelves[c.pos]?.goods === goods);
  const seat = cat && cat.posture !== 'nap' ? art.querySelector('.seat > svg') : null;
  if (seat) {
    brief(seat, [{ transform: 'translateX(4px)' }, { transform: 'translateX(13px) rotate(5deg)', offset: 0.21, easing: 'ease-out' }], SWIPE, { transform: 'none' });
  } else {
    const arm = layer.querySelector<HTMLElement>('.paw-arm')!;
    const at = `translateY(${y - 34 * unit}px)`;
    const reach = x - width / 2;
    brief(arm, [
      { transform: `translateX(${reach - 128}px) ${at}`, opacity: 1 },
      { transform: `translateX(${reach - 100}px) ${at} rotate(-2deg)`, opacity: 1, offset: 0.25 },
      { transform: `translateX(${reach - 92}px) ${at} rotate(-4deg)`, opacity: 1, offset: 0.45, easing: 'ease-in' },
      { transform: `translateX(${reach - 225}px) ${at}`, opacity: 1, offset: 1 },
    ], SWIPE + 90, { transform: `translateX(${reach - 225}px) ${at}`, opacity: 0 });
  }

  const drop = layer.querySelectorAll<SVGElement>('.drop')[n % FALLING]!;
  if ((landing.get(drop) ?? 0) > performance.now()) return; // six are in the air: the number is enough
  if (thing) {
    const what = `${goods} ${turnOf} ${thing.getAttribute('class')}`; // the same drawing as last time stays
    if (drawing.get(drop) !== what) {
      drawing.set(drop, what);
      const copy = thing.cloneNode(true) as SVGGElement;
      copy.removeAttribute('transform');
      copy.removeAttribute('style');
      drop.replaceChildren(copy);
    }
    // the next one is there at once, in three steps
    brief(thing, [0.25, 0.5, 0.75].map((opacity, i) => ({ opacity, offset: i / 3, easing: 'step-end' })), 240, { opacity: 1 });
  }
  const size = 44 * unit;
  if (drop.style.width !== `${size}px`) { drop.style.width = `${size}px`; drop.style.height = `${size}px`; }
  const from = { x: x - size / 2, y: y - size * (42 / 44) };
  const go = 24 + ((n * 11) % 4) * 11;
  const deep = Math.max(20, ground - y);
  const spin = n % 2 ? 150 : 95;
  const time = Math.max(300, Math.min(520, Math.sqrt(deep) * 34));
  landing.set(drop, performance.now() + time);
  const place = (dx: number, dy: number, turned: number) => `translate(${from.x + dx}px, ${from.y + dy}px) rotate(${turned}deg)`;
  brief(drop, [
    { transform: place(0, 0, 0), opacity: 1, easing: 'ease-out' },
    { transform: place(go * 0.5, -5, 12), opacity: 1, offset: 0.24, easing: 'cubic-bezier(.45, 0, .9, .55)' },
    { transform: place(go, deep, spin), opacity: 1, offset: 1 },
  ], time, { transform: place(go, deep, spin), opacity: 0 });
  setTimeout(() => {
    if (!wall.isConnected) return;
    fx?.crack(x + go, ground, goods + 1);
    sound.cue('stock', 1.5 + (n % 3) * 0.12);
  }, time);
}
