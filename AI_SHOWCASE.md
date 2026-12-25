# How AI agents helped build Last Seen

Last Seen was built in WebStorm with two AI agents. Claude wrote the game. JetBrains Junie then did seven tasks: two features, tests, two strict reviews and two rounds of fixes. Junie found real bugs that Claude had missed. Later, Claude found real bugs in what Junie wrote. This page tells both halves.

## The setup

- **WebStorm 2026.3.2** holds the project. Its settings and two shared run configurations, Play and Rules tests, are in the repository.
- **Junie** was installed and connected from the Air panel in WebStorm. The seven tasks below ran through Junie's command line in the same project folder.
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

## The rebuild

Before submitting, we looked at the game again from zero. It worked, but it looked like any dark memory test. Claude rebuilt the look and feel around the hackathon's own theme, the sky. Clouds hide the map instead of a blackout. Six ranks run from Fogged in to Cloud nine. A streak rewards clean rounds. The title lists the day's best five, and the scoreboard window shows the game in progress.

The rebuild brought one bug, and the browser test caught it on the first run. A frame's timestamp can be older than a click, so an animation got a negative time and the drawing stopped. The clock is now read in one place, and a failed frame can no longer stop the next one.

Then Junie got three more tasks.

## Task 5: a file for the organiser

We asked for a button that downloads the day's scores as CSV, with one warning: the names are typed by strangers. Junie wrote the tests first. It quoted the fields and stopped names such as `=1+1` from running as formulas in a spreadsheet. Its browser test downloads the file and reads it back.

Claude's review of that change found what those tests could not see. Excel reads a CSV as UTF-8 only when the file starts with a byte-order mark, so Kazakh names can arrive broken. We added the mark, and a test with a Kazakh name.

Commits: `Add a CSV download of the scores for booth staff`, then `Make the score file open correctly in Excel, and keep staff buttons quiet`

## Task 6: a second strict review

The rule was the same as in task 3: describe the booth, change nothing. The list of situations was longer this time: an eight-hour day, a 4K monitor and an old laptop, a scoreboard that is closed and reopened, names in Kazakh, Arabic or emoji, staff opening the file in Excel on Windows. Junie reported three problems:

| Problem | What we did |
|---|---|
| The CSV file has no byte-order mark, so Excel can break names that are not Latin | Already fixed after Claude's review of task 5. Two reviewers found it separately |
| Emoji names are cut in the middle: the limit counted code units, and the cleaner removed the joiner inside a family emoji | Fixed in task 7 |
| A scoreboard that is reopened during a game shows nothing until the next round | Fixed in task 7 |

## Task 7: Junie fixes its findings

Junie now counts a name the way a person sees it, in grapheme clusters, so five emoji stay whole. The scoreboard asks the game window for the current state when it opens. The tests came first, including one that reloads the scoreboard in the middle of a game.

Claude's review of the fix found three more problems:

| Problem | What we did |
|---|---|
| A name made only of invisible joiners was accepted, and would show as an empty row | Fixed: the joiner stays only inside an emoji, and a name must have something to see |
| Five clusters no longer limit the marks stacked on each letter, so one name could cover the rows around it | Fixed: more than two stacked marks are cut |
| The new code needed `Intl.Segmenter` at start-up, so on an old browser the game would not load at all | Fixed: without it, the game counts code points as before |

Commits: `Keep emoji names whole, and tell a reopened scoreboard the current game`, then `Guard names against invisible characters, stacked marks and old browsers`

## What we learned

- **A second agent is a good reviewer, in both directions.** The one that wrote the code tested what it had thought of. Junie asked Claude's code about a long day and a touch screen. Claude asked Junie's code about an empty name and an old browser.
- **Situations work better than "find bugs".** We described the booth: a player who leaves, two windows, a long day, no network. The findings match that list.
- **A passing test on one computer is not proof.** The slower machine on GitHub showed a bug that the Mac hid.
- **Agents still need checking.** We read every change before keeping it. Junie's fix for the Remove button still missed one case, which its own review then caught. Its fix for emoji names opened three new holes.
