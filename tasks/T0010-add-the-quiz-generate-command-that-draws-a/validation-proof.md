## Walkthrough & Validation

### Summary
- `src/generate.js` draws and writes the quiz as pure functions, with a seeded mulberry32 generator.
- Each written question is parsed back with `parseQuiz`; any change in the bank text stops the generator.
- `scripts/generate-quiz.js` reads the options and writes `quizzes/{{name}}.md` and `quizzes/{{name}}/`.
- `python scripts/devops.py generate` runs the script with `subprocess.run`, so `--format json` output passes through as is.
- **[Decided]** Generated quizzes stay under version control; `docs/devops.md` records this, and `.gitignore` is unchanged.
- **[Decided]** Too few qualifying questions and an unknown language exit 2, like other invalid options.
- **[Decided]** An existing quiz without `--force` exits 1, also in a dry run.
- No parser change was needed; `docs/specs/quiz-format.md` documents how the generator escapes text.

### Red Phase
Command: `npx vitest run tests/generate.test.js` (exit code 1):

```text
 FAIL  tests/generate.test.js [ tests/generate.test.js ]
Error: Cannot find module '../src/generate.js' imported from C:/Dev-Projects/2026-kerstquiz/.plan/work/T0010-add-the-quiz-generate-command-that-draws-a/tests/generate.test.js
      9| import { createRandom, generateQuiz, GenerateError } from '../src/gene…
 Test Files  1 failed (1)
      Tests  no tests
```

Command: `npx vitest run --config vitest.slow.config.js tests/generate.slow.test.js` (exit code 1), filtered to the failures:

```text
 FAIL  tests/generate.slow.test.js > devops generate > writes a seeded draw from the traffic bank that loadQuiz accepts
AssertionError: expected '**[ERROR]** Unknown subcommand: \'gen…' to be '' // Object.is equality
 FAIL  tests/generate.slow.test.js > devops generate > passes --format json through as one JSON document
AssertionError: expected 2 to be +0 // Object.is equality
 FAIL  tests/generate.slow.test.js > devops generate > exits 2 for an unknown bank and lists the banks
AssertionError: expected '**[ERROR]** Unknown subcommand: \'gen…' to contain 'Available banks: belgian-traffic-rules'
 FAIL  tests/generate.slow.test.js > the traffic bank > round-trips every question in nl
 FAIL  tests/generate.slow.test.js > the traffic bank > round-trips every question in de
 FAIL  tests/generate.slow.test.js > the traffic bank > round-trips every question in en
 FAIL  tests/generate.slow.test.js > the traffic bank > round-trips every question in fr
 FAIL  tests/generate.slow.test.js > the traffic bank > round-trips every question in it
AssertionError: expected 'node:internal/modules/cjs/loader:1252…' to be '' // Object.is equality
      Tests  8 failed (8)
```

### All Checks
Command: `python scripts/devops.py check` (exit code 0), after the last change:

```text
All 13 markdown files passed linting.
Command: ...\.venv\Scripts\python.exe -m ruff check scripts
All checks passed!
Command: ...\.venv\Scripts\python.exe -m ruff format --check scripts
2 files already formatted
> quiz@2.0.0-pre lint
> eslint .
> quiz@2.0.0-pre test
> vitest run
 Test Files  9 passed (9)
      Tests  215 passed (215)
> quiz@2.0.0-pre test:slow
> vitest run --config vitest.slow.config.js
 Test Files  2 passed (2)
      Tests  26 passed (26)
No build step: the server runs from src/.
```

The slow suite round-trips all 353 traffic questions in nl, fr, de, en, and it.

### Devops Action
Command: `python scripts/devops.py generate belgian-traffic-rules --tags identify --length 3 --seed 7 --dry-run` (exit code 0):

```text
Dry run: would write quizzes/belgian-traffic-rules.md with 3 questions from bank "belgian-traffic-rules" (nl, tags identify, seed 7).
Questions: iden-f103, iden-e3, iden-e9a
Media: 12 files in quizzes/belgian-traffic-rules/
Nothing was written.
```

Command: `python scripts/devops.py generate no-such-bank` (exit code 2):

```text
Error: Bank "no-such-bank" not found. Available banks: belgian-traffic-rules.
**[ERROR]** Finished devops generate in 1.2s with status: failed
```

Command: `python scripts/devops.py generate belgian-traffic-rules --tags identify --length 20 --dry-run` (exit code 2):

```text
Error: The quiz needs 20 questions, but there are only 12 questions with any of the tags identify.
**[ERROR]** Finished devops generate in 0.7s with status: failed
```

Command: `python scripts/devops.py generate belgian-traffic-rules --quizzes {{temp}}/quizzes --name traffic --seed 10` (exit code 0):

```text
Generated C:/Users/giova/AppData/Local/Temp/quiz-t0010-MCki/quizzes/traffic.md with 20 questions from bank "belgian-traffic-rules" (nl, all tags, seed 10).
Questions: iden-c31, rec-f117, rec-a14, sit-28-parkeren-trottoir-verbod, iden-b19, sit-48-a45-overweg-enkel-spoor-zonder-slagbomen, rec-c11, rec-b1, rule-speed-pedelec-d9-2022, sit-45-c1-eenrichting-fietsers-bromfietsers, sit-31-rechtsaf-fietser-voorrang, rec-e9f, sit-02-b17-voorrang-rechts, rec-f111, rec-a21, rec-a15, rec-f71, rec-f89, sit-46-c3-verboden-toegang-beide-richtingen, sit-12-step-trottoir
Media: 26 files in C:/Users/giova/AppData/Local/Temp/quiz-t0010-MCki/quizzes/traffic/
```

