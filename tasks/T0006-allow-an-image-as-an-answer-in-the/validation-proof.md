## Walkthrough & Validation

### Red Phase
The empty-answer test passes before the change, as intended: it guards existing behavior.

Command: `npx vitest run tests/questions.test.js tests/quizzes.test.js` (exit code 1)

```text

 RUN  v5.1.2 C:/Dev-Projects/2026-kerstquiz/.plan/work/T0006-allow-an-image-as-an-answer-in-the

 ❯ tests/questions.test.js (38 tests | 5 failed) 87ms
   ❯ image answers (6)
     × parse an answer that is one image into an empty text and the image 27ms
     × keep the correct marker, its source, and the extra text after an image 3ms
     × keep text next to the image as the answer text 2ms
     × mix text answers and image answers, with no image key on a text answer 1ms
     × reject an invalid image reference or two images, naming the question and the letter 1ms
 ❯ tests/quizzes.test.js (11 tests | 2 failed) 165ms
   ❯ local answer images (2)
     × fail to load while the media folder lacks one, naming the question, the letter, and the file 21ms
     × load once every answer image exists 11ms
[... 3 lines omitted ...]

 FAIL  tests/questions.test.js > image answers > parse an answer that is one image into an empty text and the image
AssertionError: expected [ { letter: 'A', …(2) }, …(1) ] to deeply equal [ …(2) ]
[... 126 lines omitted ...]
AssertionError: expected function to throw an error, but it didn't
 ❯ tests/quizzes.test.js:115:52
[... 17 lines omitted ...]
    125| });
 ❯ tests/quizzes.test.js:123:24
[... 4 lines omitted ...]
 Test Files  2 failed (2)
      Tests  7 failed | 42 passed (49)
```

Command: `npx vitest run --config vitest.slow.config.js tests/cli.slow.test.js -t "four image answers"` (exit code 1)

```text
 FAIL  tests/cli.slow.test.js > quiz CLI > serves a quiz with four image answers and their files
AssertionError: expected [ …(4) ] to deeply equal [ …(4) ]

- Expected
+ Received

  [
    {
-     "image": {
-       "alt": "Flag A",
-       "url": "/media/flag-a.svg",
-     },
      "letter": "A",
-     "text": "",
+     "text": "!Flag A",
    },
    {
-     "image": {
-       "alt": "Flag B",
-       "url": "/media/flag-b.svg",
[... 36 lines omitted ...]
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
 Test Files  1 failed (1)
      Tests  1 failed | 12 skipped (13)
```

### Green Phase
Command: `python scripts/devops.py check` (exit code 0); it runs the markdown, script, and JavaScript lints and both suites.
It ran after the last change, the documentation update.

```text
Command: C:\Dev-Projects\2026-kerstquiz\.plan\work\T0006-allow-an-image-as-an-answer-in-the\.venv\Scripts\lint-markdown.EXE check --offline
Process ID: 27716
All 11 markdown files passed linting.
Command: C:\Dev-Projects\2026-kerstquiz\.plan\work\T0006-allow-an-image-as-an-answer-in-the\.venv\Scripts\python.exe -m ruff check scripts
Process ID: 11100
All checks passed!
Command: C:\Dev-Projects\2026-kerstquiz\.plan\work\T0006-allow-an-image-as-an-answer-in-the\.venv\Scripts\python.exe -m ruff format --check scripts
Process ID: 15048
2 files already formatted
Command: "C:\Program Files\nodejs\npm.CMD" run lint
Process ID: 22980
> quiz@2.0.0-pre lint
> eslint .
Command: "C:\Program Files\nodejs\npm.CMD" test
Process ID: 29344
> quiz@2.0.0-pre test
> vitest run
 RUN  v5.1.2 C:/Dev-Projects/2026-kerstquiz/.plan/work/T0006-allow-an-image-as-an-answer-in-the
 Test Files  6 passed (6)
      Tests  118 passed (118)
   Start at  16:18:08
   Duration  1.54s (tests 58%, transform 22%, import 17%, worker 3%)
Command: "C:\Program Files\nodejs\npm.CMD" run test:slow
Process ID: 22320
> quiz@2.0.0-pre test:slow
> vitest run --config vitest.slow.config.js
 RUN  v5.1.2 C:/Dev-Projects/2026-kerstquiz/.plan/work/T0006-allow-an-image-as-an-answer-in-the
 Test Files  1 passed (1)
      Tests  13 passed (13)
   Start at  16:18:11
   Duration  4.78s (tests 99%, import 1%)
No build step: the server runs from src/.
```

### Visual Check
Command: `node visual/shots.mjs {{source-root}} {{playwright-core-dir}} visual before|after` (exit code 0 for both runs).
- `before` ran on `git archive 63241f4 src`, the source without this change.
- `after` ran on the task worktree.
- The script writes a temporary `flags.md` with four image answers and its `flags/` media folder.
- It loads the quiz with `loadQuiz`, serves it in-process with the system Chrome, and plays one question to closed.
- Presenter at 1920 x 1080, moderator at 390 x 844, player at 360 x 800.
- The moderator page shows no answer boxes by design, before and after.

Output of the `after` run, `visual/after.txt`:

```text
Parsed answers: [{"letter":"A","text":"","extra":null,"image":{"url":"/media/flag-a.svg","alt":"Vlag A"}},{"letter":"B","text":"","extra":"sinds 1937 officieel","image":{"url":"/media/flag-b.svg","alt":"Vlag B"}},{"letter":"C","text":"","extra":null,"image":{"url":"/media/flag-c.svg","alt":"Vlag C"}},{"letter":"D","text":"","extra":null,"image":{"url":"/media/flag-d.svg","alt":"Vlag D"}}]
GET /presenter -> 200
GET /moderator -> 200
GET / -> 200
GET /media/flag-a.svg -> 200
Anna answers D -> 200
Bram answers B -> 200
presenter-open: {"boxes":4,"images":["Vlag A:loaded","Vlag B:loaded","Vlag C:loaded","Vlag D:loaded"],"texts":[]}
moderator-open: {"boxes":0,"images":[],"texts":[]}
player-open: {"boxes":4,"images":["Vlag A:loaded","Vlag B:loaded","Vlag C:loaded","Vlag D:loaded"],"texts":[]}
presenter-closed: {"boxes":4,"images":["Vlag A:loaded","Vlag B:loaded","Vlag C:loaded","Vlag D:loaded"],"texts":[]}
moderator-closed: {"boxes":0,"images":[],"texts":[]}
player-closed: {"boxes":4,"images":["Vlag A:loaded","Vlag B:loaded","Vlag C:loaded","Vlag D:loaded"],"texts":[]}
Browser problems: none
```

The `before` run, `visual/before.txt`, parsed each answer to the text `!Vlag A` to `!Vlag D` without images.
It also reported `Browser problems: none`.

### Screenshots
- Presenter, open: [before](visual/before-presenter-open.png), [after](visual/after-presenter-open.png).
- Presenter, closed: [before](visual/before-presenter-closed.png), [after](visual/after-presenter-closed.png).
- Player, open: [before](visual/before-player-open.png), [after](visual/after-player-open.png).
- Player, closed: [before](visual/before-player-closed.png), [after](visual/after-player-closed.png).
- Moderator, closed: [before](visual/before-moderator-closed.png), [after](visual/after-moderator-closed.png).
