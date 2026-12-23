// One tab plays, the others wait. A Web Lock says who; a channel asks the owner to save and let go first.
// Without Web Locks, or where the browser refuses them (site data blocked), everybody plays, and the comparison in storage.write() stops the older tab at its next save.

/** The part of LockManager we use. */
export interface Locks {
  request(name: string, options: { ifAvailable?: boolean; steal?: boolean; signal?: AbortSignal }, run: (lock: unknown) => unknown): Promise<unknown>;
}
/** The part of BroadcastChannel we use. */
export interface Channel {
  postMessage(message: unknown): void;
  onmessage: ((e: { data: unknown }) => void) | null;
  close(): void;
}

export interface TabLock {
  /** "Play here": asks the owner nicely, after `patience` ms takes the lock away. Resolves when it is ours. */
  take(): Promise<void>;
  /** Stop for good: gives the lock back and does not wait for it any more. */
  close(): void;
}

interface TabLockOptions {
  name: string;
  locks: Locks | null;
  channel: Channel | null;
  patience?: number; // ms
  /** The lock is ours. `handover` = the last save of the tab that let go, in case storage lags behind. */
  onMine: (handover: string | null) => void;
  /** Somebody else plays. */
  onElsewhere: () => void;
  /** Another tab wants to play: save, stop, and return the text that was saved. */
  letGo: () => string | null;
}

export function tabLock(o: TabLockOptions): TabLock {
  const { name, channel, patience = 1500 } = o;
  let { locks } = o; // null as soon as the browser has refused one
  let release: (() => void) | null = null; // set while the lock is ours
  let queue: AbortController | null = null;
  let taking: (() => void) | null = null; // set while "Play here" is under way
  let handover: string | null = null;
  let closed = false;

  const own = () => {
    const raw = handover;
    const done = taking;
    handover = taking = queue = null;
    o.onMine(raw);
    done?.();
  };

  /** Holds the lock until release(). The request rejects when the lock is stolen, or when we leave the queue. */
  const request = (options: Parameters<Locks['request']>[1], none?: () => void) => {
    let mine: (() => void) | null = null;
    const run = (lock: unknown) => {
      if (closed) return undefined;
      if (!lock) { none?.(); return undefined; }
      const held = new Promise<void>((done) => { mine = release = done; });
      own();
      return held;
    };
    const ended = () => {
      if (closed || options.signal?.aborted) return;
      if (!mine) { // refused, not lost: a page without locks must still play
        locks = queue = null;
        if (options.ifAvailable || taking) own();
        return;
      }
      if (release !== mine) return;
      release = null;
      o.onElsewhere();
      wait();
    };
    try { locks!.request(name, options, run).catch(ended); } catch { ended(); }
  };
  /** Stand in the queue: when the other tab closes, this one goes on by itself. */
  const wait = () => {
    if (!locks || closed || release || queue) return;
    queue = new AbortController();
    request({ signal: queue.signal });
  };
  const leaveQueue = () => { queue?.abort(); queue = null; };

  if (channel) {
    channel.onmessage = ({ data }) => {
      const m = data as { type?: string; raw?: string | null } | null;
      if (closed) return;
      if (m?.type === 'yours' && taking) handover = m.raw ?? handover;
      if (m?.type !== 'please' || taking) return;
      if (release || !locks) {
        const raw = o.letGo();
        if (raw) channel.postMessage({ type: 'yours', raw });
        o.onElsewhere();
        release?.();
        release = null;
      } else leaveQueue(); // let the asking tab go first
      setTimeout(wait, 2 * patience);
    };
  }

  if (!locks) own();
  else request({ ifAvailable: true }, () => { o.onElsewhere(); wait(); });

  return {
    async take() {
      if (closed || release || taking) return;
      const mine = new Promise<void>((done) => { taking = done; });
      channel?.postMessage({ type: 'please' });
      if (locks) wait();
      setTimeout(() => {
        if (!taking || closed) return;
        if (!locks) { own(); return; }
        leaveQueue(); // or we would stand in the queue behind ourselves
        request({ steal: true });
      }, !channel ? 0 : locks ? patience : 150); // a tab that is frozen or gone does not answer
      await mine;
    },
    close() {
      closed = true;
      leaveQueue();
      release?.();
      release = null;
      channel?.close();
    },
  };
}
