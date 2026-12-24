# R4 "A cat arrives": notes (2026-12-24)

What is not obvious from the code.

## Decisions
- **Once per cat is state, not an event.** `catsMet?: CatId[]` in the game state. Newcomer = owned and not in `catsMet`, ordered by `seen`. So a cat
  who came during an absence gets her card too, and a reload brings an open card back.
- `newGame` does NOT set `catsMet`. When it is missing, the page fills it on its first running frame with everybody who is there. That one rule covers
  old saves, admin checkpoints, bot saves (no cards) and a new game (`[cat_pudding]`). Tests that want a card must set `catsMet` themselves.
- `catNames?` holds only changed names. Empty or equal to the default deletes the entry. `cleanName` (engine/meta/names.ts) is used by the action and by
  the sanitizer, so it must stay idempotent. It is imported directly, not exported from engine/index.ts.
- `name()` asks a reader that the page registers (`readNames`). Without a page (tests, scripts) it gives the default. `t()` fills `{cat_pudding}` holes.
- From house 2 on the cats seat themselves (`seating.ts`). While `choosing` is true the card offers no job, because a job by hand would end the automatic
  seating for that house; it names the seat instead, live, since the seat may be found while the card is open. Jobs taken otherwise call `byHand()`.
- No job choice with fewer than two seats that change something.

## Traps
- The card waits for: tab House, front household, no stamp, no sheet, no other dialog, no absence report. Dumpling therefore comes after the Habit draft.
- The first 350 ms of a card ignore clicks (a finger that was still pushing). Browser tests must wait before they press a button of the card.
- In the admin test slot the card is not modal, or the admin panel behind it could not be reached.
- `firstJobs` in a node test: the automatic seating fills the shelves as soon as timers run. Call `setChoosing(false)` BEFORE connecting the game.
- `playwright --shard` does not split `meta.spec.ts`: shard 1 of 3 ran all 48 tests.

## Open
- Ditto is "she" only because of a comment in house.ts. **Unverified.**
- With `au_traitplans` a first job is offered, and the saved plan may move the cat at the next Topple, as it does in the Cats panel. **Not tested.**
- Cards of cats later than Noodle were only seen with a prepared `catsMet` (Duchess, Tank), not in play.
