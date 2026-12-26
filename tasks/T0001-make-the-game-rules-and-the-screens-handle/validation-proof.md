## Walkthrough & Validation

### Red Phase
Command: `npx vitest run tests/game.test.js tests/server.test.js`, before the change to `src/game.js`.
Exit code: 1.

```text
[... 1 lines omitted ...]
 RUN  v5.1.2 C:/Dev-Projects/2026-kerstquiz/.plan/work/T0001-make-the-game-rules-and-the-screens-handle

 ❯ tests/game.test.js (24 tests | 2 failed) 80ms
   ❯ questions with two to six answers (3)
     × accepts letter F on a six-answer question and grades E as correct 22ms
     × rejects letter D on a three-answer question 9ms
 ❯ tests/server.test.js (19 tests | 1 failed) 808ms
   ❯ playing a question (3)
     × accepts letter F on a six-answer question and shows six answers to the player 31ms
[... 3 lines omitted ...]
 FAIL  tests/game.test.js > questions with two to six answers > accepts letter F on a six-answer question and grades E as correct
GameError: invalid-answer
 ❯ submitAnswer src/game.js:142:15
    140|     const letter = String(answer ?? '').trim().toUpperCase();
    141|     if (!ANSWER_LETTERS.includes(letter)) {
    142|         throw new GameError('invalid-answer');
       |               ^
    143|     }
    144|     game.answers[game.slideIndex] ??= {};
[... 8 lines omitted ...]
"invalid-answer"

+ Received:
null

 ❯ tests/game.test.js:204:77
    202|     it('rejects letter D on a three-answer question', () => {
    203|         openSlide(1);
    204|         expect(errorCode(() => submitAnswer(game, varied, ann.token, '…
       |                                                                             ^
[... 11 lines omitted ...]
  {
    "body": {
-     "ok": true,
+     "error": "invalid-answer",
    },
-   "status": 200,
+   "status": 400,
[... 13 lines omitted ...]
 Test Files  2 failed (2)
      Tests  3 failed | 40 passed (43)
[... 4 lines omitted ...]
```

### Green Phase
Command: `python scripts/devops.py check`, after the final code change.
Exit code: 0.

```text
Command: C:\Dev-Projects\2026-kerstquiz\.plan\work\T0001-make-the-game-rules-and-the-screens-handle\.venv\Scripts\lint-markdown.EXE check --offline
Process ID: 2012
All 11 markdown files passed linting.
[... 9 lines omitted ...]
> eslint .
Command: "C:\Program Files\nodejs\npm.CMD" test
Process ID: 24696
> quiz@2.0.0-pre test
> vitest run
 RUN  v5.1.2 C:/Dev-Projects/2026-kerstquiz/.plan/work/T0001-make-the-game-rules-and-the-screens-handle
 Test Files  6 passed (6)
      Tests  92 passed (92)
   Start at  15:24:22
   Duration  1.24s (tests 51%, transform 23%, import 21%, worker 5%)
Command: "C:\Program Files\nodejs\npm.CMD" run test:slow
Process ID: 11220
> quiz@2.0.0-pre test:slow
> vitest run --config vitest.slow.config.js
 RUN  v5.1.2 C:/Dev-Projects/2026-kerstquiz/.plan/work/T0001-make-the-game-rules-and-the-screens-handle
 Test Files  1 passed (1)
      Tests  8 passed (8)
   Start at  15:24:25
   Duration  3.52s (tests 98%, transform 1%, import 1%)
No build step: the server runs from src/.
```

### Visual Check
Command: `node visual/shots.mjs {{worktree}} {{playwright-core-dir}} visual after`.
Exit code: 0.
The script serves 15 question slides built in code, with the system Chrome through `playwright-core`.
The presenter runs at 1920 x 1080 and the player page at 360 x 800.
Each line measures overflow; `pageScrollsY` and `contentOffScreen` mean presenter content lost off the screen.
The `-long` slides have a 66-character answer; the longest answer in the current quizzes has 69.

