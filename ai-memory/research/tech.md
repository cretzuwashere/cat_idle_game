# Tech research: Cat Idle
Date: 2026-12-23. Facts were checked that day unless marked **unverified**. "Measured" = run on the user's PC (Ryzen 7 7800X3D, Windows 11, Node 24.18.0) in a scratch folder.

## 0. Decisions
| Topic | Decision |
|---|---|
| UI | Preact + @preact/signals; engine is plain TS with no UI imports |
| Numbers | Native `number`, designed to stay under 1e300, guarded by simulator and tests |
| Saves | localStorage, versioned envelope + checksum, `.bak` slot, repo-specific key prefix |
| Offline | Same `step()` as online with larger dt, capped, chunked; no separate formula |
| Deploy | One workflow: test -> build -> deploy with official Pages actions |
| Pages first enable | One manual change in Settings -> Pages -> Source: GitHub Actions |
| Admin | PBKDF2-SHA256, 600k iterations, salt + hash in code |
| Sound / art | WebAudio synth, inline SVG; canvas only for particles or the level map |

## 1. Versions (npm `latest`, `git ls-remote` tags)
vite 8.4.5, typescript 7.1.2, vitest 5.1.2, @playwright/test 1.66.1, preact 11.3.0, @preact/signals 2.12.0, @types/node 26.6.12 (use the 24.x line to match Node 24).
Also checked: svelte 5.63.0, react 19.3.1, solid-js 2.0.6, break_infinity.js 2.2.0, break_eternity.js 2.2.2.
- Engines: vite 8 needs Node ^20.19 or >=22.12; vitest 5 needs ^22.12, ^24 or >=26 and accepts vite 6.4+/7/8. Node 24 satisfies both.
- Measured: typescript 7.1.2 `tsc -p`, vite 8.4.5 build with base `/cat_idle_game/`, and vitest 5.1.2 work together. Playwright was installed but not run.
- Pin exact versions and commit `package-lock.json`; CI uses `npm ci`.

## 2. UI layer
Preact + signals. A signal placed directly in JSX updates its text node without re-rendering the component, which suits about 10 updates/s over hundreds of nodes. Attribute binding also exists but its docs call it experimental.
- Measured bundle: Preact + signals hello-world 21.5 kB (8.5 kB gzip); React 19 hello-world 218 kB (68 kB gzip).
- Vanilla TS: smallest and fastest, but the hand-written show/hide/list code for many progressively unlocked panels is the likely bug source.
- Svelte 5: also a good fit; rejected only because it adds a compiler and its own file type. React: larger, and needs more care to avoid re-rendering at 10 Hz.
- **unverified**: no frame-time comparison of the frameworks was run. Check with a 4x CPU throttle on the real UI.

Rules:
- Engine state is plain mutable data. After ticks, publish **formatted strings** to signals; equal strings cause no DOM write.
- Write `{sig}`, not `{sig.value}`, for fast-changing numbers. Only the visible tab publishes.
- Use CSS `transform`/`opacity` for animation, `font-variant-numeric: tabular-nums` for counters.

## 3. Numbers
Median ns per operation, range over 3 runs (loop overhead included):
| | add | mul | pow | cmp | toy economy, 48 game-hours at 10 Hz |
|---|---|---|---|---|---|
| native | 0.9-1.3 | 1.1-1.4 | 17-24 | 1.1-1.6 | 0.62-0.65 s |
| break_infinity 2.2.0 | 42-43 | 29-30 | 57-59 | 6.4-7.3 | 6.9-7.5 s |
| break_eternity 2.2.2 | 445-455 | 361-368 | 988-1001 | 9.5-10.2 | 69-72 s |

The toy economy is 12 generators x 10 multipliers + one pow each per tick. The real engine will be slower; the ratios (about 11x and 110x) are the useful part.

