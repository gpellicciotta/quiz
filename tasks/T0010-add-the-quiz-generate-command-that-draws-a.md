---
id: T0010
owner: "@claude"
session: claude-20261226-2257ec
needs: []
branch: task/T0010-add-the-quiz-generate-command-that-draws-a
worktree: .plan/work/T0010-add-the-quiz-generate-command-that-draws-a
status: completed
started_at: "2026-12-26T15:52:09Z"
ended_at: "2026-12-26T16:31:09Z"
review: agent
preview: none
protocol: standard
usage:
  worker: {turns: 4, duration_s: 1996.0, input: 40, output: 5153, cache_read: 3242289, cache_write: 16753}
  review: {turns: 1, duration_s: 127.8, input: 26, output: 6745, cache_read: 763317, cache_write: 63885}
work_duration: 2161.7
review_status: approved
review_round: 1
review_requested_at: "2026-12-26T16:28:48Z"
reviewed_by: "@claude"
review_session: claude-20261226-5bd7f1
completion-commit: e478001df3c5bb9b28dfed4c0d4530f5853017c1
---
# T0010: Add the devops generate action that draws a quiz file and its media from a question bank

## Goals
Add the devops action `generate`, which draws a quiz from a question bank.
It picks questions by tag and at random, and writes an ordinary quiz markdown file with its media folder.
`quiz serve` then plays that file like any other quiz.
The media files get neutral names, so a file name never reveals an answer to a phone.
A seed makes a draw repeatable.

## Task Execution Steps
- [x] **[Read]**      Read the technical specification and the code it names.
- [x] **[Implement]** Author the failing tests that the technical specification names.
- [x] **[Verify]**    Run the new tests and record their failure output.
- [x] **[Implement]** Implement the change until the new tests pass.
- [x] **[Verify]**    Run `python scripts/devops.py check` and record its output.
- [x] **[Visual]**    Capture before and after screenshots of the screens and check the browser console.
- [x] **[Verify]**    Generate a quiz from the traffic bank and play it through one closed question.
- [x] **[Doc]**       Update the specifications, the other documentation, and CHANGELOG.md.
- [x] **[Review]**    Obtain review approval of the finished work before completion.

## Execution Log
- [2026-12-26] **[Doc]**
  Companion task file scaffolded at task creation.

- [2026-12-26] **[Verify]**
  Ran the new tests before implementing; all failed as expected.
  - Fast: Cannot find module ../src/generate.js.
  - Slow: 8 failed, unknown subcommand and missing script.

- [2026-12-26] **[Implement]**
  Added src/generate.js, scripts/generate-quiz.js, and the devops generate action; every written question is parsed back against the bank text.
  - devops.py check: exit 0, 215 fast and 26 slow tests.

- [2026-12-26] **[Visual]**
  Played a generated 20-question traffic quiz through closed questions; screenshots and logs are in validation-proof.md.
  - Before and after logs match; browser problems: none.
  - Links: validation-proof.md#screenshots and visual/.

- [2026-12-26] **[Decided]**
  Generated quizzes stay under version control, recorded in docs/devops.md; .gitignore stays unchanged.

- [2026-12-26] **[Doc]**
  Updated README, devops.md, the architecture, quiz format, and bank format specifications, AGENTS.md, and CHANGELOG.md.

- [2026-12-26] **[Verify]**
  Recorded task outcomes.
  - Files touched: 7.
  - Lines touched: 106.
  - Reopenings: 0.

- [2026-12-26] **[Verify]**
  Completion validation found 2 errors; pending fix turn 1 of 2.
  - TF017.
  - TF020.

- [2026-12-26] **[Read]**
  Read the technical specification, banks.js, questions.js, quizzes.js, devops.py, and the import script.

- [2026-12-26] **[Verify]**
  Generated a seeded 20-question quiz from belgian-traffic-rules and played four questions to closed with the real CLI.
  - CLI on a free port, temporary state file, stopped with q.

- [2026-12-26] **[Review]**
  Round 1 requested (mode: agent).

- [2026-12-26] **[Review]**
  Round 1 approved by @claude: The work meets every goal and acceptance criterion of the technical specification.
  - Findings: [review-findings-1.md](T0010-add-the-quiz-generate-command-that-draws-a/review-findings-1.md).

- [2026-12-26] **[Complete]**
  Task completed successfully.

