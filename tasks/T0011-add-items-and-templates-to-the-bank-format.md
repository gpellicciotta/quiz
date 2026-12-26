---
id: T0011
owner: "@claude"
session: claude-20261226-a1b88f
needs: []
branch: task/T0011-add-items-and-templates-to-the-bank-format
worktree: .plan/work/T0011-add-items-and-templates-to-the-bank-format
status: completed
started_at: "2026-12-26T16:31:38Z"
ended_at: "2026-12-26T17:09:12Z"
review: agent
preview: none
protocol: standard
usage:
  worker: {turns: 4, duration_s: 1968.0, input: 42, output: 6294, cache_read: 3396721, cache_write: 21413}
  review: {turns: 1, duration_s: 149.3, input: 26, output: 8602, cache_read: 810123, cache_write: 74789}
work_duration: 2252.4
review_status: approved
review_round: 1
review_requested_at: "2026-12-26T17:06:26Z"
reviewed_by: "@claude"
review_session: claude-20261226-ff388d
completion-commit: 37961322314f49561f167f6a6bcbb1b7d00fda53
---
# T0011: Add items and templates to the bank format and generate questions from them

## Goals
Add items and templates to the question bank format, so a bank can hold facts instead of written questions.
An item is a thing with fields, such as a country with a name, a capital, and a flag.
A template turns items into questions: it shows one field and asks for another.
The devops action `generate` picks the wrong answers from other items.
A bank may hold written questions, items with templates, or both.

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
  A pair carries the tags of its item and its template; --templates also drops written questions. Both are documented in question-bank-format.md.

- [2026-12-26] **[Implement]**
  Touched undeclared files: tests/cli.slow.test.js, docs/devops.md, and docs/specs/architecture-spec.md, plus the new sample-countries fixture bank.

- [2026-12-26] **[Implement]**
  Size note: 13 counted files and 1229 lines exceed the large line; validation tests, translations, and the format spec outgrew the estimate.
  - banks.js 426, generate.js 197, tests 420 lines.
  - question-bank-format.md 136 lines.

- [2026-12-26] **[Verify]**
  python scripts/devops.py check passed: 293 fast and 28 slow tests, lint clean; proof in validation-proof.md.

- [2026-12-26] **[Verify]**
  Completion validation found 1 errors; pending fix turn 1 of 2.
  - TF020.

- [2026-12-26] **[Read]**
  Read the technical specification, banks.js, generate.js, generate-quiz.js, cli.js, devops.py, and their tests.

- [2026-12-26] **[Verify]**
  New tests failed before the implementation: 81 fast and 3 slow failures, recorded in validation-proof.md.

- [2026-12-26] **[Doc]**
  Updated question-bank-format.md, architecture-spec.md, devops.md, README.md, and CHANGELOG.md for items, templates, and --templates.

- [2026-12-26] **[Review]**
  Round 1 requested (mode: agent).

- [2026-12-26] **[Review]**
  Round 1 approved by @claude: The work meets every goal and technical specification point.
  - Findings: [review-findings-1.md](T0011-add-items-and-templates-to-the-bank-format/review-findings-1.md).

- [2026-12-26] **[Complete]**
  Task completed successfully.

