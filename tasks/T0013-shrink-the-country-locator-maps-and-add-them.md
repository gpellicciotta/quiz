---
id: T0013
owner: "@claude"
session: claude-20261226-6fdd0b
needs: []
branch: task/T0013-shrink-the-country-locator-maps-and-add-them
worktree: .plan/work/T0013-shrink-the-country-locator-maps-and-add-them
status: active
started_at: "2026-12-26T17:46:09Z"
ended_at: —
review: agent
preview: none
protocol: standard
---
# T0013: Shrink the country locator maps and add them to the country bank

## Goals
Add the country locator maps to the bank `data/countries/`.
The 250 maps of the country-study-help project take 487 MB, and some exceed 9 MB each.
Shrink them to a size that fits this repository and that phones load quickly.
Add a `map` field to the country items and templates that ask for a country by its map.

## Task Execution Steps
- [x] **[Read]**      Read the technical specification and the code it names.
- [ ] **[Decide]**    Compare ways to shrink the maps, choose one within the size budget, and log the sizes.
- [ ] **[Implement]** Author the failing tests that the technical specification names.
- [ ] **[Verify]**    Run the new tests and record their failure output.
- [ ] **[Implement]** Implement the change until the new tests pass.
- [ ] **[Verify]**    Run `python scripts/devops.py check` and record its output.
- [ ] **[Implement]** Run the import with maps and commit the shrunk maps.
- [ ] **[Visual]**    Capture before and after screenshots of the screens and check the browser console.
- [ ] **[Doc]**       Update the specifications, the other documentation, and CHANGELOG.md.
- [ ] **[Review]**    Obtain review approval of the finished work before completion.

## Execution Log
- [2026-12-26] **[Doc]**
  Companion task file scaffolded at task creation.
