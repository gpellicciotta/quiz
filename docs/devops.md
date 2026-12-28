# DevOps
Development environment, checks, running a quiz evening, and releases of the quiz project.

---

## Development Environment
### Prerequisites
- Git.
- Python 3.15 or later, to install the tools below.
- Node.js 22.12 or later, with npm.
- The [plan](https://github.com/gpellicciotta/plan) CLI, for tasks.
- [support.python](https://github.com/gpellicciotta/support.python) v4.0.0, installed by the bootstrap script.

### Setup
Bootstrap the checkout once:

```bash
python scripts/bootstrap-dev-environment.py
```

The script creates `.venv`, installs the Python tools and the npm packages, and runs all checks.
Run `npm link` once to put the `quiz` command on the path; `npm unlink -g quiz` removes it.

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
quiz list
quiz serve {{quiz}}
```

- The server prints the presenter address, the player address with the join code, and the moderator address with its PIN.
- Windows asks once to allow Node.js through the firewall; allow it for private networks.
- Without a quiz name, the moderator chooses the first quiz on the moderator page; until then nobody can join.
- The server saves each game under `work/games/`, and a restart resumes it.
- Pass `--new-game` to start again, or use the new game button on the moderator page.
- Pass `--language {{code}}` to show the screens in `en`, `nl`, `fr`, or `it`.
- Pass `--theme {{name}}` for another look: `plain`, `christmas`, `autumn`, `spring`, `valentine`, or `underwater`.
- Pass `--time-limit {{seconds}}` to close each question by itself after that time; `0` turns off the limit of the quiz.
- Type `q` and press Enter to stop the server.
- Run `quiz help --verbose` for all server options.

---

## Printing a Quiz
Write the questions and the answers of a quiz as two PDF files:

```bash
quiz export {{quiz}} --dry-run
quiz export {{quiz}}
```

- The files are `{{quiz}}-questions.pdf` and `{{quiz}}-answers.pdf` in `work/pdf/`, or in the folder of `--output`.
- A new export replaces the earlier files; close them first in a PDF viewer that locks them.
- The command needs Chrome or Edge, or the Chromium-based browser that `--browser {{path}}` names.
- Remote images need an internet connection; the export fails when one does not load.
- `--format json` prints one JSON document with the files and, after a real run, their page counts.

---

## Checking Question Banks
List the question banks in `data/`, then check one bank or all of them:

```bash
quiz banks list --verbose
quiz banks check {{bank}}
quiz banks check
```

- `list` prints each bank with its question count, its languages, and its tags; `--verbose` counts the questions per tag.
- For a bank with templates, `list` adds the item count, the template count, and the pool size.
- `check` prints every problem with the bank name and exits with code 1 when it finds one.
- Both commands accept `--format json` for one JSON document on stdout.

### Importing a Question Bank
Two banks come from sibling projects; import a bank again whenever its source project changes:

| Bank                    | Source project                                                              | Script                                                        |
| :---------------------- | :-------------------------------------------------------------------------- | :------------------------------------------------------------ |
| `belgian-traffic-rules` | [verkeersregels-quiz](https://github.com/gpellicciotta/verkeersregels-quiz) | [import-traffic-rules.js](../scripts/import-traffic-rules.js) |
| `countries`             | [country-study-help](https://github.com/gpellicciotta/country-study-help)   | [import-countries.js](../scripts/import-countries.js)         |

```bash
python scripts/devops.py import-bank belgian-traffic-rules --dry-run
python scripts/devops.py import-bank belgian-traffic-rules
python scripts/devops.py import-bank countries
```

- `--source {{path}}` names the source checkout; the default is the sibling folder of the source project.
- A task worktree lies elsewhere, so pass the real path of the checkout there.
- `--dry-run` reports the planned files and counts, and writes nothing.
- The action runs the script of the bank, which replaces the bank folder as a whole.
- The script checks the new bank first and keeps the old bank when the check fails.
- It also keeps the old bank when Windows refuses to move the folder, because a program has one of its files open.
  - It tries for about five seconds, then exits with code 1; close the program and run the import again.
  - The error names the folder `data/.{{bank}}-old` in the rare case that the old bank could not move back.
- `SOURCES.md` records the source commit, the import date, and the origin and license of every file.
- A rerun from the same clean commit changes no file, so `git status` shows what the source changed.
- Review the diff, run `quiz banks check {{bank}}`, and commit the bank.
- The `countries` import leaves out the flag of a territory that shows the flag of another item.
  - Its `SOURCES.md` lists those items; without that, a flag question would have two correct answers.
- The `countries` import draws the locator maps itself, as the next section explains.

### Drawing the Country Maps
The `countries` import draws a map for every item, 600 by 450 pixels, which takes about two minutes for all 249.
No map needs a credit, because the shapes come from [Natural Earth](https://www.naturalearthdata.com/), which is in the public domain.

- [draw-map.js](../scripts/draw-map.js) draws a map from [world-map.json](../scripts/world-map.json), without network access.
- To change a color, edit `COLORS` in that script and run the import again:
  ```bash
  python scripts/devops.py import-bank countries
  ```
- A quiz keeps a copy of its maps, so generate it again to get the new color.
- [build-world-map.js](../scripts/build-world-map.js) writes the world file; run it only for a new version of the data:
  ```bash
  python scripts/devops.py build-world-map --dry-run
  python scripts/devops.py build-world-map
  ```
  - It downloads three pinned layers into `work/natural-earth/`, or reads them from `--source {{folder}}`.
  - It refuses a layer whose SHA-256 differs from the pinned version.
  - For a new version, update `NATURAL_EARTH_VERSION` and the hashes in the script.
- Every world map takes a side on disputed borders; [SOURCES.md](../data/countries/SOURCES.md) lists the choices made here.

### Generating a Quiz from a Bank
Draw a quiz from a bank into [quizzes/](../quizzes/); preview the draw first, then write it:

```bash
python scripts/devops.py generate belgian-traffic-rules --tags recognize,situation --seed 2026 --dry-run
python scripts/devops.py generate belgian-traffic-rules --tags recognize,situation --seed 2026 --name verkeer
quiz serve verkeer
```

- `--name {{quiz}}` names the quiz; the default is the bank name.
- `--tags {{tags}}` takes the questions that carry any of the comma-separated tags; the default is all questions.
  - A template question carries the tags of its item and of its template.
- `--templates {{ids}}` takes only the questions of the comma-separated templates, and no written questions.
- `--length {{number}}` sets the number of questions, by default 20; `all` takes every qualifying question.
- `--language {{code}}` picks a language of the bank; the default is the bank language.
- `--seed {{number}}` repeats a draw and its answer order; without it, the action picks a seed and prints it.
- `--points {{number}}` sets the points of each question, by default 1.
- `--force` replaces an existing quiz and its media folder; without it, the action refuses to overwrite.
- `--dry-run` reports the quiz, the question ids, and the files, and writes nothing.
- `--format json` prints one JSON document; `--quizzes {{path}}` writes to another folder.
- Invalid options and an unknown bank exit with code 2; an invalid bank or a failed write exits with code 1.

The action runs [generate-quiz.js](../scripts/generate-quiz.js) and writes an ordinary quiz file:
- The title is the bank title, and a first info slide names the bank, the tags, and the seed.
- The front matter sets `language` when the questions use an interface language.
- Each question heading is `Vraag`, `Domanda`, or `Question` with a number, after the question language.
- The answers are shuffled, and the correct answer carries the source and the explanation of the bank.
- A template question takes its wrong answers from other items and its source from its item.
- A quiz asks each item at most once, unless the pool has too few items.
- Each media file is copied as `q{{nn}}.{{ext}}` or `q{{nn}}-{{letter}}.{{ext}}`, so no name reveals an answer.
- The generator parses every question back and stops when the quiz format would change its text.
- Generated quizzes are not ignored by Git.
  - Commit a generated quiz to keep it for a quiz evening, so a saved game resumes against the same file.
  - Delete a draw that you do not keep; the bank and the seed can write it again.

---

## Task Coordination Protocol
Tasks are managed only through the `plan` CLI:
1. Create: `plan tasks create "\{{description}}"`.
2. Start: `plan tasks start \{{task-id}} --owner @\{{agent}}`.
3. Finalize: pass all checks, update `CHANGELOG.md`, then run `plan tasks stop \{{task-id}} --status completed`.
