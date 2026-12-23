// The town map: 12 plots, 64 x 64 each, and 12 landmarks. Loaded on demand.
import { useMemo } from 'preact/hooks';
import type { JSX } from 'preact';
import { EMBLEM_IDS, Emblem } from './emblems.tsx';
import { seq, Svg } from './kit.tsx';
import { CREAM, GLOW, Home, LAMP, ROSE, W, W2, W3 } from './scene-kit.tsx';

const V = '#6d5b96', V2 = '#46305a', S = '#8b8ba6', S2 = '#5f6084', LEAF = 'var(--art-leaf)', LEAF2 = 'var(--art-leaf-2)', SEA = 'var(--art-sea)', BR = 'var(--art-brick)', ST = '#e6dcc8', ST2 = '#b9ab9c';
const win = (d: string) => <path d={d} class="lm-lit" fill={LAMP} />;
const rim = (d: string) => <path d={d} stroke={GLOW} stroke-width="1.3" opacity=".6" fill="none" stroke-linecap="round" />;
const p = (d: string, fill: string) => <path d={d} fill={fill} />;
const l = (d: string, c: string, w = 2) => <path d={d} stroke={c} stroke-width={w} fill="none" stroke-linecap="round" stroke-linejoin="round" />;

/** Bottom middle at 32,58. */
const LANDMARKS: Record<string, JSX.Element> = {
  lm_clock: <>{p('M23 58V20H41V58Z', V)}{p('M19 20 32 3 45 20Z', V2)}{rim('M19 20 32 3M23.5 21V57')}<circle cx="32" cy="29" r="7" fill={GLOW} />{l('M32 25V29L35 31', W3, 1.6)}{win('M29 41H35V48H29Z')}{p('M28 58V53H36V58Z', V2)}</>,
  lm_bakery: <>{p('M10 58V30H54V58Z', '#d9a878')}{p('M7 30 14 16H50L57 30Z', BR)}{p('M40 8H47V22H40Z', '#7e4550')}{win('M15 38H33V50H15Z')}{p('M38 58V40Q43 35 48 40V58Z', W2)}{p('M12 34H36L38 39H10Z', CREAM)}{p('M16 34H20L19 39H14ZM25 34H29L30 39H25Z', ROSE)}{l('M17 49Q20 44 23 49M25 49Q28 44 31 49', '#b4602c', 2.5)}{rim('M7 30 14 16')}</>,
  lm_fish: <>{p('M10 58V28H54V58Z', '#5f8a9c')}{p('M8 28H56V21H8Z', SEA)}{win('M14 36H36V48H14Z')}{p('M40 58V38H50V58Z', '#2f5f86')}{p('M14 14Q24 4 36 13L43 8V20L36 15Q24 24 14 14Z', '#9fd0dc')}<circle cx="20" cy="13" r="1.5" fill={W3} />{l('M29 21V18', S2)}{l('M12 50H38', CREAM, 3)}{l('M18 45H24M27 45H33', '#e58a72', 2.5)}{rim('M8 21.500H54')}</>,
  lm_reading: <>{p('M9 58V28H55V58Z', ST)}{p('M6 28 32 12 58 28Z', '#8a5a50')}{p('M13 32H18V54H13ZM24 32H28V54H24ZM36 32H40V54H36ZM46 32H51V54H46Z', '#fff')}{win('M29 38H35V54H29Z')}{win('M19 36H23V44H19ZM41 36H45V44H41Z')}{p('M6 54H58V58H6Z', ST2)}{l('M26 23Q29 20 32 23 35 20 38 23', GLOW, 2)}{rim('M6 28 32 12')}</>,
  lm_fountain: <>{p('M6 48H58L52 58H12Z', ST2)}{p('M8 47H56V51H8Z', ST)}{p('M20 34H44L38 40H26Z', ST2)}{p('M29 40H35V48H29Z', ST)}{l('M32 32V18M32 18Q24 14 22 30M32 18Q40 14 42 30M22 36Q16 34 14 45M42 36Q48 34 50 45', '#9fd8ea', 2.2)}{p('M32 6 35 12Q35 16 32 16T29 12Z', '#cfeef5')}{rim('M9 47.500H54')}</>,
  lm_garden: <>{p('M8 58V52H56V58Z', W2)}<circle cx="18" cy="40" r="11" fill={LEAF2} /><circle cx="46" cy="38" r="12" fill={LEAF2} /><circle cx="32" cy="30" r="14" fill={LEAF} /><g fill="#b79be0"><circle cx="25" cy="25" r="2.5" /><circle cx="35" cy="21" r="2.5" /><circle cx="40" cy="31" r="2.5" /><circle cx="30" cy="35" r="2.5" /><circle cx="14" cy="38" r="2.5" /><circle cx="49" cy="35" r="2.5" /></g>{l('M10 52V45M20 52V45M30 52V45M40 52V45M50 52V45M8 47H56', CREAM, 2.2)}{rim('M19 25Q24 16 33 16')}</>,
  lm_post: <>{p('M8 58V26H56V58Z', '#c9764e')}{p('M5 26V20H59V26Z', '#8a4a3c')}{win('M13 33H23V44H13ZM41 33H51V44H41Z')}{p('M27 58V38H37V58Z', W3)}{p('M20 4H44V18H20Z', CREAM)}{l('M20 4 32 13 44 4', ROSE, 2.2)}{p('M46 47H53V58H46Z', ROSE)}{l('M48 50H51', CREAM, 1.5)}{rim('M5 20.500H57')}</>,
  lm_station: <>{p('M6 58V32H58V58Z', '#8a7f9c')}{p('M2 34Q32 4 62 34Z', S2)}{win('M12 34Q32 14 52 34Z')}{l('M22 34V24M32 34V19M42 34V24', S2, 2)}{p('M12 40H52V58H12Z', V2)}{p('M20 44Q20 41 23 41H41Q44 41 44 44V56H20Z', ROSE)}{win('M24 45H40V50H24Z')}<circle cx="25" cy="53" r="1.5" fill={GLOW} /><circle cx="39" cy="53" r="1.5" fill={GLOW} />{l('M18 58H46', S, 2)}{rim('M2.5 33Q30 5 55 28')}</>,
  lm_theatre: <>{p('M8 58V22H56V58Z', '#96495a')}{p('M4 22Q32 2 60 22Z', '#6a2f48')}{win('M16 28H48V46H16Z')}{p('M16 28H24Q24 40 16 46ZM48 28H40Q40 40 48 46Z', ROSE)}{l('M27 33Q29 41 32 37 35 41 37 33', W3, 1.8)}{p('M10 48H54V52H10Z', GLOW)}{p('M26 52H38V58H26Z', W3)}{l('M14 50H50', '#e58a3c', 1.8)}{rim('M5 21Q30 4 54 18')}</>,
  lm_school: <>{p('M6 58V32H58V58Z', '#c08a5a')}{p('M24 58V20H40V58Z', '#d3a070')}{p('M21 20 32 10 43 20Z', BR)}{p('M4 32H24V27H8ZM40 32H60L56 27H40Z', BR)}{win('M10 37H15V44H10ZM18 37H22V44H18ZM42 37H46V44H42ZM49 37H54V44H49Z')}{p('M29 58V46H35V58Z', W3)}{p('M29 24Q32 21 35 24V28H29Z', '#f0c75e')}{l('M32 10V3', S)}{p('M32 3H40L38 5.5 40 8H32Z', LEAF)}{rim('M21 20 32 10')}</>,
  lm_lighthouse: <>{p('M6 58Q12 46 24 50T58 58Z', S2)}<path d="M36 14 63 5V23ZM28 14 1 5V23Z" class="lm-lit" fill={LAMP} opacity=".4" />{p('M24 54 27 20H37L40 54Z', CREAM)}{p('M25.5 38 26.2 30H37.800L38.5 38ZM24 54 24.7 46H39.300L40 54Z', ROSE)}{p('M25 10H39V20H25Z', V2)}{win('M28 11H36V19H28Z')}{p('M24 10 32 3 40 10Z', ROSE)}{rim('M27.5 21 24.5 53')}</>,
  lm_observatory: <>{p('M12 58V36H52V58Z', '#7f86a8')}{p('M10 36A22 22 0 0 1 54 36Z', S)}{p('M34 15 40 17V36H34Z', '#1c2145')}{l('M35 27 52 8', CREAM, 5)}{l('M49 11 53 7', '#f0c75e', 6)}{win('M18 42H24V50H18ZM40 42H46V50H40Z')}{p('M29 58V46H35V58Z', V2)}{p('M9 35H55V38H9Z', S2)}{rim('M11 34A21 21 0 0 1 30 14.5')}</>,
};
export const LANDMARK_IDS = Object.keys(LANDMARKS);

