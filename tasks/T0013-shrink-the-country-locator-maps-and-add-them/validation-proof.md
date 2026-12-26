## Walkthrough & Validation

### Summary
- `scripts/import-countries.js` shrinks each SVG map in `img/maps/` to a WebP image 600 pixels wide, using `sharp`.
- Items with a shrunk map get `map: { file: "maps/{{id}}.webp" }`; the templates `map-to-name` and `name-to-map` use it.
- `yt.svg` shows a coat of arms, so `yt` gets no map; `SOURCES.md` lists it under Left-Out Maps.
- `replaceDirectory` swaps the bank folder in safely and retries renames that Windows refuses.
- `sharp` is the one new development dependency; there is no new runtime dependency.

### Comparison of Shrinking Methods
Scratch scripts in the gitignored `work/compare/`.
Command: `METHODS=... node sharp-compare.mjs {{source}}/img/maps out be dk hm li tv az` (exit code 0).

```text
be be  309768  webp-400=19188 (182 ms)  webp-600=35516 (176 ms)  png8-600=85884 (193 ms)  png8-400=48461 (145 ms)
dk dk  8856688  webp-400=16174 (395 ms)  webp-600=29762 (383 ms)  png8-600=74116 (406 ms)  png8-400=43023 (341 ms)
hm hm  9451159  webp-400=6308 (827 ms)  webp-600=11260 (935 ms)  png8-600=19789 (945 ms)  png8-400=11864 (862 ms)
li li  8210834  webp-400=11806 (3354 ms)  webp-600=21042 (3341 ms)  png8-600=42979 (3370 ms)  png8-400=25217 (3327 ms)
tv tv  687446  webp-400=10830 (208 ms)  webp-600=20572 (274 ms)  png8-600=51360 (353 ms)  png8-400=30262 (301 ms)
az az  455427  webp-400=16712 (225 ms)  webp-600=26882 (355 ms)  png8-600=60565 (423 ms)  png8-400=37825 (242 ms)
```

Simplified SVG with svgo (`node compare.mjs {{source}}/img/maps out be dk hm li tv`, exit code 0):

```text
be  309768  svgo-p1=171891 (1306 ms)  svgo-p0=107849 (893 ms)  png-600=170937 (808 ms)  png-400=94113 (202 ms)
dk  8856688  svgo-p1=476002 (4441 ms)  svgo-p0=134849 (1750 ms)  png-600=141625 (378 ms)  png-400=80499 (293 ms)
hm  9451159  svgo-p1=2076335 (16250 ms)  svgo-p0=955836 (7317 ms)  png-600=59077 (1207 ms)  png-400=35580 (1299 ms)
li  8210834  svgo-p1=4581767 (5430 ms)  svgo-p0=4580061 (5406 ms)  png-600=82590 (611 ms)  png-400=48207 (470 ms)
tv  687446  svgo-p1=131795 (926 ms)  svgo-p0=63793 (582 ms)  png-600=168563 (255 ms)  png-400=94851 (177 ms)
```

The `png-*` columns above come from resvg-js 2.6.2, which panicked on `az.svg` in the full run and was dropped.
All 250 maps with sharp (`METHODS=webp-400,webp-600,png8-600`, exit code 0):

```text
maps=250 original=510028971
webp-400: total=3361330 average=13445 max=29208 (ax)
webp-600: total=6196038 average=24784 max=55654 (ax)
png8-600: total=14369662 average=57479 max=100364 (ax)
```

- Chosen: WebP at 600 pixels, quality 80; svgo fails the 250 KB limit (`li` 4.6 MB).
- Quality: `be`, `dk`, `hm`, `li`, and the island state `tv` were viewed; the `tv` circle stays clear.
- A contact sheet of all 250 renders showed every map drawn; `yt` is a coat of arms.

### Failing Tests First
Command: `npx vitest run tests/import-countries.test.js` (exit code 1).

