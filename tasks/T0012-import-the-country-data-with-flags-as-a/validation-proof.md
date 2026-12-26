## Walkthrough & Validation

### Summary of Changes
- `scripts/import-countries.js` maps `data/world-countries.json` and `img/flags/4x3/` of country-study-help to `data/countries/`.
- `scripts/devops.py` maps each bank to its script and source project; `--source` defaults per bank.
- 249 items, 4 templates, Dutch and Italian translations, 237 flags, and `SOURCES.md`.
- **[Decided]** Twelve territories show the flag of another item; the import leaves their flag out.
  - Eight show the French flag, equal to `fr.svg` apart from SVG ids; `hm` and `sh` match `au` and `gb` likewise.
  - `bv` and `sj` draw the Norwegian flag differently; a two-entry look-alike list in the script covers them.
  - Without this, a flag question for French Guiana could offer Guadeloupe as a second correct answer.
- **[Decided]** The translations also hold `region`, because the bank format requires every text field.
- **[Decided]** Questions name the country after a colon, so no language needs an article before the name.
- **[Decided]** Only changes to the imported source paths count as "uncommitted changes" in `SOURCES.md`.
- `docs/specs/architecture-spec.md` changed too, though the technical specification did not declare it.

### License Verification
Fetched and read on 2026-12-26 (step 2):
- `https://raw.githubusercontent.com/lipis/flag-icons/main/LICENSE`: MIT, "Copyright (c) 2013 Panayiotis Lipiridis".
  - The notice must ship with copies; `SOURCES.md` holds the full license text.
- `https://flagicons.lipis.dev/`: "Released under the MIT License ... by Panayiotis Lipiridis".
- `https://github.com/gpellicciotta/country-study-help`: public repository, MIT license.
- `https://gitlab.com/restcountries/restcountries/-/raw/master/LICENSE`: Mozilla Public License 2.0.
- `https://restcountries.com/` and `https://restcountries.com/legal/credits`: no license named for the country data.
- No license forbids copies in a public repository, so the import went ahead.

### Failing Tests Before the Implementation
Command: `npx vitest run tests/import-countries.test.js` (exit code 1).

```text
 ❯ tests/import-countries.test.js (0 test)
⎯⎯⎯⎯⎯⎯ Failed Suites 1 ⎯⎯⎯⎯⎯⎯⎯
 FAIL  tests/import-countries.test.js [ tests/import-countries.test.js ]
Error: Cannot find module '../scripts/import-countries.js' imported from {{worktree}}/tests/import-countries.test.js
 ❯ tests/import-countries.test.js:11:1
 Test Files  1 failed (1)
      Tests  no tests
```

The lint fix of `SOURCES.md` was test-first too: the new assertion failed before the fix.

```text
 FAIL  tests/import-countries.test.js > buildSources > records the commit, the date, both licenses, the unchecked facts, and the left-out flags
AssertionError: expected '# Sources of the Countries Bank\nThe …' not to match /:\n\n- /
      Tests  1 failed | 23 passed (24)
```

### Checks
Command: `python scripts/devops.py check` (exit code 0), after the docs commit.

```text
All 14 markdown files passed linting.
Command: {{worktree}}\.venv\Scripts\python.exe -m ruff check scripts
All checks passed!
Command: {{worktree}}\.venv\Scripts\python.exe -m ruff format --check scripts
2 files already formatted
> eslint .
Command: "C:\Program Files\nodejs\npm.CMD" test
 Test Files  10 passed (10)
      Tests  317 passed (317)
Command: "C:\Program Files\nodejs\npm.CMD" run test:slow
 Test Files  2 passed (2)
      Tests  28 passed (28)
No build step: the server runs from src/.
```

The fast suite holds the 24 tests of `tests/import-countries.test.js`.

### Import and Bank Check
Command: `python scripts/devops.py import-bank countries --source {{country-study-help}}` (exit code 0).

```text
Imported 249 countries, 237 flags, 4 templates, and 2 translations (nl, it) from {{country-study-help}} into data/countries/.
```

A second run left `git status` clean.
Commands: `node src/cli.js banks check countries` (exit code 0) and `node src/cli.js banks list`.

```text
countries: ok
belgian-traffic-rules  Belgische verkeersregels  353 questions, languages nl, de, en, fr, it, 37 tags
countries              Countries of the world    0 questions, 249 items, 4 templates, a pool of 964 questions, languages en, it, nl, 10 tags
```

### Generated Quizzes
Command per template: `python scripts/devops.py generate countries --name land-{{template}} --templates {{template}} --length 5 --language nl --seed 12 --quizzes {{temp}}/quizzes`.
The `flag-to-name` quiz also passed `--tags europe`. All four exited 0.

