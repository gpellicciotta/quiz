---
task: T0003
round: 1
verdict: approved
blocking: 0
reviewer: "@claude"
reviewed_at: 2026-12-26T14:48:27Z
reviewed_commit: "18ece62"
base_commit: "9eab534"
branch: task/T0003-serve-the-media-files-of-a-quiz-from
session: claude-20261226-324575
session_agent: claude-code
session_created_at: 2026-12-26T14:47:27Z
---
# Review Findings: Task T0003 (Round 1)

## Summary
The work meets every goal and technical requirement.
- `GET /media/{{file}}` serves only flat, lowercase image names from the folder beside the quiz file.
- The name regex rejects `/`, `\`, `%`, and leading dots, so encoded traversal cannot reach `path.join`.
- `lstat` plus `isFile()` refuses folders and symlinks; misses fall through to the standard `not-found` 404.
- Responses carry the right content type, `nosniff`, and a sandboxing CSP for SVG files.
- `quiz serve` derives the folder from the quiz path and logs `- Media folder: {{folder}} ({{n}} files)` or `none`.
- REST API spec, architecture spec, AGENTS.md, and CHANGELOG.md document the route and the folder.
- Every integration test the spec names exists, plus a slow CLI end-to-end test.

Reviewer rerun of `python scripts/devops.py check` passed with exit code 0:
- Markdown lint: 11 files passed; ruff check and format passed; eslint passed.
- Fast suite: 6 files, 100 tests passed.
- Slow suite: 1 file, 11 tests passed.

## Defects
None.

## Process Gaps
- Two files were changed beyond the declared list: `tests/cli.slow.test.js` and `CHANGELOG.md`.
  The log names the test file; both changes are appropriate.
- Size records disagree: the log says 7 files and 215 lines, but the diff shows 8 files, 207 insertions, and 9 deletions.
- The **[Read]** and failing-test **[Verify]** entries were logged after the TF020 fix turn, not in step order.
  `validation-proof.md` still holds the failing output recorded before implementation.
- The refusal tests passed before the change, since unknown paths already returned 404.
  The proof states this openly; only the success test showed a real red phase.
- On case-insensitive file systems, `/media/flag.svg` serves a file named `Flag.svg` on disk.
  The startup count leaves that file out, because `listMediaFiles` checks the on-disk name.
  The file still lies inside the media folder, so this is not a security issue.

## Required Rework
None.
