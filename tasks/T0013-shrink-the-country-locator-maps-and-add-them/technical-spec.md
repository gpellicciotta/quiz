## Technical Specifications

### Context
- T0012 imported the country data with flags; the maps stayed out because of their size.
- The maps are SVG locator maps from Wikipedia, in `img/maps/` of the country-study-help project.

### Requirements
- Compare at least two ways to shrink the maps, such as simplified SVG and a raster format at a fixed width.
- Measure the total size and judge the quality of each on five maps, including a small island state.
- Propose a size budget for all maps together and get the user's agreement before the full run.
- Add no runtime dependency; a development dependency or an external tool needs the user's agreement.
- Extend `scripts/import-countries.js` with the map step, so the import stays repeatable.
- Add the field `map` to the items and the templates `map-to-name` and `name-to-map`.
- Record the origin and the license of the maps in `data/countries/SOURCES.md`, with a link that was fetched and read.

### Declared Files
- scripts/import-countries.js
- tests/import-countries.test.js
- docs/devops.md
- README.md
- data/countries/media/maps/

The size estimate leaves out the new files and folders at the end of this list.

### Tests
- Unit: the mapping adds the `map` field when a shrunk map exists and leaves it out otherwise.
- Integration: the import of a fixture source with one map writes a bank that `checkBank` accepts.

### Visual Verification
- Generate and play a `map-to-name` quiz on the presenter screen and the player page.

Completion check: `node src/cli.js banks check countries`
Size estimate: 4 files, 150 lines
Mechanical command: `node scripts/import-countries.js --source {{path-to-country-study-help}}`
Mechanical files: data/countries/**
