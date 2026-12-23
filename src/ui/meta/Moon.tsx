// New Moon: eight phases, a tool put away before each, three ropes, then the house (GDD 14).
import { useSignal } from '@preact/signals';
import type { InstinctId, LawId, ToolId, TraitId } from '../../engine/index.ts';
import { LAWS, PHASES } from '../../content/index.ts';
import { ruleAt } from '../../text/content.ts';
import { entry, name, rule, t } from '../../text/index.ts';
import { game } from '../bridge.ts';
import { goTo } from '../registry.ts';
import { Icon } from '../shell/Icon.tsx';
import { Build, Jobs } from './build.tsx';
import { mapPart } from './Map.tsx';
import { Beads, Do, Emblem, Pick, Section, Sure, useLook } from './parts.tsx';
import { go, runPace, useView, views } from './read.ts';
import { RunCall } from './RunStart.tsx';

const TOTAL = Object.keys(PHASES).length;

/** The lit part of the Moon grows and shrinks from new to full and back. */
function PhasePic({ no, done, now }: { no: number; done: boolean; now: boolean }) {
  const lit = [0.12, 0.3, 0.5, 0.75, 1, 0.75, 0.5, 0.06][no]!;
  const right = no < 5;
  const bulge = Math.abs(1 - 2 * lit) * 9;
  const sweepInner = right ? (lit > 0.5 ? 1 : 0) : lit > 0.5 ? 0 : 1;
  return (
    <svg class={`phase${done ? ' done' : ''}${now ? ' now' : ''}`} viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="9.6" class="phase-dark" />
      {lit === 1 ? <circle cx="12" cy="12" r="9" class="phase-lit" /> : <path class="phase-lit" d={`M12 3A9 9 0 0 ${right ? 1 : 0} 12 21A${bulge.toFixed(2)} 9 0 0 ${sweepInner} 12 3Z`} />}
    </svg>
  );
}

const usePhase = () => useView(() => {
  const m = views().moon();
  const { s } = game();
  const next = m.phases.find((p) => !p.done) ?? null;
  const running = s.households.some((h) => h.order?.kind === 'phase');
  return { ...m, next, n: m.phases.filter((p) => p.done).length, run: s.run.kind, complete: s.run.complete, running, light: s.moon.light };
});

/** On the Street and on the House tab: where the climb stands, one button. */
export function PhaseDoor() {
  const v = usePhase();
  if (v.complete || v.run !== 'moon') return null;
  const signed = v.contract;
  const open = () => { mapPart.value = 'moon'; goTo('map'); };
  return (
    <section class="panel meta-panel run-call" data-testid="phase-door">
      <h2>{v.next ? name(v.next.id) : t('ropes.last')} <span class="chip num">{t('ofAll', { n: v.n, all: TOTAL })}</span></h2>
      {v.next && <p>{ruleAt(v.next.id, runPace())}</p>}
      {signed ? (
        <>
          {v.ropes.need > 0 && <p class="run-line"><span>{t('jobs.moon')}</span><Beads done={v.ropes.done} need={v.ropes.need} label={t('jobs.moon')} /><b class="num">{v.ropes.done}/{v.ropes.need}</b></p>}
          {v.running ? <p class="note">{t('phase.running')}</p> : v.why === 'order' ? <p class="note">{t('phase.ropes')}</p> : <Build order={{ kind: 'phase' }} main testid="phase-go">{t('phase.go')}</Build>}
        </>
      ) : v.next ? <button class="btn btn-main btn-wide" onClick={open} data-testid="phase-prepare">{t('phase.prepare')}</button> : <p class="note">{t('ropes.lastNote', { n: views().run().commissions.need })}</p>}
    </section>
  );
}

