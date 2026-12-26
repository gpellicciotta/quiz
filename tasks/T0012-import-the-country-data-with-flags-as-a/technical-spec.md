## Technical Specifications

### Source
- Project: [country-study-help](https://github.com/gpellicciotta/country-study-help), a sibling checkout beside this repository.
- Read the source project only; never change it, and never read its `.env` file.
- `data/world-countries.json`: 249 countries from restcountries.com, version 3.1, enriched by that project.
- Fields used: `cca2`, `name.common`, `capital`, `region`, `independent`, `unMember`, `translations`, and `wikipedia`.
- `translations` holds `nld` and `ita`, each with `common` and `capital`; there is no French.
- Four countries have no capital, and three have several.
- `wikipedia` holds one link per country for `eng`, `nld`, and `ita`.
- `img/flags/4x3/`: one SVG per country, from the flag-icons project.
- `img/maps/`: 250 locator maps, 487 MB in total; they stay out of this task.

### Source Rule
- The user decided on 2026-12-26 that generated quizzes are exempt from the source rule in `AGENTS.md`.
- Each generated question still carries the Wikipedia link of its country, but nobody has to read those pages.
- State in the bank `SOURCES.md` that the facts come from the data set and were not checked one by one.
- The exception does not cover licenses: fetch and read those pages.

### Import Script
- Add the bank `countries` to the devops action `import-bank` of T0009.
- `--source` defaults to the sibling checkout `../country-study-help`; pass the path from a task worktree.
- The action runs `scripts/import-countries.js` with Node.js and returns its exit code.
- Support `--dry-run`, and replace `data/countries/` as a whole, as the traffic rules import does.
- Keep the mapping in pure functions that the tests call.

### Mapping
- One item per country: the id is the lowercase `cca2` code.
- Fields: `name`, `capital` (the first capital; left out when there is none), `region`, and `flag` (`flags/{{id}}.svg`).
- Tags: the lowercase region, `un-member` when `unMember` is true, and `independent` when `independent` is true.
- `source` is the English Wikipedia link; percent-encode it as the source has it.
- `bank.json` is English; `translations.nl.json` and `translations.it.json` hold `name` and `capital`.
- Templates: `flag-to-name`, `name-to-flag`, `name-to-capital`, and `capital-to-name`, each with four options.
- Every template takes its wrong answers from the same `region`.
- Write the template questions in English, Dutch, and Italian.

### Sources File
- Write `data/countries/SOURCES.md` with the source repository, its commit hash, and the import date.
- State the origin and the license of the country data and of the flags, each with a link that was fetched and read.
- Stop and report if a license does not allow copies in a public repository.

### Requirements
- `quiz banks check countries` exits 0, and `quiz banks list` shows 249 items and four templates.
- A quiz generated with `--tags europe --templates flag-to-name` holds only European flags and European wrong answers.
- No media file name and no alt text in a generated quiz names a country.
- Document the import in `docs/devops.md` and the bank in `README.md`.

### Declared Files
- scripts/devops.py
- docs/devops.md
- README.md
- AGENTS.md
- scripts/import-countries.js
- tests/import-countries.test.js
- tests/fixtures/countries-source/
- data/countries/

The size estimate leaves out the new files and folders at the end of this list.

### Tests
- Unit: the mapping turns a country with one capital, one without a capital, and one with several into valid items.
- Unit: the mapping writes the Dutch and Italian translations and the tags.
- Integration: the script imports a small fixture source into a temporary folder, and `checkBank` reports no problems.
- Integration: a second run over the same fixture leaves every file unchanged.

### Visual Verification
- Generate and play one quiz per template, in Dutch, through one closed question each.

Completion check: `node src/cli.js banks check countries`
Size estimate: 4 files, 80 lines
Size note: the task adds about 255 data and flag files, which the size lines do not count.
Mechanical command: `python scripts/devops.py import-bank countries`
Mechanical files: data/countries/**
