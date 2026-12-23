// The panel of the test game. Its first line is the banner that says so, and is always there.
import { signal } from '@preact/signals';
import { render, type ComponentChildren } from 'preact';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { browserStore } from '../app/browser.ts';
import { chunk } from '../chunk.ts';
import * as C from '../content/index.ts';
import { Game, type BylawId, type CustomId, type GameState, type HabitId, type HouseholdId, type LawId, type MinorId, type Result, type RunOrder, type TraitId } from '../engine/index.ts';
import { fmt, fmtTime } from '../format.ts';
import { encode } from '../save/envelope.ts';
import { name, t } from '../text/index.ts';
import { game, nextFrame, session } from '../ui/bridge.ts';
import { Autoplay } from './autoplay.ts';
import { openCheckpoint, type Checkpoint } from './checkpoints.ts';
import { Driver, SPEEDS } from './driver.ts';
import { MODE } from './gate.ts';
import { counted, inSlices, type Deed, type SliceOptions } from './slices.ts';
import { backdate, readState, trim } from './slot.ts';
import * as stats from './stats.ts';
import {
  advice, buildWish, clashes, dealDraft, finishHouseNow, finishLoop, finishRun, goToSteps, GROUPS, LENGTH, RESOURCES, ROAD, RUN_NAMES, runName, takeHabit, type HouseWish,
} from './tools.ts';
import './admin.css';

const OPEN = 'cat_idle_game:admin-open';
const note = signal('');
/** what the statistics and amounts follow: slower than the game */
const beat = signal(0);
let driver: Driver;

export function mount(): void {
  const s = session();
  if (s.slot !== 'admin') throw new Error('not in test mode'); // nothing below may ever touch the real game
  driver = new Driver(s);
  setInterval(() => driver.tick(), 100);
  setInterval(() => { beat.value++; }, 500);
  const root = document.createElement('div');
  root.id = 'admin';
  document.body.prepend(root);
  document.body.classList.add('adm');
  // the head of the game sticks below the strip, however tall that is
  new ResizeObserver(() => document.body.style.setProperty('--adm-top', `${root.offsetHeight}px`)).observe(root);
  render(<Panel />, root);
}

// ---------------------------------------------------------------- doing things
const say = (text: string) => { note.value = text; };
const why = (r: Result) => (r.ok ? 'Done.' : `Not possible: ${t(`why.${r.why}`)}`);

/** Puts a state in place of the running game, through the checks of an import. The game before stays as a copy (Undo). */
function load(text: string): string {
  const offer = session().openImport(text);
  if (!offer.ok) return `Refused: ${offer.why}`;
  const done = offer.confirm();
  nextFrame();
  beat.value++;
  return done.ok ? `Loaded.${offer.repairs ? ` ${offer.repairs} fields had to be repaired.` : ''}` : `Refused: ${done.why}`;
}
const loadState = (s: GameState) => load(readState(encode(s, Date.now()), Date.now()));

const working = signal(false);
let stop = false;

/** One thing at a time. The game stands still meanwhile, and its cards are counted first, or every save and copy would count them in one go. */
async function alone(run: (o: SliceOptions, sec: () => string) => void | Promise<void>): Promise<void> {
  if (driver.busy) { say('Something is still running. Stop it first.'); return; }
  const from = performance.now();
  const sec = () => ((performance.now() - from) / 1000).toFixed(1);
  stop = false;
  working.value = true;
  driver.setHeld(true);
  driver.error = '';
  say('Working...');
  try {
    await new Promise((done) => setTimeout(done, 30)); // let the word appear first
    const o: SliceOptions = {
      stopped: () => stop,
      show: (g, steps) => { if (performance.now() - from > 300) say(`Working... ${steps ? `${steps} steps, now ${runName(g!.s)}` : 'counting times'}, ${sec()} s`); },
    };
    if (await counted(game(), o)) await run(o, sec);
    if (stop) say(`Stopped after ${sec()} s. Nothing changed.`);
  } catch (err) {
    say(`Failed, nothing changed: ${err instanceof Error ? err.message : String(err)}`);
  } finally {
    working.value = false;
    driver.setHeld(false);
  }
}

