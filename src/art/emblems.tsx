// Emblems, 48 x 48. The frame says what it is, the picture says which:
// major trait = door plate, minor = small tag, custom = postage stamp, law = dark disc with a ring, bylaw = street sign.
import type { JSX } from 'preact';
import { Svg } from './kit.tsx';

// pictures live on a 24 grid around 0,0; I = line colour, A and B = fills
const I = '#fff4dc', A = '#ffd58a', B = '#ffffff40';
const L = (d: string, w = 2) => <path d={d} fill="none" stroke={I} stroke-width={w} stroke-linecap="round" stroke-linejoin="round" />;
const F = (d: string, fill = A) => <path d={d} fill={fill} />;

const EMBLEMS: Record<string, [color: string, picture: JSX.Element]> = {
  tr_heatwave: ['#c4553f', <><circle r="5" fill={A} />{L('M0-10V-8M0 8V10M-10 0H-8M8 0H10M-7-7-5.7-5.700M7 7 5.7 5.700M7-7 5.7-5.700M-7 7-5.7 5.7')}</>],
  tr_topheavy: ['#8a6a3c', <>{F('M-9-9H7V-4H-9Z')}{L('M-9-9H7V-4H-9ZM-5-4H7V1H-5ZM-3 1H4V6H-3ZM-1 6H3V10H-1Z')}</>],
  tr_library: ['#4f6f8f', <>{F('M-10-6Q-5-8 0-5V7Q-5 4-10 6Z')}{L('M0-5Q-5-8-10-6V6Q-5 4 0 7 5 4 10 6V-6Q5-8 0-5V7M4-1H7')}</>],
  tr_glass: ['#4f93a8', <>{F('M-6-9H6L4 1Q0 4-4 1Z', B)}{L('M-6-9H6L4 1Q0 4-4 1ZM0 3V9M-5 10H5M1-9-1-5 2-3 0 1')}</>],
  tr_restless: ['#94518f', <>{F('M-7 3.500A3.5 3 0 1 0-7 9.5 3.5 3 0 0 0-7 3.500ZM5 1.500A3.5 3 0 1 0 5 7.5 3.5 3 0 0 0 5 1.500Z')}{L('M-4 6V-7L8-9V4M-4-3 8-5')}</>],
  tr_doors: ['#7a5240', <>{F('M-6-10H6V10H-6Z', '#a56a43')}{L('M-6 10V-10H6V10M-10 10H10')}<circle cx="3" cy="1" r="1.7" fill={A} /></>],
  tr_clingy: ['#c96a4e', <>{F('M-8-10H8V-4H-8Z')}{L('M-8-10H8V-4H-8ZM8-7H10V0H0V3M-1.5 3H1.500V10H-1.500Z')}</>],
  tr_studio: ['#5f8a6f', <>{F('M-5 1H1V9H-5Z')}{L('M-10 9V-2L-2-9 6-2V9ZM9-9V9M7-7 9-9 11-7M7 7 9 9 11 7', 1.8)}</>],
  tr_vacuum: ['#6a6a86', <><circle cx="-4" cy="4" r="5.5" fill={A} />{L('M-4-1.500A5.5 5.5 0 1 0-4 9.5 5.5 5.5 0 0 0-4-1.500ZM0 0Q2-10 7-8T8 5M4 9H11L9.5 5H6.500Z')}<circle cx="-4" cy="4" r="1.8" fill="#2a2036" /></>],
  tr_watched: ['#a03b56', <>{F('M-10-9H10V-6Q5-4 4 3 2-5 0-6-2-5-4 3-5-4-10-6Z')}{L('M-10-9H10M-5 6Q0 1 5 6 0 11-5 6ZM-10-9V8M10-9V8', 1.8)}<circle cy="6" r="1.5" fill={I} /></>],
  tr_night: ['#3f4a8c', <>{F('M6 5A9 9 0 1 1-3-9 7.5 7.5 0 0 0 6 5Z')}{L('M5-9V-5M3-7H7M9 0V.1')}</>],
  tr_carpet: ['#8c4a5c', <>{F('M-7-7H8V5H-7Z')}{L('M-7-7H8V5H-7ZM-7 5V9M-3 5V9M1 5V9M5 5V9M8 5V9M-3-3H4V1H-3Z', 1.8)}</>],

  mi_basket: ['#a5774a', <>{F('M-8-1H8L6 8H-6Z')}{L('M-8-1H8L6 8H-6ZM-5-1Q0-12 5-1M-2.5 2V5M2.5 2V5')}</>],
  mi_dusty: ['#8f8574', <>{F('M-9 8Q-6 1 0 2T9 8Z')}{L('M-9 8H9M-5-3V-2.900M1-7V-6.900M5-1V-.9M-1-1V-.9M8-6V-5.9', 2.6)}</>],
  mi_ceiling: ['#6f7fa0', L('M-9-9H9M-9 9H9M0-5V5M-3-2.5 0-5.5 3-2.500M-3 2.5 0 5.5 3 2.5')],
  mi_radiator: ['#c0663f', <>{F('M-8 0H8V7H-8Z')}{L('M-8 0H8V7H-8ZM-3 0V7M3 0V7M-6 9V7M6 9V7M-4-4Q-6-6-4-8M1-4Q-1-6 1-8M6-4Q4-6 6-8')}</>],
  mi_slick: ['#4f8a9c', <>{F('M-10 5H10V8H-10Z')}{L('M-10 5H10M-6 0Q-2-6 2-3T8-6M-4-8V-5M-5.5-6.500H-2.5')}</>],
  mi_mirror: ['#8a7fb8', <><ellipse cy="-2" rx="6.5" ry="8" fill={B} />{L('M0-10A6.5 8 0 1 0 0 6 6.5 8 0 0 0 0-10ZM0 6V10M-4 10H4M-3-3 0-6M0 0 3-3')}</>],
  mi_drowsy: ['#5f6aa5', L('M-8-1H-1L-8 7H-1M2-9H8L2-3H8')],
  mi_tom: ['#5a4a52', <>{F('M-8-8-4-4H4L8-8V1Q8 8 0 8T-8 1Z')}<path d="M-5-1-1 1M5-1 1 1M-2 5Q0 3 2 5M5-6 8-2" stroke="#2a2036" stroke-width="2" stroke-linecap="round" fill="none" /></>],

  cu_frost: ['#5f8fc0', <>{L('M0-10V10M-8.7-5 8.7 5M-8.7 5 8.7-5M-3-9 0-6 3-9M-3 9 0 6 3 9M-9-1-6-3.5-7-7M9 1 6 3.5 7 7M-9 1-6 3.5-7 7M9-1 6-3.5 7-7', 1.7)}<circle r="2" fill={A} /></>],
  cu_ferry: ['#3f8090', <>{F('M-6-3H6V1H-6Z')}{L('M-10 1H10L7 6H-7ZM-6 1V-3H6V1M1-3V-8H4V-3M-10 9Q-7.5 7-5 9T0 9 5 9 10 9')}</>],
  cu_border: ['#b06a45', <>{F('M-8-3H8V8H-8Z')}{L('M-8-3H8V8H-8ZM-3-3V-7H3V-3M-4 2.500H4')}</>],
  cu_echo: ['#5c8a62', <>{F('M-11 9-5-2 0 5 4-1 11 9Z')}{L('M-11 9-5-2 0 5 4-1 11 9ZM-3-6Q0-4 0-8M2-4.500Q5-5 4-9.500M6-2Q10-4 9-10', 1.7)}</>],
  cu_rotation: ['#b05a80', <>{F('M-10-3 0-10 10-3Z')}{L('M-10-3 0-10 10-3ZM0-3V9M-8 9H8M-6-3V4M6-3V6M-8 4H-4M4 6H8')}</>],
  cu_plateau: ['#a08648', <>{F('M-10 8-6-2H6L10 8Z')}{L('M-10 8-6-2H6L10 8ZM-6-6H6')}</>],
  cu_pilgrim: ['#7a7560', <>{F('M-2-10A3 3 0 1 0-2-4 3 3 0 0 0-2-10Z')}{L('M7-10V9M-10 9Q-4 9-4 5T2 1')}<path d="M-9 9h.1M-5 6h.1M-1 3h.1" stroke={A} stroke-width="3" stroke-linecap="round" /></>],
  cu_quarter: ['#8c5a68', <>{F('M-8 9V-1H8V9H4Q4 3 0 3T-4 9Z')}{L('M-8 9V-6H-4V-3H-2V-6H2V-3H4V-6H8V9M-4 9Q-4 3 0 3T4 9M-10 9H10')}</>],

  law_up: ['#4f5fa5', <>{F('M-4 3H4V9H-4Z')}{L('M-4 3H4V9H-4ZM0 0V-9M-4-5 0-9 4-5')}</>],
  law_nobreak: ['#4a8a8f', <>{F('M-6-7H5V4Q5 7 2 7H-3Q-6 7-6 4Z')}{L('M-6-7H5V4Q5 7 2 7H-3Q-6 7-6 4ZM5-4Q10-4 9 0T5 3M-9 10H9')}</>],
  law_landing: ['#7f5fa5', <>{F('M-8-3Q-3-7 2-4L3-9 6-6.500 9-9 10-3Q10 0 7 1V7H4.500V2H-4V7H-6.500V2Q-9 1-8-3Z')}{L('M-7-2Q-12-4-9-10M-10 10H10')}<path d="M5-3.500h.1M8.200-3.500h.1" stroke="#2a2036" stroke-width="1.8" stroke-linecap="round" /></>],
  law_dough: ['#b58a4a', <>{F('M-9 7Q-10-3 0-3T9 7Z')}{L('M-9 7Q-10-3 0-3T9 7ZM-3-7Q-5-9-3-11M3-7Q1-9 3-11M-3 2 0 0M2 3 5 1')}</>],

  by_tall: ['#5f7f9c', <>{F('M-4-10H4V10H-4Z')}{L('M-4-10H4V10H-4ZM-4-5H4M-4 0H4M-4 5H4')}</>],
  by_cupboard: ['#8a6a4a', <>{F('M-8-9H0V8H-8Z')}{L('M-8-9H8V8H-8ZM0-9V8M-2.5-1V1M2.5-1V1M-6 8V10M6 8V10')}</>],
  by_uniform: ['#6a7a5a', <>{F('M-3 1H3V8H-3Z')}{L('M-11 8V0L-7.5-4-4 0V8M4 8V0L7.5-4 11 0V8M-4 0 0-4 4 0M-11 8H11', 1.8)}</>],
  by_union: ['#a0553f', <>{F('M-10-7H10V3H-10Z')}{L('M-10-7H10V3H-10ZM0 3V10M-5-2-2 0 5-4')}</>],
  by_terrace: ['#7a5f8a', <>{F('M-10-3H-3V8H-10Z')}{L('M-10 8V-3L-6.5-7-3-3 0-7 3-3 6.5-7 10-3V8ZM-3-3V8M3-3V8')}</>],
  by_duplex: ['#4f8a7a', <>{F('M-9 1H9V8H-9Z')}{L('M-9 8V-3L0-10 9-3V8ZM-9 1H9M-4-2H4M-4 5H4')}</>],
  by_guest: ['#b07a4f', <>{F('M-10 1H10V6H-10Z')}{L('M-10-6V8M-10 6H10V8M10 6V2Q10 0 8 0H-10M-7-4H-3V0')}</>],
  by_flea: ['#a05a7a', <>{F('M-10-8H10L8-2H-8Z')}{L('M-10-8H10L8-2H-8ZM-7-2V9M7-2V9M-7 4H7M-3-8V-2M3-8V-2')}</>],
};
export const EMBLEM_IDS = Object.keys(EMBLEMS);

