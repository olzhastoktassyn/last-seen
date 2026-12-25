# How AI agents helped build Last Seen

Last Seen was built in WebStorm with two AI agents. Claude wrote the first version. JetBrains Junie then added a feature, wrote tests and reviewed the whole project. Junie found real bugs that the first agent had missed.

## The setup

- **WebStorm 2026.3.2** holds the project. Its settings and two shared run configurations, Play and Rules tests, are in the repository.
- **Junie** was installed and connected from the Air panel in WebStorm. The four tasks below ran through Junie's command line in the same project folder.
- **`AGENTS.md`** gives every agent the same rules: keep the game free of libraries, put calculations in `src/logic.js` with a test, and treat typed names as untrusted text.

Each Junie task ran on its own branch, so its work is easy to find in the commit history.

## Task 1: a feature

We asked for booth stats on the scoreboard: games today, the average score and the busiest hour.

Junie wrote the tests first and watched them fail. Then it added the calculation and the screen. It also extended the browser test without being asked, to check that the line appears after a save and hides when the last score is removed. We only made the text bigger, so it can be read on a booth monitor.

Commit: `Add booth stats to the scoreboard`

## Task 2: tests that found a bug

`src/store.js` saves the scores and had no tests of its own. We asked Junie to add them and to fix any real bug they showed.

They showed one. If two games had the same score and time, the Remove button deleted both. Junie fixed it and kept a test for it.

Commit: `Test score storage and remove only one matching entry`

## Task 3: a strict review

We asked Junie to look for problems that a booth would hit, and to change nothing. It reported four:

| Problem | What we did |
|---|---|
| Only the 500 best scores were kept, so on a long day a new low score could vanish | Fixed: the list holds 20,000 games, and the oldest go first |
| The Remove button was invisible on touch screens | Fixed: it always shows on touch screens |
| Removing a score could pick another player's row with the same score and time | Fixed: the name must match too |
| Two game windows that save at the same moment could lose one score | Fixed in task 4, on the second try |

The first one matters most. Every earlier test had passed, because none of them played a full day.

## Task 4: two windows at once

The last finding went back to Junie. It put every change to the scores behind the browser's Web Locks, and its tests passed. We added a harsher check, with two real windows saving 25 scores each. It passed on our Mac.

Then it failed on GitHub: only 40 of 50 scores were there. The lock made the windows take turns, but Chrome copies stored data between windows with a delay. A window could wait for its turn and still read an old list.

We repeated the loss under load, in 9 of 15 rounds. Claude then removed the shared list. Each score now has its own record, so there is nothing to overwrite. The same load ran 40 times without losing a score, and the browser test now uses four windows.

Commits: `Keep every score when two windows save at once`, then `Give each score its own record, so windows cannot overwrite each other`

## What we learned

- **A second agent is a good reviewer.** The one that wrote the code tested what it had thought of. The other one asked about a long day and a touch screen.
- **Situations work better than "find bugs".** We described the booth: a player who leaves, two windows, a long day, no network. The findings match that list.
- **A passing test on one computer is not proof.** The slower machine on GitHub showed a bug that the Mac hid.
- **Agents still need checking.** We read every change before keeping it. Junie's fix for the Remove button still missed one case, which its own review then caught.
