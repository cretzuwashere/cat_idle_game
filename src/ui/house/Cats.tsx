// Who sits where, and how. Two ways in: per shelf (who sits here?) and per cat (where does she go?).
import { useComputed } from '@preact/signals';
import type { CatId, HouseView, PostureId } from '../../engine/index.ts';
import { fmt, fmtGain, fmtMul } from '../../format.ts';
import { name, rule, t } from '../../text/index.ts';
import { act, frame, house, shown } from '../bridge.ts';
import { Icon } from '../shell/Icon.tsx';
import { CatFace } from './art.tsx';
import { crew, planWith, POSTURES, previewPlan, unlocked } from './model.ts';
import { shelfName } from './Shelf.tsx';

const useCrew = () => useComputed(() => (house.value ? crew(house.value).join(' ') : ''));
const useOpenPostures = () => useComputed(() => { const v = house.value; return v ? POSTURES.filter((p) => unlocked(v, p)).join(' ') : ''; });
export const list = <T extends string>(joined: string): T[] => joined.split(' ').filter(Boolean) as T[];

/** Twice a second is enough for "what would it do" numbers. */
const slow = () => Math.floor(frame.value / 5);

function useOption(cat: CatId, pos: number, posture: PostureId) {
  const beat = useComputed(slow);
  return useComputed(() => {
    beat.value;
    const v = house.peek();
    if (!v) return { text: '', why: 'noHouse' as string | null };
    const here = v.cats.find((c) => c.cat === cat);
    if (here && here.pos === pos && here.posture === posture) return { text: t('now'), why: null };
    const p = previewPlan(planWith(v, { cat, pos, posture }));
    if (p.why) return { text: t(p.why === 'noPost' ? 'why.noPost' : `why.${p.why}`), why: p.why as string };
    if (posture === 'nap' && unlocked(v, 'sweep')) return { text: `${fmtMul(p.charge)} ${t('zoomies')}`, why: null };
    if (posture === 'knead' && p.grown > p.income * 1.005) return { text: `${fmtGain(p.income)} … ${fmtGain(p.grown)}`, why: null };
    return { text: fmtGain(p.income), why: null };
  });
}

function Option({ cat, pos, posture }: { cat: CatId; pos: number; posture: PostureId }) {
  const option = useOption(cat, pos, posture);
  const text = useComputed(() => option.value.text);
  const blocked = useComputed(() => option.value.why !== null);
  const on = useComputed(() => !!house.value?.cats.some((c) => c.cat === cat && c.pos === pos && c.posture === posture));
  const place = () => {
    const v = house.peek();
    if (v) act({ type: 'plan', hh: shown.value, plan: planWith(v, { cat, pos, posture }) });
  };
  return (
    <button class="option" aria-pressed={on} aria-disabled={blocked} onClick={place} data-testid={`${cat}-${posture}`}>
      <Icon id={posture} size={20} /><span>{t(posture)}</span><small class="num">{text}</small>
    </button>
  );
}

const placeOf = (v: HouseView, cat: CatId) => v.cats.find((c) => c.cat === cat);

/** On a shelf card: every cat that could sit here, every posture, and what it does to the income at once. */
export function SeatPicker({ pos }: { pos: number }) {
  const cats = useCrew();
  const postures = useOpenPostures();
  const here = useComputed(() => house.value?.cats.find((c) => c.pos === pos)?.cat ?? '');
  const posts = useComputed(() => (house.value ? t('postsUsed', { used: house.value.cats.length, all: house.value.posts }) : ''));
  const ids = list<CatId>(cats.value).sort((a, b) => Number(b === here.value) - Number(a === here.value));
  return (
    <section class="seats">
      <div class="seats-head"><h3>{t('seatWho')}</h3><span class="chip num">{posts}</span></div>
      {ids.map((cat) => (
        <div key={cat} class="seat-row">
          <CatFace cat={cat} size={40} />
          <div class="seat-name"><b class="story">{name(cat)}</b> <Where cat={cat} here={pos} /><p>{rule(cat)}</p></div>
          <div class="options">{list<PostureId>(postures.value).map((p) => <Option key={p} cat={cat} pos={pos} posture={p} />)}</div>
        </div>
      ))}
      {here.value && <button class="btn" onClick={() => act({ type: 'unplace', hh: shown.value, cat: here.value as CatId })}>{t('seatFree')}</button>}
    </section>
  );
}

