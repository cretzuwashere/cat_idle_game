// Twelve shelves: what stands on them, the furniture they are, and what is left after a Sweep.
import { useMemo } from 'preact/hooks';
import type { JSX } from 'preact';
import { r1, rnd, seq, Svg } from './kit.tsx';

type Draw = (i: number) => JSX.Element;
interface Good {
  w: number; // room for one, 240 wide strip
  rise: number; // how much higher the next one in a pile stands
  high: number; // most in one pile
  colors: string[]; // shards
  draw: Draw; // bottom centre at 0,0
}
const pick = <T,>(list: T[], i: number): T => list[i % list.length]!;
const LIGHT = 'var(--art-glow)';

const saucer: Draw = (i) => {
  const c = pick(['#f3ead9', '#9fc3cf', '#f0b9a0'], i);
  return <><path d="M-17-6.500H17Q14 0 7 0H-7Q-14 0-17-6.500Z" fill={c} /><path d="M-17-6.500H17L15.5-4H-15.500Z" fill="#fff" opacity=".55" /><path d="M-10-2H10" stroke={pick(['#c9566a', '#2f5f86', '#8a4a50'], i)} stroke-width="1.3" /></>;
};
const mug: Draw = (i) => {
  const c = pick(['#d9725b', '#7fa7a0', '#e9bd62', '#8b86c4'], i);
  return <><path d="M7-13Q15-14 14-8T6-3" fill="none" stroke={c} stroke-width="3" /><path d="M-9-16H8V-4Q8 0 4 0H-5Q-9 0-9-4Z" fill={c} /><path d="M-9-16H-5V0Q-9 0-9-4Z" fill={LIGHT} opacity=".5" /><path d="M-7-16H6L5-14H-6Z" fill="#4f3030" />{i % 3 === 0 && <path d="M-1-10l2-2 2 2-2 4Z" fill="#fff" opacity=".7" />}</>;
};
const book: Draw = (i) => {
  const h = 26 + Math.round(rnd(i, 1) * 14), c = pick(['#b84f55', '#4f7f8f', '#d9a24a', '#6d5b96', '#6f9a6a', '#c97b4a'], i * 5 + 1);
  return <g transform={i % 5 === 4 ? 'rotate(9 5 0)' : undefined}><path d={`M-5 0V${-h + 1}Q0 ${-h - 1.5} 5 ${-h + 1}V0Z`} fill={c} /><path d={`M-5 0V${-h + 1}L-3 ${-h}V0Z`} fill={LIGHT} opacity=".55" /><path d={`M-3 ${-h + 6}H4M-3 ${-h + 9}H4M-3-5H4`} stroke="#fbe6b4" stroke-width="1.3" /></g>;
};
const jar: Draw = (i) => {
  if (i % 4 === 2) return <><path d="M-10-15Q0-23 10-15V-4Q9 0 5 0H-5Q-9 0-10-4Z" fill="#e8e2d6" /><path d="M-10-11Q-19-14-16-19M10-12Q18-12 16-5L10-4" fill="none" stroke="#e8e2d6" stroke-width="3" stroke-linecap="round" /><path d="M-4-20Q0-24 4-20Z" fill="#c9566a" /><path d="M-6-10Q0-4 6-10" stroke="#4f8fae" stroke-width="2" fill="none" /></>;
  const c = pick(['#c9566a', '#e4a63f', '#7c9c56'], i);
  return <><rect x="-9" y="-20" width="18" height="20" rx="4" fill="#dfe9ea" opacity=".9" /><rect x="-7" y="-14" width="14" height="12" rx="3" fill={c} /><rect x="-8" y="-24" width="16" height="5" rx="2" fill="#a56a43" /><path d="M-7-17V-4" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".8" /></>;
};
const frame: Draw = (i) => {
  const h = 26 + (i % 3) * 5, skin = pick(['#eec1a0', '#c98f6c', '#f3d3b8'], i);
  return <g transform={`rotate(${i % 2 ? 4 : -4})`}><rect x="-11" y={-h} width="22" height={h} rx="1.5" fill={pick(['#d9a24a', '#7a4a35', '#c7c3d6'], i)} /><path d={`M-11 ${-h}H11L9 ${-h + 2}H-9V-2L-11 0Z`} fill={LIGHT} opacity=".5" /><rect x="-8" y={-h + 3} width="16" height={h - 6} fill={pick(['#8fb3b0', '#d8b4a0', '#8a86b8'], i)} /><circle cx="0" cy={-h * .56} r="4" fill={skin} /><path d={`M-7-3Q-6 ${-h * .4} 0 ${-h * .4}T7-3Z`} fill={pick(['#4f5f86', '#96495a', '#5c7a5c'], i)} /><path d={`M-4 ${-h * .6}Q0 ${-h * .85} 4 ${-h * .6}Z`} fill="#4f3030" /></g>;
};
const suitcase: Draw = (i) => {
  const c = pick(['#b5663f', '#5f8a8a', '#c79a4b', '#93506a'], i), w = 17 - (i % 3);
  return <><rect x={-w} y="-14" width={w * 2} height="14" rx="3" fill={c} /><path d={`M${-w} -11Q${-w}-14 ${-w + 3}-14H${w - 3}L${w - 5}-12H${-w + 2}V-2L${-w}-3Z`} fill={LIGHT} opacity=".45" /><path d="M-9-14V0M9-14V0" stroke="#4f3030" stroke-width="2.2" opacity=".55" /><rect x="-3" y="-9" width="6" height="4" rx="1" fill="#f0c75e" />{i % 3 === 1 && <circle cx="13" cy="-6" r="2.6" fill="#f3ead9" />}</>;
};
const box: Draw = (i) => (
  <><rect x="-14" y="-18" width="28" height="18" rx="1" fill={pick(['#c99a63', '#d3a873', '#b98a58'], i)} /><path d="M-14-18H14V-14H-14Z" fill="#8f633f" opacity=".45" /><path d="M-3-18H3V-9H-3Z" fill="#f0dcae" opacity=".8" /><path d="M-14-18H-12V0H-14Z" fill={LIGHT} opacity=".6" />
    {i % 2 === 0 ? <path d="M4-4H12M5-9 7-6 9-9ZM7-6V-4" stroke="#a03b46" stroke-width="1.4" fill="#a03b46" /> : <path d="M6-3V-9M4-7 6-9.5 8-7M11-3V-9M9-7 11-9.5 13-7" stroke="#a03b46" stroke-width="1.3" fill="none" />}</>
);
const nest: Draw = (i) => (
  <><path d="M-18-10Q0-15 18-10 15 0 0 0T-18-10Z" fill="#8a6242" /><path d="M-17-10Q0-15 17-10 8-6.5 0-6.500T-17-10Z" fill="#3f2a2c" /><path d="M-19-9 4-3M-14-4 12-9M-6-1 19-10M-17-6 0 0M20-7 2-1" stroke="#c39a66" stroke-width="1.5" stroke-linecap="round" /><path d="M-20-11-8-8" stroke={LIGHT} stroke-width="1.3" stroke-linecap="round" />{i % 3 === 0 && <path d="M10-11Q16-20 20-19 18-11 12-9Z" fill="#fff" opacity=".9" />}</>
);
const cloud: Draw = (i) => (
  <g transform={`scale(${i % 2 ? -1 : 1} 1)`}><path d="M-13 0A6.5 6.5 0 0 1-13-12 8.5 8.5 0 0 1 2-16 7.5 7.5 0 0 1 13-10 5 5 0 0 1 13 0Z" fill={pick(['#e9ecfa', '#d5dbf3', '#f6ece8'], i)} /><path d="M-13 0A6.5 6.5 0 0 1-18-3Q0-1 17-5A5 5 0 0 1 13 0Z" fill="#a9b1da" /></g>
);
const balloon: Draw = (i) => {
  const c = pick(['#f3ead9', '#e58a72', '#efc264', '#8fb8d0'], i);
  return <><path d="M0-12V-4" stroke="#d9d3e6" stroke-width="1" /><rect x="-3.5" y="-5" width="7" height="5" rx="1" fill="#6a6bab" /><path d="M0-12C-5-17-10-21-10-28A10 10 0 0 1 10-28C10-21 5-17 0-12Z" fill={c} /><path d="M-7-28A7 7 0 0 1-2-34.5" stroke="#fff" stroke-width="2.2" fill="none" stroke-linecap="round" opacity=".8" /><path d="M3-37.500C6-30 4-20 0-12 6-17 10-21 10-28A10 10 0 0 0 3-37.500Z" fill="#2a2036" opacity=".13" /></>;
};
const satellite: Draw = (i) => (
  <g transform={`rotate(${[-6, 5, 0][i % 3]!} 0 -9)`}><path d="M-19-14H-8V-4H-19ZM8-14H19V-4H8Z" fill="#4a6fb0" /><path d="M-15.5-14V-4M-11.5-14V-4M-19-9H-8M11.5-14V-4M15.5-14V-4M8-9H19" stroke="#a9c4ee" stroke-width=".9" /><rect x="-7" y="-17" width="14" height="17" rx="2" fill={pick(['#d9dbe6', '#e6c98c', '#c4c8da'], i)} /><path d="M-7-15Q-7-17-5-17H-3V0H-5Q-7 0-7-2Z" fill={LIGHT} opacity=".7" /><circle cx="1.5" cy="-6" r="2.6" fill="#c9566a" /><path d="M0-17V-21M-5-24Q0-18 5-24" stroke="#d9dbe6" stroke-width="1.6" fill="none" stroke-linecap="round" /></g>
);
const moonlet: Draw = (i) => (
  <><circle cy="-11" r="11" fill="var(--art-moon-2)" /><path d="M7-19.500A11 11 0 1 0-6-1.8 13 13 0 0 0 7-19.500Z" fill="var(--art-moon)" /><circle cx={i % 2 ? -4 : 2} cy="-14" r="2.6" fill="var(--art-moon-2)" /><circle cx={i % 2 ? 2 : -5} cy="-8" r="1.8" fill="var(--art-moon-2)" /><circle cx="4" cy="-5" r="1.5" fill="#c9a766" /></>
);

