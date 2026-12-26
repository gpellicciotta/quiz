---
task: T0011
round: 1
verdict: approved
blocking: 0
reviewer: "@claude"
reviewed_at: 2026-12-26T17:09:04Z
reviewed_commit: "00e91df"
base_commit: "e478001"
branch: task/T0011-add-items-and-templates-to-the-bank-format
session: claude-20261226-ff388d
session_agent: claude-code
session_created_at: 2026-12-26T17:06:28Z
---
# Review Findings: Task T0011 (Round 1)

## Summary
The work meets every goal and technical specification point.
- `src/banks.js` checks items, templates, field kinds, placeholders, and translations, with clear messages.
- `src/generate.js` builds the pool from written questions and pairs.
  - It picks wrong answers from the same `distractors` group first, then from the other items.
  - Answers never repeat, an item is asked once unless the pool is short, and the seed fixes the draw.
- `--templates` passes through `devops.py` and `generate-quiz.js`.
- `quiz banks list` shows the item count, the template count, and the pool size; `--verbose` and JSON list each template.
- The tests cover every rule in the specification with a failing variant, plus the integration scenario.

Evidence checked by the reviewer:
- `python scripts/devops.py check` passed: lint clean, 293 fast and 28 slow tests.
- `plan tasks validate --completion T0011` passed.
- `node src/cli.js banks check` reports `belgian-traffic-rules: ok`.
- The generators of `main` and this branch wrote identical quizzes for `belgian-traffic-rules`:
  - `--seed 7 --length 15`.
  - `--seed 99 --language fr --length all`.
- The red evidence (81 fast and 3 slow failures) is recorded in `red-fast.txt` and `red-slow.txt`.

## Defects
None.

## Process Gaps
Non-blocking:
1. `--tags` matches the item tags and the template tags of a pair, but the specification names only the item tags.
   The behavior is a superset, recorded as `[Decided]`, and documented in question-bank-format.md and devops.md.
2. `--templates` also drops written questions; the specification leaves this open.
   It is recorded as `[Decided]` and documented.
3. The default text of `quiz banks list` gives a template count, and only `--verbose` names the templates.
   JSON always lists them, so the "shows the templates" criterion is met in substance.
4. `banks check` validates distinct `ask` values only in the bank language.
   A translation that leaves out items can leave a template short of options in that language.
   Those pairs then drop out of the pool silently, and `banks list` counts the pool only in the bank language.
   The current fixtures and data are not affected; consider a warning when T0012 adds the country data.
5. The diff (23 files, about 1200 added lines) far exceeds the estimate (10 files, 390 lines).
   It also touches undeclared files; both are recorded in the Execution Log.

## Required Rework
None.
