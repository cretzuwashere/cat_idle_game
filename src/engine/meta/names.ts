// Names the player gives to the cats. One rule for the action, for a loaded save and for the input field.
export const NAME_MAX = 14; // characters as people count them, an emoji is one

/** Spaces are single, invisible and control characters go (also the ones that turn the writing direction). '' = nothing is left. */
export function cleanName(raw: string): string {
  const plain = raw.slice(0, 400).replace(/\s+/gu, ' ').replace(/[\p{Cc}\p{Cf}\p{Cs}\p{Co}]/gu, '').replace(/ +/g, ' ').trim();
  return [...plain].slice(0, NAME_MAX).join('').trimEnd();
}
