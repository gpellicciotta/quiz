# Architecture Specification
How the parts of the quiz work together, how they communicate, and where they keep data.
The [web-ui-spec.md](web-ui-spec.md) describes the screens, and the [rest-api-spec.md](rest-api-spec.md) describes the HTTP interface.

---

## Overview
- One Node.js process on one computer serves everything: the pages, the HTTP interface, and the game.
- Three kinds of browser clients connect over the home wifi network: one presenter, one moderator, and the players.
- The server owns the game; the browsers only draw the view that the server sends them.
- The project has no database, no accounts, no internet dependency, and no build step.

---

## Architectural Principles
- Server authority: the server alone holds the game and the correct answers, and it grades every question.
- A view per role: each screen receives only what its role may see at that moment.
- Pure rules: the game rules are pure functions on plain data, tested without a server.
- Push, not poll: the server pushes a new view to every screen as soon as the game changes.
- Recoverable: the server saves the game after every change, and screens reconnect by themselves.
- Small: the server has one runtime dependency, and the pages use plain HTML, CSS, and ES modules.

---

## System Diagram
```text
+----------------------------------------------------------------+
|                 Browsers on the home network                   |
|  +---------------+   +-----------------+   +----------------+  |
|  |   Presenter   |   |    Moderator    |   |    Players     |  |
|  |  big screen   |   |      phone      |   |     phones     |  |
|  +-------+-------+   +--------+--------+   +--------+-------+  |
+----------|--------------------|---------------------|----------+
           | views: server-sent events (GET /api/events)
           | actions: JSON over HTTP POST (/api/join, /api/answer, /api/moderator)
           v                    v                     v
+----------------------------------------------------------------+
|                 Quiz server (one Node.js process)              |
|  +----------------------------------------------------------+  |
|  | cli.js: arguments, logging, start and stop               |  |
|  +----------------------------+-----------------------------+  |
|  | server.js: pages, assets, media, QR code, actions, events|  |
|  +----------------------------+-----------------------------+  |
|  | game.js: rules, grading, ranking, one view per role      |  |
|  +----------------------------+-----------------------------+  |
|  | quizzes.js and questions.js: catalog and markdown parser |  |
|  +-------------+-------------------------------+------------+  |
+----------------|-------------------------------|---------------+
                 | reads at start                | writes after every change
                 v                               v
        quizzes/{{quiz}}.md             work/games/{{quiz}}.json
        quizzes/{{quiz}}/: media, read per request
```

---

## Components

### Command Line
- [cli.js](../../src/cli.js) parses the arguments and offers the `serve`, `export`, `list`, `banks`, `help`, and `version` subcommands.
- `quiz serve {{quiz}}` loads one quiz, starts the server, and prints the three addresses, the join code, and the PIN.
  - Without a quiz, the server has no game and no state file until the moderator chooses one.
- [network.js](../../src/network.js) picks the home network address that phones can reach, preferring `192.168.*` over virtual adapters.
- [logger.js](../../src/logger.js) writes log entries to the console and, with `--log-file`, to a file.
- Typing `q` and Enter stops the server gracefully, as do `SIGINT` and `SIGTERM`.

### Quiz Catalog and Parser
- [quizzes.js](../../src/quizzes.js) lists the markdown files in [quizzes/](../../quizzes/) and loads one by name.
- [questions.js](../../src/questions.js) parses a file into a title and a list of slides, per the [quiz format](quiz-format.md).
- A slide is an info slide or a question slide with answers, the correct letter, and its points.
- The parser turns a local image reference into `/media/{{file}}` and reads no files.
- Loading or listing a quiz fails when its media folder lacks a local image that a question or answer names.
- The game rules handle two to six answers per question; the quiz format yields four.
- The server parses the quiz at start, and again when the moderator chooses one, and keeps the slides in memory.
- `createLibrary` offers the valid quizzes to the moderator, loads them by exact name, and stores uploads.
  - An upload must parse, have a kebab-case name, name no local images, and not exist yet.

### PDF Export
- [pdf-document.js](../../src/pdf-document.js) renders the questions or the answers as one self-contained HTML page, as a pure function.
  - The questions document gets each question without its correct answer, extra facts, and source.
  - The answers document lists the title, the correct answer, and the explanations of each question in one row.
  - A script in the page zooms a long question out until it fits on its landscape A4 page.
