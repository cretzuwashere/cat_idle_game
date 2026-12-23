// The Street tab: what is next, the run with its cards, small houses beside it, and the helpers.
import { DARES } from '../../content/index.ts';
import { name, t } from '../../text/index.ts';
import { game } from '../bridge.ts';
import { Emblem, New, Parts, useLook } from './parts.tsx';
import { Jobs, Offers, RunProgress } from './build.tsx';
import { Automation, streetPart } from './Automation.tsx';
import { Extras } from './Extras.tsx';
import { Queue } from './Household.tsx';
import { PhaseDoor } from './Moon.tsx';
import { isNew, runRule, runTitle, useView, views } from './read.ts';
import { Ahead, RunCall } from './RunStart.tsx';
import { WhatNext } from './WhatNext.tsx';

export function Street() {
  const v = useView(() => {
    const { seen: s, calls } = game().s;
    return { extras: 'sy_dares' in s, helpers: game().s.autos.length > 0 || game().s.permanentKeys.length > 0, calls: calls.stored.length, newDare: Object.keys(DARES).some(isNew), newAuto: game().s.autos.some(isNew) };
  });
  const parts = [
    { id: 'street', label: t('part.street'), icon: 'street' as const },
    ...(v.extras ? [{ id: 'extras', label: t('part.extras'), icon: 'clock' as const, news: v.newDare }] : []),
    ...(v.helpers ? [{ id: 'helpers', label: t('helpers'), icon: 'helper' as const, news: v.newAuto }] : []),
  ];
  const here = parts.some((p) => p.id === streetPart.value) ? streetPart.value : 'street';
  return (
    <main class={`meta${here === 'street' ? ' meta-two' : ''}`} data-testid="street">
      <Parts parts={parts} at={streetPart} label={t('tab.street')} />
      {here === 'street' && <><div class="meta-main"><Run /><Ahead /></div><aside class="meta-side"><WhatNext /></aside></>}
      {here === 'extras' && <Extras />}
      {here === 'helpers' && <Automation />}
    </main>
  );
}

function Run() {
  const v = useView(() => {
    const { run } = game().s;
    return { kind: run.kind, index: run.index, complete: run.complete, light: views().run().moonlight?.need ?? 0, lamps: views().run().lamps?.need ?? 0, rule: [...runRule(run), ...(run.uniform ? [run.uniform] : [])], old: views().run().oldAddress ? !views().run().oldAddress!.why : false, queue: (!!game().s.households[0]!.house || game().s.households[0]!.queue.length > 0) && views().households()[0]!.queueSize > 0 };
  });
  useLook(['sy_houses', 'sy_stars', 'sy_litter', 'sy_corner', 'sy_address', 'sy_packing', ...v.rule]);
  return (
    <>
      <section class="panel meta-panel" data-testid="run">
        <header class="run-head"><h2 class="story">{runTitle(v.kind, v.index)}</h2>
          {v.rule.map((id) => <span key={id} class="run-rule"><Emblem id={id} size={26} />{name(id)} <New id={id} /></span>)}</header>
        <RunProgress />
        {v.kind === 'finale' && !v.complete && <p>{t('finale.now')}</p>}
        {v.kind === 'eclipse' && !v.complete && <p class="note">{t('eclipse.goal', { light: v.light, lamps: v.lamps })}</p>}
      </section>
      {v.complete && <RunCall />}
      {v.kind === 'moon' && <PhaseDoor />}
      <Offers />
      <Jobs />
      {v.queue && v.kind !== 'finale' && <section class="panel meta-panel"><Queue hh={0} /></section>}
    </>
  );
}
