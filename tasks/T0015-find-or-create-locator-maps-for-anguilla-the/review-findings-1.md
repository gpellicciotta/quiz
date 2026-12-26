---
task: T0015
round: 1
verdict: approved
blocking: 0
reviewer: "@claude"
reviewed_at: 2026-12-26T20:56:16Z
reviewed_commit: "d26c45d"
base_commit: "bab0cf2"
branch: main
session: claude-20261226-c27642
session_agent: claude-code
session_created_at: 2026-12-26T20:53:30Z
---
# Review Findings: Task T0015 (Round 1)

## Summary
The work meets every goal and requirement of the technical specification.

- All 249 bank items have a drawn map, including `ai`, `tc`, `vg`, and `yt`.
- `build-world-map` pins Natural Earth 5.1.2, checks SHA-256 hashes, and supports `--source` and `--dry-run`.
- `draw-map.js` keeps all colors in `COLORS`, puts no text in the SVG, and needs no network.
- The import no longer reads `img/maps/`.
  The shrinking code, the credits file, `NOT_MAPS`, and their tests and fixtures are gone.
  No references to them remain.
- `SOURCES.md` names Natural Earth, its version, its public domain terms, and the choices for disputed borders.
- The new packages are development dependencies only.
  No change touches `src/` or `quizzes/`.

Reviewer verification:
- `python scripts/devops.py check` exited 0: ruff and eslint passed, 351 fast tests and 28 slow tests passed.
- `node src/cli.js banks check countries` printed `countries: ok`, exit code 0.
- Redrawing `be`, `ai`, `ru`, `aq`, `fj`, `yt`, `va`, and `ki` gave the same bytes as the committed files.
- I looked at the committed maps of `ai`, `ki`, `ru`, `va`, `fj`, `aq`, `ua`, `us`, `ma`, `fr`, `tc`, and `in`.
  Crimea is drawn with Ukraine, Western Sahara is apart from Morocco, and France shows no overseas regions.
  Fiji and Kiribati draw correctly across the antimeridian.
- The after screenshot of the player page shows four drawn maps for a name-to-map question.

## Defects
None.

## Process Gaps
- `plan tasks validate T0015 --completion` fails with TF020 at line 36.
  The task has 5 execution log entries for 8 execution steps.
  Add log entries for the uncovered steps, such as the failing tests, the `check` run, and the doc update.
  Do this before `plan tasks end`, which would otherwise refuse the task.
- The Declared Files list leaves out the main new files.
  It is missing `scripts/draw-map.js`, `scripts/build-world-map.js`, `scripts/world-map.json`, the two new test files, and `CHANGELOG.md`.
- A comment at `scripts/draw-map.js` near `SMALLEST_SHAPE_KM2` says "the data has none for Vatican City".
  The world file does have a `va` shape; it is only smaller than 1 km², so the magnifier skips it.
- On the globe views, each small island gets a 3-pixel dot.
  This makes the coasts of Russia, the United States, and Antarctica look lumpy.
  The countries stay easy to recognize, so it is a style point only.
- The test "does not read the maps of the source" only shows that the fixture has no `img/maps/` folder.
  It would still pass if the code read that folder when it exists.

## Required Rework
None.
