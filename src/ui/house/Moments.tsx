// The two big moments as components: the stamp on the empty wall, and the house on its way down. Logic in effects.ts.
import { useEffect, useRef } from 'preact/hooks';
import { FxLayer, type Fx } from '../../art/index.tsx';
import { fmt, fmtMul } from '../../format.ts';
import { t } from '../../text/index.ts';
import { calm } from '../settings.ts';
import { falling, stamp } from './effects.ts';
import { heavierText } from './model.ts';
import { shelfName } from './Shelf.tsx';

/** "Push ×3", the old value rolling to the new one, and what stands there now. */
export function StampView() {
  const s = stamp.value;
  const roll = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!s || s.upstairs || calm.peek()) return;
    const from = performance.now() + s.ms * 0.3;
    const long = s.ms * 0.28;
    let raf = 0;
    const step = (now: number) => {
      const p = Math.max(0, Math.min(1, (now - from) / long));
      if (roll.current) roll.current.textContent = fmt(p < 1 ? s.from * (s.to / s.from) ** p : s.to);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [s]);
  if (!s) return <div class="stamp-place" role="status" />;
  const gain = s.to / s.from;
  const more = !s.upstairs && gain > 1.001;
  return (
    <div class="stamp-place" role="status">
      <div class="stamp" style={{ '--ms': `${s.ms}ms` }} data-testid="stamp">
        <b class="story">{s.upstairs ? t('stamp.upstairs') : more ? t('stamp.push', { x: fmtMul(gain) }) : t('topple')}</b>
        {more && <span class="num stamp-roll"><span>{fmt(s.from)}</span> → <span ref={roll}>{fmt(calm.peek() ? s.to : s.from)}</span></span>}
        {s.goods !== null && <span class="stamp-new">{t('stamp.shelf', { shelf: shelfName(s.goods) })}</span>}
        {s.heavier !== 1 && <span class="stamp-weight num">{heavierText(s.heavier)}</span>}
      </div>
    </div>
  );
}

/** The photo of the wall, shelf by shelf from the top. Always whole on the screen, whatever its height was. */
export function HouseFall() {
  const f = falling.value;
  const box = useRef<HTMLDivElement>(null);
  const fx = useRef<Fx | null>(null);
  useEffect(() => {
    const room = box.current;
    if (!f || !room) return;
    scrollTo({ top: 0 });
    room.prepend(f.wall);
    const fit = Math.min(1, room.clientHeight / f.height, room.clientWidth / f.width);
    f.wall.style.cssText = `width:${f.width}px;height:${f.height}px;transform:translateX(-50%) scale(${fit})`;
    const rows = [...f.wall.querySelectorAll<HTMLElement>('.shelf')]; // the top one first
    const gap = Math.min(260, 1500 / rows.length);
    const bottom = f.wall.querySelector('.floor')!.getBoundingClientRect().top;
    const waits = rows.map((row, i) => {
      const deep = (bottom - row.getBoundingClientRect().bottom) / fit + 20 - i * 7; // a pile, not a line
      const side = i % 2 ? -1 : 1;
      const time = 640;
      // cats land on their feet: they are off the shelf before it goes
      row.querySelector('.seat:not(.seat-empty)')?.animate([{ transform: 'none', opacity: 1 }, { transform: 'translate(-6px, -26px) rotate(-8deg)', opacity: 1, offset: 0.4 }, { transform: 'translate(-30px, 34px)', opacity: 0 }], { duration: 420, delay: i * gap, fill: 'both', easing: 'ease-out' });
      row.animate([
        { transform: 'none', opacity: 1, easing: 'ease-in-out' },
        { transform: `rotate(${side * 4}deg)`, opacity: 1, offset: 0.36, easing: 'cubic-bezier(.5,0,.9,.6)' },
        { transform: `translateY(${deep}px) rotate(${side * (3 + i * 1.5)}deg)`, opacity: 1, offset: 0.86 },
        { transform: `translateY(${deep - 5}px) rotate(${side * (2 + i * 1.2)}deg)`, opacity: 1, offset: 0.93 },
        { transform: `translateY(${deep}px) rotate(${side * (2.5 + i * 1.3)}deg)`, opacity: 1 },
      ], { duration: time, delay: 90 + i * gap, fill: 'both' });
      return setTimeout(() => {
        const a = room.getBoundingClientRect();
        fx.current?.smash(a.width / 2 + side * 40, bottom - a.top, rows.length - i, Math.max(8, f.items[rows.length - 1 - i] ?? 0));
      }, 90 + i * gap + time * 0.9);
    });
    return () => waits.forEach(clearTimeout);
  }, [f]);
  return (
    <main class="house-fall" data-testid="house-fall">
      <h2 class="sr">{t('houseDone')}</h2>
      <div class="fall-room" ref={box}><div class="fx"><FxLayer onReady={(x) => { fx.current = x; }} /></div></div>
    </main>
  );
}
