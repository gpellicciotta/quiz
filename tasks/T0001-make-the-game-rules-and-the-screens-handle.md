---
id: T0001
owner: "@claude"
session: claude-20261226-49d700
needs: []
branch: task/T0001-make-the-game-rules-and-the-screens-handle
worktree: .plan/work/T0001-make-the-game-rules-and-the-screens-handle
status: active
started_at: "2026-12-26T14:13:34Z"
ended_at: —
review: agent
preview: none
protocol: standard
---
# T0001: Make the game rules and the screens handle two to six answers per question

## Goals
Make the game rules and the three screens handle questions with two to six answers.
The quiz format still yields four answers until T0002, so no quiz changes in this task.
The rules accept an answer letter only when the current question has an answer with that letter.
The screens lay out two to six answer boxes without overflow, on a phone and on the presenter screen.

## Task Execution Steps
- [x] **[Read]**      Read the technical specification and the code it names.
- [x] **[Implement]** Author the failing tests that the technical specification names.
- [x] **[Verify]**    Run the new tests and record their failure output.
- [x] **[Implement]** Implement the change until the new tests pass.
- [x] **[Verify]**    Run `python scripts/devops.py check` and record its output.
- [ ] **[Visual]**    Capture before and after screenshots of the screens and check the browser console.
- [ ] **[Doc]**       Update the specifications, the other documentation, and CHANGELOG.md.
- [ ] **[Review]**    Obtain review approval of the finished work before completion.

## Execution Log
- [2026-12-26] **[Doc]**
  Companion task file scaffolded at task creation.

- [2026-12-26] **[Implement]**
  Read the specification; the moderator page shows no answers, so only the player page and presenter needed layout work.

- [2026-12-26] **[Verify]**
  Recorded the red phase: three new tests failed with invalid-answer and a missing rejection; see validation-proof.md.

- [2026-12-26] **[Decided]**
  Presenter rows grow for long answers, and a fit step zooms the question out to 60% when it would overflow.

- [2026-12-26] **[Implement]**
  Touched undeclared presenter.js for the fit step and common.js for a stale comment.
  - Size note: 10 counted files exceed the typical line; the two extra files are small.

- [2026-12-26] **[Verify]**
  Ran python scripts/devops.py check with exit code 0: 92 fast and 8 slow tests passed, lint clean.

- [2026-12-26] **[Visual]**
  Captured 60 before and 60 after screenshots of 15 slides; no console errors, no failed requests.
  - Before and after: [6 answers](T0001-make-the-game-rules-and-the-screens-handle/visual/before-presenter-6-long-closed.png), [after](T0001-make-the-game-rules-and-the-screens-handle/visual/after-presenter-6-long-closed.png).

