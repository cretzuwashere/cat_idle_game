# R6 and R7: after the house, and the Street (2026-12-24)

## After a house (src/ui/meta/steps.ts, HouseEnd.tsx)
- Three steps: result, Keys, next house. The step is kept in localStorage `cat_idle_game:steps` as { seed, h, at, keys }, not in the save.
  It counts only while seed and counters.H are the same, so an old entry never matters.
- `houseEnd` of the front house sets "result" (ending.ts). That event is not sent for an absence: then the page opens at the doors, or at the
  Keys if only house 1 is over and no Key is bought yet.
- The card of the house belongs to HouseDone.tsx. Steps 2 and 3 hide it with CSS (`.house-done:has(> [data-step=...])`), so it stays in the DOM.
- The Keys step stays in the list after the Keys are spent (`keys: true`); otherwise the numbers change under way.
- `KeyRing` (Keys.tsx) is the same component on the Keys tab and in step 2.

## Doors (build.tsx)
- One time, one button: suggested seats when `misfit().suggested`, else the own ones. Own seats, stars, Keys, difficulty are in the fold.
- Minutes, not seconds: `aboutTime`. The time a card showed is remembered per seed (`timeOf`) and shown in the queue. After a reload it
  is the estimate of the offer. Never read `offer.estimate` without `isTimed`: it is lazy and expensive.

## Street (src/ui/meta/street.ts)
- `lotStates(choose)`: done, here, side (another household, districts only), queued n, choose, later. A lot gets its number when it starts,
  so numbers of waiting lots are counted on in the order in which they will start.
- House 1 is put in front of the first street from the history. Its `lot` is -1.

## What is hidden in street 1, and until when (ids stay in `seen`, D-029)
- Instincts and planned runs: until the last house of the street is chosen, the street is complete, or a run is planned (`nextStreetNear`).
- Helpers part: until the first helper is won, or street 2. Helpful Human and Reflex keep their switches on the House tab.
- Queue, cards for the queue, "Queue the next house": until Topple 2 of house 2; always there if something is queued, from house 3 on, and
  in later streets (`queueOpen`). Small jobs are unchanged: they come with the Dares.

## Traps
- tests/content/spoken.test.ts lists every typed number in the texts, also "both" and "second". New sentences use {n}.
- The vite build does not check types: it built once while another session was in the middle of an edit and the page broke. Run tsc first.
- test ids: `step-go` is the button that goes on, `step-result|keys|next` are the tabs.

## Open
- Nobody who does not know the game has tried it (unverified that it is understood).
- The Zoomies bubble covers the title of "What next" on phones (src/ui/house/Hints).