/** 48 x 48 stamp with a perforated edge. */
const STAMP = (() => {
  let d = 'M3 3';
  for (let i = 0; i < 7; i++) d += 'h1.500a1.5 1.5 0 0 0 3 0h1.5';
  for (let i = 0; i < 7; i++) d += 'v1.500a1.5 1.5 0 0 0 0 3v1.5';
  for (let i = 0; i < 7; i++) d += 'h-1.500a1.5 1.5 0 0 0-3 0h-1.5';
  for (let i = 0; i < 7; i++) d += 'v-1.500a1.5 1.5 0 0 0 0-3v-1.5';
  return `${d}Z`;
})();
function Plate({ kind, color }: { kind: string; color: string }) {
  const edge = { stroke: 'var(--art-glow)', 'stroke-width': 1.4, fill: 'none', opacity: .55, 'stroke-linecap': 'round' } as const;
  switch (kind) {
    case 'mi': return <><path d="M12 8H36L42 14V34L36 40H12L6 34V14Z" fill={color} /><path d="M7 32V14.500L12.5 9H34" {...edge} /></>;
    case 'cu': return <><path d={STAMP} fill="var(--art-cream)" /><path d="M7 7H41V41H7Z" fill={color} /><path d="M7 31Q24 22 41 33V41H7Z" fill="#000" opacity=".13" /></>;
    case 'law': return <><circle cx="24" cy="24" r="21" fill="var(--art-night)" /><circle cx="24" cy="24" r="17" fill={color} /><circle cx="24" cy="24" r="21" fill="none" stroke="var(--art-moon)" stroke-width="1.8" /><path d="M10 14A17 17 0 0 1 24 7" {...edge} /></>;
    case 'by': return <><path d="M22 36H26V47H22Z" fill="var(--art-stone)" /><path d="M7 5H41Q44 5 44 8V35Q44 38 41 38H7Q4 38 4 35V8Q4 5 7 5Z" fill={color} /><path d="M7 8H41V35H7Z" {...edge} /></>;
    default: return <><rect x="3" y="3" width="42" height="42" rx="11" fill={color} /><path d="M4 32V14Q4 4 14 4H32" {...edge} /></>;
  }
}
export interface EmblemProps { id: string; size?: number; label?: string }
/** Any of tr_*, mi_*, cu_*, law_*, by_*; also st_* (its custom) and cp_1 to cp_8 (the custom of that country). */
export function Emblem({ id, size, label }: EmblemProps) {
  const customs = EMBLEM_IDS.filter((x) => x.startsWith('cu_'));
  const real = id.startsWith('st_') ? `cu_${id.slice(3)}` : id.startsWith('cp_') ? customs[Number(id.slice(3)) - 1] ?? id : id;
  const [color, picture] = EMBLEMS[real] ?? ['#6a6a86', L('M-3-5Q0-9 4-6T0 1V3M0 8V8.1')];
  const kind = real.slice(0, real.indexOf('_'));
  return <Svg box="0 0 48 48" size={size} label={label}><Plate kind={kind} color={color} /><g transform={`translate(24 ${kind === 'by' ? 21.5 : 24}) scale(${kind === 'mi' ? 1.2 : 1.35})`}>{picture}</g></Svg>;
}
