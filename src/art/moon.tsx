import { Svg } from './kit.tsx';

export type MoonFace = 'none' | 'calm' | 'worried' | 'oops' | 'asleep';
/** The Moon as a group: r = radius, 0,0 = middle. Soft light around it is three flat rings, no filter. */
export function MoonBody({ r, face = 'none', glow = true }: { r: number; face?: MoonFace; glow?: boolean }) {
  return (
    <g transform={`scale(${r / 50})`}>
      {glow && <><circle r="84" fill="var(--art-moon)" opacity=".06" /><circle r="70" fill="var(--art-moon)" opacity=".09" /><circle r="58" fill="var(--art-moon)" opacity=".14" /></>}
      <circle r="50" fill="var(--art-moon-2)" />
      <path d="M31-39A50 50 0 1 0-20 45.8 62 62 0 0 0 31-39Z" fill="var(--art-moon)" />
      <g fill="var(--art-moon-2)" opacity=".75"><circle cx="-26" cy="-20" r="8" /><circle cx="6" cy="-34" r="5" /><circle cx="-34" cy="12" r="5" /><circle cx="-8" cy="33" r="7" /><circle cx="17" cy="22" r="4" /></g>
      <g fill="#c9a766" opacity=".6"><circle cx="37" cy="8" r="6" /><circle cx="28" cy="31" r="4" /></g>
      {face !== 'none' && (
        <g stroke="#6b4a3f" stroke-width="3" fill="none" stroke-linecap="round">
          {face === 'calm' && <path d="M-22 0Q-16 5-10 0M8 0Q14 5 20 0M-6 13Q-1 17 4 13" />}
          {face === 'asleep' && <path d="M-24-3Q-16 5-8-3M6-3Q14 5 22-3M-4 15Q-1 12 2 15" />}
          {face === 'worried' && <><path d="M-24-11-12-14M22-11 10-14M-6 16Q-1 12 4 16" /><g fill="#6b4a3f" stroke="none"><circle cx="-16" cy="0" r="4" /><circle cx="14" cy="0" r="4" /></g></>}
          {face === 'oops' && <><circle cx="-16" cy="-2" r="7" fill="#fff" /><circle cx="14" cy="-2" r="7" fill="#fff" /><g fill="#6b4a3f" stroke="none"><circle cx="-16" cy="0" r="3" /><circle cx="14" cy="0" r="3" /><ellipse cx="-1" cy="18" rx="5" ry="7" /></g></>}
        </g>
      )}
    </g>
  );
}

/** Radius of the Moon in a 400 x 240 scene, scene 1 to 16. It grows a little at every layer. */
export const MOON_R = [8, 9.5, 11, 12.5, 14, 16, 18, 20.5, 23, 26, 29.5, 33, 44, 52, 150, 58];

export function Moon({ size, stage = 1, face, label }: { size?: number; stage?: number; face?: MoonFace; label?: string }) {
  return <Svg box="-60 -60 120 120" size={size} label={label}><MoonBody r={50} face={face ?? (stage > 14 ? 'oops' : stage > 11 ? 'worried' : stage > 4 ? 'calm' : 'none')} glow={false} /></Svg>;
}
