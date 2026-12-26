---
id: T0003
owner: "@claude"
session: claude-20261226-c62cde
needs: []
branch: task/T0003-serve-the-media-files-of-a-quiz-from
worktree: .plan/work/T0003-serve-the-media-files-of-a-quiz-from
status: completed
started_at: "2026-12-26T14:42:10Z"
ended_at: "2026-12-26T14:48:29Z"
review: agent
preview: none
protocol: standard
usage:
  worker: {turns: 2, duration_s: 286.0, input: 74, output: 18212, cache_read: 2652331, cache_write: 82594}
  review: {turns: 1, duration_s: 57.7, input: 14, output: 4080, cache_read: 298366, cache_write: 37092}
work_duration: 294.8
review_status: approved
review_round: 1
review_requested_at: "2026-12-26T14:47:26Z"
reviewed_by: "@claude"
review_session: claude-20261226-324575
completion-commit: 3eb9496fce4be0682f7e20010b2e00f85129c1ce
---
# T0003: Serve the media files of a quiz from a folder beside its quiz file

## Goals
Serve image files that belong to one quiz from the server, so quizzes with images work without internet.
The media folder of a quiz sits beside its file and carries the same name without `.md`.
The server serves that folder at `/media/{{file}}` and nothing outside it.
The quiz format does not refer to these files yet; T0004 adds that.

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
  Added the media route and the startup line; added a slow CLI test to the undeclared tests/cli.slow.test.js.
  - Counted: 7 files, 215 lines, below the typical line.

- [2026-12-26] **[Verify]**
  New tests failed first, then passed; python scripts/devops.py check passed with exit code 0.

- [2026-12-26] **[Doc]**
  Documented the route, the media folder, and the changelog entry; README waits for T0004 to reference media.

- [2026-12-26] **[Verify]**
  Completion validation found 1 errors; pending fix turn 1 of 2.
  - TF020.

- [2026-12-26] **[Read]**
  Read the technical specification, server.js, cli.js, quizzes.js, and the server and CLI tests.

- [2026-12-26] **[Verify]**
  Recorded the failing output of the new server and CLI tests in validation-proof.md before implementing.

- [2026-12-26] **[Review]**
  Round 1 requested (mode: agent).

- [2026-12-26] **[Review]**
  Round 1 approved by @claude: The work meets every goal and technical requirement.
  - Findings: [review-findings-1.md](T0003-serve-the-media-files-of-a-quiz-from/review-findings-1.md).

- [2026-12-26] **[Complete]**
  Task completed successfully.