export function Moon() {
  const v = usePhase();
  useLook(['sy_moon', 'sy_finale', ...v.phases.map((p) => p.id)]);
  const running = v.running;
  return (
    <>
      <Section title={t('run.moon')} note={t('moon.note')} testid="moon" end={<span class="chip num">{t('ofAll', { n: v.n, all: TOTAL })}</span>}>
        <ol class="phases">{v.phases.map((p, i) => <li key={p.id} class={p.done ? 'done' : p.id === v.next?.id ? 'now' : ''}><PhasePic no={i} done={p.done} now={p.id === v.next?.id} /><span>{name(p.id)}</span>{p.done && <span class="sr">{t('owned')}</span>}</li>)}</ol>
      </Section>
      {v.complete && <RunCall />}
      {!v.complete && v.contract && <PhaseDoor />}
      {!v.complete && v.contract && <Section title={t('contract')} testid="contract">
        <p class="note">{t('contract.holds', { tool: name(v.contract.tool) })}</p>
        <p class="tags">{[...v.contract.cards, ...(v.contract.law ? [v.contract.law] : [])].map((id) => <span key={id} class="run-rule"><Emblem id={id} size={24} />{name(id)}</span>)}</p>
        {!running && <Again />}
      </Section>}
      {!v.complete && v.contract && <Jobs />}
      {!v.complete && !v.contract && v.next && v.run === 'moon' && <Sign key={v.next.id} />}
      {!v.complete && !v.next && <><PhaseDoor /><Jobs /></>}
      <Section title={t('tools')} note={t('tools.note')} testid="tools">
        <ul class="tool-list">{v.tools.map((x) => { const gone = x.away || v.contract?.tool === x.id; return <li key={x.id} class={gone ? 'away' : ''}><Icon id={gone ? 'lock' : 'check'} size={18} /><div><b class="story">{name(x.id)}</b><p>{gone ? entry(x.id).text : t('tools.without', { rule: rule(x.id) })}</p></div></li>; })}</ul>
      </Section>
    </>
  );
}
function Again() {
  const open = useSignal(false);
  return open.value ? <Sign again onDone={() => { open.value = false; }} /> : <button class="btn" onClick={() => { open.value = true; }}>{t('contract.again')}</button>;
}

/** What to face, what to leave behind. The farewell is asked once more. */
function Sign({ again, onDone }: { again?: boolean; onDone?: () => void }) {
  const m = useView(() => views().moon());
  const laws = Object.keys(LAWS) as LawId[];
  const phase = m.phases.find((p) => !p.done)!;
  const cards = useSignal<TraitId[]>([]);
  const law = useSignal<LawId[]>([]);
  const tool = useSignal<ToolId[]>([]);
  const instincts = useSignal<InstinctId[]>(game().s.run.instincts.slice());
  const left = m.tools.filter((x) => !x.away).map((x) => x.id);
  const missing = cards.value.length < phase.cards ? 'need.cards' : phase.lawChoice && !law.value.length ? 'need.law' : !tool.value.length ? 'need.tool' : null;
  const sign = () => {
    const l = law.value[0];
    const inst = m.instincts && instincts.value.length === Math.min(m.instincts.slots, m.instincts.cards.length) ? { instincts: instincts.value } : {};
    if (go({ type: 'contract', id: phase.id, cards: cards.value, tool: tool.value[0]!, ...(phase.lawChoice && l ? { law: l } : {}), ...inst }).ok) onDone?.();
  };
  return (
    <Section title={again ? t('contract.again') : t('contract.new', { phase: name(phase.id) })} note={ruleAt(phase.id, runPace())} testid="sign">
      {phase.cards > 0 && <Pick small from={m.cards} at={cards} max={phase.cards} legend={t('contract.cards')} />}
      {phase.lawChoice && <Pick from={laws} at={law} max={1} legend={t('pick.law')} />}
      <Pick from={left} at={tool} max={1} legend={t('contract.tool')} />
      {m.instincts && m.instincts.cards.length > 0 && !m.tools.find((x) => x.id === 'tl_instincts')?.away && <Pick from={m.instincts.cards} at={instincts} max={m.instincts.slots} legend={t('pick.instincts')} />}
      {missing ? <Do a={() => undefined} why="needMore" reason={t(missing, { n: phase.cards })} wide testid="sign-go">{t(missing, { n: phase.cards })}</Do>
        : <Sure ask={t('farewell', { tool: name(tool.value[0]!), line: entry(tool.value[0]!).text ?? '' })} yes={t('farewell.yes')} onYes={sign}>{t('contract.sign')}</Sure>}
    </Section>
  );
}