- [pdf.js](../../src/pdf.js) embeds the images and prints the HTML with an installed Chrome or Edge in headless mode.
- The browser is an external program, so the export adds no package; the server does not need it.

### Question Banks
- A question bank is a pool of questions, larger than one game, in a folder below `data/`.
- A bank holds written questions, items with templates that turn them into questions, or both.
- [banks.js](../../src/banks.js) lists, checks, and loads banks, per the [question bank format](question-bank-format.md).
- A bank holds one `bank.json`, its translation files, a `media/` folder, and `SOURCES.md`.
- `quiz banks list` and `quiz banks check` report on the banks; no route uses them yet.
- [import-traffic-rules.js](../../scripts/import-traffic-rules.js) generates the `belgian-traffic-rules` bank from verkeersregels-quiz.
  - The `import-bank` action of [devops.py](../../scripts/devops.py) runs it; pure functions map the source data.
- [import-countries.js](../../scripts/import-countries.js) generates the `countries` bank from country-study-help in the same way.
  - It leaves out a flag that another item shows too, so every flag question has one correct answer.
  - It draws the locator map of each item with [draw-map.js](../../scripts/draw-map.js), as an SVG that `sharp` turns into WebP.
  - The map shows the country in its region, a small globe, and a magnifier or a ring for a tiny country.
  - [build-world-map.js](../../scripts/build-world-map.js) writes the shapes from Natural Earth data to [world-map.json](../../scripts/world-map.json).
  - The drawing packages `d3-geo`, `topojson-*`, and `sharp` are development dependencies; the server needs none of them.
  - Git stores the files below `data/*/media/` as binary, byte for byte, so their recorded hashes stay valid.
- [replace-directory.js](../../scripts/replace-directory.js) swaps a new bank folder in for both imports, after the bank check passes.
  - The old folder waits beside it as `.{{bank}}-old`, and moves back when Windows refuses the swap.
- [generate.js](../../src/generate.js) draws a quiz from a bank and writes it as quiz markdown, as pure functions.
  - A seeded generator picks the questions and shuffles their answers, so a seed repeats a draw.
  - A template question takes its wrong answers from other items, first from items with the same `distractors` value.
  - It parses each question back and refuses bank text that the quiz format would change.
  - It names each media copy `q{{nn}}` or `q{{nn}}-{{letter}}`, so no file name reveals an answer.
- [generate-quiz.js](../../scripts/generate-quiz.js) reads the options, loads the bank, and writes the quiz and its media folder.
  - The `generate` action of [devops.py](../../scripts/devops.py) runs it; the server plays the result as an ordinary quiz.

### Game Rules
- [game.js](../../src/game.js) holds all rules as pure functions on one plain game object.
- A game moves through the stages `lobby`, `running`, and `finished`.
- A question slide moves through the phases `show`, `open`, and `closed`; an info slide has no phase.
- `advance` moves the game one step: start, open the question, close the question, next slide, or finish.
- With a time limit, opening a question sets `closesAt`; `closeExpired` closes it once that moment has passed.
- An answer after `closesAt` is refused, even when the timer of the server still has to fire.
- `reopenPrevious` opens the question before the current slide again and deletes the answers to it.
  - `returnTo` keeps where the game was; after the question closes, `advance` returns there.
  - A question that was open at that moment is shown again, without its answers.
  - Only one question can be reopened at a time.
- A question counts for the score once it is closed; tied players share a rank.
- `presenterView`, `playerView`, and `moderatorView` build what each role may see.

### HTTP Server
- [server.js](../../src/server.js) uses the built-in `node:http` module and listens on IPv4 and IPv6.
- It serves the three pages, their assets, and the join QR code as an SVG image.
- It serves the image files in the media folder of the quiz at `/media/{{file}}`, and nothing outside it.
- It accepts actions as JSON `POST` requests and applies them to the game through the game rules.
- It keeps one open event stream per connected screen and pushes views over it.
- It keeps one timer for the open question; every change of the game replaces or clears that timer.
- The time limit comes from `--time-limit`, else from the front matter of the quiz, else there is none.
- Choosing another quiz replaces the slides, media folder, language, theme, time limit, and state file together.
- The `qrcode-generator` package draws the QR code and is the only runtime dependency.

