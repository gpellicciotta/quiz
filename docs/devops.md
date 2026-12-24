# DevOps
Development environment, checks, running a quiz evening, and releases of the quiz project.

---

## Development Environment
### Prerequisites
- Git.
- Python 3.15 or later, to install the tools below.
- Node.js 22.13 or later, with npm.
- The [plan](https://github.com/gpellicciotta/plan) CLI, for tasks.
- [support.python](https://github.com/gpellicciotta/support.python) v4.0.0, installed by the bootstrap script.

### Setup
Bootstrap the checkout once:

```bash
python scripts/bootstrap-dev-environment.py
```

The script creates `.venv`, installs the Python tools and the npm packages, and runs all checks.

Run the fast tests, the slow tests, or all checks:

```bash
python scripts/devops.py test
python scripts/devops.py test --slow
python scripts/devops.py check
```

- `test` runs the Vitest unit and integration tests.
- `test --slow` runs the command-line tests, which start a real server on a free port.
- `check` runs Markdown lint, Ruff, ESLint, and both test suites.
- `format` repairs Markdown, Python, and JavaScript formatting.

---

## Versioning and Releasing
### Updating Versions
- [package.json](../package.json) owns the version, which must match the top heading in [CHANGELOG.md](../CHANGELOG.md).
- Run `python scripts/devops.py versions` to check agreement.

### Making a Release
Release from a clean, up-to-date `main`; preview first, then release:

```bash
python scripts/devops.py release --dry-run
python scripts/devops.py release --yes
```

The support.python release pipeline runs all checks, freezes the version, tags, and publishes a GitHub release.

---

## Running a Quiz Evening
List the quizzes, then start the server for one of them:

```bash
node src/cli.js list
python scripts/devops.py serve {{quiz}}
```

- The server prints the presenter address, the player address with the join code, and the moderator address with its PIN.
- Windows asks once to allow Node.js through the firewall; allow it for private networks.
- The server saves each game under `work/games/`, and a restart resumes it.
- Pass `--new-game` to start again, or use "Nieuw spel" on the moderator page.
- Type `q` and press Enter to stop the server.
- Run `node src/cli.js help --verbose` for all server options.

---

## Legacy Slide Deck
The repository root still holds a reveal.js slide deck of the Kerstquiz, for playing without phones.
Regenerate it with [generate-quiz-slides.ps1](../generate-quiz-slides.ps1), which needs [pandoc](https://pandoc.org/) and PowerShell.

---

## Task Coordination Protocol
Tasks are managed only through the `plan` CLI:
1. Create: `plan tasks create "\{{description}}"`.
2. Start: `plan tasks start \{{task-id}} --owner @\{{agent}}`.
3. Finalize: pass all checks, update `CHANGELOG.md`, then run `plan tasks stop \{{task-id}} --status completed`.
