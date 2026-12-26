## Technical Specifications

### Context
- T0007 added `listBanks` and `checkBank` in `src/banks.js`.
- `src/cli.js` has the subcommands `serve`, `list`, `help`, and `version`, and the exit codes 0, 1, and 2.

### Requirements
- `quiz banks list [--format text|json]` prints one line per bank: name, title, question count, languages, and tag count.
- `quiz banks list --verbose` also prints each tag with its question count.
- `quiz banks check [{{bank}}] [--format text|json]` checks one bank, or every bank when none is named.
- `check` prints every problem with the bank name and exits 1 when any bank has a problem.
- An unknown bank name exits 2 and lists the available banks.
- `quiz banks` without an action exits 2 with the usage.
- In `json` mode, print exactly one JSON document on stdout.
- Add both commands to the help screen, the verbose help, `README.md`, and `docs/devops.md`.

### Declared Files
- src/cli.js
- tests/cli.slow.test.js
- README.md
- docs/devops.md
- AGENTS.md

### Tests
- Unit: none (the commands only format the results of `listBanks` and `checkBank`, which T0007 tests)
- Integration: `banks list` prints the fixture bank in text and in JSON, with exit code 0.
- Integration: `banks check` exits 0 for a valid bank and 1 for a broken one, with the problem on stdout.
- Integration: `banks check nope` and `banks` alone exit 2.

### Notes
- The slow tests point the command at fixture banks; add a hidden environment variable or option for the data folder if needed.

Completion check: `python scripts/devops.py check`
Size estimate: 5 files, 200 lines