Limits: native overflows to Infinity at 1.8e308 and has 53-bit integers (1e16 + 1 === 1e16). break_infinity reaches about 1e(9e15) (figure from the earlier project's DEC-003; 1e1000000000000000 was checked here). break_eternity handles towers such as ee50.

Native is chosen because the balance simulator must run dozens of game-hours for several profiles, repeatedly. Staying under 1e300:
- Each prestige layer resets the numbers below it and pays in a **new small currency** through a root or log, e.g. `floor((x/1e12) ** 0.4)`.
- Target final peak about 1e120-1e200, leaving room for multiplied intermediates. Use additive bonus groups and softcaps rather than endless products.
- Bulk buy in closed form: `cost = b*r**n*(r**k-1)/(r-1)`; `max = floor(log(m*(r-1)/(b*r**n)+1)/log(r))`, then correct by +/-1 because of rounding.
- Simulator fails if any value is non-finite or above 1e290. Never clamp silently.
- Keep integer counters (levels, prestige count) under 2^53.
- Keep number formatting in one module. If the design later needs more than 1e300, moving to break_infinity touches every formula, so the economy design must confirm the peak **before** implementation.

Trap: `require('break_eternity.js')` crashed from Node 24; `import` works.

Determinism: seeded integer PRNG (`Math.imul`-based, state stored in the save); no `Math.random` or `Date.now` in the engine; pass time in. `Math.pow/log/exp` are not required to be bit-identical across browsers, so level generation should use integer maths and tests should compare economy values with a tolerance.

## 4. Saves
**All `cretzuwashere.github.io/*` projects share one origin**, so they share one localStorage area and quota with the already published `/idle-factory/`. Therefore:
- Prefix every key: `cat_idle_game:save`, `:save.bak`, `:save.corrupt`; admin uses `cat_idle_game:admin:save`.
- Never call `localStorage.clear()`; hard reset removes only our keys.
- Quota is 5 MiB of localStorage per origin. Wrap writes in try/catch (`QuotaExceededError`, blocked storage) and show a visible "not saving" notice.
- Safari can delete script-written data after 7 days of browser use without interaction (when cross-site tracking prevention is on), so remind players to export. `navigator.storage.persist()` is optional; Firefox prompts for it.

Tested here (round trip with Unicode, corrupt main -> backup, newer version refused, Infinity refused):
```ts
export const VERSION = 1;
type Env = { v: number; at: number; sum: string; data: string };
type Migration = (d: any) => any;                       // MIGRATIONS[n]: v n -> n+1, never edited once shipped
export const MIGRATIONS: Record<number, Migration> = {};
const fnv = (s: string) => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193); return (h >>> 0).toString(16); };

export function encode(state: unknown, now: number): string {
  const data = JSON.stringify(state, (_k, v) => {      // JSON turns NaN/Infinity into null silently: refuse instead
    if (typeof v === 'number' && !Number.isFinite(v)) throw new Error('non-finite number in state');
    return v;
  });
  return JSON.stringify({ v: VERSION, at: now, sum: fnv(data), data } satisfies Env);
}
export function decode(raw: string, sanitize: (d: any) => any): { at: number; state: any } {
  const e = JSON.parse(raw) as Env;
  if (e?.sum !== fnv(String(e?.data))) throw new Error('checksum');
  if (e.v > VERSION) throw new Error('newer');          // never overwrite a save from a newer build
  let d = JSON.parse(e.data);
  for (let v = e.v; v < VERSION; v++) d = MIGRATIONS[v]!(d);
  return { at: e.at, state: sanitize(d) };
}
export function write(st: Storage, key: string, raw: string) { // last good save becomes .bak
  const prev = st.getItem(key);
  if (prev) st.setItem(key + '.bak', prev);
  st.setItem(key, raw);                                 // caller catches QuotaExceededError and warns
}
export function read(st: Storage, key: string, sanitize: (d: any) => any) {
  for (const k of [key, key + '.bak']) {
    const raw = st.getItem(k);
    if (!raw) continue;
    try { return decode(raw, sanitize); }
    catch (err) {
      if ((err as Error).message === 'newer') throw err; // caller: "reload the page", and do NOT autosave
      st.setItem(key + '.corrupt', raw); st.removeItem(k); // keep evidence, never rotate it into .bak
    }
  }
  return null;
}
export const toText = (raw: string) => { let s = ''; for (const b of new TextEncoder().encode(raw)) s += String.fromCharCode(b); return btoa(s); };
export const fromText = (t: string) => new TextDecoder().decode(Uint8Array.from(atob(t.trim()), c => c.charCodeAt(0)));
```
- Autosave every 10-15 s, after prestige/import, and on `visibilitychange` to hidden plus `pagehide`.
- Migration tests: keep one fixture save per released version in `tests/fixtures/saves/`. This is what proves saves survive a push.
- `sanitize` fills defaults, drops unknown ids, removes duplicates, rejects negative or non-finite values and clamps buff timers. The checksum detects damage, not cheating.
- Import: size limit, decode, show a summary, confirm, keep the old save in `.bak`. Suppress unlock toasts on import.
- Freeze the export text when the panel opens.

**Clock:** `elapsed = now - savedAt`. If negative, grant 0 and reset the timestamp. If large, apply the offline cap. Clock-forward cheating is accepted (single-player).

**Background tabs (Chrome):** hidden timers run about once per second, and about once per minute after 5 minutes hidden and silent. So never count timer calls; measure elapsed time:
- gap <= 120 s: catch up at the full online rate, silently;
- gap > 120 s (sleep, long suspend): offline path with report, then save immediately.

**Multiple tabs:** hold an exclusive Web Lock for the page's life; needs HTTPS or localhost, widely available since 2022.
```ts
navigator.locks.request('cat_idle_game:play', { ifAvailable: true }, lock =>
  lock ? (startGame(), new Promise<never>(() => {})) : showOpenElsewhere());
```
The second tab does not tick or save. "Play here" uses `{ steal: true }`; the old tab's request promise should then reject, and it must stop ticking **and saving**. Rejection on steal and release on tab close come from the spec: **unverified**, cover them in a Playwright test. If `navigator.locks` is missing, run without it. The admin save uses its own lock name.

## 5. Offline progress
Replay the real `step(state, dt)` with a larger dt instead of a separate formula, which would drift from the online rules.
- Online dt 0.1 s. Offline dt starts at 1 s; with a 24 h cap that is 86,400 steps. Split a step at known event times (buff end, timer completion, automation tick).
- Run in chunks of about 8 ms, yielding between them, with a progress bar if it takes over 300 ms.
- Test: 8 h at dt 1 s versus dt 0.1 s within 1% for each checkpoint save. If a system fails, split at its events rather than loosening the test.
- Apply offline efficiency as one explicit multiplier. Random events are off or use expected value.
- Admin time skip calls the same function, so it also tests this path.

## 6. GitHub Pages
### Repo state on 2026-12-23 (public API)
Public, empty, `has_pages: false`, default branch reported as `master`. Push `main` first, then check that the default branch is `main`: the auto-created `github-pages` environment is expected to allow only the default branch (**unverified**).

### Action versions
| Action | Tag | Commit |
|---|---|---|
| actions/checkout | v7.0.1 | 3d3c42e5aac5ba805825da76410c181273ba90b1 |
| actions/setup-node | v7.2.0 | 8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce |
| actions/configure-pages (not needed) | v6.0.0 | 45bfe0192ca1faeb007ade9deae92b16b8254a0d |
| actions/upload-pages-artifact | v5.0.1 | 184611a949513b20f61dfa428290541c8711cfdf |
| actions/deploy-pages | v5.0.1 | 368f82528645a54fb793d4d04e342629a3f51346 |

### Workflow
Same shape as Vite's official example, with tests as a gate. The YAML has **not been run on GitHub**. It assumes npm scripts `typecheck`, `test`, `build`, `e2e`.
```yaml
name: Test, build, deploy
on:
  push: { branches: [main] }
  pull_request:
  workflow_dispatch:
permissions: { contents: read }
concurrency:
  group: pages-${{ github.ref }}
  cancel-in-progress: false
jobs:
  build:
    runs-on: ubuntu-latest
    timeout-minutes: 20
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with: { node-version: 24, cache: npm }
      - run: npm ci
      - run: npm run typecheck
      - run: npm test
      - run: npm run build
      - run: npx playwright install --with-deps chromium
      - run: npm run e2e
      - if: github.ref == 'refs/heads/main'
        uses: actions/upload-pages-artifact@v5
        with: { path: dist }
  deploy:
    if: github.ref == 'refs/heads/main'
    needs: build
    runs-on: ubuntu-latest
    permissions: { pages: write, id-token: write }
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    steps:
      - id: deployment
        uses: actions/deploy-pages@v5
```
- Leave `configure-pages` out: the base path is fixed, and without `enablement` that action throws when Pages is off, which would hide whether test and build passed.
- `npm test` must be `vitest run`, not watch mode. Keep long simulations out of the push gate, or give them a short variant.

### Base path
`base: '/cat_idle_game/'` in `vite.config.ts`, for dev and build alike, so path errors show up locally. Use `import.meta.env.BASE_URL` for URLs built at runtime. In Playwright set `baseURL: 'http://localhost:4173/cat_idle_game/'` and call `goto('./')`; `goto('/')` leaves the base path. If the base is ever passed as an env var from Git Bash, set `MSYS_NO_PATHCONV=1`, or the path may be rewritten. Add an inline favicon so there is no 404 in the console.

### Enabling Pages the first time
1. **Does `configure-pages` `enablement: true` work with `GITHUB_TOKEN`? No.** Its v6.0.0 `action.yml` says the option requires a token other than `GITHUB_TOKEN`: a PAT with `repo` scope or Pages write, or a GitHub App with administration:write and pages:write.
2. **Does pushing `gh-pages` enable Pages by itself? Probably, not officially confirmed.** A third-party PR merged 2026-11-29 (thaw-app/platform #50) reports it, with a 409 "already enabled" response as evidence; a 2017 community answer says the same. Current GitHub docs describe only the manual setting. The PR does not say which token pushed.
3. Even if it works, `gh-pages` is branch publishing, not the Actions source we want. Docs also say commits pushed by a workflow with `GITHUB_TOKEN` do not trigger a Pages build, so automatic updates by that route are doubtful.
4. **Without the gh CLI:** the Settings page, or `POST /repos/cretzuwashere/cat_idle_game/pages` with `{"build_type":"workflow"}` and a token from an admin or maintainer. That needs a token the user creates; do not reuse a stored git credential for it without asking.

**Safest route:** push `main` with the workflow. Test and build should pass and the deploy job is expected to fail while Pages is off. The user opens https://github.com/cretzuwashere/cat_idle_game/settings/pages and sets Source to **GitHub Actions**, then re-runs the workflow (or the next push deploys). Check with `curl -s https://api.github.com/repos/cretzuwashere/cat_idle_game` -> `has_pages: true`.
**Optional unattended try first:** push a placeholder `gh-pages` branch with the user's own git login and poll `has_pages`. If it turns on, the source still has to be switched to GitHub Actions; whether `deploy-pages` works before that switch is **unverified**.

## 7. Admin password
```ts
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const unhex = (s: string) => Uint8Array.from(s.match(/../g)!, h => parseInt(h, 16));
export async function derive(pw: string, saltHex: string, iterations = 600_000): Promise<string> {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: unhex(saltHex), iterations }, k, 256));
}
export const check = async (pw: string, salt: string, hash: string) => (await derive(pw, salt)) === hash;
```
- Tested here. 600k iterations is the OWASP figure for PBKDF2-HMAC-SHA256; measured 98 ms on this PC in Node, phones will be slower.
- `crypto.subtle` needs HTTPS or localhost. Testing from a phone over `http://192.168.x.x` will not work; use the public page.
- The hash is public and can be attacked offline, so use a long random password not used elsewhere. The hash script reads it from stdin, never from an argument or a committed file.
- Load the panel with dynamic `import()` after a correct password. Keep the unlocked flag in `sessionStorage`.

## 8. Sound and art
```ts
let ctx: AudioContext | undefined, master: GainNode;
export function unlockAudio() {                         // call from the first pointerdown/keydown
  if (!ctx) { ctx = new AudioContext(); master = ctx.createGain(); master.gain.value = 0.25; master.connect(ctx.destination); }
  if (ctx.state === 'suspended') void ctx.resume();
}
export function meow(pitch = 1) {
  if (!ctx || ctx.state !== 'running') return;
  const t = ctx.currentTime, o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(420 * pitch, t);
  o.frequency.linearRampToValueAtTime(760 * pitch, t + 0.12);
  o.frequency.linearRampToValueAtTime(380 * pitch, t + 0.45);
  f.type = 'bandpass'; f.Q.value = 3;
  f.frequency.setValueAtTime(700, t); f.frequency.linearRampToValueAtTime(1800, t + 0.15); f.frequency.linearRampToValueAtTime(800, t + 0.45);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(1, t + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
  o.connect(f).connect(g).connect(master); o.start(t); o.stop(t + 0.52);
}
```
Typechecked but **not listened to**; tune by ear. Browsers need a user gesture before audio starts. Exponential ramps cannot reach 0, hence 0.0001. Purr idea: looped low-passed noise with gain modulated at about 25 Hz. Limit simultaneous voices and vary pitch on repeated sounds. Provide mute and volume, saved in settings; mute when hidden.

Art: one SVG cat built from parameters (coat, pattern, eyes, ears, accessory), drawn from a seed, with colours as CSS variables. Define shared shapes once with `<symbol>` and `<use>`. Use one canvas for particles, `devicePixelRatio`-aware and paused when hidden. Respect `prefers-reduced-motion`.

## 9. Lessons from the earlier projects
Fable Idler (`07-bugs-and-fixes.md`):
- Time gaps over 60 s with the tab open were cut to 60 s and lost: 8 h of sleep paid 60 s. Test this case.
- Export text regenerated on every tick, so it could not be selected. "Copied" was shown even when copying failed.
- Importing an advanced save produced dozens of toasts. Unsanitised imports allowed duplicate achievements and permanent buffs.
- A CSS animation `transform` replaces the base `transform`; include the centring translate in the keyframes.
- E2E: autosave can recreate a save right after a hard reset; assert exact values through a test hook, since displayed numbers are rounded; fail tests on any console error.

Fable Cat Idler:
- `upload-pages-artifact` needs GNU tar, so it fails in an Alpine container. Use the plain Ubuntu runner.
- Its CI and deploy were separate workflows, so a failed test did not stop a deploy. Ours is one chain.
- Its simulation took about 100 s, one more reason for native numbers.

## 10. Open questions
- Final peak value from the economy design (must stay under 1e300).
- Real frame time on a mid-range phone; Web Lock behaviour on steal and tab close.
- First real run of the workflow.

## Sources
- npm registry and `git ls-remote` on the actions repos, 2026-12-23
- https://vite.dev/guide/static-deploy , https://vite.dev/guide/build , https://vite.dev/config/shared-options (via Context7)
- https://github.com/preactjs/signals/blob/main/packages/preact/README.md (via Context7)
- https://raw.githubusercontent.com/actions/configure-pages/v6.0.0/action.yml and `src/api-client.js`
- https://github.com/actions/deploy-pages , https://github.com/actions/upload-pages-artifact
- https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site
- https://docs.github.com/en/rest/pages/pages
- https://github.com/thaw-app/platform/pull/50 , https://github.com/orgs/community/discussions/21771
- https://developer.chrome.com/blog/timer-throttling-in-chrome-88
- MDN: Storage quotas and eviction criteria; Web Locks API; Web Audio API best practices
- https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html
