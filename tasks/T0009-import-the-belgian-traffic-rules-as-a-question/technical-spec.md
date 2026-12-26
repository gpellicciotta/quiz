## Technical Specifications

### Source
- Project: [verkeersregels-quiz](https://github.com/gpellicciotta/verkeersregels-quiz), a sibling checkout beside this repository.
- Read the source project only; never change it.
- `data/questions.json`: 353 questions with `id`, `type`, `category`, `question`, `options`, `correctIndex`, `explanation`, and `source`.
- Optional fields: `sign` (202), `image` (55), `since` (45), `signTitle`, and `signExplanation`.
- Types: `recognize` 197, `identify` 12, `rule` 89, `situation` 55.
- Options: 298 questions have four, and the 55 situation questions have three.
- The 12 `identify` questions have four sign images as options.
- `data/translations.{{fr|de|en|it}}.json`: per question id `question`, `options`, and `explanation`.
- `assets/signs/`: 197 SVG files, 2.9 MB. `assets/situations/`: 55 JPEG files, 6.7 MB.
- `data/SOURCES.md` lists the source and the license of every sign and photo.

### Import Script
- The user decided on 2026-12-26 that the import is an action of `scripts/devops.py`, not a separate script to run.
- Add the action `import-bank {{bank}} [--source {{path}}] [--dry-run]` to `scripts/devops.py`, with the bank `belgian-traffic-rules`.
- `--source` defaults to the sibling checkout `../verkeersregels-quiz`; a task worktree sits elsewhere, so pass the path there.
- A missing source folder is an error that names the path and `--source`.
- The action stays thin: it runs `scripts/import-traffic-rules.js` with Node.js and returns its exit code.
- Keep the logic in JavaScript, so that it shares `src/banks.js` and the Vitest suite.
- Support `--dry-run`, which reports the planned files and counts and writes nothing.
- The script replaces `data/belgian-traffic-rules/` as a whole, so a second run with the same source changes nothing.
- Keep the mapping in pure functions that the tests call; keep file access at the edges.
- Extend `eslint.config.js` so that `scripts/*.js` is linted.

### Mapping
- `id` stays; `tags` holds the `type`, the `category`, and `since-{{year}}` when `since` is present.
- `question`, `options`, `explanation`, and `source` stay; `correctIndex` becomes `correct`.
- `sign` becomes `media` with the file `signs/{{name}}.svg`; `image` becomes `media` with the file `situations/{{name}}.jpg`.
- The sign options of an `identify` question become image options.
- Write file names in lowercase.
- Give every media object a neutral alt text that does not name the sign, in each of the five languages.
- The four translation files become `translations.{{language}}.json` in the bank format.
- Leave `signTitle` and `signExplanation` out; a later carousel task imports them as items.

### Sources File
- Write `data/belgian-traffic-rules/SOURCES.md` with the source repository, its commit hash, and the import date.
- Copy the license statement of the signs and the two attribution tables of the photos from the source `SOURCES.md`.
- Name the two signs without a matched source, `C6.svg` and `C31a.svg`, as the source does.
- The 40 photos from De Grote Verkeerstoets rest on the educational-use exception that the source project claims.
- The user chose on 2026-12-26 to add the data here; keep that attribution and state the reliance plainly.

### Requirements
- `quiz banks check belgian-traffic-rules` exits 0.
- `quiz banks list` shows 353 questions and the languages `nl`, `fr`, `de`, `en`, and `it`.
- The tag counts match the type counts above.
- Document the import in `docs/devops.md` and the bank in `README.md`.

### Declared Files
- eslint.config.js
- scripts/devops.py
- docs/devops.md
- README.md
- AGENTS.md
- scripts/import-traffic-rules.js
- tests/import-traffic-rules.test.js
- tests/fixtures/traffic-rules-source/
- data/belgian-traffic-rules/

The size estimate leaves out the new files and folders at the end of this list.

### Tests
- Unit: the mapping turns one question of each type into a valid bank question, including a three-option and an image-option question.
- Unit: the mapping turns a translation entry into the bank format and lowercases media paths.
- Integration: the script imports a small fixture source into a temporary folder, and `checkBank` reports no problems.
- Integration: a second run over the same fixture leaves every file unchanged.
- Integration: record the output of the devops action for `--dry-run` and for a missing source folder.

Completion check: `node src/cli.js banks check belgian-traffic-rules`
Size estimate: 5 files, 120 lines
Size note: the task adds about 260 data and media files, 10 MB in total, which the size lines do not count.
Mechanical command: `python scripts/devops.py import-bank belgian-traffic-rules`
Mechanical files: data/belgian-traffic-rules/**
