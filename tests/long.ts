/**
 * `npm run check:long`: the same tests at full length, before big changes of the engine. The short ones prove the same on fewer hours and
 * leave out what does not matter to them, because every push waits for them on a slow computer.
 */
export const LONG = import.meta.env.MODE === 'long';