```text
Generated {{temp}}/quizzes/land-flag-to-name.md with 5 questions from bank "countries" (nl, templates flag-to-name, tags europe, seed 12).
Questions: flag-to-name:gb, flag-to-name:xk, flag-to-name:me, flag-to-name:hr, flag-to-name:gr
Generated {{temp}}/quizzes/land-name-to-flag.md with 5 questions from bank "countries" (nl, templates name-to-flag, all tags, seed 12).
Questions: name-to-flag:nu, name-to-flag:ae, name-to-flag:mz, name-to-flag:cz, name-to-flag:tc
Generated {{temp}}/quizzes/land-name-to-capital.md with 5 questions from bank "countries" (nl, templates name-to-capital, all tags, seed 12).
Questions: name-to-capital:mn, name-to-capital:uz, name-to-capital:je, name-to-capital:co, name-to-capital:af
Generated {{temp}}/quizzes/land-capital-to-name.md with 5 questions from bank "countries" (nl, templates capital-to-name, all tags, seed 12).
Questions: capital-to-name:mn, capital-to-name:uz, capital-to-name:je, capital-to-name:co, capital-to-name:af
```

A Node.js check mapped each answer of the Europe quiz to its item region, and listed alt texts and file names:

```text
20 answers; regions: [ 'Europe' ]
alts: [ 'Vlag' ] files: q01.svg q02.svg q03.svg q04.svg q05.svg
alts: [ 'Vlag' ] files: q01 q02 q03 q04 q05
```

The second line is the `flag-to-name` quiz, the third the `name-to-flag` quiz; no alt text or file name names a country.

### Visual Check and Play-Through
Command: `node visual/shots.mjs {{source-root}} {{playwright-core-dir}} visual before|after {{temp}}/quizzes/land-*.md` (exit code 0 for both).
- The script starts the real CLI, `node src/cli.js serve`, on a free port other than 2512, once per quiz.
- It passes `--state-file` in a temporary folder and stops the CLI by typing `q`.
- Two players join; the moderator plays question 1 to closed, with screenshots while open and once closed.
- `before` ran on `git archive 3796132 src package.json`; `after` ran on the task worktree.
- Apart from the commands, PIDs, and ports, the two logs are identical, as this task changes no server code.

Output of the `after` run for the first quiz, `visual/after.txt`:

```text
$ node {{worktree}}\src\cli.js serve {{temp}}/quizzes/land-flag-to-name.md --port 64223 --state-file {{temp}}\quiz-t0012-state-YB6Si8\state.json --moderator-pin 4321 --new-game
start -> 200
Vraag 1: Anna A -> 200, Bram B -> 200
land-flag-to-name open presenter: {"question":"Vraag 1","boxes":4,"images":["q01.svg:Vlag:loaded"],"correct":0}
land-flag-to-name open moderator: {"question":"Vraag 1 van 5","boxes":0,"images":[],"correct":0}
land-flag-to-name open player: {"question":"Vraag 1","boxes":4,"images":["q01.svg:Vlag:loaded"],"correct":0}
land-flag-to-name closed presenter: {"question":"Vraag 1","boxes":4,"images":["q01.svg:Vlag:loaded"],"correct":1}
land-flag-to-name closed moderator: {"question":"Vraag 1 van 5","boxes":0,"images":[],"correct":0}
land-flag-to-name closed player: {"question":"Vraag 1","boxes":4,"images":["q01.svg:Vlag:loaded"],"correct":1}
Browser problems: none
CLI exit code: 0
[... 33 lines omitted: the same lines for the other three quizzes, each ending in "Browser problems: none" and "CLI exit code: 0" ...]
```

The `name-to-flag` quiz showed four loaded image answers, `q01-a.svg` to `q01-d.svg`, all with alt text `Vlag`.
No correct answer was marked on any screen while a question was open (`"correct":0`).

### Screenshots
- Flag to country: [presenter, closed](visual/after-land-flag-to-name-closed-presenter.png), [player, open](visual/after-land-flag-to-name-open-player.png).
- Country to flag: [presenter, open](visual/after-land-name-to-flag-open-presenter.png), [player, open](visual/after-land-name-to-flag-open-player.png).
- Country to capital: [presenter, closed](visual/after-land-name-to-capital-closed-presenter.png), [player, closed](visual/after-land-name-to-capital-closed-player.png).
- Capital to country: [presenter, open](visual/after-land-capital-to-name-open-presenter.png), [moderator, closed](visual/after-land-capital-to-name-closed-moderator.png).
- Flag to country, presenter closed: [before](visual/before-land-flag-to-name-closed-presenter.png), [after](visual/after-land-flag-to-name-closed-presenter.png).
- Country to flag, player open: [before](visual/before-land-name-to-flag-open-player.png), [after](visual/after-land-name-to-flag-open-player.png).
- Country to capital, presenter closed: [before](visual/before-land-name-to-capital-closed-presenter.png), [after](visual/after-land-name-to-capital-closed-presenter.png).
- Capital to country, moderator closed: [before](visual/before-land-capital-to-name-closed-moderator.png), [after](visual/after-land-capital-to-name-closed-moderator.png).
- Each quiz has open and closed shots on all three screens in `visual/`, each `after-*` with a `before-*` twin.
