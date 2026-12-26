## Walkthrough & Validation
The interactive session of @claude-code did this work in the primary checkout.

### Failing Tests First
Command: `npx vitest run tests/draw-map.test.js tests/build-world-map.test.js tests/import-countries.test.js`, exit code 1.

```text
 FAIL  tests/build-world-map.test.js [ tests/build-world-map.test.js ]
Error: Cannot find module '../scripts/build-world-map.js' imported from C:/Dev-Projects/2026-kerstquiz/tests/build-world-map.test.js
 FAIL  tests/draw-map.test.js [ tests/draw-map.test.js ]
Error: Cannot find module '../scripts/draw-map.js' imported from C:/Dev-Projects/2026-kerstquiz/tests/draw-map.test.js
 FAIL  tests/import-countries.test.js [ tests/import-countries.test.js ]
Error: Cannot find module '../scripts/draw-map.js' imported from C:/Dev-Projects/2026-kerstquiz/tests/import-countries.test.js
 Test Files  3 failed (3)
      Tests  no tests
```

### World File
Command: `python scripts/devops.py build-world-map`, exit code 0, with the real download of the three layers.
`cmp` found no difference with the file built from a local copy of the layers.

```text
Wrote scripts/world-map.json with 250 shapes, 6.4 MB, from Natural Earth 5.1.2.
```

### Import
Command: `python scripts/devops.py import-bank countries`, exit code 0.

```text
Imported 249 countries, 237 flags, 249 maps, 6 templates, and 2 translations (nl, it) from C:/Dev-Projects/country-study-help into data/countries/.
```

### Full Check
Command: `python scripts/devops.py check`, exit code 0.

```text
[... 10 lines omitted ...]
Process ID: 22624
> quiz@2.1.0-pre lint
> eslint .
Command: "C:\Program Files\nodejs\npm.CMD" test
Process ID: 23760
> quiz@2.1.0-pre test
> vitest run
 RUN  v5.1.2 C:/Dev-Projects/2026-kerstquiz
 Test Files  12 passed (12)
      Tests  351 passed (351)
   Start at  21:52:12
   Duration  18.11s (tests 87%, import 10%, transform 3%)
Command: "C:\Program Files\nodejs\npm.CMD" run test:slow
Process ID: 32476
> quiz@2.1.0-pre test:slow
> vitest run --config vitest.slow.config.js
 RUN  v5.1.2 C:/Dev-Projects/2026-kerstquiz
 Test Files  2 passed (2)
      Tests  28 passed (28)
   Start at  21:52:31
   Duration  10.14s (tests 98%, transform 1%, import 1%)
No build step: the server runs from src/.
```

### Completion Check
Command: `node src/cli.js banks check countries`, exit code 0.

```text
countries: ok
```

### Screens
All 249 maps were looked at on contact sheets after the import.
Two generated quizzes were played to the end of question 1 in Chrome, before with v2.0.0 and after with this change.
Command: `node shots.mjs . {{playwright-core}} visual after quizzes/check-maps.md quizzes/check-choose.md`, exit code 0.

```text
start -> 200
Vraag 1: Anna A -> 200, Bram B -> 200
check-maps open presenter: {"question":"Vraag 1","boxes":4,"images":["q01.webp:Kaart:loaded"],"correct":0}
check-maps open moderator: {"question":"Vraag 1 van 4","boxes":0,"images":[],"correct":0}
check-maps open player: {"question":"Vraag 1","boxes":4,"images":["q01.webp:Kaart:loaded"],"correct":0}
check-maps closed presenter: {"question":"Vraag 1","boxes":4,"images":["q01.webp:Kaart:loaded"],"correct":1}
check-maps closed moderator: {"question":"Vraag 1 van 4","boxes":0,"images":[],"correct":0}
check-maps closed player: {"question":"Vraag 1","boxes":4,"images":["q01.webp:Kaart:loaded"],"correct":1}
Browser problems: none
CLI exit code: 0
start -> 200
Vraag 1: Anna A -> 200, Bram B -> 200
check-choose open presenter: {"question":"Vraag 1","boxes":4,"images":["q01-a.webp:Kaart:loaded","q01-b.webp:Kaart:loaded","q01-c.webp:Kaart:loaded","q01-d.webp:Kaart:loaded"],"correct":0}
check-choose open moderator: {"question":"Vraag 1 van 4","boxes":0,"images":[],"correct":0}
check-choose open player: {"question":"Vraag 1","boxes":4,"images":["q01-a.webp:Kaart:loaded","q01-b.webp:Kaart:loaded","q01-c.webp:Kaart:loaded","q01-d.webp:Kaart:loaded"],"correct":0}
check-choose closed presenter: {"question":"Vraag 1","boxes":4,"images":["q01-a.webp:Kaart:loaded","q01-b.webp:Kaart:loaded","q01-c.webp:Kaart:loaded","q01-d.webp:Kaart:loaded"],"correct":1}
check-choose closed moderator: {"question":"Vraag 1 van 4","boxes":0,"images":[],"correct":0}
check-choose closed player: {"question":"Vraag 1","boxes":4,"images":["q01-a.webp:Kaart:loaded","q01-b.webp:Kaart:loaded","q01-c.webp:Kaart:loaded","q01-d.webp:Kaart:loaded"],"correct":1}
Browser problems: none
CLI exit code: 0
```

- Before, map to name: [presenter](visual/before-check-maps-open-presenter.png), [player](visual/before-check-maps-open-player.png).
- After, map to name: [presenter](visual/after-check-maps-open-presenter.png), [player](visual/after-check-maps-open-player.png).
- Before, name to map: [presenter](visual/before-check-choose-open-presenter.png), [player](visual/before-check-choose-open-player.png).
- After, name to map: [presenter](visual/after-check-choose-open-presenter.png), [player](visual/after-check-choose-open-player.png).
- After, closed: [presenter](visual/after-check-choose-closed-presenter.png), [moderator](visual/after-check-choose-closed-moderator.png).

The two sets show different countries, because four more items with a map change the seeded draw.
