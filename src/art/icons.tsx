// UI icons on a 24 grid: 2 px round lines in currentColor, one flat lamp-coloured accent.
import type { JSX } from 'preact';
import { Svg } from './kit.tsx';

const A = { fill: 'var(--art-lamp)', stroke: 'none' } as const;
const ICONS = {
  // economy and actions
  smithereens: <><path d="M4 17 9 8l4 6zM14 19l2-8 5 7zM11 4l5 1-3 4z" {...A} /><path d="M4 17 9 8l4 6zM14 19l2-8 5 7z" /></>,
  zoomies: <><path d="M13 2 5 13h6l-2 9 10-13h-6l2-7z" {...A} /><path d="M13 2 5 13h6l-2 9 10-13h-6l2-7zM2 7h3M1 17h4" /></>,
  sweep: <><path d="M15 13l5 5-2 3H9l-2-3 5-5z" {...A} /><path d="M20 2 13.5 13M11 12.500l6 2.5 2 6H8q3-4 3-8.500zM12 21l1-3M3 20h2M2 16h2" /></>,
  topple: <><path d="M12 4h8v7h-8z" transform="rotate(24 16 8)" {...A} /><path d="M12.5 3.500l7.3 3.2-2.9 6.6-7.3-3.200zM4 21h16M5 21v-7h7v7M2 9q0-4 4-5M4 2.5 6.5 4 5 6.5" /></>,
  push: <><path d="M7 17q0-5 5-5t5 5-5 4-5-4z" {...A} /><path d="M7 17q0-5 5-5t5 5-5 4-5-4z" /><path d="M4.5 11v1M9 5.500v1.500M15 5.500v1.500M19.5 11v1" stroke-width="3.6" /></>,
  stock: <><path d="M5 11h14v9H5z" {...A} /><path d="M5 11h14v9H5zM12 2v6M9 5h6" /></>,
  rubble: <><path d="M8 20l3-8 5 8z" {...A} /><path d="M2 20l3-5 3 5zM8 20l3-8 5 8zM16 20l3-6 3 6z" /></>,
  packed: <><path d="M4 10h16v10H4z" {...A} /><path d="M4 10h16v10H4zM4 10 1.5 6M20 10l2.5-4M4 10h16M8 10q0-4 4-4t4 4M12 14v2" /></>,
  van: <><path d="M2 6h12v10H2z" {...A} /><path d="M2 6h12v11H2zM14 9h4l4 4v4h-8" /><circle cx="6.5" cy="18" r="2" fill="var(--art-ink)" /><circle cx="17.5" cy="18" r="2" fill="var(--art-ink)" /></>,
  lean: <><path d="M9 4h7v7H9z" transform="rotate(12 12 8)" {...A} /><path d="M9.5 3.500l6.8 1.5-1.5 6.800L8 10.300zM6.5 11.500l7 1.5-1.7 8h-8zM2 21h20" /></>,
  upstairs: <><path d="M3 20h18V7h-4.500v4.300H12v4.400H7.500V20z" {...A} opacity=".6" /><path d="M3 20h4.500v-4.300H12v-4.400h4.500V7H21M4 9l4-4 4 4" /></>,
  // rewards
  keys: <><circle cx="7.5" cy="8" r="4.5" {...A} /><circle cx="7.5" cy="8" r="4.5" /><path d="M11 11l9 9M17 17l2.5-2.500M14 14l2-2" /></>,
  moonlight: <><path d="M19 15A8.5 8.5 0 1 1 10 4a7 7 0 0 0 9 11z" {...A} /><path d="M19 15A8.5 8.5 0 1 1 10 4a7 7 0 0 0 9 11zM18 3v4M16 5h4" /></>,
  treat: <><path d="M4 12q4-6 10-3l2 2 4-3v8l-4-3-2 2q-6 3-10-3z" {...A} /><path d="M4 12q4-6 10-3l2 2 4-3v8l-4-3-2 2q-6 3-10-3zM8 11v.1" /></>,
  star: <><path d="M12 3l2.8 5.8 6.2.9-4.5 4.4 1 6.300L12 17.500l-5.5 2.9 1-6.300L3 9.700l6.2-.9z" {...A} /><path d="M12 3l2.8 5.8 6.2.9-4.5 4.4 1 6.300L12 17.500l-5.5 2.9 1-6.300L3 9.700l6.2-.9z" /></>,
  starEmpty: <path d="M12 3l2.8 5.8 6.2.9-4.5 4.4 1 6.300L12 17.500l-5.5 2.9 1-6.300L3 9.700l6.2-.9z" opacity=".6" />,
  reputation: <><circle cx="12" cy="9" r="6" {...A} /><circle cx="12" cy="9" r="6" /><path d="M8.5 14 7 22l5-3 5 3-1.5-8" /></>,
  // tabs
  house: <><path d="M9 14h6v7H9z" {...A} /><path d="M3 11l9-8 9 8M5 9.500V21h14V9.500M9.5 21v-7h5v7" /></>,
  street: <><path d="M10 11h4v3h-4z" {...A} /><path d="M2 20V11l4-4 4 4v9M10 20V9l4-4.500L18 9v11M18 12l4 3v5M1 20h22" /></>,
  cats: <><path d="M9 13.500v.1M15 13.500v.1" stroke-width="2.8" /><path d="M10.8 16.500h2.400L12 17.800z" {...A} /><path d="M4 4l4.5 3h7L20 4v9q0 7-8 7t-8-7z" /></>,
  town: <><circle cx="12" cy="9" r="2.5" {...A} /><path d="M8 21V6l4-4 4 4v15M2 21v-8l3-2 3 2M16 13l3-2 3 2v8M1 21h22" /><circle cx="12" cy="9" r="2.5" /></>,
  tour: <><path d="M4 8h16v12H4z" {...A} opacity=".8" /><path d="M4 8h16v12H4zM9 8V4h6v4M8 8v12M16 8v12" /></>,
  sky: <><circle cx="9" cy="12" r="5" {...A} /><circle cx="9" cy="12" r="5" /><path d="M2.5 17Q9 20 16 14T21 5M18 16v4M16 18h4M4 3v.1" /></>,
  album: <><path d="M8 7h9v8H8z" {...A} /><path d="M5 3h15v18H5zM2.5 7H7M2.5 12H7M2.5 17H7M10 15l3-4 3 4" /></>,
  // postures
  shove: <><path d="M16 6h6v12h-6z" {...A} /><path d="M1 7h7q6 0 6 5t-6 5H1M10 9.500h1.500M10.5 12h1.800M10 14.500h1.5" /><path d="M17.5 6H22v12h-4.500z" /></>,
  knead: <><path d="M3 17h18v4H3z" {...A} /><path d="M7 4v7M17 4v7M4.5 11h5v3h-5zM14.5 11h5v3h-5zM3 17h18v4H3z" /></>,
  stare: <><circle cx="12" cy="12" r="4" {...A} /><path d="M2 12q10-13 20 0-10 13-20 0zM12 9.500v5" /></>,
  nap: <><path d="M3 20q0-8 9-8t9 8z" {...A} /><path d="M3 20q0-8 9-8t9 8zM7 17q1.5 1.5 3 0M15 3h5l-5 5h5M9 5h3L9 8h3" /></>,
  // things on every screen
  settings: <><circle cx="8" cy="7" r="2.5" {...A} /><circle cx="16" cy="17" r="2.5" {...A} /><path d="M2 7h3.500M10.5 7H22M2 17h11.500M18.5 17H22" /><circle cx="8" cy="7" r="2.5" /><circle cx="16" cy="17" r="2.5" /></>,
  soundOn: <><path d="M3 9h4l5-4v14l-5-4H3z" {...A} /><path d="M3 9h4l5-4v14l-5-4H3zM16 9q2 3 0 6M19 6q4 6 0 12" /></>,
  soundOff: <path d="M3 9h4l5-4v14l-5-4H3zM16 9.500l5 5M21 9.500l-5 5" />,
  lock: <><path d="M5 11h14v10H5z" {...A} /><path d="M5 11h14v10H5zM8 11V7q0-4 4-4t4 4v4M12 15v2" /></>,
  check: <path d="M4 13l5 5L20 6" />, close: <path d="M5 5l14 14M19 5 5 19" />, info: <><path d="M12 11v6M12 7v.1" /><circle cx="12" cy="12" r="9.5" /></>,
  arrow: <path d="M4 12h15M13 6l6 6-6 6" />, up: <path d="M12 20V5M6 11l6-6 6 6" />, plus: <path d="M12 4v16M4 12h16" />, clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3.5 2" /></>,
  auto: <><circle cx="12" cy="12" r="3" {...A} /><path d="M20 12a8 8 0 0 1-14 5.300M4 12A8 8 0 0 1 18 6.700M18 2v5h-5M6 22v-5h5" /></>,
  dice: <><path d="M4 4h16v16H4z" {...A} opacity=".7" /><path d="M4 4h16v16H4zM8.5 8.500v.1M15.5 8.500v.1M12 12v.1M8.5 15.500v.1M15.5 15.500v.1" stroke-width="2.2" /></>,
} satisfies Record<string, JSX.Element>;
export type IconName = keyof typeof ICONS;
export const ICON_NAMES = Object.keys(ICONS) as IconName[];

export function Icon({ name, size = 24, label }: { name: IconName; size?: number; label?: string }) {
  return <Svg box="0 0 24 24" size={size} label={label}><g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">{ICONS[name]}</g></Svg>;
}
