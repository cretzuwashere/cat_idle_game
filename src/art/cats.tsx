// Cats: one skeleton per posture, one look per cat (cat-looks.tsx).
// Every part is drawn as rim light (shifted to the lamp), coat, shade, marks. No outlines; ink is for faces only.
import { useId, useMemo } from 'preact/hooks';
import type { JSX } from 'preact';
import type { CatId, PostureId } from '../engine/types.ts';
import { LOOKS, type Look } from './cat-looks.tsx';
import { r1, Svg, type Kids } from './kit.tsx';

type Mood = PostureId | 'calm';
interface Part { l: Look; id: string }
const look = (cat: string): Look => LOOKS[cat] ?? LOOKS.cat_pudding!;
const rimOf = (l: Look): string => l.rim ?? 'var(--art-glow)';

/** A clipped solid: rim, shade, coat, marks. `box` places the 100 x 100 space of the marks. */
function Solid({ d, id, l, move = 'translate(-4 -3)', children }: { d: string; id: string; l: Look; move?: string; children?: Kids }) {
  if (l.ghost) return <path d={d} fill={l.shade} stroke={l.mark} stroke-width="1.7" stroke-dasharray="5 3.2" stroke-linecap="round" />;
  return (
    <>
      <path d={d} fill={rimOf(l)} transform="translate(-1.3 -1.3)" />
      <clipPath id={id}><path d={d} /></clipPath>
      <g clip-path={`url(#${id})`}>
        <path d={d} fill={l.shade} />
        <path d={d} fill={l.coat} transform={move} />
        {children}
      </g>
    </>
  );
}

function Limb({ d, l, w, paw = true, tone }: { d: string; l: Look; w: number; paw?: boolean; tone?: string }) {
  const line = { d, fill: 'none', 'stroke-linecap': 'round', 'stroke-width': w } as const;
  if (l.ghost) return <><path {...line} stroke={l.mark} stroke-width={w + 1.6} stroke-dasharray="4 3" stroke-linecap="butt" /><path {...line} stroke={l.shade} stroke-width={w - 1.6} /></>;
  return (
    <>
      <path {...line} stroke={rimOf(l)} transform="translate(-1.1 -1)" />
      <path {...line} stroke={tone ?? l.coat} />
      {paw && l.paw && l.sock && <path {...line} stroke={l.paw} pathLength={100} stroke-dasharray="100 200" stroke-dashoffset={-(100 - l.sock * 5)} />}
    </>
  );
}

function Paw({ x, y, l, r = 6.4 }: { x: number; y: number; l: Look; r?: number }) {
  const s = l.pawSize ?? 1;
  const rx = r1(r * (s > 1 ? s * .84 : 1)), ry = r1(4.4 * (s > 1 ? s * .84 : 1));
  if (l.ghost) return null;
  const toes = s > 1 ? [-.62, -.22, .22, .62] : [-.33, .33];
  return (
    <g>
      <ellipse cx={x - .9} cy={y - .9} rx={rx} ry={ry} fill={rimOf(l)} />
      <ellipse cx={x} cy={y} rx={rx} ry={ry} fill={l.paw ?? l.coat} />
      <path d={toes.map((t) => `M${r1(x + rx * t)} ${r1(y + ry * .15)}v${r1(ry * .7)}`).join('')} stroke={l.shade} stroke-width="1.2" stroke-linecap="round" />
    </g>
  );
}

