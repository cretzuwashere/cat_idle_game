// Dev only: `npm run dev`, then /cat_idle_game/gallery.html. Not an entry of the production build.
import { render } from 'preact';
import type { CatId, PostureId } from '../engine/types.ts';
import { CAT_ORDER } from './cat-looks.tsx';
import { CatArt, CatPortrait } from './cats.tsx';
import { GoodArt, ShelfArt, type ShelfMark } from './goods.tsx';
import { Moon } from './moon.tsx';
import { Scene } from './scenes.tsx';
import { Emblem, EMBLEM_IDS } from './emblems.tsx';
import { Icon, ICON_NAMES } from './icons.tsx';
import { BYLAW_IDS, LandmarkDraw, LANDMARK_IDS, PlotTileDraw } from './town.tsx';
import { AppIcon, FxLayer, Landmark, MoonFall, type Fx } from './index.tsx';
import { useEffect, useState } from 'preact/hooks';
import './gallery.css';

const P: PostureId[] = ['shove', 'knead', 'stare', 'nap'];
const cats = CAT_ORDER as CatId[];
const N12 = Array.from({ length: 12 }, (_, i) => i + 1);
const only = new URLSearchParams(location.search).get('s');
const Section = ({ id, children }: { id: string; children: preact.ComponentChildren }) => (!only || only.split(',').includes(id) ? <section><h2>{id}</h2>{children}</section> : null);

const start = Number(new URLSearchParams(location.search).get('push') ?? 0);
function Finale() {
  const [n, set] = useState(start);
  const [said, say] = useState('');
  return <><button onClick={() => set((n + 1) % 16)}>push {n}</button> <span id="said">{said}</span><div class="stage"><MoonFall pushes={n} onLanded={() => say('landed')} onDone={() => say('done')} /></div></>;
}
function Smash() {
  const [fx, set] = useState<Fx | null>(null);
  useEffect(() => { fx?.smash(120, 70, 1, 20); fx?.smash(320, 70, 3, 60); fx?.puff(450, 80); }, [fx]);
  return <><button onClick={() => fx?.smash(200, 60, 5, 40)}>smash</button> <button onClick={() => fx?.topple([7, 12, 20, 30, 45, 60, 80, 100])}>topple</button><div class="stage"><FxLayer onReady={set} /></div></>;
}
function Load() {
  return <div class="load">{[0, 1, 2].map((h) => <div key={h}>{[...N12].reverse().map((s) => <div class="seat" key={s}><ShelfArt shelf={s} items={200} rubble={100} />{s % 2 === 0 && <CatArt cat={cats[(s + h * 2) % 14]!} posture={P[(s / 2) % 4]!} size={60} />}</div>)}</div>)}</div>;
}

function Gallery() {
  return (
    <>
      <Section id="big">
        <div class="cats">{cats.map((c) => <div key={c}><b>{c.slice(4)}</b>{P.map((p) => <CatArt key={p} cat={c} posture={p} size={96} />)}</div>)}</div>
      </Section>
      <Section id="small">
        {[64, 48].map((s) => <div key={s}>{P.map((p) => <div class="row" key={p}>{cats.map((c) => <CatArt key={c} cat={c} posture={p} size={s} />)}</div>)}</div>)}
      </Section>
      <Section id="light"><div class="light row">{cats.map((c, i) => <CatArt key={c} cat={c} posture={P[i % 4]!} size={72} />)}</div></Section>
      <Section id="heads">{[48, 32, 24].map((s) => <div class="row" key={s}>{cats.map((c) => <CatPortrait key={c} cat={c} size={s} />)}</div>)}</Section>
      <Section id="goods"><div class="row">{N12.map((s) => <GoodArt key={s} shelf={s} size={56} />)}</div></Section>
      <Section id="shelves">
        <div class="strips">{[...N12].reverse().flatMap((s) => [[1, 1], [5, 2], [14, 6], [120, 80], [0, 20]].map(([n, r]) => <ShelfArt key={`${s}.${n}`} shelf={s} items={n!} rubble={r} />))}</div>
        <div class="strips">{(['flooded', 'closed', 'wet', 'packed', 'next'] as ShelfMark[]).map((m, i) => <ShelfArt key={m} shelf={i * 2 + 1} items={9} rubble={2} marks={[m]} />)}</div>
      </Section>
      <Section id="phone"><div class="phone">{[12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map((s) => <div class="seat" key={s}><ShelfArt shelf={s} items={s * 3} rubble={s % 3 ? 1 : 9} />{s % 2 === 0 && <CatArt cat={cats[s]!} posture={P[(s / 2) % 4]!} size={96} />}</div>)}</div></Section>
      <Section id="moon"><div class="row">{[1, 6, 12, 16].map((s) => <Moon key={s} stage={s} size={72} />)}</div></Section>
      <Section id="scenes"><div class="scenes">{Array.from({ length: 16 }, (_, i) => <div key={i}><Scene id={`sc_${i + 1}`} /></div>)}</div></Section>
      <Section id="icons">{[24, 18].map((s) => <div class="row" key={s}>{ICON_NAMES.map((n) => <Icon key={n} name={n} size={s} />)}</div>)}</Section>
      <Section id="emblems">{[56, 32, 22].map((s) => <div class="row" key={s}>{EMBLEM_IDS.map((n) => <Emblem key={n} id={n} size={s} />)}</div>)}</Section>
      <Section id="town">
        <div class="row">{LANDMARK_IDS.map((n, i) => <LandmarkDraw key={n} id={n} level={(i % 3) + 1} size={88} />)}</div>
        <div class="row">{LANDMARK_IDS.map((n) => <LandmarkDraw key={n} id={n} lit={false} size={48} />)}<LandmarkDraw id="lm_clock" level={0} size={88} /></div>
        <div class="map">{LANDMARK_IDS.map((n, i) => <PlotTileDraw key={n} kind={(['built', 'bylaw', 'free', 'quiet', 'built', 'closed', 'park'] as const)[i % 7]!} bylaw={BYLAW_IDS[i % 8]} landmark={n} level={(i % 3) + 1} lit={i !== 7} />)}</div>
      </Section>
      <Section id="app"><div class="row"><AppIcon size={96} /><AppIcon size={48} /><AppIcon size={32} /><AppIcon size={16} /><Landmark id="lm_bakery" size={48} /></div></Section>
      <Section id="fx"><Smash /></Section>
      <Section id="finale"><Finale /></Section>
      {only === 'load' && <Load />}
    </>
  );
}
render(<Gallery />, document.getElementById('gallery')!);
