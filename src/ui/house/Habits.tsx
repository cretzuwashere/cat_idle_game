// The Habit draft, and the Habits of this house. The draft never stops the house; "Later" leaves it waiting.
import { useComputed, useSignal } from '@preact/signals';
import type { HabitId } from '../../engine/index.ts';
import { fmtGain, fmtMul } from '../../format.ts';
import { ruleAt } from '../../text/content.ts';
import { entry, name, t } from '../../text/index.ts';
import { act, frame, house, shown } from '../bridge.ts';
import { Icon } from '../shell/Icon.tsx';
import { Sheet } from '../shell/Sheet.tsx';
import { list } from './Cats.tsx';
import { usePace } from './Rules.tsx';
import { habitEffect, running, sheet } from './model.ts';
import { shelfName } from './Shelf.tsx';

export function DraftSheet() {
  const cards = useComputed(() => house.value?.draft?.cards.join(' ') ?? '');
  const full = useComputed(() => house.value?.dropNeeded ?? false);
  const mine = useComputed(() => house.value?.habits.join(' ') ?? '');
  const rerolls = useComputed(() => { frame.value; return running()?.s.rerolls ?? 0; });
  const early = useComputed(() => house.value?.packing ?? false);
  const taken = useSignal<number | null>(null); // the card that waits for a Habit to be dropped
  const close = () => { sheet.value = null; };
  if (!cards.value) return null;
  const hh = shown.value;
  const after = () => { taken.value = null; if (!house.value?.draft) close(); };
  const pick = (card: number) => {
    if (full.value) taken.value = card;
    else { act({ type: 'habit', hh, card }); after(); }
  };
  const ids = list<HabitId>(cards.value);
  if (taken.value !== null && ids[taken.value]) {
    const card = taken.value;
    return (
      <Sheet title={t('draft.drop')} onClose={close} testid="draft">
        <p class="note">{t('draft.dropNote', { habit: name(ids[card]!) })}</p>
        <div class="cards">
          {list<HabitId>(mine.value).map((id) => <Card key={id} id={id} tries={false} onClick={() => { act({ type: 'habit', hh, card, drop: id }); after(); }} />)}
        </div>
        <button class="btn btn-wide" onClick={() => { taken.value = null; }}>{t('back')}</button>
      </Sheet>
    );
  }
  return (
    <Sheet title={t('chooseHabit')} onClose={close} testid="draft">
      <p class="note">{t(full.value ? 'draft.full' : early.value ? 'draft.early' : 'draft.note')}</p>
      <div class="cards">{ids.map((id, card) => <Card key={id} id={id} onClick={() => pick(card)} />)}</div>
      <div class="btn-row">
        {rerolls.value > 0 && <button class="btn" onClick={() => act({ type: 'rerollDraft', hh })}>{t('draft.reroll', { n: rerolls.value })}</button>}
        {full.value && <button class="btn" onClick={() => { act({ type: 'skipDraft', hh }); after(); }}>{t('draft.keep')}</button>}
        <button class="btn btn-bare" onClick={close}>{t('later')}</button>
      </div>
    </Sheet>
  );
}

/** The effect of a card right here, as one line: tried on a copy, twice a second at most. */
function useEffectLine(id: HabitId) {
  const beat = useComputed(() => Math.floor(frame.value / 10));
  return useComputed(() => {
    beat.value;
    const e = habitEffect(id);
    switch (e.what) {
      case 'income': return t(e.later ? 'habit.with' : 'habit.now', { x: fmtGain(e.x) });
      case 'zoomies': return t('habit.zoomies', { x: fmtMul(e.x) });
      case 'rubble': return t('habit.rubble', { a: fmtMul(e.before), b: fmtMul(e.after), shelf: shelfName(e.goods) });
      case 'needs': return t('habit.needs', { posture: t(e.posture) });
      default: return t(`habit.${e.what}`);
    }
  });
}
/** On a card nobody has to know what an exponent is; the panel of the house keeps the exact rule. */
const plain = (id: HabitId, pace: number) => { const key = `habit.plain.${id}`; const text = t(key); return text === key ? ruleAt(id, pace) : text; };

function Card({ id, tries = true, onClick }: { id: HabitId; /** say what it would do */ tries?: boolean; onClick: () => void }) {
  const pace = usePace();
  return (
    <button class="card" onClick={onClick}>
      <Icon id={postureOf(id)} size={26} />
      <b class="story">{name(id)}</b>
      <span>{plain(id, pace.value)}</span>
      {tries && <EffectLine id={id} />}
      <em class="story">{entry(id).text}</em>
    </button>
  );
}
const EffectLine = ({ id }: { id: HabitId }) => <strong class="card-now num" data-testid="habit-now">{useEffectLine(id)}</strong>;
/** hb_sh3 -> the picture of its family */
const postureOf = (id: HabitId) => ({ sh: 'shove', kn: 'knead', st: 'stare', na: 'nap', sw: 'sweep' } as const)[id.slice(3, 5) as 'sh'] ?? 'paw';

export function HabitsPanel() {
  const ids = useComputed(() => house.value?.habits.join(' ') ?? '');
  const pace = usePace();
  const waiting = useComputed(() => !!house.value?.draft);
  return (
    <div class="habits">
      {waiting.value && <button class="btn btn-main btn-wide" onClick={() => { sheet.value = 'draft'; }}><Icon id="card" />{t('chooseHabit')}</button>}
      {!ids.value && !waiting.value && <p class="muted">{t('noHabits')}</p>}
      <ul>{list<HabitId>(ids.value).map((id) => <li key={id}><Icon id={postureOf(id)} /><div><b class="story">{name(id)}</b><p>{ruleAt(id, pace.value)}</p></div></li>)}</ul>
    </div>
  );
}
