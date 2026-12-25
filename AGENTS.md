# Notes for coding agents

Last Seen is a one-minute memory game for an event booth. It is plain JavaScript modules and Canvas, with no build step and no runtime libraries. Keep it that way.

- `src/logic.js` holds the rules. It has no DOM code, so every rule can be tested in Node. New calculations go here, with a test in `tests/logic.test.mjs`.
- `src/store.js` is the only file that touches saved scores. An entry is `{ id, name, score, at }`, and each one has its own storage key. Do not go back to one shared list: windows would overwrite each other.
- `src/game.js` runs the screens, `src/render.js` draws, `src/board.js` is the scoreboard window. `src/live.js` tells the scoreboard what the player is doing, and answers a scoreboard that opens late.
- When you add a file that the game loads, add it to `FILES` in `sw.js` and raise the number in `CACHE`, or the game breaks offline.
- Names are typed by strangers. Put them on the page with `textContent`, never `innerHTML`. Save them through `cleanName`; use `limitName` only while the player types.
- Time inside a frame comes from one `performance.now()` call in `frame`. Never mix it with the timestamp that `requestAnimationFrame` passes: that one can be older than a click.
- All art, names and sounds are original. Do not add content from other games.
- Before you finish, run `npm test`. If you changed a screen, also run `npm run test:browser`.