/** All changes work on a copy of the game: when one fails or is stopped half way, the running game has not noticed. */
const change = (run: Deed, what?: Parameters<typeof advice>[1]): Promise<void> => alone(async (o, sec) => {
  const r = await inSlices(game(), run, o);
  if (!r) return;
  stop = false; // too late to stop
  if (!r.result.ok) { say((what && advice(r.game, what, r.result.why)) ?? why(r.result)); return; }
  const text = loadState(r.game.s);
  say(what === 'run' || what === 'go' ? `${text} ${runName(r.game.s)} ${r.game.s.run.complete ? 'is finished' : 'begins'}. ${sec()} s.` : text);
});

async function skip(sec: number): Promise<void> {
  say('');
  const r = await driver.skip(sec);
  if (r) say(`${r.cancelled ? 'Stopped after' : 'Skipped'} ${fmtTime(r.sec)} in ${(r.ms / 1000).toFixed(1)} s: ${r.topples} Topples, ${r.houses} houses, ${r.runs} runs, ${r.seen} new things.`);
  else say('Not now: something else is still running. Wait for it or stop it.');
  nextFrame();
}
/** Closes the test game for good on this page, so that nothing is saved over what `write` puts into its slot. */
function restart(write: () => void): void {
  session().close();
  write();
  location.reload();
}
const absence = (hours: number) => alone(() => { const { s } = game(); restart(() => backdate(browserStore(), s, Date.now(), hours)); });
const leave = () => alone(() => restart(() => { trim(browserStore()); sessionStorage.removeItem(MODE); }));

// ---------------------------------------------------------------- frame
function Panel() {
  const [open, setOpen] = useState(sessionStorage.getItem(OPEN) !== '0');
  useEffect(() => {
    sessionStorage.setItem(OPEN, open ? '1' : '0');
    document.body.classList.toggle('adm-open', open);
  }, [open]);
  beat.value; // read = follow it
  const { speed, reached, progress } = driver;
  const pace = progress !== null ? `skip ${Math.floor(progress * 100)}%` : speed === 0 ? 'paused' : `x${speed}${reached < speed * 0.9 ? ` (does x${Math.round(reached)})` : ''}`;
  return (
    <>
      <div class="adm-bar" role="region" aria-label="Test game">
        <b data-testid="admin-banner">TEST GAME · {pace}</b>
        <button onClick={() => { driver.setSpeed(speed ? 0 : 1); beat.value++; }}>{speed ? 'Pause' : 'Go on'}</button>
        <button aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Hide' : 'Tools'}</button>
        <button onClick={() => void leave()}>Leave</button>
      </div>
      {open && (
        <div class="adm-body" data-testid="admin-panel">
          <p class="adm-note" role="status" data-testid="admin-note">{driver.error ? `Engine error: ${driver.error}` : note.value || 'Your real game is safe: this one has its own save.'}</p>
          {working.value && <Line><button onClick={() => { stop = true; }}>Cancel</button></Line>}
          <Part title="Time" start><Time /></Part>
          <Part title="Checkpoints"><Jump /></Part>
          <Part title="Go to a run"><Runs /></Part>
          <Part title="Give"><Give /></Part>
          <Part title="Unlock"><Unlock /></Part>
          <Part title="Habits"><Habits /></Part>
          <Part title="Any house"><AnyHouse /></Part>
          <Part title="Statistics"><Statistics /></Part>
          <Part title="State"><State /></Part>
        </div>
      )}
    </>
  );
}