function Tail({ d, l, root }: { d: string; l: Look; root: string }) {
  const len = l.tailLen ?? 100;
  const line = { d, fill: 'none', 'stroke-width': l.tail, pathLength: 100, 'stroke-linecap': 'round' } as const;
  if (l.ghost) return <g class="ca-tail" style={{ transformOrigin: root }}><path {...line} stroke={l.mark} stroke-dasharray="4 3" stroke-linecap="butt" /><path {...line} stroke-width={l.tail - 3.2} stroke={l.shade} /></g>;
  return (
    <g class="ca-tail" style={{ transformOrigin: root }}>
      <path {...line} stroke={rimOf(l)} stroke-dasharray={`${len} 200`} transform="translate(-1.3 -1.2)" />
      <path {...line} stroke={l.shade} stroke-dasharray={`${len} 200`} />
      <path {...line} stroke={l.coat} stroke-width={l.tail * .74} stroke-dasharray={`${len} 200`} transform="translate(-.7 -.7)" />
      {l.tailRings && <path {...line} stroke-linecap="butt" stroke={l.tailRings} stroke-dasharray={ringDash(len)} />}
      {l.tailTip && <path {...line} stroke={l.tailTip} stroke-dasharray={`${r1(len * .28)} 200`} stroke-dashoffset={-r1(len * .72)} />}
    </g>
  );
}
const ringDash = (len: number): string => {
  let s = '0 34', at = 34;
  for (; at + 7 < len - 6; at += 16) s += ' 7 9';
  return `${s} ${r1(len - at + 1)} 200`;
};

// ---------------------------------------------------------------- head
function headPath(l: Look): string {
  const { hw: w, hh: h } = l;
  if (l.fluff) return `M0 ${-h}C${w * .6} ${-h} ${w * .95} ${-h * .5} ${w} ${-h * .05}L${w * 1.22} ${h * .1} ${w * 1.02} ${h * .3} ${w * 1.2} ${h * .56} ${w * .92} ${h * .62} ${w * .95} ${h * .95} ${w * .62} ${h * .9} ${w * .5} ${h * 1.18} ${w * .2} ${h}Q0 ${h * 1.1} ${-w * .2} ${h}L${-w * .5} ${h * 1.18} ${-w * .62} ${h * .9} ${-w * .95} ${h * .95} ${-w * .92} ${h * .62} ${-w * 1.2} ${h * .56} ${-w * 1.02} ${h * .3} ${-w * 1.22} ${h * .1} ${-w} ${-h * .05}C${-w * .95} ${-h * .5} ${-w * .6} ${-h} 0 ${-h}Z`;
  return `M0 ${-h}C${r1(w * .62)} ${-h} ${w} ${r1(-h * .55)} ${w} ${r1(h * .16)}C${w} ${r1(h * .8)} ${r1(w * .56)} ${h} 0 ${h}S${-w} ${r1(h * .8)} ${-w} ${r1(h * .16)}C${-w} ${r1(-h * .55)} ${r1(-w * .62)} ${-h} 0 ${-h}Z`;
}

function Ear({ l, side }: { l: Look; side: -1 | 1 }) {
  const { hw: w, hh: h, ear: e } = l;
  const k = l.earW ?? 1, tilt = l.earTilt ?? 0;
  const xi = side * w * (.84 - .62 * k), yi = -h * .82, xo = side * w * .96, yo = -h * .18;
  const xt = side * (w * .74 + tilt), yt = -h - e + tilt * .6;
  const nick = l.nick && side === 1;
  const d = nick
    ? `M${r1(xi)} ${r1(yi)}L${r1(xt - 2)} ${r1(yt)} ${r1(xt + 1)} ${r1(yt + 7)} ${r1(xt + 5)} ${r1(yt + 3)} ${r1(xo)} ${r1(yo)}Z`
    : `M${r1(xi)} ${r1(yi)}Q${r1((xi + xt) / 2 + side)} ${r1((yi + yt) / 2 - 2)} ${r1(xt)} ${r1(yt)}Q${r1((xo + xt) / 2 + side * 3)} ${r1((yo + yt) / 2 - 2)} ${r1(xo)} ${r1(yo)}Z`;
  const fill = l.ears?.[side === -1 ? 0 : 1] ?? l.coat;
  const join = { 'stroke-linejoin': 'round', 'stroke-width': 3 } as const;
  if (l.ghost) return <path d={d} fill={l.shade} stroke={l.mark} stroke-width="1.7" stroke-dasharray="5 3" stroke-linejoin="round" />;
  const cx = (xi + xo + xt) / 3, cy = (yi + yo + yt) / 3;
  return (
    <>
      <path d={d} fill={rimOf(l)} stroke={rimOf(l)} {...join} transform="translate(-1.3 -1.3)" />
      <path d={d} fill={fill} stroke={fill} {...join} />
      <path d={d} fill={l.inner} transform={`translate(${r1(cx * .42)} ${r1(cy * .42 + 1)}) scale(.58)`} />
    </>
  );
}

