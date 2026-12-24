// Who sits where, and how. Two ways in: per shelf (who sits here?) and per cat (where does she go?).
import { useComputed } from '@preact/signals';
import { useEffect, useMemo, useRef } from 'preact/hooks';
import type { CatId, HouseView, PostureId } from '../../engine/index.ts';
import { fmt, fmtGain, fmtMul } from '../../format.ts';
import { name, rule, t } from '../../text/index.ts';
import { act, frame, house, shown } from '../bridge.ts';
import { settings } from '../settings.ts';
import { Icon } from '../shell/Icon.tsx';
import { Switch } from '../shell/Settings.tsx';
import { CatFace } from './art.tsx';
import { BARE_ITEMS, bare, crew, markCatsSeen, napGate, onePosture, POSTURES, previewSeat, seatsNow, unlocked, worthNow } from './model.ts';
import { CatName } from './Arrival.tsx';
import { byHand, canChoose, choosing, setChoosing } from './seating.ts';
import { shelfName } from './Shelf.tsx';

const useCrew = () => useComputed(() => (house.value ? crew(house.value).join(' ') : ''));
const useOpenPostures = () => useComputed(() => { const v = house.value; return v ? POSTURES.filter((p) => unlocked(v, p)).join(' ') : ''; });
export const list = <T extends string>(joined: string): T[] => joined.split(' ').filter(Boolean) as T[];

/** Twice a second is enough for "what would it do" numbers. */
const slow = () => Math.floor(frame.value / 5);

interface OptionView { text: string; why: string | null; /** factor on the income, a Knead fully grown */ income: number }
/** What it would do if this cat sat like this on this place. */
function tryOption(v: HouseView, cat: CatId, pos: number, posture: PostureId): OptionView {
  const here = v.cats.find((c) => c.cat === cat);
  // a Knead is judged fully grown here too, or the sheet would send her away the moment she has begun
  if (here && here.pos === pos && here.posture === posture) {
    const income = worthNow(here);
    return { text: income > 1.005 ? t('growsTo', { x: fmtGain(income) }) : t('now'), why: null, income };
  }
  const p = previewSeat({ cat, pos, posture });
  const say = (text: string) => (p.all ? t('allCats', { text }) : text);
  if (p.why) return { text: t(p.why === 'noPost' ? 'why.noPost' : `why.${p.why}`), why: p.why as string, income: 0 };
  // a Nap is taken for the Zoomies, but where it frees the push that comes first
  if (posture === 'nap' && unlocked(v, 'sweep')) return { text: say(`${p.income > 1.05 ? `${fmtGain(p.income)}, ` : ''}${fmtMul(p.charge)} ${t('zoomies')}`), why: null, income: p.income };
  if (posture === 'knead' && p.grown > p.income * 1.005) return { text: say(t('growsTo', { x: fmtGain(p.grown) })), why: null, income: p.grown };
  if (posture === 'stare' && Math.abs(p.income - 1) < 0.005 && !v.cats.some((c) => c.cat !== cat && Math.abs(c.pos - pos) === 1)) return { text: t('noNeighbour'), why: null, income: p.income };
  return { text: say(fmtGain(p.income)), why: null, income: p.income };
}
function useOption(cat: CatId, pos: number, posture: PostureId) {
  const beat = useComputed(slow);
  return useComputed<OptionView>(() => {
    beat.value;
    const v = house.peek();
    return v ? tryOption(v, cat, pos, posture) : { text: '', why: 'noHouse', income: 0 };
  });
}
/** "2 of 2 posts taken": a post without a shelf is no post yet. */
const postsText = (v: HouseView) => t(v.posts > v.shelves.length ? 'postsUsedLater' : 'postsUsed', { used: v.cats.length, all: seatsNow(v) });