export const GOODS: Good[] = [
  { w: 38, rise: 5.4, high: 7, colors: ['#f3ead9', '#9fc3cf', '#f0b9a0'], draw: saucer },
  { w: 28, rise: 16.5, high: 3, colors: ['#d9725b', '#7fa7a0', '#e9bd62'], draw: mug },
  { w: 11, rise: 0, high: 1, colors: ['#f6ead6', '#b84f55', '#4f7f8f'], draw: book },
  { w: 27, rise: 24, high: 2, colors: ['#dfe9ea', '#c9566a', '#e4a63f'], draw: jar },
  { w: 19, rise: 13, high: 2, colors: ['#d9a24a', '#dfe9ea', '#7a4a35'], draw: frame },
  { w: 38, rise: 14, high: 4, colors: ['#b5663f', '#5f8a8a', '#f3ead9'], draw: suitcase },
  { w: 31, rise: 18, high: 3, colors: ['#c99a63', '#8f633f', '#f0dcae'], draw: box },
  { w: 40, rise: 10, high: 4, colors: ['#c39a66', '#8a6242', '#fff'], draw: nest },
  { w: 31, rise: 13, high: 3, colors: ['#e9ecfa', '#a9b1da', '#d5dbf3'], draw: cloud },
  { w: 21, rise: 15, high: 2, colors: ['#e58a72', '#efc264', '#6a6bab'], draw: balloon },
  { w: 41, rise: 19, high: 3, colors: ['#4a6fb0', '#d9dbe6', '#c9566a'], draw: satellite },
  { w: 26, rise: 19, high: 3, colors: ['#ffeebc', '#e6c98c', '#c9a766'], draw: moonlet },
];
const good = (shelf: number): Good => GOODS[Math.min(12, Math.max(1, shelf)) - 1]!;

