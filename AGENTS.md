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
- Start the server: `python scripts/devops.py serve {{quiz}}`, with a name from `node src/cli.js list`.
- Run all checks before completing a task:
  ```bash
  python scripts/devops.py check
  ```

## Architecture
- [quizzes/](quizzes/): one markdown file per quiz, in the [quiz format](docs/specs/quiz-format.md).
- [cli.js](src/cli.js): the `quiz` command line, with the `serve` and `list` subcommands.
- [quizzes.js](src/quizzes.js) and [questions.js](src/questions.js): the quiz catalog and the markdown parser.
- [game.js](src/game.js): the game rules and the views per role, as pure functions on plain data.
- [server.js](src/server.js): the HTTP server, the server-sent events, and the saved game state.
- [src/web/](src/web/): the presenter, moderator, and player pages, served without a build step.
- [tests/](tests/): Vitest tests; files named `*.slow.test.js` form the slow suite.
- [scripts/](scripts/): the bootstrap and devops scripts, with the pinned support.python requirement.

## Project Conventions
- Quiz content and all text on the three screens are Dutch; code, comments, and documentation are US English.
- The server has one runtime dependency, `qrcode-generator`; add no others without need.
- The pages use their own stylesheet, not the support.webapp design system.
- The reveal.js slide deck and its PowerShell generators in the repository root are legacy tooling.

## Boundaries
- Never send a correct answer to any screen before the moderator closes the question.
- Never put player tokens or the moderator PIN in a view, a log entry, or a log file.
- Never state a fact in a quiz without a source link that was fetched and read.
