// Which sound belongs to which event. Pure, so tests can go through all of them.
import type { GameEvent } from '../engine/index.ts';
import type { SoundName } from './sounds.ts';

export interface Cue {
  sound: SoundName;
  /** 1 = as drawn */
  pitch: number;
  /** nobody touched anything for it: quieter, and rarely */
  auto: boolean;
}

/** `byHand` = the player has just touched the screen; events that do not say who caused them depend on it. */
export function cueOf(e: GameEvent, byHand: boolean): Cue | null {
  const cue = (sound: SoundName, auto = false, pitch = 1): Cue => ({ sound, auto, pitch });
  switch (e.type) {
    case 'buy': return e.auto ? null : cue('stock', false, 1.12 - 0.04 * e.goods);
    case 'sweep': return e.how === 'chain' ? cue(smash(e.items), true, 0.9) : cue(smash(e.items), e.how === 'auto', 1.1 - 0.03 * e.goods);
    case 'topple': return cue('topple', !byHand, e.upstairs ? 1.12 : 1);
    case 'place': return byHand ? cue(e.post.posture === 'nap' ? 'purr' : 'mrrp') : null;
    case 'habit': return byHand ? cue('purr') : null;
    case 'dash': return cue('mrrp', e.auto, 1.25);
    case 'houseEnd': return e.left ? null : cue('house', !byHand);
    case 'seen': return cue('chime');
    case 'level': return cue('chime', true);
    case 'achievement':
    case 'runEnd': return cue('reward');
    case 'gain': return ['landmark', 'stamp', 'boon', 'lamp', 'mastered', 'auto'].includes(e.what) ? cue('reward') : null;
    case 'moonPush': return cue('nudge');
    case 'moonFalls': return cue('moon');
    default: return null; // choices, drafts, idle houses: shown, not sounded
  }
}

const smash = (items: number): SoundName => (items < 5 ? 'smash0' : items < 13 ? 'smash1' : items < 31 ? 'smash2' : 'smash3');
