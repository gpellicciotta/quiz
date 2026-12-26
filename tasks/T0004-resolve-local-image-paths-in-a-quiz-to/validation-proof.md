## Walkthrough & Validation

### Failing tests before the implementation
Command: `npx vitest run tests/questions.test.js tests/quizzes.test.js tests/server.test.js 2>&1 | grep -E "FAIL|Error|Tests |Test Files"`
Exit code: 1 (vitest).
The temporary folder path is redacted as `{{temp}}`.

```text
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 6 ⎯⎯⎯⎯⎯⎯⎯
 FAIL  tests/questions.test.js > image references > turns a file name into the address of that file in the media folder
AssertionError: expected { url: 'flag-be.svg', alt: 'A flag' } to deeply equal { url: '/media/flag-be.svg', …(1) }
 FAIL  tests/questions.test.js > image references > rejects a folder, another scheme, or a name outside the file name rule, naming the question
AssertionError: img/flag.png
 FAIL  tests/quizzes.test.js > local images > fail to load while the media folder lacks the file, naming the question and the file
AssertionError: expected function to throw an error, but it didn't
 FAIL  tests/quizzes.test.js > local images > load once the file exists in the media folder
AssertionError: expected undefined to be '{{temp}}…' // Object.is equality
 FAIL  tests/quizzes.test.js > local images > make the quiz list show the same error
AssertionError: expected { name: 'flags', title: 'Flags', …(4) } to deeply equal { name: 'flags', title: null, …(4) }
 FAIL  tests/server.test.js > a quiz with a local image > sends the media address of the image in the views and serves the file there
AssertionError: expected { kind: 'question', …(6) } to match object { kind: 'question', image: { …(2) } }
 Test Files  3 failed (3)
      Tests  6 failed | 58 passed (64)
```

### Failing CLI test before the implementation
The source changes were set aside, then the new slow test ran.
Command: `npx vitest run --config vitest.slow.config.js tests/cli.slow.test.js -t "lacks an image"`
Exit code: 1 (vitest). Without the check, `quiz serve` started and waited for `q`, so the test timed out.

```text
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
 FAIL  tests/cli.slow.test.js > quiz CLI > refuses a quiz whose media folder lacks an image and names the question and the file
TestTimeoutError: Test timed out in 120000ms.
 FAIL  tests/cli.slow.test.js > quiz CLI > refuses a quiz whose media folder lacks an image and names the question and the file
HookTimeoutError: Hook timed out in 10000ms.
 Test Files  1 failed (1)
      Tests  1 failed | 11 skipped (12)
```

### All checks after the implementation and the documentation
Command: `python scripts/devops.py check`
Exit code: 0. The worktree path is redacted as `{{worktree}}`.

```text
Command: {{worktree}}\.venv\Scripts\lint-markdown.EXE check --offline
Process ID: 27700
All 11 markdown files passed linting.
Command: {{worktree}}\.venv\Scripts\python.exe -m ruff check scripts
Process ID: 18208
All checks passed!
Command: {{worktree}}\.venv\Scripts\python.exe -m ruff format --check scripts
Process ID: 24592
2 files already formatted
Command: "C:\Program Files\nodejs\npm.CMD" run lint
Process ID: 29372
> quiz@2.0.0-pre lint
> eslint .
Command: "C:\Program Files\nodejs\npm.CMD" test
Process ID: 12320
> quiz@2.0.0-pre test
> vitest run
 RUN  v5.1.2 {{worktree}}
 Test Files  6 passed (6)
      Tests  107 passed (107)
   Start at  15:56:51
   Duration  1.56s (tests 56%, transform 21%, import 18%, worker 5%)
Command: "C:\Program Files\nodejs\npm.CMD" run test:slow
Process ID: 9812
> quiz@2.0.0-pre test:slow
> vitest run --config vitest.slow.config.js
 RUN  v5.1.2 {{worktree}}
 Test Files  1 passed (1)
      Tests  12 passed (12)
   Start at  15:56:54
   Duration  4.16s (tests 99%, import 1%)
No build step: the server runs from src/.
```

### Visual verification
Script: a temporary Playwright script with the installed Chrome, kept outside the repository.
It plays a temporary quiz with one local SVG flag and one local JPEG photo, captures both screens, and stops the server with `q`.
Command: `node visual.mjs {{repo}} before|after {{companion-dir}}`; `before` runs the unchanged main checkout.
Exit code: 0 for both runs.

```text
== before
Server PID: 28636
presenter page: HTTP 200
player page: HTTP 200
before svg presenter images: flag-be.svg 0x0
before svg player images: flag-be.svg 0x0
before jpeg presenter images: photo.jpg 0x0
before jpeg player images: photo.jpg 0x0
Server exit code: 0
Problems:
presenter HTTP 404: http://127.0.0.1:53771/flag-be.svg
presenter console: Failed to load resource: the server responded with a status of 404 (Not Found)
player HTTP 404: http://127.0.0.1:53771/flag-be.svg
player console: Failed to load resource: the server responded with a status of 404 (Not Found)
[... 12 lines omitted ...]
presenter HTTP 404: http://127.0.0.1:53771/photo.jpg
presenter console: Failed to load resource: the server responded with a status of 404 (Not Found)
== after
Server PID: 31592
presenter page: HTTP 200
player page: HTTP 200
after svg presenter images: /media/flag-be.svg 225x150
after svg player images: /media/flag-be.svg 225x150
after jpeg presenter images: /media/photo.jpg 1512x811
after jpeg player images: /media/photo.jpg 1512x811
Server exit code: 0
Problems: none
```

- The `before` 404 errors are the defect this task fixes: the old code sent the bare file name.
- The `after` run has no console errors, exceptions, failed requests, or HTTP errors.

| Screen          | Before                                                 | After                                                |
| :-------------- | :----------------------------------------------------- | :--------------------------------------------------- |
| Presenter, SVG  | ![before](before-svg-presenter.png)                    | ![after](after-svg-presenter.png)                    |
| Player, SVG     | ![before](before-svg-player.png)                       | ![after](after-svg-player.png)                       |
| Presenter, JPEG | ![before](before-jpeg-presenter.png)                   | ![after](after-jpeg-presenter.png)                   |
| Player, JPEG    | ![before](before-jpeg-player.png)                      | ![after](after-jpeg-player.png)                      |
