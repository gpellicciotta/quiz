---
task: T0013
round: 1
verdict: approved
blocking: 0
reviewer: "@claude"
reviewed_at: 2026-12-26T18:34:56Z
reviewed_commit: "4683b33"
base_commit: "931eecf"
branch: task/T0013-shrink-the-country-locator-maps-and-add-them
session: claude-20261226-a5ffbe
session_agent: claude-code
session_created_at: 2026-12-26T18:33:05Z
---
# Review Findings: Task T0013 (Round 1)

## Summary
Approved: the work meets every goal and requirement of the technical specification.
- The comparison covers sharp WebP and palette PNG, svgo, and resvg-js on six sample maps, including the island state `tv`.
  It also measures all 250 maps.
- I measured the result myself:
  - 248 WebP maps take 6,134,856 bytes, and the largest (`ax`) takes 55,654 bytes.
  - That is well within the 25 MB and 250 KB budget.
  - The import fails on any map above `MAP_LIMIT`.
- `sharp` is the only new dependency, and it is a development dependency.
  Runtime `dependencies` still hold only `qrcode-generator`, and nothing under `src/` imports the script.
- `bank.json` gives the `map` field to 248 items, which leaves out `yt` (its map file shows a coat of arms).
  It adds the templates `map-to-name` and `name-to-map`, with `nl` and `it` translations.
- `SOURCES.md` records where the maps come from and their license.
  I fetched all four Commons links: each resolves and states the license the file claims (CC BY-SA 3.0, plus the GFDL for `az`).
- The tests the spec names exist and pass: the unit test for the map field and the fixture import that `checkBank` accepts.
  The validation proof records them failing first.
- I reran the checks:
  - `python scripts/devops.py check` exited 0: lint clean, 330 fast and 28 slow tests passed.
  - `node src/cli.js banks check countries` printed `countries: ok`.
- Screenshots show the maps loading on the presenter and player screens for both map templates.
  No screen shows the correct answer while a question is open.

## Defects
None.

## Process Gaps
- Non-blocking: `replaceDirectory` keeps its backup in `data/.import/.import-old`, which is inside the staging folder.
  - The cleanup in `importBank` (its `finally`) deletes the staging folder.
  - If both the swap rename and the restore rename fail after all retries, that cleanup deletes the old bank too.
  - Git can bring it back, so nothing is lost for good, but this is the exact case the new code tries to protect.
  - Suggestion: keep the backup outside the staging folder, or skip the cleanup when the restore fails.
    Follow-up task T0014 could cover this.
- Non-blocking: neither the validation proof nor the Execution Log records fetching the Commons links that `SOURCES.md` cites.
  The spec requires a link that was fetched and read; my own fetch confirmed all four links.
- Non-blocking: in `name-to-map`, a small country is hard to see on the presenter answer tiles.
  Example: answer tiles B, C, and D of the Faroe Islands question, in `after-land-name-to-map-closed-presenter.png`.
  This is a quality judgment, not a broken requirement.

## Required Rework
None.
