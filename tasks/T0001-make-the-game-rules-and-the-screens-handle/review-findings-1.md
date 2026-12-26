---
task: T0001
round: 1
verdict: approved
blocking: 0
reviewer: "@claude"
reviewed_at: 2026-12-26T14:28:21Z
reviewed_commit: "d02d287"
base_commit: "7e4d535"
branch: task/T0001-make-the-game-rules-and-the-screens-handle
session: claude-20261226-73961e
session_agent: claude-code
session_created_at: 2026-12-26T14:27:00Z
---
# Review Findings: Task T0001 (Round 1)

## Summary
The work meets every goal and requirement in the technical specification.
- Rules: `submitAnswer` accepts only the letters of the current question's answers.
  Other input still raises `invalid-answer`, including `G`, `AB`, the empty string, and `null`.
- Tests: the two unit tests and the integration test from the specification exist.
  `red.txt` records their failure before the change.
- Screens: `E` is purple and `F` is cyan in the badge, border, and revealed states.
  Both differ from `A` to `D` and from the gray incorrect state.
- Presenter: five or six answers use three columns without a picture.
  Next to a picture they use lower rows, and a zoom step guards against overflow.
- Player page: answers stay one per row at 360 px.
  The moderator page shows no answer boxes, so it needed no change.
- Docs: the web UI, REST API, and architecture specifications and CHANGELOG.md match the behavior.
  `quiz-format.md` and the four-letter parser stay unchanged for T0002, as scoped.
- Checks: I reran `python scripts/devops.py check`, which exited 0.
  It passed 92 fast and 8 slow tests, with lint and format clean.
- Visual: I opened these screenshots and found no clipping or overflow:
  - presenter, six answers with a picture and long text, closed;
  - presenter, six answers, long text, open;
  - player, six answers, closed;
  - presenter, four answers with a picture, before and after.

## Defects
None.

## Process Gaps
- Non-blocking: the spec says to keep the four-answer look unchanged.
  Five of the six four-answer presenter screenshots still differ from before.
  In each, `before.txt` shows clipped boxes that now grow instead, a fix rather than a regression.
  The plain four-answer open slide is byte-identical, and so are all six player captures.
  The worker recorded this in `validation-proof.md`, but not as a `**[Decided]**` entry.
- Non-blocking: the change touches two undeclared files, `src/web/assets/presenter.js` and `src/web/assets/common.js`.
  The Execution Log records both.
- Non-blocking: no automated test covers the presenter fit step or the `E` and `F` colors.
  The visual script's overflow and color measurements cover them instead.

## Required Rework
None.