const LEFT = 76, ROOM = 160, FLOOR = 64;
const cap = (g: Good): number => Math.min(16, Math.floor(ROOM / g.w) * g.high);
/** How many are drawn: one each up to 8, then slower; full at 100. */
export function drawn(items: number, most: number): number {
  if (items <= 8) return Math.min(Math.max(0, Math.floor(items)), most);
  return Math.min(most, 8 + Math.floor((most - 8) * Math.min(1, Math.log(items / 8) / Math.log(12.5))));
}
/** From 25 items on the top of the pile turns to gold, one more thing every 25: 110 looks like more than 12. */
export const golden = (items: number): number => Math.max(0, Math.floor(items / 25));
/** Heap of 0 to 7 steps: x1.3 is visible, x100 is a mess. */
export const heap = (rubble: number): number => (rubble > 1.01 ? Math.min(7, Math.ceil(Math.log10(rubble) * 3.2)) : 0);

function Rubble({ colors, level, salt }: { colors: string[]; level: number; salt: number }) {
  return (
    <>{seq(level * 6).map((i) => {
      const x = LEFT + 6 + rnd(i, salt * 11 + 3) * (ROOM - 8), s = 2.2 + rnd(i, salt * 11 + 5) * 3.4 + level * .25, turn = Math.round(rnd(i, salt * 11 + 9) * 180);
      const y = FLOOR - 1 - rnd(i, salt * 11 + 7) * level * 1.5 * (1 - Math.abs(x - 156) / 110);
      return <path key={i} d={['M-1 1 0-1.2 1.2 .8Z', 'M-1.2 .8-.8-.9 .6-1 1.2 .7Z', 'M-1.2 .6Q0-1.6 1.2 .6Z'][i % 3]} fill={pick(colors, i)} transform={`translate(${r1(x)} ${r1(y)}) rotate(${turn}) scale(${r1(s)})`} />;
    })}</>
  );
}

