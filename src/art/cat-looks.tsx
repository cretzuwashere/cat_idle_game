// Fourteen individuals. A look is numbers (proportions), colours, and drawings for head and body in their own spaces.
// Head space: 0,0 = middle of the face, about 48 x 38. Body space: 100 x 100, stretched over the body, clipped by it.
import type { JSX } from 'preact';

export interface Look {
  coat: string; shade: string; light: string; mark: string; eye: string;
  nose?: string; inner?: string; line?: string; rim?: string;
  paw?: string; sock?: number; pawSize?: number;
  hw: number; hh: number; ear: number; earW?: number; earTilt?: number; fold?: boolean; nick?: boolean; tuft?: boolean;
  wide: number; tall?: number; long?: number; scale?: number; leg?: number;
  tail: number; tailLen?: number; tailTip?: string; tailRings?: string;
  fluff?: boolean; lids?: boolean; lookUp?: boolean; oddEye?: string; oneEye?: boolean; ghost?: boolean; ears?: [string, string]; lidFill?: [string, string]; muzzle?: boolean;
  head?: () => JSX.Element; // marks, clipped by the head
  body?: (side: boolean) => JSX.Element; // marks, clipped by the body; side = seen from the side, spine on top, head to the right
  worn?: () => JSX.Element; // head space, on top of everything, not clipped
  neck?: () => JSX.Element; // head space, between body and head
}

const P = (d: string, fill: string) => <path d={d} fill={fill} />;
const L = (d: string, stroke: string, w = 2.4) => <path d={d} fill="none" stroke={stroke} stroke-width={w} stroke-linecap="round" stroke-linejoin="round" />;

