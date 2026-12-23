import { effect } from '@preact/signals';
import { render } from 'preact';
import { slotNow, startGate } from './admin/gate.ts';
import { openSession } from './app/browser.ts';
import { sound } from './sound/index.ts';
import { App } from './ui/App.tsx';
import { connect, nextFrame } from './ui/bridge.ts';
import { settings } from './ui/settings.ts';
import './ui/styles/tokens.css';
import './ui/styles/base.css';
import './ui/styles/shell.css';
import './ui/styles/house.css';

// Clock, tab lock, saving on hide: all inside openSession.
const session = openSession(slotNow(), nextFrame);
connect(session);

session.listen((e, away) => sound.play(e, away));
sound.listen(document);
effect(() => { const s = settings.value; sound.set({ volume: s.volume, muted: !s.sound, ambient: s.room }); });

// Screens of the outer layers plug themselves in, if they are there.
import.meta.glob(['./ui/meta/index.ts', './ui/meta/index.tsx'], { eager: true });

render(<App />, document.getElementById('app')!);
startGate();
if (import.meta.env.DEV) Object.assign(globalThis, { session });