function Eyes({ l, mood }: { l: Look; mood: Mood }) {
  const line = l.line ?? '#4a2f36';
  const dx = l.hw * .42;
  const stroke = { fill: 'none', stroke: line, 'stroke-width': 2.5, 'stroke-linecap': 'round' } as const;
  if (mood === 'nap' || mood === 'knead') {
    const one = (x: number) => (mood === 'nap' ? `M${r1(x - 4.6)} 0Q${r1(x)} 5 ${r1(x + 4.6)} 0` : `M${r1(x - 4.6)} 2.5Q${r1(x)} -4 ${r1(x + 4.6)} 2.5`);
    return <path d={one(-dx) + (l.oneEye ? '' : one(dx))} {...stroke} />;
  }
  const R = mood === 'stare' ? 7.2 : 5.6;
  const px = mood === 'shove' ? 1.7 : 0, py = l.lookUp ? -1.9 : 0;
  const lid = mood === 'shove' || l.lids;
  const eye = (x: number, color: string) => (
    <g key={x}>
      <circle cx={x} r={R + 1.2} fill={line} opacity={l.ghost ? 0 : .9} />
      <circle cx={x} r={R} fill={color} />
      <g class="ca-look"><ellipse cx={x + px} cy={py} rx={mood === 'stare' ? 2.9 : 2.9} ry={mood === 'stare' ? 4.9 : 4.2} fill="#1d1526" /><circle cx={x + px - 1.5} cy={py - 2} r="1.5" fill="#fff" /></g>
    </g>
  );
  return (
    <g>
      {eye(-dx, l.eye)}{!l.oneEye && eye(dx, l.oddEye ?? l.eye)}
      {lid && !l.ghost && [-dx, dx].slice(0, l.oneEye ? 1 : 2).map((x) => {
        const s = x < 0 ? 1 : -1; // inner end lower: a plan is being made
        const r = R + 1.5, turn = l.lids ? 0 : s * .32, up = l.lids ? .06 : .3;
        const p = (a: number) => `${r1(x + r * Math.cos(a))} ${r1(r * Math.sin(a))}`;
        const from = p(Math.PI + up + turn), to = p(-up + turn);
        return <g key={x}><path d={`M${from}A${r} ${r} 0 0 1 ${to}Z`} fill={l.lidFill?.[x < 0 ? 0 : 1] ?? l.coat} /><path d={`M${from}L${to}`} {...stroke} /></g>;
      })}
    </g>
  );
}

function Head({ l, id, mood }: Part & { mood: Mood }) {
  const line = l.line ?? '#4a2f36';
  const mouth = mood === 'shove' ? 'M-4.5 11.500Q-1 14 1 11.5 4 14 7 10' : 'M-4.5 11Q-2 14.5 0 11.5 2 14.5 4.5 11';
  return (
    <g>
      {!l.fold && <><Ear l={l} side={-1} /><Ear l={l} side={1} /></>}
      <Solid d={headPath(l)} id={id} l={l} move="translate(-2.5 -2)">
        {l.muzzle && <path d="M0 5C6 3 12 6 12 12S6 22 0 22-12 18-12 12-6 3 0 5Z" fill={l.light} />}
        {l.head?.()}
      </Solid>
      {l.fold && [-1, 1].map((k) => (
        <g key={k} transform={`scale(${k} 1) translate(${r1(l.hw * .62)} ${r1(-l.hh * .82)}) rotate(24)`} stroke-linejoin="round" stroke-width="2.5">
          <path d="M-8-1Q0-8 8 1L3 8Z" fill={l.shade} stroke={l.shade} transform="translate(.8 1.4)" /><path d="M-8-1Q0-8 8 1L3 8Z" fill={l.coat} stroke={l.coat} />
        </g>
      ))}
      <Eyes l={l} mood={mood} />
      <path d="M-2.8 6.500H2.800L0 9.600Z" fill={l.nose ?? '#d4697a'} stroke={l.nose ?? '#d4697a'} stroke-width="1.4" stroke-linejoin="round" />
      <path d={mouth} fill="none" stroke={line} stroke-width="1.8" stroke-linecap="round" />
      <path d={`M${-l.hw + 5} 8L${-l.hw - 7} 5.500M${-l.hw + 5} 11L${-l.hw - 6} 12.500M${l.hw - 5} 8L${l.hw + 7} 5.500M${l.hw - 5} 11L${l.hw + 6} 12.5`} stroke="#fff" stroke-opacity=".6" stroke-width="1.1" stroke-linecap="round" />
      {l.worn?.()}
    </g>
  );
}