```text
GET /presenter -> 200
presenter-2-long-open: {"boxes":2,"pageScrollsY":false,"pageScrollsX":false,"clippedBoxes":0,"gridBelowStage":false,"contentOffScreen":false,"colors":2}
presenter-2-long-closed: {"boxes":2,"pageScrollsY":false,"pageScrollsX":false,"clippedBoxes":0,"gridBelowStage":false,"contentOffScreen":false,"colors":2}
presenter-3-long-open: {"boxes":3,"pageScrollsY":false,"pageScrollsX":false,"clippedBoxes":0,"gridBelowStage":false,"contentOffScreen":false,"colors":3}
presenter-3-long-closed: {"boxes":3,"pageScrollsY":false,"pageScrollsX":false,"clippedBoxes":0,"gridBelowStage":false,"contentOffScreen":false,"colors":2}
presenter-4-long-open: {"boxes":4,"pageScrollsY":false,"pageScrollsX":false,"clippedBoxes":0,"gridBelowStage":false,"contentOffScreen":false,"colors":4}
presenter-4-long-closed: {"boxes":4,"pageScrollsY":false,"pageScrollsX":false,"clippedBoxes":0,"gridBelowStage":false,"contentOffScreen":false,"colors":2}
presenter-5-long-open: {"boxes":5,"pageScrollsY":false,"pageScrollsX":false,"clippedBoxes":0,"gridBelowStage":false,"contentOffScreen":false,"colors":5}
presenter-5-long-closed: {"boxes":5,"pageScrollsY":false,"pageScrollsX":false,"clippedBoxes":0,"gridBelowStage":false,"contentOffScreen":false,"colors":2}
presenter-6-long-open: {"boxes":6,"pageScrollsY":false,"pageScrollsX":false,"clippedBoxes":0,"gridBelowStage":false,"contentOffScreen":false,"colors":6}
presenter-6-long-closed: {"boxes":6,"pageScrollsY":false,"pageScrollsX":false,"clippedBoxes":0,"gridBelowStage":false,"contentOffScreen":false,"colors":2}
presenter-2-image-long-open: {"boxes":2,"pageScrollsY":false,"pageScrollsX":false,"clippedBoxes":0,"gridBelowStage":false,"contentOffScreen":false,"colors":2}
presenter-2-image-long-closed: {"boxes":2,"pageScrollsY":false,"pageScrollsX":false,"clippedBoxes":0,"gridBelowStage":false,"contentOffScreen":false,"colors":2}
presenter-3-image-long-open: {"boxes":3,"pageScrollsY":false,"pageScrollsX":false,"clippedBoxes":0,"gridBelowStage":false,"contentOffScreen":false,"colors":3}
presenter-3-image-long-closed: {"boxes":3,"pageScrollsY":false,"pageScrollsX":false,"clippedBoxes":0,"gridBelowStage":false,"contentOffScreen":false,"colors":2}
presenter-4-image-long-open: {"boxes":4,"pageScrollsY":false,"pageScrollsX":false,"clippedBoxes":0,"gridBelowStage":false,"contentOffScreen":false,"colors":4}
presenter-4-image-long-closed: {"boxes":4,"pageScrollsY":false,"pageScrollsX":false,"clippedBoxes":0,"gridBelowStage":false,"contentOffScreen":false,"colors":2}
presenter-5-image-long-open: {"boxes":5,"pageScrollsY":false,"pageScrollsX":false,"clippedBoxes":0,"gridBelowStage":false,"contentOffScreen":false,"colors":5}
presenter-5-image-long-closed: {"boxes":5,"pageScrollsY":false,"pageScrollsX":false,"clippedBoxes":0,"gridBelowStage":false,"contentOffScreen":false,"colors":2}
presenter-6-image-long-open: {"boxes":6,"pageScrollsY":false,"pageScrollsX":false,"clippedBoxes":0,"gridBelowStage":false,"contentOffScreen":false,"colors":6}
presenter-6-image-long-closed: {"boxes":6,"pageScrollsY":false,"pageScrollsX":false,"clippedBoxes":0,"gridBelowStage":false,"contentOffScreen":false,"colors":2}
presenter-2-image-open: {"boxes":2,"pageScrollsY":false,"pageScrollsX":false,"clippedBoxes":0,"gridBelowStage":false,"contentOffScreen":false,"colors":2}
presenter-2-image-closed: {"boxes":2,"pageScrollsY":false,"pageScrollsX":false,"clippedBoxes":0,"gridBelowStage":false,"contentOffScreen":false,"colors":2}
presenter-3-image-open: {"boxes":3,"pageScrollsY":false,"pageScrollsX":false,"clippedBoxes":0,"gridBelowStage":false,"contentOffScreen":false,"colors":3}
presenter-3-image-closed: {"boxes":3,"pageScrollsY":false,"pageScrollsX":false,"clippedBoxes":0,"gridBelowStage":false,"contentOffScreen":false,"colors":2}
presenter-4-image-open: {"boxes":4,"pageScrollsY":false,"pageScrollsX":false,"clippedBoxes":0,"gridBelowStage":false,"contentOffScreen":false,"colors":4}
presenter-4-image-closed: {"boxes":4,"pageScrollsY":false,"pageScrollsX":false,"clippedBoxes":0,"gridBelowStage":false,"contentOffScreen":false,"colors":2}
presenter-5-image-open: {"boxes":5,"pageScrollsY":false,"pageScrollsX":false,"clippedBoxes":0,"gridBelowStage":false,"contentOffScreen":false,"colors":5}
presenter-5-image-closed: {"boxes":5,"pageScrollsY":false,"pageScrollsX":false,"clippedBoxes":0,"gridBelowStage":false,"contentOffScreen":false,"colors":2}
presenter-6-image-open: {"boxes":6,"pageScrollsY":false,"pageScrollsX":false,"clippedBoxes":0,"gridBelowStage":false,"contentOffScreen":false,"colors":6}
presenter-6-image-closed: {"boxes":6,"pageScrollsY":false,"pageScrollsX":false,"clippedBoxes":0,"gridBelowStage":false,"contentOffScreen":false,"colors":2}
Browser problems: none
```

