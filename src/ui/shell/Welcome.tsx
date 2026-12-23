// Counting an absence, and the report afterwards.
import { useComputed } from '@preact/signals';
import { fmt, fmtTime } from '../../format.ts';
import { name, t } from '../../text/index.ts';
import { CatPic } from '../house/art.tsx';
import { frame, game, progress, session } from '../bridge.ts';
import { goTo } from '../registry.ts';
import { Sheet } from './Sheet.tsx';
import { Slot } from './Slot.tsx';

export function Counting() {
  const scale = useComputed(() => `transform:scaleX(${(progress.value ?? 0).toFixed(3)})`);
  const percent = useComputed(() => Math.round((progress.value ?? 0) * 100));
  return (
    <main class="counting">
      <CatPic cat="cat_pudding" posture="nap" size={120} />
      <h1>{t('away')}</h1>
      <div class="meter" role="progressbar" aria-label={t('away')} aria-valuenow={percent}><i style={scale} /></div>
    </main>
  );
}

export function Welcome() {
  const report = useComputed(() => { frame.value; return progress.value === null ? session().report : null; });
  const r = report.value;
  if (!r) return null;
  const close = () => { session().report = null; frame.value++; };
  const home = !!game().houses[0]; // nothing stands in front: "back to the shelves" would lead to an empty wall
  const found = r.seen.filter((id) => name(id) !== id);
  return (
    <Sheet title={t('welcome')} onClose={close} testid="welcome">
      <div class="welcome">
        <CatPic cat="cat_pudding" posture="stare" size={96} />
        <dl>
          <div><dt>{t('welcome.gone')}</dt><dd class="num">{fmtTime(r.real)}</dd></div>
          <div><dt>{t('welcome.credited')}</dt><dd class="num">{fmtTime(r.credited)}</dd></div>
          {r.houses > 0 && <div><dt>{t('welcome.houses')}</dt><dd class="num">{r.houses}</dd></div>}
          {r.gains.map((x) => <div key={x.what}><dt>{t(`gain.${x.what}`)}</dt><dd class="num">+{fmt(x.n)}</dd></div>)}
        </dl>
      </div>
      {found.length > 0 && <p><b>{t('welcome.found')}</b> {found.slice(0, 6).map(name).join(', ')}{found.length > 6 && t('andOthers', { n: found.length - 6 })}</p>}
      <Slot name="welcome" />
      {r.tip && <p class="tip story">{t(r.tip)}</p>}
      <button class="btn btn-main btn-wide" onClick={() => { close(); if (!home) goTo('house'); }}>{t(home ? 'welcome.go' : 'welcome.choose')}</button>
    </Sheet>
  );
}
