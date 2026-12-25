# Last Seen

A one-minute memory game for an event booth. Orange diamonds appear on a floor plan for about a second. Then the lights go out, and the player clicks where each one was.

Aim trainers test reaction and precision. Last Seen tests how well you hold positions in your head after you lose sight of them, which matters in any team shooter.

## Run it

Open the folder in WebStorm, open `index.html`, and click a browser icon in the top right corner of the editor. Any static web server works too, for example `python3 -m http.server`.

Run the tests with `npm test`. There is nothing to install.

## Rules

- A game has 8 rounds, from 2 diamonds up to 6, and takes about a minute.
- The closer the mark, the more points. A mark within 20 px of the center is Perfect.
- Blue circles are allies. Marking one costs 50 points.
- From round 4, targets walk while they are visible. Only the last position counts.
- From round 6, the floor plan goes dark too.
- Finding every diamond in a round adds a speed bonus.

## At a booth

- The controls are mouse or touch only.
- **Scoreboard:** click Open scoreboard and drag that window to a second monitor. It updates when a player saves a score. Players type a name of up to 5 letters in any alphabet. Point at a row to remove it.
- **No network needed:** scores stay on the computer. After the first visit, the game also opens offline.
- **Clean reset:** Next player returns to the title. The game also returns there after 25 seconds without a touch on the result screen, or after two rounds without a click.

## Code

| File | What it does |
|---|---|
| `src/logic.js` | Rounds, target placement and scoring |
| `src/maps.js` | Three original floor plans |
| `src/render.js` | Drawing |
| `src/game.js` | Game loop and screens |
| `src/store.js` | Local scores, shared between windows |
| `src/board.js` | Scoreboard window |

## AI use

The code was written with Claude, an AI assistant, for a project opened in WebStorm.

MIT license.