```text
 FAIL  tests/import-countries.test.js > mapCountry > adds the map field when a shrunk map exists, and leaves it out otherwise
AssertionError: expected { name: 'Belgium', …(3) } to deeply equal { name: 'Belgium', …(4) }
 FAIL  tests/import-countries.test.js > TEMPLATES > asks for the country by flag, capital, and map, and for the flag, capital, and map by country
AssertionError: expected [ Array(4) ] to deeply equal [ Array(6) ]
 FAIL  tests/import-countries.test.js > TEMPLATES > shows the map and asks the name, or names the country and asks the map
AssertionError: expected undefined to match object { tags: [ 'map' ], show: 'map', …(1) }
 FAIL  tests/import-countries.test.js > shrinkMap > renders an SVG map as a WebP image of the fixed width within the size limit
TypeError: shrinkMap is not a function
 FAIL  tests/import-countries.test.js > shrinkMap > renders an SVG map saved as UTF-16 with a byte order mark
TypeError: shrinkMap is not a function
 FAIL  tests/import-countries.test.js > shrinkMap > gives the same bytes for the same map, so that a rerun changes nothing
TypeError: shrinkMap is not a function
 FAIL  tests/import-countries.test.js > shrinkMap > rejects a file that is no SVG image and names it
TypeError: shrinkMap is not a function
 FAIL  tests/import-countries.test.js > buildSources > records the origin and the license of the maps, a fetched Commons link, and the items without a map
AssertionError: expected '# Sources of the Countries Bank\nThe …' to contain '## Maps'
 FAIL  tests/import-countries.test.js > importBank > imports the fixture source into a bank that passes the check
AssertionError: expected { items: 11, flags: 9, …(2) } to deeply equal { items: 11, flags: 9, maps: 1, …(2) }
 FAIL  tests/import-countries.test.js > importBank > imports the one map of the fixture source as a shrunk map that only its item names
AssertionError: expected [] to deeply equal [ 'media/maps/be.webp' ]
 FAIL  tests/import-countries.test.js > importBank > generates a map-to-name quiz that shows the map without naming the country in its file name
GenerateError: The bank "countries" has no template "map-to-name"; use one of flag-to-name, name-to-flag, name-to-capital, capital-to-name.
 FAIL  tests/import-countries.test.js > the import script > reports the planned files and counts on a dry run
AssertionError: expected 'Dry run: the import would replace C:/…' to match /1 map\b/
      Tests  12 failed | 21 passed (33)
```

The fixture later grew from one map to four: `name-to-map` needs four different maps to pass `checkBank`.

The first full import deleted the old bank and then failed with `EPERM` on the rename.
Tests for `replaceDirectory`, same command (exit code 1):

```text
     × moves the staged folder into place and removes the old one 74ms
     × retries a rename that Windows refuses for a moment 17ms
     × keeps the old folder when the staged folder cannot be moved into place 48ms
     × moves the staged folder into place when there is no old folder 31ms
TypeError: replaceDirectory is not a function
      Tests  4 failed | 33 passed (37)
```

After the change, same command (exit code 0):

```text
 Test Files  1 passed (1)
      Tests  37 passed (37)
```

### Import with Maps
Command: `python scripts/devops.py import-bank countries --source {{country-study-help}}` (exit code 0).

```text
Imported 249 countries, 237 flags, 248 maps, 6 templates, and 2 translations (nl, it) from C:/Dev-Projects/country-study-help into data/countries/.
```

Size: `du -cb data/countries/media/maps/*.webp | tail -1` reports `6134856 total`; the largest map, for item `ax`, has 55,654 bytes.
A second run compared the MD5 hash of every bank file: `diff work/hash1.txt work/hash2.txt` printed nothing and `IDENTICAL`.

Completion check: `node src/cli.js banks check countries` (exit code 0).

```text
countries: ok
```

### Full Check
Command: `python scripts/devops.py check` (exit code 0).

```text
All 14 markdown files passed linting.
All checks passed!
2 files already formatted
 Test Files  10 passed (10)
      Tests  330 passed (330)
 Test Files  2 passed (2)
      Tests  28 passed (28)
No build step: the server runs from src/.
```

