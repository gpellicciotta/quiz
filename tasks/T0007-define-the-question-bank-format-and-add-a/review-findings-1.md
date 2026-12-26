---
task: T0007
round: 1
verdict: approved
blocking: 0
reviewer: "@claude"
reviewed_at: 2026-12-26T15:29:50Z
reviewed_commit: "83d2bc0"
base_commit: "de124fd"
branch: task/T0007-define-the-question-bank-format-and-add-a
session: claude-20261226-85cf66
session_agent: claude-code
session_created_at: 2026-12-26T15:28:20Z
---
# Review Findings: Task T0007 (Round 1)

## Summary
The work meets every goal and technical specification item.
- `src/banks.js` exports `listBanks`, `checkBank`, and `loadBank` with no dependencies.
- It enforces every rule of the bank and translation formats, including unknown keys at every level.
- It checks media file existence, a missing `SOURCES.md`, and the translation file names.
- Messages about a question name its id, or its position when the id is invalid.
- `tests/banks.test.js` covers each rule with an in-test variant on the fixture bank.
- It also covers `listBanks` with a broken bank beside a valid one.
- The spec, index, architecture spec, AGENTS.md, and CHANGELOG.md are updated.

Reviewer verification, run in the worktree with the main checkout's venv:
- `python scripts/devops.py check`: exit 0.
  - Markdown lint, ruff, and eslint passed.
  - Fast suite: 170 tests passed; slow suite: 13 tests passed.
- `plan tasks validate T0007 --completion`: passed.
- Ad hoc probes behaved as specified:
  - A `null` option is rejected.
  - A non-string tag is rejected.
  - An option `{ "media": "x" }` is rejected.
  - A case-insensitive bank name resolves.

## Defects
None.

## Process Gaps
- The Execution Log lists the `[Read]` entry after the `[Verify]` and `[Doc]` entries, out of order.
- The spec doc replaces the planned `wegcode.be` source URL with `example.org`.
  - This is a sensible choice, as the URL was not fetched, but it is not marked `**[Decided]**`.
- `CHANGELOG.md` changed but is missing from the Declared Files list.
- The worktree has no `.venv`; both the worker and the reviewer ran the check with the main checkout's venv.

## Required Rework
None.
