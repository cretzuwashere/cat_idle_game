// The browser side of a session: storage, tab lock, clock ticks and page events. Not covered by unit tests; keep it thin.
import { metaViews } from '../engine/index.ts';
import type { Slot, Store } from '../save/storage.ts';
import type { Channel, Locks } from './lock.ts';
import { Session, type ExportFile } from './session.ts';
import { RANK, spare } from './spare.ts';

/** localStorage, also where the browser throws at the mere mention of it. */
export function browserStore(): Store {
  return {
    getItem: (k) => localStorage.getItem(k),
    setItem: (k, v) => localStorage.setItem(k, v),
    removeItem: (k) => localStorage.removeItem(k),
  };
}

/** Some browsers throw at the mere mention of a feature when site data is blocked. */
const ifAllowed = <T>(get: () => T): T | null => { try { return get(); } catch { return null; } };

/** Starts the game of a slot and keeps it running. `onFrame` is called after every step, ten times a second. */
export function openSession(slot: Slot, onFrame: () => void = () => {}): Session {
  const session = new Session({
    slot, store: browserStore(),
    credit: (g) => metaViews(g).offlineCredit(), // Cat Flap, Lighthouses
    locks: ifAllowed(() => (navigator.locks as unknown as Locks | undefined) ?? null),
    channel: ifAllowed(() => new BroadcastChannel(`cat_idle_game:${slot}`) as Channel),
    // timers of a hidden page run once a second at best, so it does more each time
    piece: () => (document.hidden ? 200 : 10),
    counting: 0,
  });
  const count = (more: () => boolean) => session.count(more); // the times on new cards, beside the game
  const step = () => {
    if (session.waiting) spare(count, RANK.cards, () => session.late);
    const played = session.tick(); // a long absence goes on for a while; the frames in between show its progress
    onFrame();
    void played.then(onFrame);
  };
  const timer = setInterval(step, 100);
  // Hidden pages are slowed down and may be closed without another word: save when they disappear.
  const seen = () => { if (document.hidden) session.save(); else step(); };
  const leave = () => void session.save();
  document.addEventListener('visibilitychange', seen);
  addEventListener('pagehide', leave);
  const close = session.close.bind(session);
  session.close = () => {
    clearInterval(timer);
    document.removeEventListener('visibilitychange', seen);
    removeEventListener('pagehide', leave);
    close();
  };
  return session;
}

export function download({ name, text }: ExportFile): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
