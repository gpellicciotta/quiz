---
task: T0005
round: 1
verdict: approved
blocking: 0
reviewer: "@claude"
reviewed_at: 2026-12-26T15:11:58Z
reviewed_commit: "678ea12"
base_commit: "f802700"
branch: task/T0005-show-an-image-as-an-answer-in-the
session: claude-20261226-5a42b1
session_agent: claude-code
session_created_at: 2026-12-26T15:10:48Z
---
# Review Findings: Task T0005 (Round 1)

## Summary
The work meets the goals and the technical specification.
- `openQuestion` passes `image` on per answer; text-only answers get no `image` key.
- `answerGrid` renders the image above the optional text, with the letter badge kept.
- The moderator view stays free of answers, images, and the correct letter.
- Reran `python scripts/devops.py check`: exit 0, 110 fast and 12 slow tests passed, lint clean.
- Reran `plan tasks validate T0005 --completion`: passed.
- `red.txt` shows the pass-through test failing before the change.
- Screenshots confirm the claims:
  - correct, incorrect, and selected states and pick names show on image answers;
  - six image answers with a photo fit 1920 x 1080 (zoom 0.9);
  - the 360 px player images are easy to tell apart.
- Text-only before and after screenshots match by SHA-256.

## Defects
None.

## Process Gaps
- The spec's unit test asks for `image` in the views "for all three roles".
  The moderator view carries no answers by design, so this cannot hold as written.
  The test checks the moderator gets no images instead, which is correct.
  The deviation was not marked `**[Decided]**`.
- The spec asks for an empty alt to fall back to the answer letter.
  The work renders `alt=""` instead, so the badge gives the name "C".
  The proof marks this `**[Decided]**`, and the accessible name matches the intent.
- The layout stacks the image above the text, not beside it.
  The web UI spec says "above"; the REST spec and CHANGELOG still say "next to or instead of".
  Wording only.
- `.page .answer-image { height: 6rem; }` in `app.css` repeats the `theme.css` default height.
- The player full-page screenshots show a dark band below the first viewport.
  The before shots show it too, so it predates this task: a fixed background in full-page capture.

## Required Rework
None.
