## Technical Specifications

### Context
- `NOT_MAPS` in `scripts/import-countries.js` leaves out the maps of `ai`, `tc`, `vg`, and `yt`.
- The import reads its maps from the country-study-help project, which is read-only for this project.
- `scripts/country-map-credits.json` holds the Commons file, author, and license per map.
- A credit counts only when the SHA-1 of the source map matches, so a new map needs its own credit.

### Requirements
- Each map shows where the country lies, highlights only that country, and contains no name of it.
- Each map differs from the other maps, so that `name-to-map` keeps one correct answer.
- Look first at the globe and region maps by TUBS on Commons, which the bank already uses for `bl` and `bm`.
- Accept only a free license or the public domain, read on the Commons page of the file.
- When no file fits, derive a map from a free base map, and credit the base map and the change.
- Keep the four SVG files in `scripts/country-maps/{{id}}.svg`; the import uses them before those of the source project.
- Remove the four countries from `NOT_MAPS`, so that `import-bank countries` stays repeatable without network access.
- Keep every map within the existing limits of 600 pixels wide and 250 KB.
- State in `SOURCES.md` that these four maps do not come from the source project.

### Access to Wikimedia
- Wikimedia refuses scripts that send a browser User-Agent, and asks for an honest name with contact details.
- On 2026-12-26 the user approved `quiz-map-credits-bot` with the repository URL for looking up the map credits.
- Suspend the task and ask the user when the work needs more than looking up and downloading these four maps.
- Send one request at a time, below five per second, and honor `Retry-After`.

### Declared Files
- scripts/import-countries.js
- scripts/country-map-credits.json
- tests/import-countries.test.js
- docs/devops.md
- data/countries/SOURCES.md
- data/countries/bank.json

### Tests
- Unit: the import prefers a map in `scripts/country-maps/` over the source map, and credits it.
- Integration: the import of the fixture source with one own map writes a bank that `checkBank` accepts.

### Visual Verification
- Play a `map-to-name` question for each of the four countries on the presenter screen and the player page.

Completion check: `node src/cli.js banks check countries`
Size estimate: 6 files, 150 lines
Mechanical command: `python scripts/devops.py import-bank countries`
Mechanical files: data/countries/**