function Where({ cat, here }: { cat: CatId; here?: number }) {
  const text = useComputed(() => {
    const v = house.value;
    const c = v && placeOf(v, cat);
    if (!c) return t('resting');
    return c.pos === here ? t('here') : t('onShelf', { shelf: shelfName(v.shelves[c.pos]!.goods) });
  });
  return <span class="muted where">{text}</span>;
}

/** The same per cat: posture and place without opening a shelf. */
export function CatsPanel() {
  const cats = useCrew();
  const posts = useComputed(() => (house.value ? t('postsUsed', { used: house.value.cats.length, all: house.value.posts }) : ''));
  return (
    <div class="cats">
      <p class="chip num">{posts}</p>
      {list<CatId>(cats.value).map((cat) => <CatRow key={cat} cat={cat} />)}
    </div>
  );
}

function CatRow({ cat }: { cat: CatId }) {
  const postures = useOpenPostures();
  const at = useComputed(() => (house.value && placeOf(house.value, cat)?.pos) ?? -1);
  const posture = useComputed(() => (house.value && placeOf(house.value, cat)?.posture) ?? '');
  const top = useComputed(() => (house.value?.shelves.length ?? 1) - 1);
  const doing = useComputed(() => {
    const v = house.value;
    const c = v && placeOf(v, cat);
    if (!c) return '';
    if (!c.works) return t('notWorking');
    if (c.posture === 'nap') return t('doing.nap', { x: fmt(c.charge) });
    if (c.posture === 'knead') return t('doing.knead', { x: fmtMul(c.effect), step: c.step, cap: c.stepCap });
    if (c.posture === 'stare' && c.effect === 1) return t('doing.stare');
    return t('doing.push', { x: fmtMul(c.effect) });
  });
  const put = (pos: number, p: PostureId) => {
    const v = house.peek();
    if (v) act({ type: 'plan', hh: shown.value, plan: planWith(v, { cat, pos, posture: p }) });
  };
  /** the highest free shelf below the goal */
  const free = () => { const v = house.peek()!; for (let i = v.shelves.length - 1; i > 0; i--) if (!v.cats.some((c) => c.pos === i)) return i; return 0; };
  const sits = at.value >= 0;
  return (
    <div class="cat-row" data-testid={`row-${cat}`}>
      <CatFace cat={cat} size={44} />
      <div class="cat-what"><b class="story">{name(cat)}</b> <Where cat={cat} /><p class="num">{sits ? doing : rule(cat)}</p></div>
      <div class="cat-move">
        <button class="btn btn-bare" aria-label={t('moveUp', { cat: name(cat) })} disabled={!sits || at.value >= top.value} onClick={() => put(at.value + 1, posture.value as PostureId)}><Icon id="up" /></button>
        <button class="btn btn-bare" aria-label={t('moveDown', { cat: name(cat) })} disabled={!sits || at.value === 0} onClick={() => put(at.value - 1, posture.value as PostureId)}><Icon id="down" /></button>
      </div>
      <div class="seg seg-postures" role="group" aria-label={t('postureOf', { cat: name(cat) })}>
        {list<PostureId>(postures.value).map((p) => (
          <button key={p} aria-pressed={posture.value === p} onClick={() => put(sits ? at.value : free(), p)}><Icon id={p} size={18} /><span>{t(p)}</span></button>
        ))}
        <button aria-pressed={!sits} onClick={() => { if (sits) act({ type: 'unplace', hh: shown.value, cat }); }}>{t('rest')}</button>
      </div>
    </div>
  );
}
