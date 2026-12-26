## Walkthrough & Validation

### Key Changes
- `src/questions.js` accepts two to six answers, `A.` to `F.`, in order from `A` without gaps.
- After the first answer, any `{{letter}}.` line counts as an answer, so `G.` fails instead of vanishing.
- The old parser silently dropped `E.`, `F.`, and `G.` lines after `D.`; that defect is gone.
- `src/quizzes.js` and `src/cli.js`: a format error used to crash `quiz serve` with a `TypeError`.
  `loadQuiz` now attaches the file path, and the CLI logs it with the message.

### Red Phase: Parser Unit Tests
Command: `npx vitest run tests/questions.test.js`, before the change. Exit code: 1.

```text
 FAIL  tests/questions.test.js > the number of answers > accepts two answers
QuizFormatError: Question "Vraag 1 - Count" needs exactly four answers, A to D, in order.
 FAIL  tests/questions.test.js > the number of answers > accepts three answers
QuizFormatError: Question "Vraag 1 - Count" needs exactly four answers, A to D, in order.
 FAIL  tests/questions.test.js > the number of answers > accepts six answers, with the correct marker on F
QuizFormatError: Question "Vraag 1 - Count" needs exactly one answer marked (Correct), found 0.
 FAIL  tests/questions.test.js > the number of answers > rejects one answer, seven answers, a gap and a wrong order, naming the question and the rule
AssertionError: one answer: expected [Function] to throw error matching /"Vraag 1 - Count" needs two to six an…/ but got 'Question "Vraag 1 - Count" needs exac…'
- Expected:
/"Vraag 1 - Count" needs two to six answers, A to F in order/
+ Received:
"Question \"Vraag 1 - Count\" needs exactly four answers, A to D, in order."
 FAIL  tests/questions.test.js > the number of answers > keeps a line that starts with "E." or "F." on an info slide as ordinary text
QuizFormatError: Question "Vraag 1" needs exactly four answers, A to D, in order.
      Tests  5 failed | 24 passed (29)
```

The info slide test failed only on its two-answer question; the info slide part guards against regressions.

### Red Phase: CLI Slow Tests
Command: `npx vitest run --config vitest.slow.config.js tests/cli.slow.test.js`, before the change. Exit code: 1.
The seven-answer quiz started a server, because the old parser dropped `E.` to `G.`; the test then timed out.

```text
     × serves a quiz that mixes two, four and six answers per question 229ms
     × refuses a quiz with seven answers and names the question 130006ms
 FAIL  tests/cli.slow.test.js > quiz CLI > serves a quiz that mixes two, four and six answers per question
Error: CLI exited before printing /Presenter screen:\s+(http:\/\/localhost:\d+\/presenter)/:
TypeError [ERR_INVALID_ARG_TYPE]: The "to" argument must be of type string. Received undefined
    at Object.relative (node:path:529:5)
    at relativeToCwd (file:///{{worktree}}/src/cli.js:177:17)
 FAIL  tests/cli.slow.test.js > quiz CLI > refuses a quiz with seven answers and names the question
TestTimeoutError: Test timed out in 120000ms.
 FAIL  tests/cli.slow.test.js > quiz CLI > refuses a quiz with seven answers and names the question
HookTimeoutError: Hook timed out in 10000ms.
      Tests  2 failed | 8 passed (10)
```

### Existing Quizzes Parse to the Same Slides
Command: a `node -e` one-liner that prints the SHA-256 of `JSON.stringify(parseQuiz(...))` per quiz.
Exit code: 0, before and after the change; the hashes match.

```text
before:
kerstquiz-2026 31 slides 4e430d83febbe7c486fbece34bc0ba618dcbb027ce4d5a09d1cfbe24fd089e06
sport-2026 31 slides ffd1ee182dffed0ac5aa8e5edd7bbe805867bcd8929a5face6ccea0a010979b1
after:
kerstquiz-2026 31 slides 4e430d83febbe7c486fbece34bc0ba618dcbb027ce4d5a09d1cfbe24fd089e06
sport-2026 31 slides ffd1ee182dffed0ac5aa8e5edd7bbe805867bcd8929a5face6ccea0a010979b1
```

### Completion Check
Command: `python scripts/devops.py check`. Exit code: 0.

```text
All 11 markdown files passed linting.
All checks passed!
2 files already formatted
> quiz@2.0.0-pre lint
> eslint .
> quiz@2.0.0-pre test
> vitest run
 Test Files  6 passed (6)
      Tests  97 passed (97)
> quiz@2.0.0-pre test:slow
> vitest run --config vitest.slow.config.js
 Test Files  1 passed (1)
      Tests  10 passed (10)
No build step: the server runs from src/.
```

### Visual Check
Script: [shots.mjs](visual/shots.mjs) serves [mixed-quiz.md](visual/mixed-quiz.md) through the real `quiz serve`.
It drives the presenter at 1920 x 1080 and the moderator and player pages at 360 x 800, with system Chrome.
Each question goes through open and closed with two players.

Before, on a copy of commit `60e2b77`: `node visual/shots.mjs {{before-copy}} {{playwright-core-dir}} visual before`. Exit code: 0.
No screen exists before: the old `quiz serve` crashes on the quiz, so the terminal output is the before evidence.
[render-before.mjs](visual/render-before.mjs) renders that verbatim output as [before-serve-mixed-quiz.png](visual/before-serve-mixed-quiz.png).

```text
$ node cli.js serve mixed-quiz.md --port 0 --state-file state.json --moderator-pin 4321 --address 127.0.0.1
quiz serve exited with code 1 before serving:
TypeError [ERR_INVALID_ARG_TYPE]: The "to" argument must be of type string. Received undefined
    at Object.relative (node:path:529:5)
    at relativeToCwd (file:///{{before-copy}}/src/cli.js:177:17)
```

After: `node visual/shots.mjs {{worktree}} {{playwright-core-dir}} visual after`. Exit code: 0.

```text
GET /presenter -> 200
GET /moderator -> 200
GET / -> 200
question 1: Anna B -> 200, Bram A -> 200
q1-open: answer boxes on presenter 2, player 2, moderator 0
q1-closed: answer boxes on presenter 2, player 2, moderator 0
question 2: Anna B -> 200, Bram C -> 200
q2-open: answer boxes on presenter 3, player 3, moderator 0
q2-closed: answer boxes on presenter 3, player 3, moderator 0
question 3: Anna F -> 200, Bram E -> 200
q3-open: answer boxes on presenter 6, player 6, moderator 0
q3-closed: answer boxes on presenter 6, player 6, moderator 0
Browser problems: none
quiz serve exited with code 0
```

The moderator page shows no answers by design (`FUN-8`), so its count is 0.
Final scores match the picks: Anna 2 (question 2 is worth 2 points), Bram 2.

- [Six answers, presenter, closed](visual/after-q3-closed-presenter.png)
- [Three answers, player, closed](visual/after-q2-closed-player.png)
- [Two answers, moderator, open](visual/after-q1-open-moderator.png)
