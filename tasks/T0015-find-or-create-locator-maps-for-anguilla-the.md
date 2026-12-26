---
id: T0015
owner: ~
needs: []
branch: —
worktree: —
status: ready
started_at: —
ended_at: —
review: agent
preview: none
protocol: standard
---
# T0015: Find or create locator maps for Anguilla, the British Virgin Islands, Mayotte, and the Turks and Caicos Islands

## Goals
Give the four countries without a map in the bank `data/countries/` a locator map that works as a quiz question.
The source project has unusable files for them:
- `ai` and `vg`: the map shows the name of the territory, which gives the answer away.
- `tc`: the map highlights all of North America.
- `yt`: the file shows a coat of arms.

Prefer a map from Wikimedia Commons; create one only when none fits.
Credit each map with its file, author, and license.

## Task Execution Steps
- [ ] **[Read]**      Read the technical specification and the code it names.
- [ ] **[Decide]**    Choose a map per country, look at each image, and log its Commons page, author, and license.
- [ ] **[Implement]** Author the failing tests that the technical specification names.
- [ ] **[Verify]**    Run the new tests and record their failure output.
- [ ] **[Implement]** Implement the change, run the import, and commit the four maps.
- [ ] **[Verify]**    Run `python scripts/devops.py check` and record its output.
- [ ] **[Visual]**    Capture the four maps on the presenter screen and the player page, and check the browser console.
- [ ] **[Doc]**       Update docs/devops.md and CHANGELOG.md.
- [ ] **[Review]**    Obtain review approval of the finished work before completion.

## Execution Log
- [2026-12-26] **[Doc]**
  Companion task file scaffolded at task creation.

- [2026-12-26] **[Doc]**
  Studied drawing maps from Natural Earth data; see study/study.md for the recommendation, the prototype, and all 249 maps.