/** Closed parts are not there at all: they cost nothing. */
function Part({ title, start = false, children }: { title: string; start?: boolean; children: ComponentChildren }) {
  const [open, setOpen] = useState(start);
  return (
    <details open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>{title}</summary>
      {open && children}
    </details>
  );
}
const Line = ({ children }: { children: ComponentChildren }) => <div class="adm-line">{children}</div>;
function Pick<T extends string>({ label, value, list, none, onPick }: { label: string; value: T | ''; list: readonly T[]; none?: string; onPick: (x: T | '') => void }) {
  return (
    <select aria-label={label} value={value} onChange={(e) => onPick(e.currentTarget.value as T | '')}>
      {none !== undefined && <option value="">{none}</option>}
      {list.map((id) => <option key={id} value={id}>{name(id)}</option>)}
    </select>
  );
}
function Chips<T extends string>({ list, on, onTap }: { list: readonly T[]; on: (id: T) => boolean; onTap: (id: T) => void }) {
  return <div class="adm-chips">{list.map((id) => <button key={id} aria-pressed={on(id)} title={id} onClick={() => onTap(id)}>{name(id)}</button>)}</div>;
}
const toggle = <T,>(list: T[], id: T): T[] => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
const table = <T extends string>(x: Partial<Record<T, unknown>>) => Object.keys(x) as T[];

// ---------------------------------------------------------------- time
const SKIPS: [string, number][] = [['10 min', 600], ['1 h', 3600], ['8 h', 28_800], ['24 h', 86_400]];

function Time() {
  beat.value;
  const [auto, setAuto] = useState(driver.autoplay !== null);
  const busy = driver.progress !== null;
  return (
    <>
      <Line>{SPEEDS.map((x) => <button key={x} aria-pressed={driver.speed === x} onClick={() => { driver.error = ''; driver.setSpeed(x); beat.value++; }}>{x ? `x${x}` : 'Pause'}</button>)}</Line>
      <Line>
        <span>Skip</span>
        {SKIPS.map(([label, sec]) => <button key={sec} disabled={busy} onClick={() => void skip(sec)}>{label}</button>)}
      </Line>
      {busy && <Line><div class="meter"><i style={{ transform: `scaleX(${driver.progress})` }} /></div><button onClick={() => driver.cancel()}>Stop</button></Line>}
      <Line>
        <span>Come back after</span>
        {[1, 8, 24, 48].map((h) => <button key={h} disabled={busy} onClick={() => void absence(h)}>{h} h</button>)}
      </Line>
      <Line>
        <label><input type="checkbox" checked={auto} onChange={(e) => { const on = e.currentTarget.checked; setAuto(on); driver.setAutoplay(on ? new Autoplay() : null); }} />Autoplay: a simple player takes over, also in skips</label>
      </Line>
      <p class="muted">A skip is time with the page open: without autoplay only your own automations act. "Come back" is a real absence and reloads the page.</p>
    </>
  );
}

// ---------------------------------------------------------------- checkpoints
const recorded = chunk(() => import('./checkpoints.gen.ts'), true);
function Jump() {
  const [list, setList] = useState<Checkpoint[] | null>(null);
  useEffect(() => { recorded().then((m) => setList(m.CHECKPOINTS), (err: unknown) => { setList([]); say(String(err)); }); }, []);
  const groups = useMemo(() => [...new Set(list?.map((c) => c.group))], [list]);
  const jump = (c: Checkpoint) => alone(async () => {
    try { say(`${c.name}: ${loadState(await openCheckpoint(c))}`); } catch (err) { say(`Cannot open ${c.name}: ${String(err)}`); }
  });
  if (!list) return <p class="muted">Loading...</p>;
  return (
    <div data-testid="admin-checkpoints">
      {!list.length && <p class="muted">No recorded checkpoints in this build. "Go to a run" reaches every layer from here.</p>}
      {groups.map((group) => (
        <div key={group}>
          <h4>{group}</h4>
          <div class="adm-chips">{list.filter((c) => c.group === group).map((c) => <button key={c.id} title={`${c.hours.toFixed(1)} h of play`} onClick={() => void jump(c)}>{c.name}</button>)}</div>
        </div>
      ))}
      <Line>
        <button onClick={() => void alone(() => say(loadState(Game.create(Math.floor(Math.random() * 1e9)).s)))}>New game</button>
        <button onClick={() => void alone(() => { const r = session().restore('before'); nextFrame(); say(r.ok ? 'The game before the last jump or change is back.' : 'There is nothing to go back to.'); })}>Undo the last change</button>
      </Line>
    </div>
  );
}

