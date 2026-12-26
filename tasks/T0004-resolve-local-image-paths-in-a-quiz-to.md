---
id: T0004
owner: "@claude"
session: claude-20261226-06005b
needs: []
branch: task/T0004-resolve-local-image-paths-in-a-quiz-to
worktree: .plan/work/T0004-resolve-local-image-paths-in-a-quiz-to
status: completed
started_at: "2026-12-26T14:48:50Z"
ended_at: "2026-12-26T15:00:08Z"
review: agent
preview: none
protocol: standard
usage:
  worker: {turns: 2, duration_s: 585.0, input: 138, output: 32071, cache_read: 6405576, cache_write: 121562}
  review: {turns: 1, duration_s: 55.6, input: 16, output: 3437, cache_read: 355161, cache_write: 39143}
work_duration: 594.0
review_status: approved
review_round: 1
review_requested_at: "2026-12-26T14:59:06Z"
reviewed_by: "@claude"
review_session: claude-20261226-d32ea0
completion-commit: f802700b06208f53b2b76b24e5dd8a27056f85c4
---
# T0004: Resolve local image paths in a quiz to its media folder and check them at startup

## Goals
Let a quiz refer to an image in its media folder by file name.
An image reference without a scheme names a file in the media folder; `http` and `https` references stay as they are.
The server refuses to start a quiz that names a missing file and names the question at fault.
`quiz list` reports the same problem for that quiz.

## Task Execution Steps
- [x] **[Read]**      Read the technical specification and the code it names.
- [x] **[Implement]** Author the failing tests that the technical specification names.
- [x] **[Verify]**    Run the new tests and record their failure output.
- [x] **[Implement]** Implement the change until the new tests pass.
- [x] **[Verify]**    Run `python scripts/devops.py check` and record its output.
- [x] **[Visual]**    Capture before and after screenshots of the screens and check the browser console.
- [x] **[Doc]**       Update the specifications, the other documentation, and CHANGELOG.md.
- [x] **[Review]**    Obtain review approval of the finished work before completion.

## Execution Log
- [2026-12-26] **[Doc]**
  Companion task file scaffolded at task creation.

- [2026-12-26] **[Implement]**
  Resolved local image references to /media/{{file}} in the parser and checked their files in loadQuiz and listQuizzes.
  - Shared the media name rule from questions.js with server.js.
  - Moved the media folder helper from cli.js to quizzes.js.

- [2026-12-26] **[Verify]**
  Ran the failing tests, then the full check; all 119 tests passed and lint is clean.
  - Evidence in validation-proof.md.

- [2026-12-26] **[Visual]**
  Captured before and after screens for a local SVG and JPEG; after shows no console or network errors.
  - Before: [presenter](T0004-resolve-local-image-paths-in-a-quiz-to/before-svg-presenter.png), [player](T0004-resolve-local-image-paths-in-a-quiz-to/before-svg-player.png).
  - After: [presenter](T0004-resolve-local-image-paths-in-a-quiz-to/after-svg-presenter.png), [player](T0004-resolve-local-image-paths-in-a-quiz-to/after-jpeg-player.png).

- [2026-12-26] **[Doc]**
  Size note: the task crossed the typical line with 12 counted files and 219 lines; the reason is in technical-spec.md.

- [2026-12-26] **[Doc]**
  Updated the quiz format, REST API, architecture, requirements TEC-1, and CHANGELOG.md.

- [2026-12-26] **[Verify]**
  Completion validation found 2 errors; pending fix turn 1 of 2.
  - TF017.
  - TF020.

- [2026-12-26] **[Read]**
  Read the technical specification, the parser, the catalog, the media serving, and the existing tests.

- [2026-12-26] **[Implement]**
  Authored failing unit, server, and CLI tests; they failed as expected before the implementation.
  - Failure output in validation-proof.md.

- [2026-12-26] **[Review]**
  Round 1 requested (mode: agent).

- [2026-12-26] **[Review]**
  Round 1 approved by @claude: The work meets all goals and technical requirements.
  - Findings: [review-findings-1.md](T0004-resolve-local-image-paths-in-a-quiz-to/review-findings-1.md).

- [2026-12-26] **[Complete]**
  Task completed successfully.