export const LOOKS: Record<string, Look> = {
  cat_pudding: { // caramel runs down over custard
    coat: '#f8dc97', shade: '#e2b868', light: '#fff3cf', mark: '#b4602c', eye: '#5f8f45', inner: '#e9a07c',
    ears: ['#b4602c', '#b4602c'], hw: 25, hh: 20, ear: 12, wide: 1.12, tail: 10, tailTip: '#b4602c', tailLen: 88,
    head: () => P('M-30-30H30V-7C27-7 26-2 22-2S18-9 14-9 11-3 7-3 4-10 0-10-4-1-8-1-11-9-15-9-18-3-22-3-26-8-30-8Z', '#b4602c'),
    body: (side) => P(side ? 'M-5-5H105V34C98 34 98 48 91 48S85 36 77 36 70 54 62 54 55 36 47 36 40 48 32 48 25 34 17 34 8 56-5 50Z'
      : 'M-5-5H105V30H94C90 30 90 46 83 46S77 30 70 30H30C23 30 23 48 16 48S10 32 4 32H-5Z', '#b4602c'),
  },
  cat_professor: {
    coat: '#8d97ad', shade: '#69728a', light: '#e6e9ef', mark: '#5c657c', eye: '#f0b545', inner: '#c79aa3',
    hw: 23, hh: 19, ear: 13, wide: .94, tail: 8, tailRings: '#5c657c', tailLen: 92, muzzle: true,
    head: () => <>{L('M0-20V-12M-7-19-5-13M7-19 5-13', '#5c657c')}{P('M-17-9Q-10-15-4-10-10-11-16-7ZM17-9Q10-15 4-10 10-11 16-7Z', '#f4f5f8')}</>,
    body: (side) => (side ? L('M20-5 24 34M40-5 42 34M60-5 60 34M78-5 76 30', '#5c657c', 5) : P('M30-5H70L58 60Q50 70 42 60Z', '#e6e9ef')),
    neck: () => <g transform="translate(0 20)">{P('M0 0-11-5-11 6ZM0 0 11-5 11 6Z', 'var(--art-rose)')}<circle r="2.8" fill="var(--art-rose-2)" /></g>,
    worn: () => <g fill="#ffffff2e" stroke="#e9c46a" stroke-width="2"><circle cx="-10" cy="0" r="8.4" /><circle cx="10" cy="0" r="8.4" /><path d="M-1.6-1Q0-3 1.6-1M-18.4-1-23-4M18.4-1 23-4" fill="none" stroke-linecap="round" /></g>,
  },
  cat_dumpling: { // as wide as high, pleated at the top
    coat: '#fbf4ec', shade: '#dccbc6', light: '#fff', mark: '#d9c1b6', eye: '#8cc0d2', inner: '#f0b3ac', line: '#75545a',
    hw: 28, hh: 21, ear: 0, fold: true, wide: 1.5, tall: .92, tail: 11, tailLen: 45, leg: 9,
    head: () => <>{L('M0-21Q-2-15 0-11M-6-20Q-7-15-4-12M6-20Q7-15 4-12', '#d3b7ac', 2)}<ellipse cx="-17" cy="7" rx="5" ry="3.2" fill="#f7b9ae" /><ellipse cx="17" cy="7" rx="5" ry="3.2" fill="#f7b9ae" /></>,
  },
  cat_biscuit: {
    coat: '#ee9a4c', shade: '#cf7331', light: '#ffe4bd', mark: '#b9541f', eye: '#4f8a4f', inner: '#f3b495',
    hw: 24, hh: 19, ear: 13, wide: 1.04, tail: 9, tailRings: '#b9541f', tailLen: 95, muzzle: true, paw: '#ffe4bd', sock: 5,
    head: () => L('M-6-19-5-12M0-20V-11M6-19 5-12M-25-2-18 0M-24 5-18 5M25-2 18 0M24 5 18 5', '#b9541f', 2.8),
    body: (side) => (side ? L('M12-5Q20 30 14 56M32-5Q40 26 35 50M52-5Q58 26 54 50M72-5Q76 20 72 40', '#b9541f', 6)
      : <>{P('M32-5H68Q70 50 50 56 30 50 32-5Z', '#ffe4bd')}{L('M-5 40 16 46M-5 60 18 64M105 40 84 46M105 60 82 64', '#b9541f', 5)}</>),
    neck: () => <>{P('M-17 11Q0 21 17 11L15 18Q0 25-15 18Z', '#3f8f86')}{P('M-7 19 7 19 0 31Z', '#3f8f86')}<circle cx="0" cy="23" r="1.4" fill="#fff" /></>,
  },
  cat_noodle: { // long everything, dark points
    coat: '#eedcc0', shade: '#cfb393', light: '#fbf1df', mark: '#5b3f3a', eye: '#64b5ee', inner: '#8a6660', line: '#f0dcc6', nose: '#2e1f22',
    ears: ['#5b3f3a', '#5b3f3a'], hw: 19, hh: 18, ear: 17, earW: 1.1, earTilt: 4, wide: .74, tall: 1.2, long: 1.14, tail: 6, tailTip: '#5b3f3a', leg: 7, paw: '#5b3f3a', sock: 9,
    head: () => P('M0-9C12-10 14 0 12 8 11 16 6 19 0 19S-11 16-12 8C-14 0-12-10 0-9Z', '#5b3f3a'),
  },
  cat_duchess: {
    coat: '#cdbfe0', shade: '#a493c2', light: '#f3edf8', mark: '#b3a2cf', eye: '#d99a2f', inner: '#e3aebf', line: '#5b4a78',
    hw: 25, hh: 19, ear: 9, earTilt: 5, wide: 1.2, tail: 19, tailLen: 92, tailTip: '#f3edf8', fluff: true, lids: true, muzzle: true,
    head: () => P('M0-22Q-5-8-9-6-4-4 0 0 4-4 9-6 5-8 0-22Z', '#f3edf8'),
    body: (side) => P(side ? 'M60-5H105V105H50Q76 76 62 50Z' : 'M22-5H78Q86 30 70 46L62 42 58 60 50 50 42 60 38 42 30 46Q14 30 22-5Z', '#f3edf8'),
    neck: () => <g fill="#fffaf0" stroke="#b99fc0" stroke-width=".7">{[-16, -10.5, -4, 4, 10.5, 16].map((x) => <circle key={x} cx={x} cy={22 - (x * x) / 40} r="3" />)}<circle cx="0" cy="24.5" r="4" fill="#f5b8c6" /></g>,
  },
  cat_tank: {
    coat: '#8a7767', shade: '#65554c', light: '#d8c4aa', mark: '#4a3c39', eye: '#d6b53c', inner: '#b98a80',
    hw: 27, hh: 19, ear: 9, earTilt: 4, nick: true, wide: 1.6, scale: 1.08, leg: 14, tail: 13, tailLen: 62, tailRings: '#4a3c39', muzzle: true,
    head: () => <>{L('M-8-20-6-11M0-21V-10M8-20 6-11M-29 1-21 2M-28 8-21 8M29 1 21 2M28 8 21 8', '#4a3c39', 3.4)}{L('M13-10 20 7', '#e7b9a6', 1.8)}</>,
    body: (side) => (side ? L('M14-5Q20 24 16 46M36-5Q40 24 37 44M58-5Q60 24 58 44', '#4a3c39', 9) : <>{P('M30-5H70L64 40H36Z', '#d8c4aa')}{L('M-5 36 18 42M-5 60 20 64M105 36 82 42M105 60 80 64', '#4a3c39', 7)}</>),
    neck: () => <>{L('M-19 15Q0 27 19 15', 'var(--art-rose)', 5)}<circle cx="0" cy="24" r="4.4" fill="#f0c75e" /></>,
  },
  cat_socks: {
    coat: '#3f3e5a', shade: '#2b2a42', light: '#fff', mark: '#fff', eye: '#c8dc5a', inner: '#7d5f7c', line: '#d9d3e6', nose: '#e58f9b', rim: '#a9a3cf',
    hw: 22, hh: 18, ear: 14, wide: .9, tail: 7, tailTip: '#fff', paw: '#fff', sock: 11,
    head: () => P('M0-6C4 0 13 3 13 10 12 18 5 20 0 20S-12 18-13 10C-13 3-4 0 0-6Z', '#fff'),
    body: (side) => P(side ? 'M74 20Q104 20 105 60L70 105H40Q82 80 74 20Z' : 'M34-5H66Q68 40 50 66 32 40 34-5Z', '#fff'),
  },
  cat_moonpie: { // a night sky that looks up
    coat: '#5a70b8', shade: '#40528f', light: '#c3d0f2', mark: '#ffe9ae', eye: '#ffd86b', inner: '#a88cc0', line: '#26315f', rim: '#aebcf0',
    hw: 24, hh: 20, ear: 12, wide: 1.06, tail: 10, tailTip: '#ffe9ae', tailLen: 90, lookUp: true, muzzle: true,
    head: () => <path d="M3.5-18.5A6.4 6.4 0 1 0 4.5-8.5 7 7 0 0 1 3.5-18.5Z" fill="#ffe9ae" />,
    body: (side) => <g fill="#ffe9ae">{(side ? [[18, 26, 4], [38, 40, 3], [54, 20, 4], [30, 62, 3], [70, 44, 3]] : [[14, 60, 3.5], [86, 50, 4], [82, 78, 3], [20, 82, 3]]).map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} />)}{!side && P('M34-5H66Q70 46 50 60 30 46 34-5Z', '#c3d0f2')}</g>,
  },
  cat_olive: { // small, dense, tortoiseshell
    coat: '#7b7440', shade: '#585329', light: '#d9c48a', mark: '#d98a3d', eye: '#c4e25a', inner: '#c98f77', line: '#2c2718', rim: '#d5c98a',
    ears: ['#7b7440', '#d98a3d'], lidFill: ['#7b7440', '#d98a3d'], hw: 25, hh: 20, ear: 13, earW: 1.1, wide: 1.02, scale: .78, tail: 9, tailLen: 60, tailTip: '#d98a3d', paw: '#d9c48a', sock: 4,
    head: () => <>{P('M0-24H30V2Q20 6 13-2 8-10 0-10Z', '#d98a3d')}{P('M-28 4Q-16 0-10 8-8 18-16 22H-28Z', '#38341f')}{P('M-3 6Q4 2 9 8 8 20 0 20-6 16-3 6Z', '#d9c48a')}</>,
    body: (side) => <>{P(side ? 'M-5 10Q18 0 30 22 30 46 10 50L-5 44Z' : 'M62-5H105V40Q84 48 70 30Z', '#d98a3d')}{P(side ? 'M48-5H76Q80 30 62 34 46 28 48-5Z' : 'M-5 40Q20 36 24 58 20 86-5 84Z', '#38341f')}{P(side ? 'M40 60Q60 52 66 74 56 96 38 88Z' : 'M40 6Q56 0 62 18 56 40 44 34Z', '#d9c48a')}</>,
  },
  cat_captain: {
    coat: '#d3d6d2', shade: '#a5acaf', light: '#fff', mark: '#8d979c', eye: '#3f8fc0', inner: '#d7a59b',
    hw: 23, hh: 19, ear: 10, earTilt: 7, wide: 1.08, tail: 9, tailLen: 74, tailRings: '#8d979c', oneEye: true, muzzle: true,
    head: () => <>{P('M-14 10-19 21-9 18-5 24 0 19 5 24 9 18 19 21 14 10Z', '#fff')}{L('M-25 0-19 1M-24 6-19 6M25 0 19 1M24 6 19 6', '#8d979c', 2.6)}</>,
    body: (side) => (side ? L('M14-5Q20 24 16 44M34-5Q40 24 36 42M54-5Q58 24 55 42', '#8d979c', 6) : <>{P('M32-5H68L58 44 50 36 42 44Z', '#fff')}{L('M-5 48 18 52M105 48 82 52', '#8d979c', 5)}</>),
    worn: () => <>{L('M-21-9 23-1', '#2a2036', 1.8)}{P('M4-6Q11-9 17-4 17 6 10 6.5 4 5 4-6Z', '#2a2036')}
      <g transform="translate(-2 -19) rotate(-7)">{P('M-16 1C-22-8-14-13 0-13S22-8 16 1Z', '#fbf7ee')}{P('M-17-1H17V5Q0 9-17 5Z', '#2f3f73')}{P('M-15 5Q0 12 15 5L11 9Q0 12-11 9Z', '#1c2445')}<circle cx="0" cy="1.5" r="3" fill="#f0c75e" /></g></>,
  },
  cat_mittens: { // calico with enormous paws
    coat: '#fdf3e6', shade: '#dcc6b4', light: '#fff', mark: '#e58a3c', eye: '#4fa394', inner: '#f0b0a4', line: '#5e4450',
    ears: ['#e58a3c', '#4a4050'], lidFill: ['#e58a3c', '#fdf3e6'], hw: 23, hh: 19, ear: 13, wide: .98, tail: 9, tailTip: '#4a4050', paw: '#f2a45c', pawSize: 1.7, leg: 10, sock: 7,
    head: () => <>{P('M-30-30H-3Q-1-12-9-5-18-2-30 2Z', '#e58a3c')}{P('M30-30H6Q4-14 11-8 20-6 30 0Z', '#4a4050')}</>,
    body: (side) => <>{P(side ? 'M0-5H34Q36 30 20 42 4 40-5 30Z' : 'M-5 20Q18 16 24 46 16 74-5 70Z', '#e58a3c')}{P(side ? 'M46-5H76Q76 30 60 36 46 28 46-5Z' : 'M105 44Q82 40 78 66 84 92 105 90Z', '#4a4050')}</>,
  },
  cat_boo: { // officially not here
    coat: '#59639c', shade: '#2c3157', light: '#c9d4ff', mark: '#aeb9f5', eye: '#d9fbff', inner: '#7f8acb', line: '#d9e2ff', rim: '#c3ceff', nose: '#c9d4ff',
    hw: 23, hh: 19, ear: 13, wide: .98, tail: 9, ghost: true,
  },
  cat_ditto: { // two cats, one seam
    coat: '#f0a95c', shade: '#cf8138', light: '#ffe3bb', mark: '#59618a', eye: '#4c9ad8', oddEye: '#f2c14e', inner: '#e9a994',
    ears: ['#f0a95c', '#59618a'], lidFill: ['#f0a95c', '#59618a'], hw: 24, hh: 19, ear: 13, wide: 1, tail: 9, tailTip: '#59618a', tailLen: 90,
    head: () => <>{P('M0-34H34V30H0Z', '#59618a')}{P('M0 5Q-9 4-9 11-7 18 0 18Z', '#ffe3bb')}{P('M0 5Q9 4 9 11 7 18 0 18Z', '#aeb6d6')}</>,
    body: (side) => P(side ? 'M50-5H105V105H50Z' : 'M50-5H105V105H50Z', '#59618a'),
  },
};
export const CAT_ORDER = Object.keys(LOOKS);