const Ground = ({ fill = '#3b4a6c' }: { fill?: string }) => <><path d="M4 58Q32 52 60 58L56 62H8Z" fill={fill} /></>;
const Pips = ({ n }: { n: number }) => <g>{seq(n).map((i) => <path key={i} d="M0-3 .9-1 3-.8 1.4 .6 1.9 2.8 0 1.7-1.9 2.8-1.4 .6-3-.8-.9-1Z" transform={`translate(${32 + (i - (n - 1) / 2) * 7} 61.5)`} fill="#ffd58a" stroke="#2a2036" stroke-width=".8" paint-order="stroke" />)}</g>;
function Building({ id, level, lit }: { id: string; level: number; lit: boolean }) {
  if (level < 1) return <><Ground /><path d="M14 58V34H50V58ZM14 46H50M26 34V58M38 34V58M14 34 26 46M38 46 50 34" stroke={W} stroke-width="2" fill="none" /><path d="M20 58V48H44V58Z" fill={S2} /><path d="M46 34V14H24M30 14V24" stroke="#f0c75e" stroke-width="2.2" fill="none" /></>;
  return <><Ground /><g class={lit ? undefined : 'lm-dark'}>{level > 1 && lit && <circle cx="32" cy="34" r={level > 2 ? 31 : 26} fill={LAMP} opacity={level > 2 ? .16 : .1} />}{LANDMARKS[id] ?? LANDMARKS.lm_clock}</g>{lit && <Pips n={Math.min(3, level)} />}</>;
}

