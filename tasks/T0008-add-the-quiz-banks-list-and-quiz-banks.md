---
id: T0008
owner: "@claude"
session: claude-20261226-2961d5
needs: []
branch: task/T0008-add-the-quiz-banks-list-and-quiz-banks
worktree: .plan/work/T0008-add-the-quiz-banks-list-and-quiz-banks
status: completed
started_at: "2026-12-26T15:30:13Z"
ended_at: "2026-12-26T15:37:24Z"
review: agent
preview: none
protocol: standard
usage:
  worker: {turns: 2, duration_s: 322.1, input: 54, output: 15007, cache_read: 2013403, cache_write: 84144}
  review: {turns: 1, duration_s: 67.1, input: 22, output: 3761, cache_read: 499348, cache_write: 38582}
work_duration: 430.3
review_status: approved
review_round: 1
review_requested_at: "2026-12-26T15:36:09Z"
reviewed_by: "@claude"
review_session: claude-20261226-160df8
completion-commit: 55c42834b7ae8c90415c62af36dc01cf28076883
---
# T0008: Add the quiz banks list and quiz banks check commands

## Goals
Add the `quiz banks list` and `quiz banks check` commands.
`list` shows every bank in `data/` with its question count, its languages, and its tags.
`check` validates one bank or all banks, prints every problem, and exits 1 when it finds one.
Both commands support `--format text|json`.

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

- [2026-12-26] **[Decided]**
  Chose the undocumented QUIZ_DATA_DIRECTORY environment variable so the slow tests point the bank commands at temporary data folders.

- [2026-12-26] **[Implement]**
  Added both bank commands; all checks pass with the primary checkout's .venv, since the worktree has none.
  - Undeclared files touched: docs/specs/architecture-spec.md, docs/specs/question-bank-format.md.

- [2026-12-26] **[Verify]**
  Recorded task outcomes.
  - Files touched: 7.
  - Lines touched: 238.
  - Reopenings: 0.

- [2026-12-26] **[Verify]**
  Completion validation found 1 errors; pending fix turn 1 of 2.
  - TF020.

- [2026-12-26] **[Read]**
  Read the technical specification, src/cli.js, src/banks.js, the slow CLI tests, and the bank fixture.

- [2026-12-26] **[Verify]**
  Recorded the five failing bank command tests in validation-proof.md before the implementation.

- [2026-12-26] **[Doc]**
  Documented both commands in README.md, docs/devops.md, AGENTS.md, both specifications, and CHANGELOG.md.

- [2026-12-26] **[Review]**
  Round 1 requested (mode: agent).

- [2026-12-26] **[Review]**
  Round 1 approved by @claude: Approved.
  - Findings: [review-findings-1.md](T0008-add-the-quiz-banks-list-and-quiz-banks/review-findings-1.md).

- [2026-12-26] **[Complete]**
  Task completed successfully.

