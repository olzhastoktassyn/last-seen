# Last Seen

![The clouds roll in over the map while three diamonds are still in view](docs/clouds-arrive.png)

A one-minute memory game for an event booth. Orange diamonds appear on a floor plan for about a second. Then the clouds roll in, and the player clicks where each one was.

Aim trainers test reaction and precision. Last Seen tests how well you hold positions in your head after you lose sight of them, which matters in any team shooter.

The theme is the sky. Clouds hide the map, the ranks are named after the weather, and the rooms carry the callouts that shooter players use: A site, Mid, Heaven. All names, art and sounds are original.

## Run it

Open the folder in WebStorm, open `index.html`, and click a browser icon in the top right corner of the editor. Any static web server works too, for example `python3 -m http.server`.

The game itself needs nothing installed. `npm test` checks the rules. `npm install` and then `npm run test:browser` plays full games in Chrome.

WebStorm picks up two shared run configurations from `.run`: **Play** and **Rules tests**.

## Rules

- A game has 8 rounds, from 2 diamonds up to 6, and takes about a minute.
- The closer the mark, the more points. A mark within 20 px of the center is Perfect.
- Blue circles are allies. Marking one costs 50 points.
- From round 4, targets walk while they are visible. Only the last position counts.
- From round 6, thick cloud hides the floor plan too.
- Finding every diamond in a round adds a speed bonus.
- A round with every diamond found and no ally marked starts a streak. Each round in the streak adds 10% to the next one, up to 50%.
- There are six ranks, from Fogged in to Cloud nine. The result screen names yours and says how many points the next one needs.
- The result screen shows how many targets you held at once, how close your marks were, and one tip about your weakest kind of round.

## At a booth

- The controls are mouse or touch only.
- **Something to beat:** the title screen plays the idea in a loop and lists the five best scores of the day.
- **Scoreboard:** click Open scoreboard and drag that window to a second monitor. It shows the game in progress, round by round, and a new score flashes when it lands. A scoreboard opened in the middle of a game shows the current round at once. Players type a name of up to 5 characters in any alphabet, emoji included. Staff can remove a row. A line at the top shows games today, the average score and the busiest hour.
- **Results to take home:** Download scores saves the day as a file that opens in Excel. Names cannot run as formulas there.
- **No network needed:** scores stay on the computer. After the first visit, the game also opens offline.
- **Clean reset:** Next player returns to the title. The game also returns there after 25 seconds without a touch on the result screen, or after two rounds without a click.
- **No frozen screen:** if one frame fails, the next one is still drawn.

## Code

| File | What it does |
|---|---|
| `src/logic.js` | Rounds, target placement and scoring |
| `src/maps.js` | Three original floor plans |
| `src/render.js` | Drawing |
| `src/game.js` | Game loop and screens |
| `src/audio.js` | Synthesized sounds, with no audio files |
| `src/store.js` | Local scores, shared between windows |
| `src/live.js` | Tells the scoreboard window what the player is doing |
| `src/board.js` | Scoreboard window |
| `tests/` | 27 rule tests, and a browser test that plays the game in Chrome |
| `docs/` | Pictures of the game |

## AI use

Claude wrote the game. JetBrains Junie did seven tasks in WebStorm: two features, tests for the score storage, two strict reviews and two rounds of fixes. Each agent reviewed the other, and each review found real bugs. The full story is in [AI_SHOWCASE.md](AI_SHOWCASE.md).

MIT license.