// ---------------------------------------------------------------- postures; the ground is y = 94
const at = (x: number, y: number, s = 1, turn = 0) => `translate(${r1(x)} ${r1(y)})${turn ? ` rotate(${turn})` : ''}${s !== 1 ? ` scale(${s})` : ''}`;
/** The marks of the body, stretched from 100 x 100 onto a box. */
const Marks = ({ l, side, x, y, w, h }: { l: Look; side: boolean; x: number; y: number; w: number; h: number }) =>
  (l.body && !l.ghost ? <g transform={`translate(${r1(x)} ${r1(y)}) scale(${r1(w) / 100} ${r1(h) / 100})`}>{l.body(side)}</g> : null);
const Chin = ({ x, y, w, l }: { x: number; y: number; w: number; l: Look }) => (l.ghost ? null : <ellipse cx={x + 2} cy={y} rx={w} ry="7" fill="#2a1a3a" opacity=".22" />);

function Stare({ l, id }: Part) {
  const tall = l.tall ?? 1, w = l.wide, leg = l.leg ?? 9;
  const T = 94 - 45 * tall, B = 24 * w, S = 13 * w, hy = 94 - 57 * tall;
  const d = `M${r1(50 - S)} ${r1(T)}C${r1(50 - S - 5)} ${r1(T + 16)} ${r1(50 - B)} ${r1(T + 22)} ${r1(50 - B)} 83Q${r1(50 - B)} 94 ${r1(50 - B + 10)} 94H${r1(50 + B - 10)}Q${r1(50 + B)} 94 ${r1(50 + B)} 83C${r1(50 + B)} ${r1(T + 22)} ${r1(50 + S + 5)} ${r1(T + 16)} ${r1(50 + S)} ${r1(T)}Q50 ${r1(T - 8)} ${r1(50 - S)} ${r1(T)}Z`;
  const fx = Math.max(6, 6.6 * w);
  return (
    <>
      <Tail d={`M${r1(46 + B)} 88C${r1(66 + B)} 92 ${r1(66 + B)} 72 ${r1(58 + B)} 64S${r1(60 + B)} 46 ${r1(66 + B)} 50`} l={l} root={`${r1(46 + B)}px 88px`} />
      <g class="ca-breathe">
        <Solid d={d} id={`${id}b`} l={l}>
          <Marks l={l} side={false} x={50 - B} y={T - 4} w={B * 2} h={98 - T} />
          <path d={`M${r1(50 - fx - leg / 2)} 94V${r1(T + 28)}M50 94V${r1(T + 30)}M${r1(50 + fx + leg / 2)} 94V${r1(T + 28)}`} stroke={l.shade} stroke-width="1.8" stroke-linecap="round" />
          <Chin x={50} y={hy + l.hh} w={l.hw * .8} l={l} />
        </Solid>
        <Paw x={50 - fx} y={90.5} l={l} r={leg * .7} /><Paw x={50 + fx} y={90.5} l={l} r={leg * .7} />
        <g transform={at(50, hy)}>{l.neck?.()}<Head l={l} id={`${id}h`} mood="stare" /></g>
      </g>
    </>
  );
}