/** The furniture under the goods: y 64 to 84, each shelf its own. */
function Furniture({ shelf }: { shelf: number }) {
  const top = (fill: string, light = LIGHT, x = 2, w = 236) => <><rect x={x} y="63" width={w} height="7" rx="2.5" fill={fill} /><path d={`M${x + 2} 64H${x + w - 3}`} stroke={light} stroke-width="1.6" opacity=".65" stroke-linecap="round" /></>;
  const W = 'var(--art-wood)', W2 = 'var(--art-wood-2)', W3 = 'var(--art-wood-3)';
  switch (shelf) {
    case 1: return <><path d="M20 70H30L25 84H18ZM210 70H220L222 84H215Z" fill={W2} />{top(W)}</>;
    case 2: return <><path d="M14 70H226V84H14Z" fill={W2} /><path d="M24 72H112V82H24ZM128 72H216V82H128Z" fill={W} opacity=".7" /><circle cx="68" cy="77" r="2" fill="#f0c75e" /><circle cx="172" cy="77" r="2" fill="#f0c75e" />{top('#b57a4c')}</>;
    case 3: return <><path d="M4 70H236V84H4Z" fill={W3} /><path d="M2 60H8V84H2ZM232 60H238V84H232Z" fill={W2} />{top(W2)}</>;
    case 4: return <><path d="M8 70H232V84H8Z" fill="#5f7f86" /><path d="M14 73H78V84H14ZM86 73H154V84H86ZM162 73H226V84H162Z" fill="#7797a0" /><path d="M66 77H74M94 77H102M170 77H178" stroke="#f0c75e" stroke-width="1.8" stroke-linecap="round" />{top('#e2d6c6', '#fff')}</>;
    case 5: return <><path d="M12 70H228V84H12Z" fill="var(--art-brick)" /><path d="M12 77H228M40 70V77M80 70V77M120 70V77M160 70V77M200 70V77M20 77V84M60 77V84M100 77V84M140 77V84M180 77V84M220 77V84" stroke="#6f3a3c" stroke-width="1.3" />{top('#e9dfd2', '#fff')}<path d="M8 70H232L228 73H12Z" fill="#b9a9a0" /></>;
    case 6: return <><path d="M10 70H230V84H10Z" fill="#6a4a5c" /><path d="M16 74H116V84H16ZM124 74H224V84H124Z" fill="#7f5c6c" /><path d="M2 63H238L230 72H10Z" fill="#8f6a76" />{top('#a57f86')}</>;
    case 7: return <><path d="M0 64H240V76H0Z" fill="#7d5a44" /><path d="M0 68H90M110 71H240M40 73H140" stroke="#5c3f36" stroke-width="1.2" /><path d="M30 76H44L70 84H56ZM210 76H196L170 84H184Z" fill="#5c3f36" /><path d="M0 64.500H240" stroke={LIGHT} stroke-width="1.5" opacity=".6" /><circle cx="180" cy="69" r="2" fill="#5c3f36" /></>;
    case 8: return <><path d="M10 70H230V84H10Z" fill="var(--art-brick)" /><path d="M10 77H230M36 70V77M84 70V77M132 70V77M180 70V77M60 77V84M108 77V84M156 77V84M204 77V84" stroke="#6f3a3c" stroke-width="1.3" />{top('#7e4550', '#ffb98a')}</>;
    case 9: return <><path d="M6 72Q2 62 18 64 30 58 44 64 64 58 80 64 104 59 122 64 146 58 164 64 188 58 204 64 222 58 232 65 242 74 228 78 214 86 196 79 172 87 150 79 124 87 102 79 76 87 56 79 34 86 22 79 8 80 6 72Z" fill="#c4cbeb" /><path d="M12 66Q30 60 44 66 64 60 80 66 104 61 122 66 146 60 164 66 188 60 204 66 222 60 230 67" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round" /></>;
    case 10: return <><path d="M8 70 30 84H210L232 70Z" fill="#a8744c" /><path d="M20 77H220M40 70 52 84M80 70 86 84M120 70V84M160 70 154 84M200 70 188 84" stroke="#7a4a35" stroke-width="1.5" />{top('#d0a066')}</>;
    case 11: return <><path d="M4 66H236V80H4Z" fill="#3d5c9c" /><path d="M4 73H236M33 66V80M62 66V80M91 66V80M120 66V80M149 66V80M178 66V80M207 66V80" stroke="#8fb0e4" stroke-width="1.1" />{top('#b9bed2', '#fff')}</>;
    default: return <><path d="M0 68Q60 60 120 65T240 66V84H0Z" fill="#cbb58c" /><path d="M0 68Q60 60 120 65T240 66" stroke="var(--art-glow)" stroke-width="2" fill="none" /><g fill="#a9936f"><ellipse cx="40" cy="75" rx="13" ry="3.5" /><ellipse cx="150" cy="78" rx="18" ry="3.5" /><ellipse cx="208" cy="73" rx="8" ry="2.3" /></g></>;
  }
}

