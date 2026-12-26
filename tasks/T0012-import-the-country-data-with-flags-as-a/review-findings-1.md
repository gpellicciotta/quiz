---
task: T0012
round: 1
verdict: approved
blocking: 0
reviewer: "@claude"
reviewed_at: 2026-12-26T17:45:44Z
reviewed_commit: "149260c"
base_commit: "3796132"
branch: task/T0012-import-the-country-data-with-flags-as-a
session: claude-20261226-2b0b77
session_agent: claude-code
session_created_at: 2026-12-26T17:42:54Z
---
# Review Findings: Task T0012 (Round 1)

## Summary
The work meets every goal and requirement of the technical specification.
Reviewer checks, all rerun independently on commit `149260c`:
- `python scripts/devops.py check` exited 0: markdown, ruff, and eslint passed; fast suite 317/317, slow suite 28/28.
- `node src/cli.js banks check countries` exited 0.
- `banks list` shows 249 items, 4 templates, a pool of 964 questions, and languages en, it, nl.
- `import-bank countries --dry-run` against the sibling checkout planned 241 files: 249 countries, 237 flags, 2 translations.
- An Italian quiz generated with `--tags europe --templates flag-to-name` (seed 5, 10 questions) held only European countries.
  - Media were `q01.svg` to `q10.svg`; the only alt text was `Bandiera`.
- `plan tasks validate T0012 --completion` passed.
- Screenshot `after-land-name-to-flag-open-player.png` shows four real flags and the Dutch question; the evidence is genuine.

The importer is clean and well tested:
- The mapping lives in pure, exported functions.
- Staging and the bank check protect the old bank when an import fails.
- The import date is kept on a clean rerun, so a rerun changes no file.
- `devops.py` defaults `--source` per bank.
- The tests cover all four cases the specification names, plus the Europe draw and the CLI.
- Leaving out the flags that duplicate another flag is a sound, documented **[Decided]** item.
- SOURCES.md records the source commit, the import date, both licenses with the full MIT text, and the unchecked-facts statement.

## Defects
None.

## Process Gaps
Non-blocking:
1. The Antarctic region cannot supply three same-region wrong answers for every template.
   - It has 5 items, 3 flags, and 2 capitals.
   - The generator then falls back to other regions, as designed in T0011.
   - Example (seed 1, `--tags antarctic`): "capital of French Southern and Antarctic Lands" offered Port Moresby and Luxembourg.
   - The specification line "Every template takes its wrong answers from the same region" therefore holds only where the data allows.
   - A follow-up could merge Antarctic into a neighbor group, or note the fallback in SOURCES.md or devops.md.
2. `bq` (Caribbean Netherlands) shows the same image as `nl`; the importer kept both.
   - The SVG paths are drawn in a different order, so the content comparison missed the pair.
   - The two are in different regions, so no generated question offers both today.
   - Still, the SOURCES.md and architecture-spec claim "no two items show the same flag" is inaccurate for this pair.
   - Adding `bq: 'nl'` to `LOOK_ALIKE_FLAGS` would make the claim true.
   - `mc`/`id` and `td`/`ro` differ only in shade; they are also in different regions.
3. `validation-proof.md` cites `node visual/shots.mjs`, but the companion `visual/` folder holds no `shots.mjs`.
   - The play-through script cannot be rerun from the evidence.
4. `docs/specs/architecture-spec.md` was changed without being declared; the Execution Log reports this openly.

## Required Rework
None.