Player page, after: 30 of 30 captures have no horizontal scroll and no clipped box.

Before, run on a copy of `HEAD` in `work/before`, the five- and six-answer presenter lines:

```text
presenter-5-long-open: {"boxes":5,"pageScrollsY":true,"pageScrollsX":false,"clippedBoxes":0,"gridBelowStage":false,"contentOffScreen":false,"colors":5}
presenter-5-long-closed: {"boxes":5,"pageScrollsY":true,"pageScrollsX":false,"clippedBoxes":1,"gridBelowStage":false,"contentOffScreen":false,"colors":2}
presenter-6-long-open: {"boxes":6,"pageScrollsY":true,"pageScrollsX":false,"clippedBoxes":0,"gridBelowStage":false,"contentOffScreen":false,"colors":5}
presenter-6-long-closed: {"boxes":6,"pageScrollsY":true,"pageScrollsX":false,"clippedBoxes":0,"gridBelowStage":false,"contentOffScreen":false,"colors":2}
presenter-5-image-long-open: {"boxes":5,"pageScrollsY":true,"pageScrollsX":false,"clippedBoxes":2,"gridBelowStage":false,"contentOffScreen":false,"colors":5}
presenter-5-image-long-closed: {"boxes":5,"pageScrollsY":true,"pageScrollsX":false,"clippedBoxes":2,"gridBelowStage":false,"contentOffScreen":false,"colors":2}
presenter-6-image-long-open: {"boxes":6,"pageScrollsY":true,"pageScrollsX":false,"clippedBoxes":2,"gridBelowStage":false,"contentOffScreen":false,"colors":5}
presenter-6-image-long-closed: {"boxes":6,"pageScrollsY":true,"pageScrollsX":false,"clippedBoxes":2,"gridBelowStage":false,"contentOffScreen":false,"colors":2}
presenter-5-image-open: {"boxes":5,"pageScrollsY":true,"pageScrollsX":false,"clippedBoxes":2,"gridBelowStage":false,"contentOffScreen":false,"colors":5}
presenter-5-image-closed: {"boxes":5,"pageScrollsY":true,"pageScrollsX":false,"clippedBoxes":2,"gridBelowStage":false,"contentOffScreen":false,"colors":2}
presenter-6-image-open: {"boxes":6,"pageScrollsY":true,"pageScrollsX":false,"clippedBoxes":2,"gridBelowStage":false,"contentOffScreen":false,"colors":5}
presenter-6-image-closed: {"boxes":6,"pageScrollsY":true,"pageScrollsX":false,"clippedBoxes":2,"gridBelowStage":false,"contentOffScreen":false,"colors":2}
[... 59 lines omitted ...]
```

The before run also logged `400 invalid-answer` for every `E` and `F` pick.

Four-answer screenshots, compared by SHA-256:

```text
player-4-image-closed: before d66fee291990 after d66fee291990 same
player-4-image-long-closed: before 326591d4b532 after 326591d4b532 same
player-4-image-long-open: before 42ee698d95d1 after 42ee698d95d1 same
player-4-image-open: before 31e032a336ef after 31e032a336ef same
player-4-long-closed: before f184fc28f6ea after f184fc28f6ea same
player-4-long-open: before 6711276c0b71 after 6711276c0b71 same
presenter-4-image-closed: before f0557a5bb615 after 40663ca29d8d differs
presenter-4-image-long-closed: before 0677d355775c after ffb504b4ad02 differs
presenter-4-image-long-open: before 8df2ad97c7fa after 2c0da0a7ef66 differs
presenter-4-image-open: before 00d1d1303444 after a545d3da91b8 differs
presenter-4-long-closed: before 7d49e6f28bd7 after f2db25902db5 differs
presenter-4-long-open: before c1520aac2c5a after c1520aac2c5a same
```

Every screenshot that differs had clipped answer boxes before, per `before.txt`; its boxes now grow instead.
