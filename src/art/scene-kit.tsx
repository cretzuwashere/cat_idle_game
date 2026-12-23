// Building blocks of the scenes, 400 x 240. Far things are flat and blue, near things are warm.
import { r1, rnd, seq, Svg, type Kids } from './kit.tsx';
import { MOON_R, MoonBody, type MoonFace } from './moon.tsx';

export const N = 'var(--art-night)', D = 'var(--art-dusk)', D2 = 'var(--art-dusk-2)', HZ = 'var(--art-haze)', LAMP = 'var(--art-lamp)', LAMP2 = 'var(--art-lamp-2)',
  GLOW = 'var(--art-glow)', W = 'var(--art-wood)', W2 = 'var(--art-wood-2)', W3 = 'var(--art-wood-3)', CREAM = 'var(--art-cream)', ROSE = 'var(--art-rose)';

export const Frame = ({ label, children }: { label?: string; children: Kids }) => <Svg box="0 0 400 240" fit="xMidYMid slice" class="art-scene" label={label}>{children}</Svg>;

/** Dusk in four flat bands, darker above. */
export const Sky = ({ late = 0, h = 240 }: { late?: number; h?: number }) => (
  <><path d={`M0 0H400V${h}H0Z`} fill={late > 1 ? N : D} />{late < 2 && <><path d={`M0 ${h * .34}Q200 ${h * .26} 400 ${h * .38}V${h}H0Z`} fill={D2} opacity=".6" /><path d={`M0 ${h * .56}Q220 ${h * .5} 400 ${h * .58}V${h}H0Z`} fill={HZ} opacity={late ? .35 : .55} />{!late && <path d={`M0 ${h * .74}Q200 ${h * .68} 400 ${h * .78}V${h}H0Z`} fill="#d99a9a" opacity=".5" />}</>}</>
);
export const Stars = ({ n, salt = 1, h = 120 }: { n: number; salt?: number; h?: number }) => (
  <g fill={GLOW}>{seq(n).map((i) => <circle key={i} class={i % 5 ? undefined : 'art-twinkle'} style={i % 5 ? undefined : { animationDelay: `${-i * .7}s` }} cx={r1(rnd(i, salt) * 400)} cy={r1(rnd(i, salt + 1) * h)} r={r1(.5 + rnd(i, salt + 2))} opacity={r1(.4 + rnd(i, salt + 3) * .6)} />)}</g>
);
export const MoonAt = ({ stage, x, y, face }: { stage: number; x: number; y: number; face?: MoonFace }) => (
  <g transform={`translate(${x} ${y})`}><MoonBody r={MOON_R[stage - 1]!} face={face} /></g>
);
export const Win = ({ x, y, w = 7, h = 9, lit = true }: { x: number; y: number; w?: number; h?: number; lit?: boolean }) => (
  <><rect x={x} y={y} width={w} height={h} rx=".8" fill={lit ? LAMP : N} opacity={lit ? 1 : .6} />{lit && <path d={`M${x + w / 2} ${y}V${y + h}M${x} ${y + h / 2}H${x + w}`} stroke={W2} stroke-width=".9" />}</>
);
/** A small house, 40 x 52, bottom middle at 0,0. `lit` = number of lit windows of 3. */
export const Home = ({ x, y, s = 1, i = 0, lit = 3 }: { x: number; y: number; s?: number; i?: number; lit?: number }) => {
  const wall = ['#5b5486', '#4f5f8c', '#6d4f77', '#56699a', '#7a566f'][i % 5]!, roof = ['#372f5c', '#2f3a66', '#46305a', '#323e6d', '#50355a'][i % 5]!;
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M9-52H15V-38H9Z" fill={roof} /><path d="M-20 0V-30H20V0Z" fill={wall} /><path d="M-24-29 0-50 24-29Z" fill={roof} /><path d="M-24-29 0-50" stroke={GLOW} stroke-width="1.1" opacity=".45" />
      <Win x={-14} y={-25} lit={lit > 0} /><Win x={6} y={-25} lit={lit > 1} /><Win x={-14} y={-12} lit={lit > 2} /><path d="M4 0V-10Q8.5-15 13-10V0Z" fill={roof} />
    </g>
  );
};
/** Far away roofs with a few lights. */
export const Roofs = ({ y, n = 14, salt = 1, fill = '#343a6b', lit = .5, s = 1 }: { y: number; n?: number; salt?: number; fill?: string; lit?: number; s?: number }) => {
  const step = 400 / n;
  return (
    <>
      <path fill={fill} d={`M0 240V${y}${seq(n).map((i) => { const h = 12 + rnd(i, salt) * 22 * s, x = i * step; return `L${r1(x)} ${r1(y - h)}L${r1(x + step / 2)} ${r1(y - h - 8 * s - rnd(i, salt + 5) * 6)}L${r1(x + step)} ${r1(y - h)}`; }).join('')}V240Z`} />
      <path stroke={LAMP} stroke-width={r1(3 * s)} d={seq(n * 2).map((i) => (rnd(i, salt + 2) < lit ? `M${r1((i + .5) * (step / 2))} ${r1(y - 4 - rnd(i, salt + 3) * 10 * s)}v${r1(4 * s)}` : '')).join('')} />
    </>
  );
};
/** A sitting cat seen from behind: paths only, for everything far away. */
export const Sil = ({ x, y, s = 1, fill = '#1d1a33', flip }: { x: number; y: number; s?: number; fill?: string; flip?: boolean }) => (
  <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`}><path d="M-8 0C-10-9-6-13-4.5-16-8-20-7-25-6.5-29L-2.5-26H2.500L6.5-29C7-25 8-20 4.5-16 6-13 10-9 8 0Z" fill={fill} /><path d="M6-1.500C14-1 13-8 11-10" fill="none" stroke={fill} stroke-width="2.6" stroke-linecap="round" /><path d="M-8.5-1C-10-9-6-13-4.8-16-8-20-7-25-6.8-28.5" stroke={GLOW} stroke-width=".9" fill="none" opacity=".55" /></g>
);
export const Smoke = ({ x, y }: { x: number; y: number }) => <g class="art-smoke" fill="#c9c6e6" opacity=".35"><circle cx={x} cy={y} r="4" /><circle cx={x + 5} cy={y - 9} r="5.5" /><circle cx={x + 13} cy={y - 20} r="7" /></g>;
