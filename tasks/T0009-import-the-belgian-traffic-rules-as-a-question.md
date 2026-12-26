---
id: T0009
owner: "@claude"
session: claude-20261226-eabc17
needs: []
branch: task/T0009-import-the-belgian-traffic-rules-as-a-question
worktree: .plan/work/T0009-import-the-belgian-traffic-rules-as-a-question
status: completed
started_at: "2026-12-26T15:37:48Z"
ended_at: "2026-12-26T15:51:45Z"
review: agent
preview: none
protocol: standard
usage:
  worker: {turns: 2, duration_s: 699.6, input: 130, output: 47103, cache_read: 7626482, cache_write: 151759}
  review: {turns: 1, duration_s: 94.1, input: 26, output: 5746, cache_read: 749225, cache_write: 62436}
work_duration: 714.7
review_status: approved
review_round: 1
review_requested_at: "2026-12-26T15:50:04Z"
reviewed_by: "@claude"
review_session: claude-20261226-5c521c
completion-commit: 0de62eca85f036cd5ce8c02f8654ea9bc4ebaecb
---
# T0009: Import the Belgian traffic rules as a question bank with a repeatable devops action

## Goals
Import the Belgian traffic rules from the verkeersregels-quiz project as the question bank `data/belgian-traffic-rules/`.
The repeatable devops action `import-bank` converts its 353 questions, four translations, 197 traffic signs, and 55 situation photos.
The action runs again whenever the source project changes, such as for the 2027 traffic code.
The bank passes `quiz banks check`, and its `SOURCES.md` records the origin and the license of every file.

## Task Execution Steps
- [x] **[Read]**      Read the technical specification and the code it names.
- [x] **[Implement]** Author the failing tests that the technical specification names.
- [x] **[Verify]**    Run the new tests and record their failure output.
- [x] **[Implement]** Implement the change until the new tests pass.
- [x] **[Verify]**    Run `python scripts/devops.py check` and record its output.
- [x] **[Implement]** Run the import and commit the bank data, the media, and `SOURCES.md`.
- [x] **[Verify]**    Run `quiz banks check belgian-traffic-rules` and compare the counts with the source.
- [x] **[Doc]**       Update the specifications, the other documentation, and CHANGELOG.md.
- [x] **[Review]**    Obtain review approval of the finished work before completion.

## Execution Log
- [2026-12-26] **[Doc]**
  Companion task file scaffolded at task creation.

- [2026-12-26] **[Decided]**
  Question media keep a Dutch alt text only; the bank format has no translated question alt. Image options get neutral alt texts in all five languages.

- [2026-12-26] **[Decided]**
  A rerun keeps the recorded import date when the source commit is unchanged and clean, so the import stays repeatable across days.

- [2026-12-26] **[Implement]**
  Touched two undeclared files: .gitattributes stores bank media as binary to keep source hashes valid, and architecture-spec.md documents the import.

- [2026-12-26] **[Verify]**
  Bank check passed; counts match the source, and all checks passed.
  - 353 questions, types 197, 12, 89, 55.
  - 197 signs and 55 photos byte-identical to the source.
  - Rerun from the same commit changed no file.

- [2026-12-26] **[Verify]**
  Recorded task outcomes.
  - Files touched: 7.
  - Lines touched: 53.
  - Reopenings: 0.

- [2026-12-26] **[Verify]**
  Completion validation found 1 errors; pending fix turn 1 of 2.
  - TF020.

- [2026-12-26] **[Read]**
  Read the technical specification, banks.js, devops.py, and the source questions, translations, and SOURCES.md of verkeersregels-quiz.

- [2026-12-26] **[Implement]**
  Wrote 20 failing tests for the mapping, the sources file, the import, and the script; they failed because the script was missing.

- [2026-12-26] **[Implement]**
  Added the import-bank devops action and import-traffic-rules.js; the generated SOURCES.md now passes the Markdown lint.

- [2026-12-26] **[Doc]**
  Documented the import in devops.md, the bank in README.md, the import in architecture-spec.md and AGENTS.md, and updated CHANGELOG.md.

- [2026-12-26] **[Review]**
  Round 1 requested (mode: agent).

- [2026-12-26] **[Review]**
  Round 1 approved by @claude: Approved.
  - Findings: [review-findings-1.md](T0009-import-the-belgian-traffic-rules-as-a-question/review-findings-1.md).

- [2026-12-26] **[Complete]**
  Task completed successfully.

