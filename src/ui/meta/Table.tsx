// The Drafting Table: lay trait cards, see what they ask and what they pay, build it (Commissions, Corner Houses, exams).
import { signal, useSignal } from '@preact/signals';
import type { CardId, HouseOrder } from '../../engine/index.ts';
import { metaStats } from '../../engine/index.ts';
import { BALANCE, LAWS } from '../../content/index.ts';
import { name, rule, t } from '../../text/index.ts';
import { game } from '../bridge.ts';
import { Sheet } from '../shell/Sheet.tsx';
import { Icon } from '../shell/Icon.tsx';
import { toast } from '../toasts.ts';
import { Hands, send, wayFor, hhName } from './build.tsx';
import { Do, Emblem, useLook } from './parts.tsx';
import { useView, views } from './read.ts';

interface Table { use: 'commission' | 'corner' | 'exam'; job?: number }
const open = signal<Table | null>(null);
export const openTable = (x: Table): void => { open.value = x; };

export function TableSheet() {
  const x = open.value;
  if (!x) return null;
  return <Sheet key={`${x.use} ${x.job}`} title={t(`table.${x.use}`)} onClose={() => { open.value = null; }} wide testid="table"><Lay x={x} /></Sheet>;
}

function Lay({ x }: { x: Table }) {
  const laid = useSignal<CardId[]>([]);
  useLook(['sy_table', 'sy_lawcards']);
  const v = useView(() => {
    const { run, majors } = game().s;
    const sky = views().sky().exam.cards;
    const lamp = x.use === 'commission' && run.kind === 'eclipse';
    const cards = x.use === 'exam' ? sky : sky.filter((c) => c.counts === 1);
    const wanted = x.job === undefined ? null : run.jobs[x.job]?.major ?? null;
    // outside an Eclipse the table takes every mastered major
    const list = cards.length || x.use === 'exam' ? cards : (Object.keys(majors) as CardId[]).filter((id) => majors[id as keyof typeof majors]?.mastered).map((id) => ({ id, used: false, counts: 1 }));
    return { list: list.map((c) => ({ ...c, wanted: c.id === wanted })), wanted, most: lamp ? 2 : metaStats(game()).examCards, least: x.use === 'exam' || lamp ? 2 : 1, kind: run.kind };
  });
  const order = (cards: CardId[]): HouseOrder => ({ kind: 'designed', use: x.use, cards, ...(x.job === undefined ? {} : { job: x.job }) });
  const counts = laid.value.reduce((n, id) => n + (id in LAWS ? 2 : 1), 0);
  const state = useView(() => { const o = order(laid.value); const way = wayFor(o); return { way, why: laid.value.length ? views().whyBuild(way.hh, o) : 'needMore' }; });
  const flip = (id: CardId) => {
    if (laid.value.includes(id)) { laid.value = laid.value.filter((c) => c !== id); return; }
    const next = [...laid.value, id];
    if (next.reduce((n, c) => n + (c in LAWS ? 2 : 1), 0) > v.most) { toast({ kind: 'refused', text: t('pick.full', { n: v.most }), key: 'refused' }); return; }
    laid.value = next;
  };
  const used = laid.value.filter((id) => v.list.find((c) => c.id === id)?.used).length;
  const pays = x.use === 'exam' ? Math.max(BALANCE.moonlight.examMin, (BALANCE.moonlight.exam[Math.min(counts, 4)] ?? 0) - used) : 0;
  const cardsWhy = counts < v.least ? 'needMore' : state.why === 'exclusive' || state.why === 'limit' ? state.why : state.way.how === 'no' ? state.way.why : null;
  const wantsOther = v.wanted !== null && !laid.value.includes(v.wanted);
  return (
    <div class="table">
      <p class="note">{t(`table.${x.use}.note`)}</p>
      {v.wanted && <p class="picked"><Emblem id={v.wanted} size={36} /><span>{t('table.wanted', { major: name(v.wanted) })}</span></p>}
      <ol class="laid" aria-label={t('table.laid')}>{Array.from({ length: v.most }, (_, i) => { const id = laid.value[i]; return <li key={i} class={id ? 'on' : ''}>{id ? <><Emblem id={id} size={44} /><b>{name(id)}</b></> : <span class="muted">{i < v.least ? t('table.card') : t('table.maybe')}</span>}</li>; })}</ol>
      {!v.list.length && <p class="empty">{t('table.none')}</p>}
      <div class="pick">{v.list.map((c) => (
        <button key={c.id} class="pick-card" aria-pressed={laid.value.includes(c.id)} onClick={() => flip(c.id)} data-testid={`card-${c.id}`}>
          <Emblem id={c.id} size={36} /><span><b class="story">{name(c.id)}</b>{c.counts > 1 && <em>{t('table.two')}</em>}{c.used && x.use === 'exam' && <em>{t('table.used')}</em>}<small>{rule(c.id)}</small></span>
        </button>
      ))}</div>
      <div class="run-go">
        {x.use === 'exam' && counts >= v.least && <p class="exam-pays num"><Icon id="moon" size={18} /> {t('exams.pays', { n: counts, light: pays })}</p>}
        {cardsWhy === 'exclusive' && <p class="note" role="status">{t('table.clash')}</p>}
        {wantsOther && counts > 0 && x.use === 'commission' && <p class="note">{t('table.other')}</p>}
        <Hands order={order(laid.value)} />
        <Do a={() => { const o = order(laid.value); if (send(o as never, wayFor(o))) open.value = null; }} why={cardsWhy} reason={cardsWhy === 'needMore' ? t('table.least', { n: v.least }) : cardsWhy === 'exclusive' ? t('table.clash') : cardsWhy === 'limit' ? t('queueFull', { hh: hhName(state.way.hh) }) : undefined} main wide testid="table-build">{t(state.way.how === 'queue' ? 'toQueue' : 'build')}</Do>
      </div>
    </div>
  );
}
