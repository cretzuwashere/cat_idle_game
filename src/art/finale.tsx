// The Last Push: fourteen cats push the Moon, one after the other, then the player does. It falls past everything
// and lands on the coffee table. The human puts it back. One tall drawing, 400 x 960, and a camera that follows.
import { useEffect, useRef, useState } from 'preact/hooks';
import type { CatId } from '../engine/types.ts';
import { CAT_ORDER } from './cat-looks.tsx';
import { CatArt, CatPortrait } from './cats.tsx';
import { r1, seq } from './kit.tsx';
import { MoonBody } from './moon.tsx';
import { CREAM, Frame, GLOW, LAMP, Roofs, ROSE, Sil, Stars, W, W2, W3 } from './scene-kit.tsx';

type Phase = 'push' | 'fall' | 'land' | 'hand' | 'back';
const NEXT: Partial<Record<Phase, [Phase, number]>> = { fall: ['land', 2600], land: ['hand', 2400], hand: ['back', 1500] };
const FULL = 15, CAM = 720;

export interface MoonFallProps {
  /** 0 to 15: how many pushes happened. 1 to 14 = the cats in the order they joined, 15 = the player */
  pushes: number;
  cats?: CatId[];
  onLanded?: () => void;
  /** the Moon is back in the sky */
  onDone?: () => void;
  label?: string;
}
export function MoonFallDraw({ pushes, cats = CAT_ORDER as CatId[], onLanded, onDone, label }: MoonFallProps) {
  const [phase, go] = useState<Phase>('push');
  const say = useRef({ onLanded, onDone });
  say.current = { onLanded, onDone };
  useEffect(() => {
    if (pushes < FULL) { go('push'); return; }
    const wait = setTimeout(() => go((p) => (p === 'push' ? 'fall' : p)), 900);
    return () => clearTimeout(wait);
  }, [pushes >= FULL]);
  useEffect(() => {
    if (phase === 'land') say.current.onLanded?.();
    const next = NEXT[phase];
    const wait = next ? setTimeout(() => go(next[0]), next[1]) : phase === 'back' ? setTimeout(() => say.current.onDone?.(), 1900) : 0;
    return () => clearTimeout(wait);
  }, [phase]);

  const n = Math.min(pushes, FULL), down = phase !== 'push';
  const moonX = 236 + n * 3.6;
  const moon = phase === 'push' ? `translate(${r1(moonX)}px, ${n >= FULL ? 96 : 92}px) rotate(${r1(n * 1.6)}deg)`
    : phase === 'back' ? `translate(200px, ${CAM - 130}px) rotate(360deg)` : `translate(200px, ${CAM + 122}px) rotate(360deg)`;
  const pusher = n > 0 && n < FULL ? cats[n - 1] : undefined;
  return (
    <Frame label={label}>
      <g class={`mf mf-${phase}`}>
        <g class="mf-cam" style={{ transform: `translateY(${down ? -CAM : 0}px)` }}>
          <path d="M0-60H400V300H0Z" fill="var(--art-night)" /><path d="M0 300H400V720H0Z" fill="var(--art-dusk)" /><path d="M0 460Q200 440 400 470V720H0Z" fill="var(--art-dusk-2)" /><path d="M0 590Q200 570 400 600V720H0Z" fill="var(--art-haze)" opacity=".7" />
          <Stars n={110} h={430} salt={81} />
          <g fill="#c9cdee" opacity=".75"><path d="M20 372Q26 350 50 356 72 336 94 356 122 352 122 372ZM280 420Q286 400 306 406 330 388 350 406 380 402 382 420Z" /><path d="M150 476Q156 460 172 464 190 450 206 464 226 462 228 476Z" /></g>
          <g transform="translate(70 300) rotate(-12)"><path d="M-40-8H-12V8H-40ZM12-8H40V8H12Z" fill="#4a6fb0" /><rect x="-9" y="-11" width="18" height="22" rx="3" fill="#d9dbe6" /></g>
          <Roofs y={650} salt={9} lit={.6} fill="#454b85" /><Roofs y={690} salt={14} lit={.5} fill="#2f3667" /><path d="M0 688H400V722H0Z" fill="#2f3667" /><Sil x={320} y={662} s={.9} />
          {/* the top shelf */}
          <path d="M-10 150H286Q290 150 290 154V158Q290 162 286 162H-10Z" fill="#cbb58c" /><path d="M-10 151H287" stroke={GLOW} stroke-width="2.5" /><path d="M60 162V176H76V162ZM220 162V176H236V162Z" fill="#a9936f" />
          {pusher && <g key={pusher} class="mf-in"><g transform={`translate(${r1(moonX - 58 - 82)} 62)`}><CatArt cat={pusher} posture="shove" size={92} /></g></g>}
          {n >= FULL && <g class="mf-paw"><path d="M-40 118Q70 108 208 102" stroke={GLOW} stroke-width="45" stroke-linecap="round" fill="none" transform="translate(-1.5 -2)" /><path d="M-40 118Q70 108 208 102" stroke={CREAM} stroke-width="44" stroke-linecap="round" fill="none" /><path d="M217 90 225 91M220 102H229M217 114 225 113" stroke="#cbb39c" stroke-width="3" stroke-linecap="round" /></g>}
          <g transform="translate(0 196)">{cats.slice(0, 14).map((c, i) => <g key={c} transform={`translate(${r1(200 + (i - 6.5) * 27 - 12)} 0)`} opacity={i < n ? 1 : .35}><CatPortrait cat={c} size={24} mood={i < n ? 'knead' : undefined} />{i === n - 1 && <path d="M7 29H17" stroke={LAMP} stroke-width="2.5" stroke-linecap="round" />}</g>)}</g>
          {/* the living room */}
          <g transform={`translate(0 ${CAM})`}>
            <path d="M0 0H400V300H0Z" fill="#573d60" /><g stroke="#634768" stroke-width="5">{seq(10).map((i) => <path key={i} d={`M${30 + i * 40} 0V188`} />)}</g><path d="M0 188H400V300H0Z" fill={W3} /><path d="M0 0H400" stroke={W2} stroke-width="10" />
            <path d="M28 30H98V112H28Z" fill="var(--art-dusk)" /><path d="M28 30H98V112H28ZM63 30V112M28 70H98" fill="none" stroke={CREAM} stroke-width="5" /><circle class="mf-home" cx="81" cy="50" r="8" fill="var(--art-moon)" />
            <g class="mf-table"><path d="M92 192H110L104 228H96ZM290 192H308L304 228H296Z" fill={W2} /><path d="M60 180H340V193H60Z" fill={W} /><path d="M62 181H338" stroke={GLOW} stroke-width="2.5" opacity=".8" /></g>
            <g class="mf-hop"><g transform="translate(52 97)"><CatArt cat="cat_pudding" posture="stare" size={86} /></g><g transform="translate(266 101)"><CatArt cat="cat_dumpling" posture={phase === 'fall' ? 'nap' : 'stare'} size={82} /></g></g>
          </g>
          <g class="mf-moon" style={{ transform: moon }}><g class="mf-squash"><MoonBody r={58} face={phase === 'push' ? (n > 9 ? 'worried' : 'calm') : phase === 'back' ? 'calm' : 'oops'} glow={phase !== 'fall'} /></g></g>
          <g class="mf-hand" style={{ opacity: phase === 'hand' || phase === 'back' ? 1 : 0, transform: `translateY(${phase === 'hand' ? CAM + 66 : phase === 'back' ? CAM - 186 : CAM - 190}px)` }}>
            <path d="M176-190H224V-34H176Z" fill="#5f7f86" /><path d="M170-44H230V-26H170Z" fill="#7797a0" /><path d="M182-28H218Q222-8 236 2 238 16 224 18H176Q162 16 164 2 178-8 182-28Z" fill="#e8b48e" /><path d="M176 8Q160 14 156 36M188 12Q180 24 180 45M200 12V48M212 12Q220 24 220 45M224 8Q240 14 244 36" stroke="#e8b48e" stroke-width="12.5" stroke-linecap="round" fill="none" /><path d="M187 24Q186 32 186.5 38M213 24Q214 32 213.5 38M171 22Q168 28 166 34M229 22Q232 28 234 34" stroke="#b97f66" stroke-width="1.8" stroke-linecap="round" fill="none" /><path d="M182-26Q178-9 165 2" stroke={GLOW} stroke-width="2" fill="none" opacity=".7" /><circle cx="200" cy="-35" r="3" fill={ROSE} />
          </g>
        </g>
      </g>
    </Frame>
  );
}
