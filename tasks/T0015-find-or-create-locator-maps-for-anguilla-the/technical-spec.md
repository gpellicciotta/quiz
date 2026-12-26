## Technical Specifications

### Context
- [study.md](study/study.md) recommends the approach and holds a working prototype.
- `scripts/import-countries.js` shrinks 245 Wikipedia maps today and credits them through `scripts/country-map-credits.json`.

### Requirements
- The devops action `build-world-map` writes `scripts/world-map.json` from Natural Earth 5.1.2.
  - It downloads the three pinned layers into `work/`, or reads them from `--source {{folder}}`.
  - It checks the SHA-256 of each layer, and supports `--dry-run`.
- `scripts/draw-map.js` draws the map of one country from that file, without network access.
  - All colors stand together in one exported constant, and a check in the tests uses that constant.
  - The image contains no text, and the same input gives the same bytes.
- `import-bank countries` draws a map for every item with a shape, and no longer reads `img/maps/`.
- Remove the shrinking, the credits file, and the list of unusable maps, with their tests and fixtures.
- `SOURCES.md` names Natural Earth, its version, its license, and the choice for disputed borders.
- Keep Crimea with Ukraine, and Kosovo and Western Sahara as separate shapes.
- New packages are development dependencies only: `d3-geo` and the `topojson` packages.
- Do not change the two existing quizzes, the server, or the screens.

### Declared Files
- scripts/import-countries.js
- scripts/devops.py
- tests/import-countries.test.js
- package.json
- docs/devops.md
- docs/specs/architecture-spec.md
- README.md
- AGENTS.md
- CHANGELOG.md
- scripts/draw-map.js
- scripts/build-world-map.js
- scripts/world-map.json
- tests/draw-map.test.js
- tests/build-world-map.test.js

### Tests
- Unit: every country of the bank has a shape, disputed places belong to the documented country, and no area is lost.
- Unit: a drawn map has the fixed size, shows the highlight color, holds no text, and is repeatable.
- Integration: the import of the fixture source writes a bank with drawn maps that `checkBank` accepts.

### Visual Verification
- Look at a contact sheet of all maps.
- Play a `map-to-name` and a `name-to-map` question on the presenter screen, the moderator page, and the player page.

Completion check: `node src/cli.js banks check countries`
Size estimate: 8 files, 700 lines
Size note: the drawing replaces the shrinking and its credits, and a split would leave the bank without maps in between.
Combined task: the world file, the drawing, and the import have no use on their own.
Mechanical command: `python scripts/devops.py import-bank countries`
Mechanical files: data/countries/**
