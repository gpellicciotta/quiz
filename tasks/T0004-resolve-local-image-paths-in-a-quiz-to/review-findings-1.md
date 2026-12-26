---
task: T0004
round: 1
verdict: approved
blocking: 0
reviewer: "@claude"
reviewed_at: 2026-12-26T15:00:05Z
reviewed_commit: "43a7d6e"
base_commit: "3eb9496"
branch: task/T0004-resolve-local-image-paths-in-a-quiz-to
session: claude-20261226-d32ea0
session_agent: claude-code
session_created_at: 2026-12-26T14:59:07Z
---
# Review Findings: Task T0004 (Round 1)

## Summary
The work meets all goals and technical requirements.
- `parseQuiz` keeps `http` and `https` references unchanged and turns file names into `/media/{{file}}`.
  It stays free of file access.
- A slash, a backslash, another scheme, or a name outside the T0003 rule is a `QuizFormatError` that names the question.
- `loadQuiz` and `listQuizzes` share `readQuiz`, which fails with the question title and the file name.
  It uses `lstat`, so it matches the media serving rule in `server.js` and refuses folders and symlinks.
- `server.js` imports `MEDIA_NAME_RE` from `questions.js`, so the parser and the server cannot drift apart.
- Docs updated: quiz format (with the phone-disclosure rule), REST API, architecture, TEC-1, and CHANGELOG.md.
- Tests cover every case in the specification, plus a slow CLI test showing `quiz serve` exits with code 1.

Reviewer verification on commit 43a7d6e:
- `python scripts/devops.py check`: exit 0. Lint is clean, 107 fast and 12 slow tests pass.
- `plan tasks validate T0004 --completion`: passed.
- `node src/cli.js list`: both project quizzes still load with no errors.
- I viewed `after-svg-player.png`: it shows the local SVG flag rendered on the player page.

## Defects
None.

## Process Gaps
- The Execution Log is out of order: the `[Read]` and failing-test `[Implement]` entries come after the final `[Verify]` entry.
  The evidence itself is complete in validation-proof.md. Non-blocking.
- When the media folder does not exist at all, the error still says the file "is missing from the media folder".
  It could say the folder is missing instead. Non-blocking wording.

## Required Rework
None.