function Knead({ l, id }: Part) {
  const w = Math.min(1.2, l.wide * .5 + .55), B = 29 * w, leg = (l.leg ?? 9) + 1.5;
  const T = 52 - ((l.tall ?? 1) - 1) * 20;
  const d = `M${r1(50 - B)} 86C${r1(50 - B)} ${r1(T + 10)} ${r1(50 - 16 * w)} ${r1(T)} 50 ${r1(T)}S${r1(50 + B)} ${r1(T + 10)} ${r1(50 + B)} 86Z`;
  const cushion = 'M12 88Q10 82 17 82H83Q90 82 88 88 91 95 82 95H18Q9 95 12 88Z';
  const ax = 11 * w + (l.pawSize ? 3 : 0);
  return (
    <>
      <Tail d={`M${r1(46 + B)} 80C${r1(64 + B)} 78 ${r1(62 + B)} 60 ${r1(56 + B)} 52S${r1(57 + B)} 36 ${r1(64 + B)} 40`} l={l} root={`${r1(46 + B)}px 80px`} />
      <path d={cushion} fill="var(--art-lamp)" transform="translate(-1.2 -1.2)" /><path d={cushion} fill="var(--art-rose-2)" />
      <path d="M14 86Q14 82 18 82H82Q86 82 85 86 84 90 78 90H20Q15 90 14 86Z" fill="var(--art-rose)" />
      <g class="ca-breathe">
        <Solid d={d} id={`${id}b`} l={l}>
          <Marks l={l} side={false} x={50 - B} y={T} w={B * 2} h={88 - T} />
          <Chin x={50} y={T + 16} w={l.hw * .9} l={l} />
        </Solid>
        <g transform={at(50, T - 1)}>{l.neck?.()}</g>
        {([-1, 1] as const).map((s) => (
          <g key={s} class={s < 0 ? 'ca-pawl' : 'ca-pawr'}>
            <Limb d={`M${r1(50 + s * ax)} 74V85`} l={l} w={leg} paw={false} />
            <Paw x={50 + s * ax} y={86.5} l={l} r={leg * .66} />
          </g>
        ))}
        <g transform={at(50, T - 1)}><Head l={l} id={`${id}h`} mood="knead" /></g>
      </g>
    </>
  );
}

function Shove({ l, id }: Part) {
  const w = l.wide * .6 + .4, long = l.long ?? 1, leg = l.leg ?? 9;
  const up = 50 - (w - 1) * 16, lo = 78 + (w - 1) * 8, back = 32 - 20 * long;
  const d = `M${r1(back)} ${r1(up + 14)}C${r1(back)} ${r1(up)} ${r1(back + 12)} ${r1(up - 5)} ${r1(back + 26)} ${r1(up - 1)}C44 ${r1(up + 2)} 52 ${r1(up - 6)} 62 ${r1(up - 4)}C76 ${r1(up)} 74 ${r1(lo - 2)} 60 ${r1(lo)}C48 ${r1(lo + 2)} 34 ${r1(lo + 2)} ${r1(back + 10)} ${r1(lo)}C${r1(back + 2)} ${r1(lo - 2)} ${r1(back)} ${r1(up + 22)} ${r1(back)} ${r1(up + 14)}Z`;
  const hy = 41 - ((l.tall ?? 1) - 1) * 40;
  return (
    <>
      <Tail d={`M${r1(back + 5)} ${r1(up + 10)}C${r1(back - 12)} ${r1(up + 6)} ${r1(back - 12)} ${r1(up - 16)} ${r1(back - 3)} ${r1(up - 24)}S${r1(back + 6)} ${r1(up - 40)} ${r1(back - 1)} ${r1(up - 42)}`} l={l} root={`${r1(back + 5)}px ${r1(up + 10)}px`} />
      <Limb d={`M${r1(back + 18)} 74 ${r1(back + 21)} 89`} l={l} w={leg} tone={l.shade} /><Limb d="M52 74 50 89" l={l} w={leg} tone={l.shade} />
      <g class="ca-lean">
        <Solid d={d} id={`${id}b`} l={l}>
          <Marks l={l} side x={back} y={up - 5} w={72 - back} h={lo - up + 6} />
          <Chin x={63} y={hy + l.hh + 1} w={l.hw * .8} l={l} />
        </Solid>
        <g class="ca-push">
          <Limb d="M63 70Q76 74 88 67" l={l} w={leg} />
          <g transform="rotate(-72 90 66)"><Paw x={90} y={67} l={l} r={leg * .66} /></g>
        </g>
        <g transform={at(63, hy, .94, 5)}>{l.neck?.()}<Head l={l} id={`${id}h`} mood="shove" /></g>
      </g>
      <Limb d={`M${r1(back + 9)} 72 ${r1(back + 8)} 89`} l={l} w={leg + 1} /><Limb d="M61 74 62 89" l={l} w={leg} />
      <Paw x={back + 9.5} y={90.5} l={l} r={leg * .7} /><Paw x={63.5} y={90.5} l={l} r={leg * .7} />
    </>
  );
}

