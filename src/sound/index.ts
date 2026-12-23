// Public API of the sounds. How to connect them: ai-memory/reports/W8.md.
import { createSound } from './player.ts';
export { createSound, type SoundPlayer, type SoundSettings } from './player.ts';
export type { SoundName } from './sounds.ts';

/** The one player of the page. */
export const sound = createSound();
