// "Why this number": straight from the engine, so it always adds up. Four groups, three lines each, the rest on demand.
import { useComputed, useSignal } from '@preact/signals';
import { BALANCE } from '../../content/index.ts';
import { explainIncome, type Factor } from '../../engine/index.ts';
import { fmt, fmtMul } from '../../format.ts';
import { name, t } from '../../text/index.ts';
import { frame, house } from '../bridge.ts';
import { Icon } from '../shell/Icon.tsx';
import { reward, running } from './model.ts';

type Group = 'house' | 'cats' | 'habits' | 'you';
const GROUP: Record<Factor['kind'], Group> = {
  push: 'house', loop: 'house', shelf: 'house', rubble: 'house', lean: 'house', cat: 'cats', bonus: 'habits', rule: 'habits', extra: 'you',
};
/** What the house brings along (traits, minors, laws...) belongs to the house, whatever way it works. */
const groupOf = (f: Factor): Group => (f.id === 'paws' ? 'you' : f.kind === 'rule' && !f.id.startsWith('hb_') ? 'house' : GROUP[f.kind]);
const GROUPS: Group[] = ['house', 'cats', 'habits', 'you'];

interface Line { key: string; text: string; value: number; shown: string }
interface GroupView { id: Group; total: number; lines: Line[] }

function label(f: Factor): string {
  if (f.kind === 'rubble') return t('why.rubble', { shelf: name(f.id) });
  if (f.kind === 'bonus' && f.id === 'push') return t('pushBonus');
  return f.id.includes('_') ? name(f.id) : t(f.id);
}

function explain(): GroupView[] {
  const h = running();
  if (!h) return [];
  const { decades, pace } = h.spec;
  const groups = new Map<Group, GroupView>(GROUPS.map((id) => [id, { id, total: 1, lines: [] }]));
  const add = (group: Group, line: Line) => { const g = groups.get(group)!; g.lines.push(line); g.total *= line.value; };
  const { weight = 1 } = h.spec.loops[h.s.loop]!; // the engine has it inside the push
  let push = 1;
  let heavy = weight;
  for (const f of explainIncome(h)) {
    if (f.kind === 'push') { push = f.value; continue; }
    if (f.kind === 'loop') { // what the player did, and what the house weighs: two lines, or the first Topple looks like a punishment
      const mine = h.spec.kind === 'first' ? f.value : BALANCE.tau ** h.s.loop; // the first house has a table of its own
      heavy *= f.value / mine;
      add('house', { key: 'topples', text: t('topples'), value: mine, shown: fmtMul(mine) });
      continue;
    }
    add(groupOf(f), { key: `${f.kind}:${f.id}:${f.goods ?? ''}`, text: label(f), value: f.value, shown: fmtMul(f.value) });
  }
  add('house', { key: 'push', text: t('push'), value: push / weight, shown: fmt(push / weight, decades) }); // also without its factor: the engine leaves out a 1
  if (Math.abs(heavy - 1) > 1e-6) add('house', { key: 'weight', text: t(heavy < 1 ? 'houseHeavy' : 'houseLight'), value: heavy, shown: fmtMul(heavy) });
  if (pace !== 1) add('house', { key: 'pace', text: t('paceLine'), value: 1 / pace, shown: `÷${fmt(pace)}` });
  for (const g of groups.values()) g.lines.sort((a, b) => Math.abs(Math.log(b.value || 1e-9)) - Math.abs(Math.log(a.value || 1e-9)));
  return [...groups.values()];
}

export function WhyPanel() {
  const beat = useComputed(() => Math.floor(frame.value / 3));
  const groups = useComputed(() => { beat.value; return explain(); });
  const income = useComputed(() => (house.value ? fmt(house.value.income, house.value.spec.decades) : ''));
  const heavy = useComputed(() => { // in a house that weighs more than it did, or will after the next Topple
    const v = house.value;
    return !!v && ((v.spec.loops[v.loop]!.weight ?? 1) < 1 || reward(v).heavier > 1);
  });
  return (
    <div class="why" data-testid="why">
      {groups.value.map((g) => <GroupBox key={g.id} g={g} decades={house.peek()?.spec.decades ?? 0} />)}
      {heavy.value && <p class="note" data-testid="why-heavy">{t('houseHeavyWhy')}</p>}
      <p class="why-sum num"><span>{t('whySum')}</span><b>{income} {t('perSecond')}</b></p>
    </div>
  );
}

function GroupBox({ g, decades }: { g: GroupView; decades: number }) {
  const all = useSignal(false);
  const lines = all.value ? g.lines : g.lines.slice(0, 3);
  // length on a log scale: a factor of 10 is a third of the way to 1000
  const long = (x: number) => Math.min(1, Math.abs(Math.log10(x || 1)) / 6);
  return (
    <section class={`why-group why-${g.id}`}>
      <h3><span>{t(`group.${g.id}`)}</span><b class="num">{g.id === 'house' ? fmt(g.total, decades) : g.id === 'habits' && !g.lines.length ? '' : fmtMul(g.total)}</b></h3>
      {g.lines.length === 0 && <p class="muted">{t(`group.${g.id}.empty`)}</p>}
      <ul>
        {lines.map((l) => (
          <li key={l.key}><span>{l.text}</span><b class="num">{l.shown}</b><i class="why-bar" style={{ transform: `scaleX(${long(l.value).toFixed(3)})` }} /></li>
        ))}
      </ul>
      {g.lines.length > 3 && (
        <button class="btn btn-bare why-more" aria-expanded={all.value} onClick={() => { all.value = !all.value; }}>
          <Icon id={all.value ? 'up' : 'down'} size={16} />{all.value ? t('less') : t('andMore', { n: g.lines.length - 3 })}
        </button>
      )}
    </section>
  );
}
