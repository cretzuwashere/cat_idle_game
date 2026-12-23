# W2b: Part B of W2-todo.md (2026-12-23)

**B1-B4 are in the project tree and tested (2026-12-23, 13:33): W4 can start.** `vitest run tests/meta tests/save tests/engine`: 543 of 543 passed.
W4 must change one line of his own: `sim/tune.ts(70,15)` sets `BALANCE.toolWeight` to a number, it is a `Record<ToolId, number>` now.
B5 is in as well. B6 and B8 (Union Rules in estimates) are in progress; B8 changes estimates only, not push or boost.
