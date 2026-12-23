import { render } from 'preact';
import { Session } from './app/session.ts';
import { App } from './ui/App.tsx';
import { connect, frame } from './ui/bridge.ts';
import './ui/styles/base.css';

const session = new Session({ slot: 'play', store: localStorage });
connect(session);

async function tick(): Promise<void> {
  const played = session.tick(); // a long absence goes on for a while; frames keep showing its progress
  frame.value++;
  await played;
}
void tick();
setInterval(() => void tick(), 100);

// Hidden tabs are throttled to about one tick a second; the gap is simply played in one go.
document.addEventListener('visibilitychange', () => { if (document.hidden) session.save(); else void tick(); });
addEventListener('pagehide', () => session.save());

render(<App />, document.getElementById('app')!);
if (import.meta.env.DEV) Object.assign(globalThis, { session });