### Web Pages
- [src/web/](../../src/web/) holds one HTML page per role and one ES module per page.
- [common.js](../../src/web/assets/common.js) shares the DOM helpers, the event stream client, the answer grid, and the ranking list.
- The server sends the files as they are; nothing bundles, compiles, or minifies them.

---

## Communication

### Views: Server to Browser
- Each screen opens one server-sent events stream with `GET /api/events` and its role.
- The server sends the full view for that role as one JSON message, not a difference.
- After every game change, the server builds each client's view again and sends it only when it changed.
- A comment line every 20 seconds keeps idle connections open.
- The browser reconnects after 2 seconds, and again when a sleeping phone shows the page.
- A reconnecting screen needs no catch-up, because the first message is always the complete current view.

### Actions: Browser to Server
- A screen sends an action as a JSON `POST` request and gets a small JSON reply.
- The reply only confirms or rejects; the new state arrives over the event stream.
- A rejected action carries a machine-readable error code that the page turns into a message in the language of the game.

### Sequence of One Question
```text
Moderator            Server                      Presenter and players
    | POST next (open)  |                                 |
    |------------------>| phase: show -> open             |
    |<-- { ok: true } --| -- view: answers enabled ------>|
    |                   |                                 |
    |                   |<------ POST /api/answer --------| a player picks C
    |                   | -- view: "3 of 4 answered" ---->|
    | POST next (close) |                                 |
    |------------------>| phase: open -> closed, grading  |
    |<-- { ok: true } --| -- view: correct answer, scores>|
```

---

## Interface Languages
- A game has one interface language for all three screens: `en`, `nl`, `fr`, or `it`.
- The language comes from `--language`, else from the front matter of the quiz, else it is English.
- [languages.js](../../src/languages.js) lists the languages; each has a file `lang-{{code}}.js` in [assets/](../../src/web/assets/).
- A language file maps the same keys to texts, with placeholders such as `{{count}}`.
- The server writes the language into the `lang` attribute of each page and into every view.
- [i18n.js](../../src/web/assets/i18n.js) looks up texts, fills in placeholders, and picks plural forms with `Intl.PluralRules`.
- A key that a language lacks falls back to English; a test keeps the keys of all languages identical.
- A page reloads itself when a view names another language, which happens after a restart with another language.
- Quiz content is not translated: questions and answers appear as the quiz file has them.
- To add a language, add its code to [languages.js](../../src/languages.js) and add its language file.

---

## Visual Themes
- A game has one theme for all three screens; `plain` is the default (`FUN-15`).
- The theme comes from `--theme`, else from the front matter of the quiz, else it is `plain`.
- Choosing another quiz switches to the theme of that quiz, unless `--theme` sets the theme.
- The moderator can pick another theme at any moment with the `theme` action.
  - The pick lives in memory only: it holds for the first quiz and for new games of the same quiz.
  - Switching to another quiz, or a restart, drops the pick.
- [themes.js](../../src/web/assets/themes.js) lists the themes; the server, the command line, and the pages all load it.
- A theme has a palette in [theme.css](../../src/web/assets/theme.css) and an optional effect in [themes.js](../../src/web/assets/themes.js).
- A palette sets the same color tokens in every theme; `plain` sets them on `:root`, the others under `html[data-theme]`.
- An effect is data: a particle count, a direction, and weighted shapes with ranges for size, speed, sway, and opacity.
- The server writes the theme into the `data-theme` attribute of each page and into every view.
- [effects.js](../../src/web/assets/effects.js) sets that attribute from each view and draws the effect, without loading the page again.
- Only a page whose body has the `data-effects` attribute draws the effect: the presenter and player pages.
- A test keeps the tokens of all palettes identical and checks the contrast of every text color.
- To add a theme, add its effect to [themes.js](../../src/web/assets/themes.js) and its palette to [theme.css](../../src/web/assets/theme.css).

---

