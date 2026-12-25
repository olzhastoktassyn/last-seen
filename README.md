# Last Seen

A one-minute memory game for an event booth. Orange diamonds appear on a floor plan for about a second. Then the lights go out, and the player clicks where each one was.

Aim trainers test reaction and precision. Last Seen tests how well you hold positions in your head after you lose sight of them, which matters in any team shooter.

## Run it

Open the folder in WebStorm, open `index.html`, and click a browser icon in the top right corner of the editor. Any static web server works too, for example `python3 -m http.server`.

The game itself needs nothing installed. `npm test` checks the rules. `npm install` and then `npm run test:browser` plays full games in Chrome.

WebStorm picks up two shared run configurations from `.run`: **Play** and **Rules tests**.

## Rules

- A game has 8 rounds, from 2 diamonds up to 6, and takes about a minute.
- The closer the mark, the more points. A mark within 20 px of the center is Perfect.
- Blue circles are allies. Marking one costs 50 points.
- From round 4, targets walk while they are visible. Only the last position counts.
- From round 6, the floor plan goes dark too.
- Finding every diamond in a round adds a speed bonus.
- The result screen shows how many targets you held at once, how close your marks were, and one tip about your weakest kind of round.

## At a booth

- The controls are mouse or touch only.
- **Scoreboard:** click Open scoreboard and drag that window to a second monitor. It updates when a player saves a score. Players type a name of up to 5 letters in any alphabet. Staff can remove a row. A line at the top shows games today, the average score and the busiest hour.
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
| `tests/` | Rule tests and a browser test that plays the game |

## AI use

Claude wrote the first version. JetBrains Junie added the booth stats, tested the score storage and reviewed the project. The full story, with the bugs Junie found, is in [AI_SHOWCASE.md](AI_SHOWCASE.md).

MIT license.
