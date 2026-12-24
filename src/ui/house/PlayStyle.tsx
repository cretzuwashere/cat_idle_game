// "How will you play it?": the one question at the door, and the same control in the Cats panel for the house that stands.
// Once something Sweeps by itself there is nothing to ask at the door: Reflex is as fast as Sweeps by hand (18 houses, within 3% or faster).
import type { Play } from '../settings.ts';
import { t } from '../../text/index.ts';
import { PLAYS, sweepsItself } from './play.ts';

export function PlayStyle({ at, title, onChange }: { at: Play; title: string; onChange: (play: Play) => void }) {
  const helped = sweepsItself();
  const list = PLAYS.filter((id) => id !== 'alone' || !helped);
  const word = (id: Play) => (id === 'sweep' && helped ? 'play.auto' : `play.${id}`);
  return (
    <div class="play-style" data-testid="play-style">
      <b id={`play-${title}`}>{t(title)}</b>
      <div class="seg" role="group" aria-labelledby={`play-${title}`}>
        {list.map((id) => <button key={id} aria-pressed={at === id} onClick={() => { onChange(id); }} data-testid={`play-${id}`}>{t(word(id))}</button>)}
      </div>
      <p class="note">{t(`${word(at)}.note`)}</p>
    </div>
  );
}