// ---------------------------------------------------------------- runs
function Runs() {
  const [kind, setKind] = useState<RunOrder['kind']>('district');
  const [index, setIndex] = useState(1);
  const [bylaw, setBylaw] = useState<BylawId | ''>('');
  const [custom, setCustom] = useState<CustomId | ''>('');
  const [law, setLaw] = useState<LawId | ''>('');
  const go = async () => {
    const before = game();
    await change((g) => goToSteps(g, kind, index, { bylaw: bylaw || null, custom: custom || null, law: law || null }), 'go');
    if (game() === before) return;
    const { run } = game().s;
    const other = [kind === 'district' && index > 1 && bylaw && run.bylaw !== bylaw && bylaw, kind === 'country' && custom && !run.customs.includes(custom) && custom, kind === 'eclipse' && law && run.law !== law && law].filter((x) => !!x) as string[];
    if (other.length) say(`${note.value} But ${other.map(name).join(', ')} is not possible at this point, so it begins with another one.`);
  };
  return (
    <>
      <Line>
        <button onClick={() => void change((g) => finishLoop(g), 'loop')}>Topple now</button>
        <button onClick={() => void change((g) => finishHouseNow(g), 'house')}>Finish the house</button>
        <button onClick={() => void change(finishRun, 'run')}>Finish the run</button>
      </Line>
      <Line>
        <select aria-label="Run" value={kind} onChange={(e) => { setKind(e.currentTarget.value as RunOrder['kind']); setIndex(1); }}>{ROAD.map((x) => <option key={x} value={x}>{RUN_NAMES[x]}</option>)}</select>
        {LENGTH[kind] > 1 && <select aria-label="Number" value={index} onChange={(e) => setIndex(Number(e.currentTarget.value))}>{Array.from({ length: LENGTH[kind] }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}</select>}
        {((kind === 'district' && index > 1) || kind === 'endless') && <Pick label="Bylaw" value={bylaw} list={table<BylawId>(C.BYLAWS)} none="any bylaw" onPick={setBylaw} />}
        {(kind === 'country' || kind === 'endless') && <Pick label="Custom" value={custom} list={table<CustomId>(C.CUSTOMS)} none="any custom" onPick={setCustom} />}
        {(kind === 'eclipse' || kind === 'endless') && <Pick label="Law" value={law} list={table<LawId>(C.LAWS)} none="any law" onPick={setLaw} />}
        <button onClick={() => void go()}>Go</button>
      </Line>
      <p class="muted">Everything on the way is finished with default choices. Only forward; to go back take a checkpoint or a new game. A choice that is not legal there is replaced.</p>
    </>
  );
}

// ---------------------------------------------------------------- resources and unlocks
function Give() {
  beat.value;
  const [typed, setTyped] = useState<Record<string, string>>({});
  const g = game();
  return (
    <>
      {RESOURCES.map((r) => {
        const no = r.why?.(g);
        const now = no ? 0 : r.get(g);
        const set = (n: number) => { if (Number.isFinite(n)) void change((x) => r.set(x, n)); else say('That is no number.'); };
        const base = Math.max(now, no ? 0 : r.least?.(g) ?? 0);
        const text = typed[r.id] ?? '';
        return (
          <Line key={r.id}>
            <span class="adm-name">{r.label}</span>
            {no ? <span class="muted">{no}</span> : (
              <>
                <b class="adm-now num" data-testid={`have-${r.id}`}>{r.big ? (now ? fmt(10 ** (now % 1), Math.floor(now)) : '0') : now}</b>
                {r.big ? <><button onClick={() => set(base + 1)}>x10</button><button onClick={() => set(base + 6)}>x1e6</button></> : <><button onClick={() => set(now + 1)}>+1</button><button onClick={() => set(now + 10)}>+10</button></>}
                <input aria-label={`${r.label}: amount`} placeholder={r.big ? '1.5e30' : '0'} value={text} onInput={(e) => setTyped({ ...typed, [r.id]: e.currentTarget.value })} />
                <button disabled={!text} onClick={() => set(r.big ? log10(text) : Number(text))}>Set</button>
              </>
            )}
          </Line>
        );
      })}
    </>
  );
}
/** Also for 1e1200, which is no double. */
function log10(text: string): number {
  const m = /^\s*(\d*\.?\d+)(?:e\+?(\d+))?\s*$/i.exec(text);
  return m ? Math.log10(Number(m[1])) + Number(m[2] ?? 0) : NaN;
}

function Unlock() {
  beat.value;
  const [id, setId] = useState(GROUPS[0]!.id);
  const group = GROUPS.find((x) => x.id === id)!;
  const { s } = game();
  const missing = group.ids.filter((x) => !group.has(s, x));
  return (
    <>
      <Line>
        <select aria-label="What" value={id} onChange={(e) => setId(e.currentTarget.value)}>{GROUPS.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</select>
        <button disabled={!missing.length} onClick={() => void change((g) => { for (const x of missing) group.give(g.s, x); })}>All ({missing.length} missing)</button>
      </Line>
      <Chips list={group.ids} on={(x) => group.has(s, x)} onTap={(x) => { if (!group.has(s, x)) void change((g) => group.give(g.s, x)); }} />
      <p class="muted">Most things change the next house, not the one that stands.</p>
    </>
  );
}

function Habits() {
  beat.value;
  const [cards, setCards] = useState<HabitId[]>([]);
  const have = game().houses[0]?.s.habits ?? [];
  return (
    <>
      <p class="muted">Choose the cards of the next draft.</p>
      <Chips list={table<HabitId>(C.HABITS).filter((x) => !have.includes(x))} on={(x) => cards.includes(x)} onTap={(x) => setCards(toggle(cards, x))} />
      <Line>
        <button disabled={!cards.length} onClick={() => { void change((g) => dealDraft(g.s, 0, cards)); setCards([]); }}>Deal these {cards.length || ''} now</button>
        <button disabled={!cards.length} onClick={() => { void change((g) => { for (const x of cards) { const r = takeHabit(g, 0, x); if (!r.ok) return r; } }); setCards([]); }}>Take them at once</button>
      </Line>
    </>
  );
}

// ---------------------------------------------------------------- any house
const KINDS: HouseWish['kind'][] = ['litter', 'district', 'country', 'eclipse', 'endless'];
function AnyHouse() {
  const [w, setW] = useState<HouseWish>({
    kind: 'district', index: 1, last: false, seed: 1, address: 10, majors: [], turns: false, minors: [], laws: [], customs: [], bylaw: null, kit: true,
  });
  const set = (patch: Partial<HouseWish>) => setW({ ...w, ...patch });
  const bad = clashes([...w.majors, ...w.minors, ...w.laws, ...w.customs]);
  const int = (text: string) => Math.max(1, Math.min(4e9, Math.floor(Number(text)) || 1));
  return (
    <>
      <Line>
        <span>Like in</span>
        <select aria-label="Size of the house" value={w.kind} onChange={(e) => set({ kind: e.currentTarget.value as HouseWish['kind'], index: 1 })}>{KINDS.map((x) => <option key={x} value={x}>{RUN_NAMES[x]}</option>)}</select>
        <select aria-label="Number of the run" value={w.index} onChange={(e) => set({ index: Number(e.currentTarget.value) })}>{C.RUNS[w.kind]!.map((_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}</select>
        <label><input type="checkbox" checked={w.last} onChange={(e) => set({ last: e.currentTarget.checked })} />last lot</label>
        <label><input type="checkbox" checked={w.kit} onChange={(e) => set({ kit: e.currentTarget.checked })} />my kit</label>
      </Line>
      <Line>
        <label>Seed <input type="number" min={1} value={w.seed} onChange={(e) => set({ seed: int(e.currentTarget.value) })} /></label>
        <label>Address <input type="number" min={1} max={9999} value={w.address} onChange={(e) => set({ address: Math.min(9999, int(e.currentTarget.value)) })} /></label>
        <Pick label="Bylaw of the house" value={w.bylaw ?? ''} list={table<BylawId>(C.BYLAWS)} none="no bylaw" onPick={(x) => set({ bylaw: x || null })} />
      </Line>
      <h4>Traits</h4>
      <Chips list={table<TraitId>(C.TRAITS)} on={(x) => w.majors.includes(x)} onTap={(x) => set({ majors: toggle(w.majors, x) })} />
      {w.majors.length > 1 && <Line><label><input type="checkbox" checked={w.turns} onChange={(e) => set({ turns: e.currentTarget.checked })} />take turns, loop by loop</label></Line>}
      <h4>Small traits</h4>
      <Chips list={table<MinorId>(C.MINORS)} on={(x) => w.minors.includes(x)} onTap={(x) => set({ minors: toggle(w.minors, x) })} />
      <h4>Laws</h4>
      <Chips list={table<LawId>(C.LAWS)} on={(x) => w.laws.includes(x)} onTap={(x) => set({ laws: toggle(w.laws, x) })} />
      <h4>Customs</h4>
      <Chips list={table<CustomId>(C.CUSTOMS)} on={(x) => w.customs.includes(x)} onTap={(x) => set({ customs: toggle(w.customs, x) })} />
      {bad.length > 0 && <p class="adm-note">No street would offer: {bad.map(([a, b]) => `${name(a)} with ${name(b)}`).join('; ')}. It may play badly.</p>}
      <Line><button onClick={() => void change((g) => buildWish(g, w))}>Build it in front</button></Line>
      <p class="muted">The house of your run waits and comes back afterwards. A test house pays nothing.</p>
    </>
  );
}

// ---------------------------------------------------------------- statistics and state
const Rows = ({ rows }: { rows: stats.Row[] }) => (
  <table class="adm-rows"><tbody>{rows.map(([label, value, more], i) => <tr key={`${label}${i}`}><td>{label}{more && <small>{more}</small>}</td><td>{value}</td></tr>)}</tbody></table>
);
const VIEWS: [string, (g: Game, hh: HouseholdId) => stats.Row[]][] = [
  ['Game', (g) => stats.info(g)], ['Next', (g) => stats.soon(g)], ['Income', stats.income], ['Sources', stats.sources], ['Numbers', stats.sheet], ['EXTRA', (g) => stats.extra(g)],
];
function Statistics() {
  beat.value;
  const [view, setView] = useState(0);
  const [hh, setHh] = useState<HouseholdId>(0);
  const g = game();
  const who = g.s.households[hh] ? hh : 0;
  return (
    <div data-testid="admin-stats">
      <Line>
        {VIEWS.map(([label], i) => <button key={label} aria-pressed={view === i} onClick={() => setView(i)}>{label}</button>)}
        {g.s.households.length > 1 && <select aria-label="Household" value={who} onChange={(e) => setHh(Number(e.currentTarget.value) as HouseholdId)}>{g.s.households.map((h) => <option key={h.id} value={h.id}>{h.id ? `Household ${h.id}` : 'Front'}</option>)}</select>}
      </Line>
      <Rows rows={VIEWS[view]![1](g, who)} />
    </div>
  );
}

function State() {
  const [text, setText] = useState('');
  const copy = () => alone(async () => {
    const json = JSON.stringify(game().s);
    setText(json);
    try { await navigator.clipboard.writeText(json); say(`Copied, ${Math.round(json.length / 1000)} k characters.`); } catch { say('No access to the clipboard: copy it from the box.'); }
  });
  const paste = () => alone(() => { try { say(load(readState(text, Date.now()))); } catch (err) { say(`Refused: ${err instanceof Error ? err.message : String(err)}`); } });
  return (
    <>
      <Line><button onClick={() => void copy()}>Copy state</button><button disabled={!text.trim()} onClick={() => void paste()}>Load what is in the box</button></Line>
      <textarea aria-label="State" spellcheck={false} placeholder="State JSON, or an exported save" value={text} onInput={(e) => setText(e.currentTarget.value)} />
    </>
  );
}