### Visual Check and Play-Through
Command: `node visual/shots.mjs {{root}} {{playwright-core-dir}} visual before|after {{quiz-files}}` (exit code 0 for both).
- The script starts the real CLI, `node src/cli.js serve`, on a free port other than 2512, once per quiz.
- It passes `--state-file` in a temporary folder and stops the CLI by typing `q`.
- Two players join; the moderator plays question 1 to closed, with screenshots while open and once closed.
- `before` ran on `git archive 931eecf src scripts data/countries package.json`, `after` on the task worktree.
- Before, `generate countries --templates map-to-name` exited 2: `The bank "countries" has no template "map-to-name"`.
- So the before run plays the `flag-to-name` quiz, which is identical before and after.

Output of the `after` run, `visual/after.txt`:

```text
$ node src\cli.js serve work/quizzes-after/land-map-to-name.md --port 63979 --state-file {{temp}}\quiz-t0013-state-Usc2eR\state.json --moderator-pin 4321 --new-game
CLI PID: 31852
start -> 200
Vraag 1: Anna A -> 200, Bram B -> 200
land-map-to-name open presenter: {"question":"Vraag 1","boxes":4,"images":["q01.webp:Kaart:loaded"],"correct":0}
land-map-to-name open moderator: {"question":"Vraag 1 van 5","boxes":0,"images":[],"correct":0}
land-map-to-name open player: {"question":"Vraag 1","boxes":4,"images":["q01.webp:Kaart:loaded"],"correct":0}
land-map-to-name closed presenter: {"question":"Vraag 1","boxes":4,"images":["q01.webp:Kaart:loaded"],"correct":1}
land-map-to-name closed moderator: {"question":"Vraag 1 van 5","boxes":0,"images":[],"correct":0}
land-map-to-name closed player: {"question":"Vraag 1","boxes":4,"images":["q01.webp:Kaart:loaded"],"correct":1}
Browser problems: none
CLI exit code: 0
$ node src\cli.js serve work/quizzes-after/land-name-to-map.md --port 50267 --state-file {{temp}}\quiz-t0013-state-w2joym\state.json --moderator-pin 4321 --new-game
CLI PID: 28048
start -> 200
Vraag 1: Anna A -> 200, Bram B -> 200
land-name-to-map open presenter: {"question":"Vraag 1","boxes":4,"images":["q01-a.webp:Kaart:loaded","q01-b.webp:Kaart:loaded","q01-c.webp:Kaart:loaded","q01-d.webp:Kaart:loaded"],"correct":0}
[... 4 lines omitted: the other screens, with the same four loaded maps ...]
land-name-to-map closed player: {"question":"Vraag 1","boxes":4,"images":["q01-a.webp:Kaart:loaded","q01-b.webp:Kaart:loaded","q01-c.webp:Kaart:loaded","q01-d.webp:Kaart:loaded"],"correct":1}
Browser problems: none
CLI exit code: 0
[... 12 lines omitted: the flag-to-name quiz, ending in "Browser problems: none" and "CLI exit code: 0" ...]
```

No screen marked a correct answer while a question was open (`"correct":0`).
`processes list --cwd {{worktree}}` afterwards showed no server process left.

### Screenshots
- Country by map: [presenter, open](visual/after-land-map-to-name-open-presenter.png), [player, open](visual/after-land-map-to-name-open-player.png).
- Map by country: [presenter, closed](visual/after-land-name-to-map-closed-presenter.png), [player, open](visual/after-land-name-to-map-open-player.png).
- Flag to country, player open: [before](visual/before-land-flag-to-name-open-player.png), [after](visual/after-land-flag-to-name-open-player.png).
- Flag to country, presenter closed: [before](visual/before-land-flag-to-name-closed-presenter.png), [after](visual/after-land-flag-to-name-closed-presenter.png).
- Each quiz has open and closed shots on all three screens in `visual/`.
