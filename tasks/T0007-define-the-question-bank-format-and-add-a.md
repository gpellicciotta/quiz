---
id: T0007
owner: "@claude"
session: claude-20261226-30110f
needs: []
branch: task/T0007-define-the-question-bank-format-and-add-a
worktree: .plan/work/T0007-define-the-question-bank-format-and-add-a
status: completed
started_at: "2026-12-26T15:21:08Z"
ended_at: "2026-12-26T15:29:54Z"
review: agent
preview: none
protocol: standard
usage:
  worker: {turns: 2, duration_s: 390.9, input: 78, output: 28037, cache_read: 3090073, cache_write: 90904}
  review: {turns: 1, duration_s: 87.6, input: 20, output: 5167, cache_read: 474511, cache_write: 46264}
work_duration: 524.4
review_status: approved
review_round: 1
review_requested_at: "2026-12-26T15:28:19Z"
reviewed_by: "@claude"
review_session: claude-20261226-85cf66
completion-commit: 19dac2b8738667bcbae6c1ecc37f9c9df90e4022
---
# T0007: Define the question bank format and add a loader that validates the banks in the data folder

## Goals
Define the question bank format and add a loader that validates banks.
A question bank is a pool of questions, larger than one game, from which the devops action `generate` later draws quizzes.
Each bank is a folder in the new `data/` folder with one JSON file, translations, media, and a sources file.
This task covers written questions only; T0011 adds items and templates.
It adds no bank data and no command.

## Task Execution Steps
- [x] **[Read]**      Read the technical specification and the code it names.
- [x] **[Implement]** Author the failing tests that the technical specification names.
- [x] **[Verify]**    Run the new tests and record their failure output.
- [x] **[Implement]** Implement the change until the new tests pass.
- [x] **[Verify]**    Run `python scripts/devops.py check` and record its output.
- [x] **[Doc]**       Update the specifications, the other documentation, and CHANGELOG.md.
- [x] **[Review]**    Obtain review approval of the finished work before completion.

## Execution Log
- [2026-12-26] **[Doc]**
  Companion task file scaffolded at task creation.

- [2026-12-26] **[Implement]**
  Added the bank loader in src/banks.js with 52 tests and a fixture bank; the new tests failed first on the missing module.

- [2026-12-26] **[Verify]**
  The check passed with the main checkout's venv, as the worktree has none; proof is in validation-proof.md.
  - Fast suite: 170 tests passed.
  - Slow suite: 13 tests passed.

- [2026-12-26] **[Doc]**
  Added the question bank format spec and linked it from the index, architecture spec, AGENTS.md, and CHANGELOG.md.

- [2026-12-26] **[Verify]**
  Recorded task outcomes.
  - Files touched: 3.
  - Lines touched: 10.
  - Reopenings: 0.

- [2026-12-26] **[Verify]**
  Completion validation found 1 errors; pending fix turn 1 of 2.
  - TF020.

- [2026-12-26] **[Read]**
  Read the technical spec, src/quizzes.js, its tests, and the architecture spec to match the catalog style.

- [2026-12-26] **[Review]**
  Round 1 requested (mode: agent).

- [2026-12-26] **[Review]**
  Round 1 approved by @claude: The work meets every goal and technical specification item.
  - Findings: [review-findings-1.md](T0007-define-the-question-bank-format-and-add-a/review-findings-1.md).

- [2026-12-26] **[Complete]**
  Task completed successfully.