function Nap({ l, id }: Part) {
  const w = l.wide * .5 + .5, T = 60 - (w - 1) * 26, long = l.long ?? 1, R = 52 + 40 * Math.min(1.08, w * .3 + .7) * long;
  const d = `M12 88C10 74 24 ${r1(T)} 52 ${r1(T)}C${r1(R - 12)} ${r1(T)} ${r1(R)} 74 ${r1(R)} 86Q${r1(R)} 94 ${r1(R - 9)} 94H20Q12 94 12 88Z`;
  const hs = .9, hy = 93 - l.hh * hs;
  return (
    <>
      <g class="ca-breathe">
        <Solid d={d} id={`${id}b`} l={l}>
          <Marks l={l} side x={R} y={T} w={12 - R} h={96 - T} />
          {!l.ghost && <path d={`M${r1(R - 28)} 94C${r1(R - 32)} 78 ${r1(R - 16)} 71 ${r1(R - 6)} 77`} fill="none" stroke={l.shade} stroke-width="2.2" stroke-linecap="round" />}
          <Chin x={36} y={hy + 6} w={l.hw + 2} l={l} />
        </Solid>
      </g>
      <Tail d={`M${r1(R - 4)} 86C${r1(R)} 96 ${r1(R - 22)} 92 44 ${r1(95 - l.tail * .45)}`} l={l} root="90px 88px" />
      <g transform={at(32, hy, hs, -5)}><Head l={l} id={`${id}h`} mood="nap" /></g>
    </>
  );
}
const POSES: Record<PostureId, (p: Part) => JSX.Element> = { stare: Stare, knead: Knead, shove: Shove, nap: Nap };

export interface CatArtProps { cat: CatId; posture: PostureId; size?: number; flip?: boolean; still?: boolean; label?: string }
/** A whole cat on a 100 x 100 field, feet near the bottom edge, pushing to the right. */
export function CatArt({ cat, posture, size, flip, still, label }: CatArtProps) {
  const id = useId();
  return useMemo(() => {
    const l = look(cat), Pose = POSES[posture], s = l.scale ?? 1;
    const move = `${flip ? 'translate(100 0) scale(-1 1)' : ''}${s !== 1 ? ` translate(${r1(50 - 50 * s)} ${r1(94 - 94 * s)}) scale(${s})` : ''}`.trim();
    return <Svg box="0 -4 100 100" size={size} label={label} class={`ca-${posture}${still ? ' ca-still' : ''}`}><g transform={move || undefined}><Pose l={l} id={id} /></g></Svg>;
  }, [cat, posture, size, flip, still, label, id]);
}

export interface CatPortraitProps { cat: CatId; size?: number; mood?: PostureId; label?: string }
export function CatPortrait({ cat, size, mood, label }: CatPortraitProps) {
  const id = useId();
  return useMemo(() => {
    const l = look(cat);
    return <Svg box="-32 -36 64 64" size={size} label={label} class="ca-still">{l.neck?.()}<Head l={l} id={id} mood={mood ?? 'calm'} /></Svg>;
  }, [cat, size, mood, label, id]);
}