export type ShelfMark = 'flooded' | 'closed' | 'wet' | 'packed' | 'next';
export interface ShelfArtProps { shelf: number; items: number; rubble?: number; marks?: ShelfMark[]; ghost?: boolean; label?: string }
/** One shelf, 240 x 84. The left 72 units are free for a cat. `ghost` = not open yet. */
export function ShelfArt({ shelf, items, rubble = 1, marks, ghost, label }: ShelfArtProps) {
  const g = good(shelf), n = ghost ? 0 : drawn(items, cap(g)), gold = n - Math.min(n, golden(items)), level = ghost ? 0 : heap(rubble), key = marks?.join() ?? '';
  return useMemo(() => {
    const has = (m: ShelfMark) => key.split(',').includes(m);
    const spare = (ROOM - Math.floor(ROOM / g.w) * g.w) / 2;
    return (
      <Svg box="0 0 240 84" label={label}>
        <g opacity={ghost ? .28 : undefined}>
          <Furniture shelf={shelf} />
          {seq(n).map((i) => {
            const col = Math.floor(i / g.high), row = i % g.high;
            const x = LEFT + spare + g.w * (col + .5) + (g.high > 1 ? (rnd(i, shelf) - .5) * (shelf === 9 ? 13 : 3.4) : 0);
            return <g key={i} class={i >= gold ? 'good good-gold' : 'good'} transform={`translate(${r1(x)} ${r1(FLOOR - row * g.rise)})`}>{g.draw(i)}</g>;
          })}
          {level > 0 && <Rubble colors={g.colors} level={level} salt={shelf} />}
          {has('packed') && <g transform="translate(222 64)"><path d="M-13-15H13V0H-13Z" fill="#c99a63" /><path d="M-13-15-17-20H-5L-2-15ZM13-15 17-20H5L2-15Z" fill="#e0b783" /><path d="M-9-15Q-5-20-1-16T8-15Z" fill={g.colors[0]} /><path d="M-13-9H13" stroke="var(--art-rose)" stroke-width="2.4" /></g>}
          {has('wet') && <path d="M2 63H238V69Q234 69 234 74T230 74Q230 70 216 70T200 70Q200 80 196 80T192 70H120Q119 76 116 76T112 70H60Q60 79 56 79T52 70H2Z" fill="#e58a72" />}
          {has('flooded') && <><path d="M0 34Q15 28 30 34T60 34 90 34 120 34 150 34 180 34 210 34 240 34V84H0Z" fill="var(--art-sea)" opacity=".5" /><path d="M0 34Q15 28 30 34T60 34 90 34 120 34 150 34 180 34 210 34 240 34" stroke="#d3f0f5" stroke-width="2" fill="none" /></>}
          {has('closed') && <><path d="M4 6H236V63H4Z" fill="#cfe6f2" opacity=".16" /><path d="M4 6H236V63H4ZM30 6 14 40M44 6 22 52M210 24 192 62" stroke="#d8eefa" stroke-width="1.6" fill="none" opacity=".7" /><rect x="104" y="28" width="32" height="14" rx="3" fill="var(--art-rose)" /><path d="M112 35H128" stroke="#fff" stroke-width="2.6" stroke-linecap="round" /></>}
        </g>
        {has('next') && <path d="M66 40 74 45 66 50Z" fill="var(--art-lamp-2)" stroke="var(--art-lamp-2)" stroke-width="3" stroke-linejoin="round" />}
      </Svg>
    );
  }, [shelf, n, gold, level, key, ghost, label]);
}

/** One item as a picture for buttons and lists. */
export function GoodArt({ shelf, size, label }: { shelf: number; size?: number; label?: string }) {
  const g = good(shelf);
  const tall = [16, 20, 40, 26, 34, 20, 22, 18, 20, 40, 26, 24][shelf - 1] ?? 24;
  return <Svg box="-22 -42 44 44" size={size} label={label}><g transform={`translate(0 ${r1((tall - 42) / 2)}) scale(${shelf === 3 ? 1 : 1.1})`}>{shelf === 3 ? [0, 1, 2].map((i) => <g key={i} transform={`translate(${i * 11 - 11} 0)`}>{book(i)}</g>) : g.draw(0)}</g></Svg>;
}