The media folder held the image answers of question 1 as q01-a to q01-d, the sign of question 2 as q02, and so on, with no sign codes in the names.
The correct answers of that draw fell on A 6 times, B 7, C 6, and D once; seven questions have three answers.

### Visual Check and Play-Through
Command: `node visual/shots.mjs {{source-root}} {{playwright-core-dir}} {{temp}}/quizzes/traffic.md visual before|after` (exit code 0 for both runs).
- The script starts the real CLI, `node src/cli.js serve traffic.md`, on a free port other than 2512.
- It passes `--state-file` in a temporary folder and stops the CLI by typing `q`.
- Two players join; the moderator plays questions 1 to 4 to closed, with screenshots at 1, 2, and 4.
- Question 1 has image answers, question 2 a sign, and question 4 a photo with three answers.
- `before` ran on `git archive 0de62ec src package.json`, the server without this change.
- `after` ran on the task worktree; both runs served the same generated file.
- Apart from the PIDs and ports, the two logs are identical: the file needs no server change.
- The first `before` attempt hung and was stopped with `processes kill --force`.
  - **[Estimation]** The cause was likely the missing `package.json` in the extracted source; adding it fixed the run.

Output of the `after` run, `visual/after.txt`:

```text
GET /presenter -> 200
GET /moderator -> 200
GET / -> 200
GET /media/q01-a.svg -> 200
GET /media/q02.svg -> 200
GET /media/q04.jpg -> 200
start -> 200
info-presenter: {"title":"Belgische verkeersregels","boxes":0,"images":[],"correct":0}
Vraag 1: Anna A -> 200, Bram B -> 200
image-answers-open-presenter: {"title":"Stand","boxes":4,"images":["q01-a.svg:loaded","q01-b.svg:loaded","q01-c.svg:loaded","q01-d.svg:loaded"],"correct":0}
image-answers-open-player: {"title":null,"boxes":4,"images":["q01-a.svg:loaded","q01-b.svg:loaded","q01-c.svg:loaded","q01-d.svg:loaded"],"correct":0}
image-answers-closed-presenter: {"title":"Stand","boxes":4,"images":["q01-a.svg:loaded","q01-b.svg:loaded","q01-c.svg:loaded","q01-d.svg:loaded"],"correct":1}
image-answers-closed-player: {"title":null,"boxes":4,"images":["q01-a.svg:loaded","q01-b.svg:loaded","q01-c.svg:loaded","q01-d.svg:loaded"],"correct":1}
Vraag 2: Anna A -> 200, Bram B -> 200
sign-open-presenter: {"title":"Stand","boxes":4,"images":["q02.svg:loaded"],"correct":0}
sign-open-player: {"title":null,"boxes":4,"images":["q02.svg:loaded"],"correct":0}
sign-closed-presenter: {"title":"Stand","boxes":4,"images":["q02.svg:loaded"],"correct":1}
sign-closed-player: {"title":null,"boxes":4,"images":["q02.svg:loaded"],"correct":1}
Vraag 3: Anna A -> 200, Bram B -> 200
Vraag 4: Anna A -> 200, Bram B -> 200
photo-open-presenter: {"title":"Stand","boxes":3,"images":["q04.jpg:loaded"],"correct":0}
photo-open-player: {"title":null,"boxes":3,"images":["q04.jpg:loaded"],"correct":0}
photo-closed-presenter: {"title":"Stand","boxes":3,"images":["q04.jpg:loaded"],"correct":1}
photo-closed-player: {"title":null,"boxes":3,"images":["q04.jpg:loaded"],"correct":1}
Browser problems: none
CLI exit code: 0
[... 8 lines omitted: the command line, the CLI PID, and six moderator lines with 0 boxes ...]
```

No correct answer was marked on any screen while a question was open (`"correct":0`).

### Screenshots
- Presenter, info slide: [before](visual/before-info-presenter.png), [after](visual/after-info-presenter.png).
- Image answers, open: [presenter](visual/after-image-answers-open-presenter.png), [player](visual/after-image-answers-open-player.png), [moderator](visual/after-image-answers-open-moderator.png).
- Image answers, closed: [presenter](visual/after-image-answers-closed-presenter.png), [player](visual/after-image-answers-closed-player.png), [moderator](visual/after-image-answers-closed-moderator.png).
- Sign, open: [presenter](visual/after-sign-open-presenter.png), [player](visual/after-sign-open-player.png), [moderator](visual/after-sign-open-moderator.png).
- Sign, closed: [presenter](visual/after-sign-closed-presenter.png), [player](visual/after-sign-closed-player.png), [moderator](visual/after-sign-closed-moderator.png).
- Photo, open: [presenter](visual/after-photo-open-presenter.png), [player](visual/after-photo-open-player.png), [moderator](visual/after-photo-open-moderator.png).
- Photo, closed: [presenter](visual/after-photo-closed-presenter.png), [player](visual/after-photo-closed-player.png), [moderator](visual/after-photo-closed-moderator.png).
- Each `after-*` screenshot has a `before-*` counterpart with the same name in `visual/`.
