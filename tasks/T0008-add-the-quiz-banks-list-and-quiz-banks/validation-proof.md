## Walkthrough & Validation

### Failing Tests Before the Implementation
Command: `npx vitest run --config vitest.slow.config.js -t banks`, exit code 1.

```text
       × lists the banks as text, with the tags when verbose 1376ms
       × lists the banks as one JSON document 1845ms
       × checks one bank or all banks and exits 1 on a problem 1928ms
       × exits 2 for an unknown bank, a missing action, or extra arguments 1066ms
       × names both bank commands in the help 891ms
 FAIL  tests/cli.slow.test.js > quiz CLI > banks > lists the banks as text, with the tags when verbose
AssertionError: expected 2 to be +0 // Object.is equality
 FAIL  tests/cli.slow.test.js > quiz CLI > banks > lists the banks as one JSON document
AssertionError: expected 2 to be +0 // Object.is equality
 FAIL  tests/cli.slow.test.js > quiz CLI > banks > checks one bank or all banks and exits 1 on a problem
AssertionError: expected 2 to be +0 // Object.is equality
 FAIL  tests/cli.slow.test.js > quiz CLI > banks > exits 2 for an unknown bank, a missing action, or extra arguments
AssertionError: expected '**[ERROR]** Unknown subcommand "banks…' to contain 'Bank "nope" not found. Available bank…'
 FAIL  tests/cli.slow.test.js > quiz CLI > banks > names both bank commands in the help
AssertionError: expected 'quiz v2.0.0-pre - Copyright (c) Giova…' to contain 'quiz banks list'

 Test Files  1 failed (1)
      Tests  5 failed | 13 skipped (18)
```

### All Checks After the Implementation and the Documentation
The worktree has no `.venv`, so the primary checkout's interpreter runs the worktree's script.
Command: `../../../.venv/Scripts/python.exe scripts/devops.py check`, exit code 0.

```text
All 12 markdown files passed linting.
Command: ...\.venv\Scripts\python.exe -m ruff check scripts
All checks passed!
Command: ...\.venv\Scripts\python.exe -m ruff format --check scripts
2 files already formatted
Command: "C:\Program Files\nodejs\npm.CMD" run lint
> quiz@2.0.0-pre lint
> eslint .
Command: "C:\Program Files\nodejs\npm.CMD" test
 Test Files  7 passed (7)
      Tests  170 passed (170)
Command: "C:\Program Files\nodejs\npm.CMD" run test:slow
 Test Files  1 passed (1)
      Tests  18 passed (18)
No build step: the server runs from src/.
```

### Manual Run
Commands run from the worktree root, where `data/` does not exist yet.

```text
$ node src/cli.js banks list
No question banks in data.
exit 0
$ node src/cli.js banks check --format json
[]
exit 0
$ QUIZ_DATA_DIRECTORY=tests/fixtures/banks node src/cli.js banks list -v
sample-bank  Sample bank  3 questions, languages nl, fr, 2 tags
    danger (1)
    recognize (2)
exit 0
$ node src/cli.js banks
**[ERROR]** Name the bank action.
            Usage: quiz banks list [--format text|json] [--verbose], or quiz banks check [<bank>] [--format text|json].
            Run "quiz help" for usage.
exit 2
```

### Key Changes
- `quiz banks list` and `quiz banks check` format the results of `listBanks` and `checkBank`.
- The undocumented `QUIZ_DATA_DIRECTORY` variable points the commands at a test data folder.
