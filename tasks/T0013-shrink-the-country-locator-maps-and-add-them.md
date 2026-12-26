---
id: T0013
owner: "@claude"
session: claude-20261226-6fdd0b
needs: []
branch: task/T0013-shrink-the-country-locator-maps-and-add-them
worktree: .plan/work/T0013-shrink-the-country-locator-maps-and-add-them
status: completed
started_at: "2026-12-26T17:46:09Z"
ended_at: "2026-12-26T18:35:00Z"
review: agent
preview: none
protocol: standard
usage:
  worker: {turns: 5, duration_s: 2689.0, input: 110, output: 21194, cache_read: 8504213, cache_write: 62219}
  review: {turns: 1, duration_s: 108.2, input: 26, output: 5772, cache_read: 707329, cache_write: 55381}
work_duration: 2791.4
review_status: approved
review_round: 1
review_requested_at: "2026-12-26T18:33:03Z"
reviewed_by: "@claude"
review_session: claude-20261226-a5ffbe
completion-commit: 19af93bb6b87eb887df7e0ee0c3ce8ca82ebbd41
---
# T0013: Shrink the country locator maps and add them to the country bank

## Goals
Add the country locator maps to the bank `data/countries/`.
The 250 maps of the country-study-help project take 487 MB, and some exceed 9 MB each.
Shrink them to a size that fits this repository and that phones load quickly.
Add a `map` field to the country items and templates that ask for a country by its map.

## Task Execution Steps
- [x] **[Read]**      Read the technical specification and the code it names.
- [x] **[Decide]**    Compare ways to shrink the maps, choose one within the size budget, and log the sizes.
- [x] **[Implement]** Author the failing tests that the technical specification names.
- [x] **[Verify]**    Run the new tests and record their failure output.
- [x] **[Implement]** Implement the change until the new tests pass.
- [x] **[Verify]**    Run `python scripts/devops.py check` and record its output.
- [x] **[Implement]** Run the import with maps and commit the shrunk maps.
- [x] **[Visual]**    Capture before and after screenshots of the screens and check the browser console.
- [x] **[Doc]**       Update the specifications, the other documentation, and CHANGELOG.md.
- [x] **[Review]**    Obtain review approval of the finished work before completion.

## Execution Log
- [2026-12-26] **[Doc]**
  Companion task file scaffolded at task creation.

- [2026-12-26] **[Decided]**
  Chose WebP at 600 pixels wide, rendered by sharp, the one new development dependency.
  - All 250 maps: SVG 510 MB; WebP-600 6.2 MB, largest 56 KB.
  - WebP-400 3.4 MB; palette PNG-600 14.4 MB, largest 100 KB.
  - svgo precision 0 fails: li 4.6 MB, hm 956 KB.
  - resvg-js 2.6.2 panics on az.svg, uncatchable.
  - Sample be, dk, hm, li, tv judged; tv island circle stays clear.
  - yt.svg is a coat of arms, so yt gets no map.

- [2026-12-26] **[Implement]**
  The first full import deleted the old bank, then hit EPERM renaming the staged folder; replaceDirectory now keeps a backup and retries.
  - Restored data/countries from Git; four new tests cover the swap.
  - Rerun gave identical bytes for every bank file.
  - 248 maps, 6,134,856 bytes, largest 55,654 (ax).

- [2026-12-26] **[Decided]**
  Fixture has four maps, not one, since name-to-map needs four different map values to pass checkBank.

- [2026-12-26] **[Implement]**
  Touched undeclared package.json to add sharp as a development dependency.

- [2026-12-26] **[Visual]**
  Played question 1 of map-to-name, name-to-map, and flag-to-name quizzes to closed on all three screens; maps load, no browser problems.
  - Before: old bank has no map-to-name template, exit 2.
  - Links: validation-proof.md#screenshots and visual/.

- [2026-12-26] **[Doc]**
  Updated README.md, devops.md, the architecture spec, and CHANGELOG.md; filed T0014 for the same unsafe swap in the traffic rules import.
  - Comparison scripts and contact sheets saved in compare/.

- [2026-12-26] **[Verify]**
  Recorded task outcomes; counted size exceeds the 4-file, 150-line estimate but stays below the typical line.
  - Files touched: 6.
  - Lines touched: 373.
  - Reopenings: 0.
  - Undeclared: package.json, docs/specs/architecture-spec.md.

- [2026-12-26] **[Verify]**
  Completion validation found 2 errors; pending fix turn 1 of 2.
  - TF017.
  - TF020.

- [2026-12-26] **[Read]**
  Read the technical spec, import-countries.js, its tests, banks.js media checks, and the generator media handling.

- [2026-12-26] **[Implement]**
  Authored failing tests for the map field, map templates, shrinkMap, map sources, and the fixture import with maps.

- [2026-12-26] **[Verify]**
  Recorded red runs: 12 failed of 33, then 4 failed for replaceDirectory; see validation-proof.md.

- [2026-12-26] **[Verify]**
  Ran python scripts/devops.py check with exit code 0: 330 fast and 28 slow tests passed.

- [2026-12-26] **[Review]**
  Round 1 requested (mode: agent).

- [2026-12-26] **[Review]**
  Round 1 approved by @claude: Approved: the work meets every goal and requirement of the technical specification.
  - Findings: [review-findings-1.md](T0013-shrink-the-country-locator-maps-and-add-them/review-findings-1.md).

- [2026-12-26] **[Complete]**
  Task completed successfully.

