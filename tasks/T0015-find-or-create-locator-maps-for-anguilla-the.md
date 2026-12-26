---
id: T0015
owner: "@claude-code"
needs: []
branch: —
worktree: —
status: completed
started_at: "2026-12-26T20:45:50Z"
ended_at: "2026-12-26T20:58:43Z"
review: agent
preview: none
protocol: standard
review_status: approved
review_round: 2
review_requested_at: "2026-12-26T20:57:31Z"
review_session: claude-20261226-1df89b
reviewed_by: "@claude"
completion-commit: 4da8d249265dbfe45af99443e7ba345e806a9620
---
# T0015: Draw the locator maps of all countries from Natural Earth data instead of shrinking the Wikipedia maps

## Goals
Draw the locator maps of all 249 items of the bank `data/countries/` with our own code, from public domain data.
The user chose this after the study in the companion folder.
All maps then share one style, need no credit per map, and include the four countries that had no map.
Anyone can draw them again with one devops action, and change the colors in one place.

## Task Execution Steps
- [x] **[Read]**      Read the technical specification, the study, and the code they name.
- [x] **[Implement]** Author the failing tests that the technical specification names.
- [x] **[Verify]**    Run the new tests and record their failure output.
- [x] **[Implement]** Implement the world file, the drawing, and the import change until the new tests pass.
- [x] **[Implement]** Build the world file, run the import, and look at all 249 maps.
- [x] **[Verify]**    Run `python scripts/devops.py check` and record its output.
- [x] **[Visual]**    Capture before and after screenshots of the screens and check the browser console.
- [x] **[Doc]**       Update the specifications, the other documentation, and CHANGELOG.md.
- [x] **[Review]**    Obtain review approval of the finished work before completion.

## Execution Log
- [2026-12-26] **[Doc]**
  Companion task file scaffolded at task creation.

- [2026-12-26] **[Doc]**
  Studied drawing maps from Natural Earth data; see study/study.md for the recommendation, the prototype, and all 249 maps.

- [2026-12-26] **[Decided]**
  Used the deu variant of Natural Earth, which keeps Crimea with Ukraine, and the ISO layer for 11 territories and their 5 parent countries.

- [2026-12-26] **[Verify]**
  Drew all 249 maps; 351 fast and 28 slow tests passed. Before and after screenshots are linked in validation-proof.md, such as [the player page](T0015-find-or-create-locator-maps-for-anguilla-the/visual/after-check-maps-open-player.png).

- [2026-12-26] **[Review]**
  Round 1 requested (mode: agent).

- [2026-12-26] **[Review]**
  Round 1 approved by @claude: The work meets every goal and requirement of the technical specification.
  - Findings: [review-findings-1.md](T0015-find-or-create-locator-maps-for-anguilla-the/review-findings-1.md).

- [2026-12-26] **[Read]**
  Read the study, the import script, its tests, and the devops actions.

- [2026-12-26] **[Implement]**
  Authored failing tests for the world file, the drawing, and the import with drawn maps.

- [2026-12-26] **[Verify]**
  Ran the new tests: 3 files failed because the modules did not exist; see validation-proof.md.

- [2026-12-26] **[Implement]**
  Added build-world-map.js, draw-map.js, and the build-world-map action, and removed the shrinking and the credits.

- [2026-12-26] **[Implement]**
  Built the world file from the real download, imported the bank, and looked at all 249 maps.

- [2026-12-26] **[Visual]**
  Played a map-to-name and a name-to-map question on all three screens, without browser problems.

- [2026-12-26] **[Doc]**
  Updated README.md, AGENTS.md, devops.md, the architecture specification, and CHANGELOG.md.

- [2026-12-26] **[Review]**
  Fixed three small points of the approved review: a comment, a test, and the declared files.

- [2026-12-26] **[Verify]**
  Recorded task outcomes; the size excludes added, deleted, and generated files.
  - Files touched: 8.
  - Lines touched: 376.
  - Reopenings: 0.

- [2026-12-26] **[Review]**
  Round 2 requested (mode: agent); the work changed after the round 1 approval of commit d26c45d.

- [2026-12-26] **[Review]**
  Round 2 approved by @claude: Round 1 had no Required Rework.
  - Findings: [review-findings-2.md](T0015-find-or-create-locator-maps-for-anguilla-the/review-findings-2.md).

- [2026-12-26] **[Complete]**
  Task completed successfully.

