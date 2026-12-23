// The map: twelve plots, four in a row. Used by the town screen and to choose the next district.
import { PlotTile } from '../../art/index.tsx';
import { BYLAWS, LANDMARKS } from '../../content/index.ts';
import { name, t } from '../../text/index.ts';
import { useView, views } from './read.ts';

export const ACROSS = 4;
export const PLOTS = 12;
export const neighbours = (p: number): number[] => [p % ACROSS ? p - 1 : -1, p % ACROSS < ACROSS - 1 ? p + 1 : -1, p - ACROSS, p + ACROSS].filter((x) => x >= 0 && x < PLOTS);

interface Props { selected: number; onPick: (plot: number) => void; why?: (plot: number) => string | null }
export function TownGrid({ selected, onPick, why }: Props) {
  const v = useView(() => {
    const town = views().town();
    return town.length ? town.map((p) => ({ plot: p.plot, bylaw: p.bylaw, landmark: p.landmark, level: p.level, lit: p.lit, done: p.done, current: p.current, touching: p.touching })) : null;
  });
  const list = v ?? Array.from({ length: PLOTS }, (_, plot) => ({ plot, bylaw: undefined, landmark: null, level: 0, lit: true, done: false, current: false, touching: false }));
  /** a landmark and its favourite next to each other: the street between them is lit */
  const pairs = list.flatMap((p) => neighbours(p.plot).filter((n) => p.landmark && list[n]!.landmark && LANDMARKS[p.landmark]!.favourite === list[n]!.landmark).map((n) => [p.plot, n] as const));
  return (
    <div class="town-map" role="group" aria-label={t('town.map')}>
      {list.map((p) => {
        const closed = why?.(p.plot) ?? null;
        const known = p.bylaw !== undefined;
        const kind = p.landmark ? 'built' : p.current ? 'bylaw' : closed || !known ? (known ? 'closed' : 'free') : p.bylaw ? 'bylaw' : 'quiet';
        const label = [t('plot', { n: p.plot + 1 }), p.landmark && `${name(p.landmark)} ${t('levelN', { n: p.level })}${p.lit ? '' : `, ${t('dark')}`}`, known && (p.bylaw ? name(p.bylaw) : t('plot.quietShort')), p.current && t('plot.now'), closed && t('plot.closed')].filter(Boolean).join(', ');
        return (
          <button key={p.plot} class={`plot${p.current ? ' plot-now' : ''}${p.done && !p.landmark ? ' plot-wait' : ''}`} aria-pressed={selected === p.plot} aria-disabled={!!closed && !!why} aria-label={label} onClick={() => onPick(p.plot)} data-testid={`plot-${p.plot}`}>
            <PlotTile kind={kind} {...(p.bylaw ? { bylaw: p.bylaw } : {})} {...(p.landmark ? { landmark: p.landmark } : {})} level={p.level} lit={p.lit} />
          </button>
        );
      })}
      {pairs.map(([a, b]) => <i key={`${a} ${b}`} class={`road ${Math.abs(a - b) === 1 ? 'road-x' : 'road-y'}`} style={`--c:${Math.min(a, b) % ACROSS};--r:${Math.floor(Math.min(a, b) / ACROSS)}`} aria-hidden="true" />)}
    </div>
  );
}
export const shortBylaw = (id: string | null): string => (id && id in BYLAWS ? name(id) : t('plot.quietShort'));
