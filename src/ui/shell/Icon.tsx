// Small line icons of the interface. One stroke, one accent, currentColor. Decorative: the words next to them speak.
import type { JSX } from 'preact';

const PATHS = {
  house: <><path d="M4 11.5 12 5l8 6.5" /><path d="M6 10.5V19h12v-8.5" /><path d="M10.5 19v-4.5h3V19" /></>,
  street: <><path d="M3 19V11l4-3 4 3v8" /><path d="M13 19V8l4-3 4 3v11" /><path d="M2 19h20" /></>,
  key: <><circle cx="8" cy="9" r="4" /><path d="m11 12 7.5 7.5M16 17l2-2" /></>,
  cat: <><path d="M5 19c-1-5 0-9 1-13l3.5 3h5L18 6c1 4 2 8 1 13" /><path d="M9.5 13.5v.5M14.5 13.5v.5M11 16.5h2" /></>,
  town: <><path d="M3 19V9h5v10M8 19V5l4-2 4 2v14M16 19v-8h5v8" /><path d="M2 19h20" /></>,
  tour: <><rect x="5" y="8" width="14" height="11" rx="2" /><path d="M9.5 8V5h5v3M5 13h14" /></>,
  sky: <><path d="M7 17a4 4 0 0 1 .5-8 5 5 0 0 1 9.5 1.5A3.3 3.3 0 0 1 17 17Z" /></>,
  moon: <path d="M18.5 14.5A7.5 7.5 0 1 1 10 5a6 6 0 0 0 8.5 9.5Z" />,
  gear: <><circle cx="12" cy="12" r="3" /><path d="M12 3.5v3M12 17.5v3M3.5 12h3M17.5 12h3M6 6l2.1 2.1M15.9 15.9 18 18M18 6l-2.1 2.1M8.1 15.9 6 18" /></>,
  close: <path d="m6.5 6.5 11 11M17.5 6.5l-11 11" />,
  paw: <><path d="M8.5 17.5c0-2.5 2-4 3.5-4s3.5 1.5 3.5 4c0 1.8-2 1.3-3.5 1.3s-3.5.5-3.5-1.3Z" /><circle cx="6.5" cy="12" r="1.3" /><circle cx="10" cy="8.5" r="1.4" /><circle cx="14" cy="8.5" r="1.4" /><circle cx="17.5" cy="12" r="1.3" /></>,
  sweep: <><path d="M19 4 11.5 12.5" /><path d="M8 11.5 12.5 16c-1.5 3-4.5 4-8.5 4 1.5-1.5 2-3 2-4.5 0-2 1-3 2-4Z" /></>,
  bolt: <path d="M13 3 6 13.5h5L10 21l8-11h-5.5Z" />,
  van: <><path d="M3 16V8h10v8M13 11h4l3.5 3v2H13" /><circle cx="7.5" cy="17" r="1.8" /><circle cx="17" cy="17" r="1.8" /></>,
  box: <><path d="M4 8.5 12 5l8 3.5V17l-8 3.5L4 17Z" /><path d="m4 8.5 8 3.5 8-3.5M12 12v8.5" /></>,
  clock: <><circle cx="12" cy="12" r="8" /><path d="M12 7.5V12l3 2" /></>,
  lock: <><rect x="6" y="11" width="12" height="8.5" rx="2" /><path d="M8.5 11V8.5a3.5 3.5 0 0 1 7 0V11" /></>,
  up: <path d="m6 14.5 6-6 6 6" />,
  down: <path d="m6 9.5 6 6 6-6" />,
  plus: <path d="M12 5.5v13M5.5 12h13" />,
  check: <path d="m5.5 12.5 4.5 4.5 8.5-10" />,
  lean: <><path d="M9 20 12.5 4.5l6 1.3L15 21.3" /><path d="M4 20h16" /></>,
  card: <><rect x="6" y="4" width="12" height="16" rx="2" /><path d="M12 9.5 13.2 12l2.3.3-1.7 1.6.4 2.4-2.2-1.2-2.2 1.2.4-2.4-1.7-1.6 2.3-.3Z" /></>,
  helper: <><circle cx="12" cy="7.5" r="3.5" /><path d="M5 20c.5-4.5 3-7 7-7s6.5 2.5 7 7" /></>,
  plan: <><path d="M4 7h16M4 12.5h16M4 18h16" /><circle cx="9" cy="7" r="1.7" /><circle cx="15" cy="12.5" r="1.7" /><circle cx="7" cy="18" r="1.7" /></>,
  shove: <><path d="M4 12h10M10.5 8 14.5 12l-4 4" /><path d="M18.5 6v12" /></>,
  knead: <><path d="M4 18c2-3 5-3 8-3s6 0 8 3" /><path d="M8 11V6M16 11V6M5.5 8.5 8 11l2.5-2.5M13.5 8.5 16 11l2.5-2.5" /></>,
  stare: <><path d="M3 12c2.5-4 5.5-6 9-6s6.5 2 9 6c-2.5 4-5.5 6-9 6s-6.5-2-9-6Z" /><path d="M12 8.5v7" /></>,
  nap: <><path d="M5 7h6l-6 7h6M14 12h5l-5 6h5" /></>,
  sound: <><path d="M4 10v4h3.5L12 18V6L7.5 10Z" /><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" /></>,
  help: <><path d="M8.5 9.5a3.5 3.5 0 1 1 5.2 3c-1.2.7-1.7 1.3-1.7 2.5" /><path d="M12 18.2v.3" /></>,
  more: <><circle cx="6" cy="12" r="1.2" /><circle cx="12" cy="12" r="1.2" /><circle cx="18" cy="12" r="1.2" /></>,
} satisfies Record<string, JSX.Element>;
export type IconId = keyof typeof PATHS;

export function Icon({ id, size = 20 }: { id: IconId; size?: number }) {
  return (
    <svg class="icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      {PATHS[id]}
    </svg>
  );
}
