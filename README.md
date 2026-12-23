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
npm run e2e        # browser tests against the build
npm run sim        # bots play the game without a browser
```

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
