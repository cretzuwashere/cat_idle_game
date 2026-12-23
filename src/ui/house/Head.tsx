// Always on screen, on every tab: Smithereens, income, the time to the next Topple, Zoomies, the Moon.
import { useComputed } from '@preact/signals';
import type { HouseView } from '../../engine/index.ts';
import { fmtRun, fmt, fmtTime } from '../../format.ts';
import { t } from '../../text/index.ts';
import { game, house, shown } from '../bridge.ts';
import { Icon } from '../shell/Icon.tsx';
import { settingsOpen } from '../shell/Settings.tsx';
import { loopTime } from '../times.ts';
import { MoonPic } from './art.tsx';
import { Hint } from './Hints.tsx';
import { open, shows, unlocked } from './model.ts';

export function useText(read: (v: HouseView) => string) {
  return useComputed(() => (house.value ? read(house.value) : ''));
}

export function Head() {
  const cash = useText((v) => fmtRun(v.cash, v.spec.decades));
  const income = useText((v) => fmt(v.income, v.spec.decades));
  const goal = useText((v) => {
    if (v.toppleWhy === null) return t('ready');
    const eta = loopTime(game(), shown.value);
    const top = v.shelves.find((x) => x.need !== null);
    return eta !== null ? fmtTime(eta) : top ? `${top.items}/${top.need}` : '';
  });
  const goalOn = useComputed(() => shows.value.goal);
  const has = useComputed(() => house.value !== null);
  const zoomies = useComputed(() => !!house.value && unlocked(house.value, 'sweep'));
  return (
    <header class="head">
      <div class="head-moon"><MoonPic /></div>
      <h1 class="sr">{t('title')}</h1>
      {has.value ? (
        <div class="money">
          <p class="cash num"><b data-testid="cash">{cash}</b> <span>{t('smithereens')}</span></p>
          <div class="money-line">
            <button class="income num" onClick={() => open('why')}>
              <b data-testid="income">{income}</b> {t('perSecond')}<Icon id="down" size={16} /><span class="sr"> {t('whyTitle')}</span>
            </button>
            {goalOn.value && <span class="goal-eta num"><Icon id="clock" size={16} /><span class="sr">{t('topple')} </span><span data-testid="goal-eta">{goal}</span></span>}
            <Hint at="income" />
          </div>
        </div>
      ) : <p class="money story head-title">{t('title')}</p>}
      {zoomies.value && <Zoomies />}
      <button class="btn btn-bare head-gear" aria-label={t('settings')} onClick={() => { settingsOpen.value = true; }}><Icon id="gear" size={24} /></button>
    </header>
  );
}

/** One pill per whole Zoomies; what is stored above the bank shows in the number. */
function Zoomies() {
  const bank = useComputed(() => Math.min(8, Math.ceil(house.value?.zoomBank ?? 2)));
  const text = useText((v) => `${(Math.floor(v.zoom * 10 + 1e-6) / 10).toFixed(1)} / ${fmt(v.zoomBank)}`);
  const next = useText((v) => (v.zoom >= v.zoomBank ? t('full') : Number.isFinite(v.zoomEta) ? fmtTime(v.zoomEta) : t('zoomStopped')));
  return (
    <div class="zoomies" data-testid="zoomies">
      <Icon id="bolt" size={18} />
      <span class="zoom-word">{t('zoomies')}</span>
      <span class="pills">{Array.from({ length: bank.value }, (_, i) => <Pill key={i} no={i} />)}</span>
      <b class="num">{text}</b>
      <span class="num muted zoom-next">{next}</span>
      <Hint at="zoom" />
    </div>
  );
}
function Pill({ no }: { no: number }) {
  const style = useComputed(() => `transform:scaleX(${Math.max(0, Math.min(1, (house.value?.zoom ?? 0) - no)).toFixed(2)})`);
  return <span class="meter"><i style={style} /></span>;
}