function Option({ cat, pos, posture }: { cat: CatId; pos: number; posture: PostureId }) {
  const option = useOption(cat, pos, posture);
  const text = useComputed(() => option.value.text);
  const blocked = useComputed(() => option.value.why !== null);
  const on = useComputed(() => !!house.value?.cats.some((c) => c.cat === cat && c.pos === pos && c.posture === posture));
  const place = () => {
    const v = house.peek();
    if (v && act({ type: 'place', hh: shown.value, cat, pos, posture }).ok) byHand();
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
  const posts = useComputed(() => (house.value ? postsText(house.value) : ''));
  const ids = list<CatId>(cats.value).sort((a, b) => Number(b === here.value) - Number(a === here.value));
  return (
    <section class="seats">
      <div class="seats-head"><h3>{t('seatWho')}</h3><span class="chip num">{posts}</span></div>
      {onePosture.value && <p data-testid="one-posture">{t('onePosture')}</p>}
      {ids.map((cat) => (
        <div key={cat} class="seat-row">
          <CatFace cat={cat} size={40} />
          <div class="seat-name"><b class="story">{name(cat)}</b> <Where cat={cat} here={pos} /><p>{rule(cat)}</p></div>
          <div class="options">{list<PostureId>(postures.value).map((p) => <Option key={p} cat={cat} pos={pos} posture={p} />)}</div>
        </div>
      ))}
      {here.value && <button class="btn" onClick={() => { act({ type: 'unplace', hh: shown.value, cat: here.value as CatId }); byHand(); }}>{t('seatFree')}</button>}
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
  const posts = useComputed(() => (house.value ? postsText(house.value) : ''));
  const loop = useComputed(() => `${house.value?.spec.seed} ${house.value?.loop}`);
  const union = useComputed(() => { // '' = no such rule here
    const v = house.value;
    if (v?.spec.bylaw !== 'by_union') return '';
    return t('unionRule') + (v.resting.length ? ` ${t('unionRests', { cats: v.resting.map(name).join(', ') })}` : '');
  });
  // those without work come first. The order holds until the next loop: a row must not run away from the finger
  const order = useMemo(() => {
    const busy = new Set(house.peek()?.cats.map((c) => c.cat));
    return list<CatId>(cats.value).sort((a, b) => Number(busy.has(a)) - Number(busy.has(b)));
  }, [cats.value, loop.value]);
  useEffect(markCatsSeen, [loop.value]);
  return (
    <div class="cats">
      <p class="chip num">{posts}</p>
      <AutoSeats />
      {onePosture.value && <p data-testid="one-posture">{t('onePosture')}</p>}
      {bare.value && <p class="note" data-testid="bare">{t('bareNote', { n: BARE_ITEMS })}</p>}
      {napGate.value && <p class="num" data-testid="nap-gate">{napGate}</p>}
      {union.value && <p data-testid="union-line">{union}</p>}
      {order.map((cat) => <CatRow key={cat} cat={cat} />)}
    </div>
  );
}

/** From the second house on: the cats choose, unless somebody else does. */
function AutoSeats() {
  const on = choosing.value;
  if (!useComputed(() => { frame.value; return canChoose(); }).value) return null;
  return (
    <div class="row auto-seats" data-testid="auto-seats">
      <div><b>{t('autoSeats')}</b><p class="note">{t(on ? 'autoSeats.on' : settings.value.autoSeats ? 'autoSeats.here' : 'autoSeats.off')}</p></div>
      <Switch label={t('autoSeats')} on={on} onChange={setChoosing} />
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
    if (v && act({ type: 'place', hh: shown.value, cat, pos, posture: p }).ok) byHand();
  };
  /** the highest free shelf below the goal */
  const free = () => { const v = house.peek()!; for (let i = v.shelves.length - 1; i > 0; i--) if (!v.cats.some((c) => c.pos === i)) return i; return 0; };
  const sits = at.value >= 0;
  const beat = useComputed(slow);
  /** the posture that has the mark. It moves only for a gain worth a tap, or two that are alike would take turns with every tick */
  const marked = useRef('');
  /** one short line per posture, on her shelf or on the one she would get; a leading * marks the best income, unless the cats choose: they look at the whole loop, this at now */
  const gains = useComputed(() => {
    beat.value;
    const v = house.value;
    if (!v) return '';
    const pos = at.value >= 0 ? at.value : free();
    const ids = list<PostureId>(postures.value);
    const all = ids.map((p) => tryOption(v, cat, pos, p));
    const best = Math.max(...all.map((x) => x.income));
    const kept = [posture.value, marked.current].find((p) => (all[ids.indexOf(p as PostureId)]?.income ?? 0) * 1.1 >= best);
    marked.current = kept || (ids[all.findIndex((x) => x.income === best)] ?? '');
    const worst = Math.min(...all.map((x) => x.income));
    return all.map((x, i) => `${!choosing.value && ids[i] === marked.current && best > worst * 1.005 ? '*' : ''}${x.text}`).join('|');
  });
  const lines = gains.value.split('|');
  return (
    <div class="cat-row" data-testid={`row-${cat}`}>
      <CatFace cat={cat} size={44} />
      <div class="cat-what"><CatName cat={cat} /> <Where cat={cat} /><p class="num">{sits ? doing : rule(cat)}</p></div>
      <div class="cat-move">
        <button class="btn btn-bare" aria-label={t('moveUp', { cat: name(cat) })} disabled={!sits || at.value >= top.value} onClick={() => put(at.value + 1, posture.value as PostureId)}><Icon id="up" /></button>
        <button class="btn btn-bare" aria-label={t('moveDown', { cat: name(cat) })} disabled={!sits || at.value === 0} onClick={() => put(at.value - 1, posture.value as PostureId)}><Icon id="down" /></button>
      </div>
      <div class="seg seg-postures" role="group" aria-label={t('postureOf', { cat: name(cat) })}>
        {list<PostureId>(postures.value).map((p, i) => (
          <button key={p} class={lines[i]?.startsWith('*') ? 'best' : ''} aria-pressed={posture.value === p} onClick={() => put(sits ? at.value : free(), p)}><Icon id={p} size={18} /><span>{t(p)}</span><small class="num">{lines[i]?.replace('*', '')}</small></button>
        ))}
        <button aria-pressed={!sits} onClick={() => { if (sits) { act({ type: 'unplace', hh: shown.value, cat }); byHand(); } }}>{t('rest')}</button>
      </div>
    </div>
  );
}
