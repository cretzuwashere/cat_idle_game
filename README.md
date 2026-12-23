# Push the Moon

You are a household of cats who believe that everything is on a shelf, and that everything on a shelf can be pushed off. Saucer first. The Moon last.

An idle / incremental game for the browser. **In development.**

**Play:** https://cretzuwashere.github.io/cat_idle_game/

Your progress is saved in your own browser. Nothing is sent anywhere. Use Export in the settings to back it up or move it.

## Run it locally
Needs Node 24.
```sh
npm ci
npm run dev        # play at http://localhost:5173/cat_idle_game/
npm run check      # types, tests, production build
npm run check:long # the same tests over whole days of play
npm run e2e        # browser tests against the build
npm run sim        # bots play the game without a browser
```

### Tests
`npm run check` runs before every release and has to stay quick on a slow machine: no test over about 10 seconds of processor time, no file over about 25. A test that needs more plays fewer hours, and is split into several files so that they run side by side.

`npm run check:long` runs the same tests with the long hours (`LONG` in `tests/long.ts`): 2 to 10 hours of play where the quick ones take minutes, and the times on the cards counted in every game. Run it after a change to the engine's clock, to `src/engine/meta/estimates.ts` or to the save format. It takes a few minutes on a desktop.

## Structure
| Path | What |
|---|---|
| `src/engine` | the game itself: headless, deterministic, no DOM |
| `src/content` | all content and balance numbers, as data |
| `src/text` | every player-facing sentence |
| `src/ui`, `src/art`, `src/sound` | what you see and hear |
| `src/save`, `src/app` | saves, offline time, the clock |
| `src/admin` | test panel |
| `sim` | bots, balance simulation, calibration |
| `ai-memory` | design, research, decisions and reports; start at `INDEX.md` |

Every push to `main` runs the tests and the build, and publishes the page only if they pass.
