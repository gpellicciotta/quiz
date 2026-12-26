## Walkthrough & Validation

### Key Changes
- `openQuestion` in `src/game.js` passes an answer `image` on; text-only answers get no `image` key.
- `answerGrid` in `common.js` renders the image in the answer box, above the optional text.
- `theme.css` stacks image answers and fades incorrect images; `app.css` sizes the images per screen.
- `presenter.js` passes `fitQuestion` as `onImageLoad`, so the zoom-to-fit reruns after an answer image loads.
- **[Decided]** An empty alt text renders `alt=""`, so the letter badge alone names the answer.
  An alt equal to the letter would read the letter twice, as "A A".

### Failing Tests Before the Implementation
Command: `npx vitest run tests/game.test.js`.
Exit code: 1.
The text-only test already passed before the change, as a regression guard; the full log is in `red.txt`.

```text
 ❯ tests/game.test.js (27 tests | 1 failed) 37ms
   ❯ views (9)
     ❯ with image answers (3)
       × pass each answer image on to the presenter and the player in every phase 14ms

 FAIL  tests/game.test.js > views > with image answers > pass each answer image on to the presenter and the player in every phase
AssertionError: show: expected [ undefined, undefined, …(2) ] to deeply equal [ …(4) ]
[... 23 lines omitted ...]
 ❯ tests/game.test.js:336:76

 Test Files  1 failed (1)
      Tests  1 failed | 26 passed (27)
```

### All Checks After the Implementation and the Documentation
Command: `python scripts/devops.py check`, after `python scripts/bootstrap-dev-environment.py` created the worktree `.venv`.
Exit code: 0. The full log is in `check.txt`.

```text
All 11 markdown files passed linting.
Command: {{worktree}}\.venv\Scripts\python.exe -m ruff check scripts
All checks passed!
Command: {{worktree}}\.venv\Scripts\python.exe -m ruff format --check scripts
2 files already formatted
> quiz@2.0.0-pre lint
> eslint .
> quiz@2.0.0-pre test
> vitest run
 Test Files  6 passed (6)
      Tests  110 passed (110)
> quiz@2.0.0-pre test:slow
> vitest run --config vitest.slow.config.js
 Test Files  1 passed (1)
      Tests  12 passed (12)
No build step: the server runs from src/.
```

### Visual Check
Command: `node visual/shots.mjs {{worktree}} {{playwright-core-dir}} visual before|after`.
Exit code: 0 for both runs; `before` ran on the unchanged source, before the implementation.
The script serves 12 question slides built in code, in-process on a free port, with the system Chrome.
The presenter runs at 1920 x 1080 and the player page at 360 x 800.
Image slides use 3:2 flags, round, triangular, and tall signs; odd answers also carry a text.
`minImagePx` is the smallest side of any answer image; 54 and 60 are the tall sign's width.
Full logs: `visual/before.txt` and `visual/after.txt`; all 48 after-shots report `clippedBoxes` 0.

```text
presenter-4-image-open: {"images":4,"minImagePx":120,"zoom":1,"pageScrollsY":false,"clippedBoxes":0,"contentOffScreen":false}
player-4-image-open: {"images":4,"minImagePx":108,"zoom":1,"pageScrollsY":true,"clippedBoxes":0,"contentOffScreen":false}
presenter-4-image-closed: {"images":4,"minImagePx":120,"zoom":1,"pageScrollsY":false,"clippedBoxes":0,"contentOffScreen":false}
presenter-6-image-open: {"images":6,"minImagePx":84,"zoom":1,"pageScrollsY":false,"clippedBoxes":0,"contentOffScreen":false}
presenter-6-image-closed: {"images":6,"minImagePx":84,"zoom":1,"pageScrollsY":false,"clippedBoxes":0,"contentOffScreen":false}
player-6-image-closed: {"images":6,"minImagePx":54,"zoom":1,"pageScrollsY":true,"clippedBoxes":0,"contentOffScreen":false}
presenter-4-image-photo-closed: {"images":4,"minImagePx":120,"zoom":1,"pageScrollsY":false,"clippedBoxes":0,"contentOffScreen":false}
presenter-6-image-photo-open: {"images":6,"minImagePx":60,"zoom":1,"pageScrollsY":false,"clippedBoxes":0,"contentOffScreen":false}
presenter-6-image-photo-closed: {"images":6,"minImagePx":54,"zoom":0.9,"pageScrollsY":false,"clippedBoxes":0,"contentOffScreen":false}
Browser problems: none
```

The before run reports `"images":0` on every slide: the screens dropped answer images.
The first after run put the image beside the text; 11 presenter shots had clipped boxes, so the layout became stacked; that log was overwritten.
Two closed presenter shots with a photo, five and six answers, zoom to 0.95 and 0.9, above the 60% floor.

Accessible names of the player buttons, from Playwright's `ariaSnapshot`:

```text
- button "A Vlag van België":
- button "B Vlag van Nederland Sneeuwpop":
- button "C"
- button "D Gevaarsbord Elfen":
- button "E Parkeren":
- button "F Vlag van Japan Arreslee" [pressed]:
```

Text-only screenshots, compared by SHA-256:

```text
player-4-text-closed: before 0f6f7deb05ca after 0f6f7deb05ca same
player-4-text-open: before 8f38282e0a47 after 8f38282e0a47 same
player-4-text-photo-closed: before e54ae43cc427 after e54ae43cc427 same
player-4-text-photo-open: before 0a3b86da3f3d after 0a3b86da3f3d same
presenter-4-text-closed: before e66621521f93 after e66621521f93 same
presenter-4-text-open: before 7bd72de57dc5 after 7bd72de57dc5 same
presenter-4-text-photo-closed: before ed3b0fb0c4a2 after ed3b0fb0c4a2 same
presenter-4-text-photo-open: before aa2f6e8f5134 after aa2f6e8f5134 same
```

### Screenshots
- Presenter, four image answers, open: [before](visual/before-presenter-4-image-open.png), [after](visual/after-presenter-4-image-open.png).
- Presenter, six image answers, closed: [before](visual/before-presenter-6-image-closed.png), [after](visual/after-presenter-6-image-closed.png).
- Presenter, six with a photo, closed: [before](visual/before-presenter-6-image-photo-closed.png), [after](visual/after-presenter-6-image-photo-closed.png).
- Player, four image answers, open: [before](visual/before-player-4-image-open.png), [after](visual/after-player-4-image-open.png).
- Player, six image answers, closed: [before](visual/before-player-6-image-closed.png), [after](visual/after-player-6-image-closed.png).
- Text-only presenter, unchanged: [before](visual/before-presenter-4-text-photo-closed.png), [after](visual/after-presenter-4-text-photo-closed.png).