export interface LandmarkProps { id: string; level?: number; lit?: boolean; size?: number; label?: string }
/** level 0 = building site, 1 to 3 = stars and a brighter glow; lit false = dark until it is relit. */
export function LandmarkDraw({ id, level = 1, lit = true, size, label }: LandmarkProps) {
  return useMemo(() => <Svg box="0 0 64 64" size={size} label={label}><Building id={id} level={level} lit={lit} /></Svg>, [id, level, lit, size, label]);
}

export interface PlotTileProps { kind: 'free' | 'closed' | 'quiet' | 'bylaw' | 'built' | 'park'; bylaw?: string; landmark?: string; level?: number; lit?: boolean; size?: number; label?: string }
export function PlotTileDraw({ kind, bylaw, landmark, level = 1, lit = true, size, label }: PlotTileProps) {
  return useMemo(() => {
    const closed = kind === 'closed', built = kind === 'built';
    const grass = built ? '#33456a' : kind === 'park' || kind === 'quiet' ? '#34565a' : '#2c3760';
    return (
      <Svg box="0 0 80 80" size={size} label={label}>
        <rect x="1" y="1" width="78" height="78" rx="9" fill="#4a5288" /><rect x="4" y="4" width="72" height="72" rx="7" fill={grass} /><path d="M6 24Q30 14 74 26V11Q74 5 68 5H12Q6 5 6 11Z" fill="#fff" opacity=".05" />
        <path d="M40 1V6M40 74V79M1 40H6M74 40H79" stroke="#8b93c8" stroke-width="1.6" stroke-dasharray="2 2" />
        {built && <><g opacity={lit ? 1 : .8}><Home x={16} y={36} s={.42} i={1} lit={lit ? 3 : 0} /><Home x={65} y={34} s={.42} i={2} lit={lit ? 3 : 0} /><Home x={13} y={70} s={.46} i={0} lit={lit ? 3 : 0} /><Home x={67} y={70} s={.46} i={3} lit={lit ? 3 : 0} /></g><g transform="translate(14 13) scale(.82)"><Building id={landmark ?? 'lm_clock'} level={level} lit={lit} /></g></>}
        {(kind === 'park' || kind === 'quiet') && <g><path d="M10 66Q30 50 44 60T72 50" stroke="#b9a98c" stroke-width="4" fill="none" opacity=".6" />{([[20, 34, 9], [58, 30, 11], [38, 24, 7], [62, 66, 6], [24, 54, 6]] as const).map(([x, y, r]) => <g key={x}><path d={`M${x} ${y}V${y + r + 5}`} stroke={W2} stroke-width="2.5" /><circle cx={x} cy={y} r={r} fill={LEAF2} /><circle cx={x - r * .2} cy={y - r * .2} r={r * .75} fill={LEAF} /></g>)}{kind === 'quiet' && <path d="M30 70V62M50 70V62M27 62H53M27 57H53" stroke={W} stroke-width="3" stroke-linecap="round" />}</g>}
        {(kind === 'free' || kind === 'bylaw' || closed) && <><path d="M12 66V60M22 68V62M58 68V62M68 66V60M10 63H26M54 65H70" stroke="#8b80a8" stroke-width="2" stroke-linecap="round" /><path d="M14 22l3-3 3 3M60 20l3-3 3 3M50 58l2-2 2 2" stroke={LEAF} stroke-width="1.8" fill="none" stroke-linecap="round" /></>}
        {bylaw && (built ? <svg x="57" y="3" width="20" height="20" viewBox="0 0 48 48"><Emblem id={bylaw} /></svg> : kind === 'bylaw' || closed ? <svg x="20" y="18" width="40" height="40" viewBox="0 0 48 48"><Emblem id={bylaw} /></svg> : null)}
        {kind === 'free' && <path d="M40 28V52M28 40H52" stroke={LAMP} stroke-width="3.5" stroke-linecap="round" />}
        {closed && <path d="M1 10Q1 1 10 1H70Q79 1 79 10V70Q79 79 70 79H10Q1 79 1 70Z" fill="var(--art-night)" opacity=".55" />}
      </Svg>
    );
  }, [kind, bylaw, landmark, level, lit, size, label]);
}
export const BYLAW_IDS = EMBLEM_IDS.filter((x) => x.startsWith('by_'));
