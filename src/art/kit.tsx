// Small helpers shared by all drawings.
import type { ComponentChildren } from 'preact';
import './art.css';
import './film.ts';

export type Kids = ComponentChildren;

/** Fixed pseudo random number 0..1 for slot i: same props, same drawing. */
export const rnd = (i: number, salt = 0): number => {
  let h = Math.imul(i + 1, 0x9e3779b1) ^ Math.imul(salt + 7, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
};
export const seq = (n: number): number[] => Array.from({ length: n }, (_, i) => i);
export const r1 = (n: number): number => Math.round(n * 10) / 10;

interface SvgProps { box: string; size?: number; label?: string; class?: string; fit?: string; children: Kids; style?: Record<string, string | number> }
/** The one <svg> every component returns. Hidden from screen readers unless it has a label. */
export function Svg({ box, size, label, class: c = '', fit, children, style }: SvgProps) {
  const [, , w, h] = box.split(' ').map(Number) as [number, number, number, number];
  return (
    <svg
      class={`art ${size === undefined && !fit ? 'art-fill ' : ''}${c}`} viewBox={box} style={style} preserveAspectRatio={fit}
      width={size} height={size === undefined ? undefined : r1((size * h) / w)}
      role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : 'true'}
    >{children}</svg>
  );
}
