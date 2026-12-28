<!-- BEGIN plan (managed by plan init) -->
This project tracks its work with plan in `PLAN.md` and `.plan/tasks/`.
Load the `plan-task-usage-guidelines` skill before creating, starting, or changing tasks.
Change `PLAN.md` and task frontmatter only through `plan` commands.
<!-- END plan -->

# Quiz
Quiz is a live quiz server for one moderator and a few players on a home network.
See [README.md](README.md), [requirements.md](docs/requirements.md), and [devops.md](docs/devops.md).

## Commands
- Bootstrap: `python scripts/bootstrap-dev-environment.py`.
- Run fast tests: `python scripts/devops.py test`.
- Run slow tests: `python scripts/devops.py test --slow`.
- Start the server: `python scripts/devops.py serve {{quiz}}`, with a name from `node src/cli.js list`, or without one.
- Draw a quiz from a bank: `python scripts/devops.py generate {{bank}} --name {{quiz}} --seed {{number}}`.
- Run all checks before completing a task:
  ```bash
  python scripts/devops.py check
  ```

## Architecture
- [quizzes/](quizzes/): one markdown file per quiz, in the [quiz format](docs/specs/quiz-format.md).
  - Image files of a quiz go in a flat folder beside it, `quizzes/{{quiz}}/`, served at `/media/{{file}}`.
- `data/`: one folder per question bank, in the [question bank format](docs/specs/question-bank-format.md).
  - Check the banks with `node src/cli.js banks check`.
  - Never edit `data/belgian-traffic-rules/` or `data/countries/` by hand.
    Rerun `python scripts/devops.py import-bank {{bank}}` instead.
- [cli.js](src/cli.js): the `quiz` command line, with the `serve`, `export`, `list`, and `banks` subcommands.
- [quizzes.js](src/quizzes.js) and [questions.js](src/questions.js): the quiz catalog and the markdown parser.
- [banks.js](src/banks.js): the question bank loader, which lists, checks, and loads banks.
- [generate.js](src/generate.js): the seeded draw of a quiz from a bank; [generate-quiz.js](scripts/generate-quiz.js) writes it.
- [pdf-document.js](src/pdf-document.js) and [pdf.js](src/pdf.js): the printable pages of a quiz, and their printing to PDF.
- [game.js](src/game.js): the game rules and the views per role, as pure functions on plain data.
- [server.js](src/server.js): the HTTP server, the server-sent events, and the saved game state.
- [docs/specs/](docs/specs/): the [architecture](docs/specs/architecture-spec.md), [web UI](docs/specs/web-ui-spec.md), and [REST API](docs/specs/rest-api-spec.md) specifications.
- [src/web/](src/web/): the presenter, moderator, and player pages, served without a build step.
- [languages.js](src/languages.js): the interface languages; each has a language file in [assets/](src/web/assets/).
- [themes.js](src/web/assets/themes.js): the visual themes and their effects; each has a palette in [theme.css](src/web/assets/theme.css).
- [docs/img/](docs/img/): the screenshots that the README shows.
- [tests/](tests/): Vitest tests; files named `*.slow.test.js` form the slow suite.
- [draw-map.js](scripts/draw-map.js): draws the country maps from [world-map.json](scripts/world-map.json), which the `build-world-map` action writes.
- [scripts/](scripts/): the bootstrap and devops scripts, with the pinned support.python requirement.

## Project Conventions
- The quizzes are Dutch; code, comments, and documentation are US English.
- Screen text lives only in the language files `src/web/assets/lang-{{code}}.js`, with identical keys in every language.
- The server has one runtime dependency, `qrcode-generator`; add no others without need.
- The pages use their own stylesheet, not the support.webapp design system.

## Boundaries
- Never send a correct answer to any screen before the moderator closes the question.
- Never put player tokens or the moderator PIN in a view, a log entry, or a log file.
- Never state a fact in a quiz without a source link that was fetched and read.
  Exception: a quiz generated from a question bank needs only the source link that its bank gives per question.