## Identity and Access
- The presenter needs no identification and never receives a secret.
- A player joins with the four-letter join code and a name, and receives a random 32-character token.
- The player page keeps that token in `localStorage`, so a reload or a sleeping phone rejoins as the same player.
- The moderator enters a PIN of 4 to 8 digits, which the server prints in its terminal window.
- The moderator page keeps the PIN in `localStorage` and sends it with every action.
- Player tokens and the PIN never appear in a view, a log entry, or a log file.
- The join code and the PIN protect against accidents on a trusted home network, not against attackers.
- All traffic is plain HTTP; the server is not meant to be reachable from the internet.

---

## Answer Secrecy
- The answers PDF of `quiz export` holds every correct answer, so it is for the moderator only.
- The correct answer lives only in the server's memory and in the quiz file until the moderator closes the question.
- The presenter and player views get the `correct` field only in the `closed` phase.
- The moderator view never gets a correct answer, so the moderator can play along.
- A player view contains only that player's own pick; the presenter shows all picks after closing.

---

## Data Storage
- Quiz content: markdown files in [quizzes/](../../quizzes/), under version control; the server only adds uploaded files.
- Quiz media: the image files in `quizzes/{{quiz}}/`, beside the quiz file; a quiz without that folder has no media.
  - The folder is flat; the server serves only lowercase file names with an image extension.
  - [quizzes.js](../../src/quizzes.js) derives the folder from the quiz file path; [cli.js](../../src/cli.js) names it at startup.
- Question banks: one folder per bank in `data/`, read-only and under version control.
- Generated quizzes: ordinary quiz files and media folders in [quizzes/](../../quizzes/), written by the `generate` action.
- Game state: one JSON file per quiz, by default `work/games/{{quiz}}.json`, outside version control.
- Browser storage: the player token under `quiz-player-token` and the PIN under `quiz-moderator-pin`.
- Logs: the console, and optionally the file that `--log-file` names.

### Game State File
```json
{
  "version": 2,
  "questionsFingerprint": "{{sha-256-of-the-slides}}",
  "moderatorPin": "{{pin}}",
  "game": {
    "code": "NBCF",
    "stage": "running",
    "players": [{ "id": "{{player-id}}", "token": "{{player-token}}", "name": "Anna" }],
    "slideIndex": 4,
    "questionPhase": "open",
    "closesAt": null,
    "answers": { "4": { "{{player-id}}": "C" } },
    "returnTo": null
  }
}
```
- The server writes the file after every change, through a temporary file and a rename.
- At start, the server resumes the saved game when the version and the fingerprint match.
- The fingerprint is a SHA-256 hash of the slides, so an edited quiz starts a new game.
- A resumed game keeps the deadline of an open question, and closes the question when it passed meanwhile.
- The first quiz that the moderator chooses resumes in the same way, unless its saved game was finished.
- `--new-game` ignores the saved game, and `--state-file` names another file.
- Choosing another quiz saves the new game and then removes the state file of the quiz that was left.
- The server resumes the quiz on its command line, so after a switch it logs which quiz to serve.
- `returnTo` holds the `stage`, `slideIndex`, and `questionPhase` to return to while a question is reopened.
- Scores are not stored; the server computes them from the answers and the slides.

---

## Technologies
- Runtime: Node.js 22 with ECMAScript modules and only built-in modules, apart from `qrcode-generator`.
- Transport: HTTP 1.1 with JSON request bodies and server-sent events.
- Pages: HTML, CSS, and browser-native ES modules, with `EventSource`, `fetch`, and `localStorage`.
- Tests: Vitest, with a fast suite and a slow suite that starts the real command line.
- Checks: ESLint with the Stroustrup style, Ruff for the scripts, and `lint-markdown` for the documentation.
- Scripts: Python scripts built on support.python, as [devops.md](../devops.md) describes.

---

## Limits
- One server runs one game of one quiz at a time.
- A game takes at most 12 players, with names of at most 20 characters.
- A request body is limited to 10,000 bytes, and an uploaded quiz to 1,000,000 bytes.
- The server reads a request before it checks the PIN, so anybody on the network can send a large one.
  It keeps at most the limit in memory and discards the rest.
- The views are small enough to send whole; the design does not target large audiences.
