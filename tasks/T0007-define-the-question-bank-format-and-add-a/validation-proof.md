## Walkthrough & Validation

### Summary
- Added `src/banks.js` with `listBanks`, `checkBank`, and `loadBank`, and the `BankNotFoundError` and `BankFormatError` classes.
- Added `tests/banks.test.js` with 52 tests and the fixture bank `tests/fixtures/banks/sample-bank/`.
- Added `docs/specs/question-bank-format.md` and linked it from `docs/index.md`, the architecture spec, and `AGENTS.md`.
- The worktree has no `.venv`, so the check ran the worktree script with the main checkout's venv interpreter.

### Failing Tests Before the Implementation
Command: `npx vitest run tests/banks.test.js`. Exit code: 1.

```text
 RUN  v5.1.2 C:/Dev-Projects/2026-kerstquiz/.plan/work/T0007-define-the-question-bank-format-and-add-a

 ❯ tests/banks.test.js (0 test)

⎯⎯⎯⎯⎯⎯ Failed Suites 1 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  tests/banks.test.js [ tests/banks.test.js ]
Error: Cannot find module '../src/banks.js' imported from C:/Dev-Projects/2026-kerstquiz/.plan/work/T0007-define-the-question-bank-format-and-add-a/tests/banks.test.js
 ❯ tests/banks.test.js:6:1
      4| import { fileURLToPath } from 'node:url';
      5| import { afterEach, beforeEach, describe, expect, it } from 'vitest';
      6| import { BankFormatError, BankNotFoundError, checkBank, listBanks, loa…
       | ^
      7|
      8| const fixtureBank = fileURLToPath(new URL('./fixtures/banks/sample-ban…

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/1]⎯


 Test Files  1 failed (1)
      Tests  no tests
   Start at  16:23:12
   Duration  285ms (worker 94%, environment 6%)
```

### New Tests After the Implementation
Command: `npx vitest run tests/banks.test.js`. Exit code: 0.

```text

 Test Files  1 passed (1)
      Tests  52 passed (52)
   Start at  16:26:34
   Duration  6.74s (tests 97%, import 2%, transform 1%)
```

### Full Check
Command: `../../../.venv/Scripts/python.exe scripts/devops.py check`. Exit code: 0.

```text
Command: C:\Dev-Projects\2026-kerstquiz\.venv\Scripts\lint-markdown.EXE check --offline
Process ID: 22952
All 12 markdown files passed linting.
Command: C:\Dev-Projects\2026-kerstquiz\.venv\Scripts\python.exe -m ruff check scripts
Process ID: 28008
All checks passed!
Command: C:\Dev-Projects\2026-kerstquiz\.venv\Scripts\python.exe -m ruff format --check scripts
Process ID: 22112
2 files already formatted
Command: "C:\Program Files\nodejs\npm.CMD" run lint
Process ID: 3380
> quiz@2.0.0-pre lint
> eslint .
Command: "C:\Program Files\nodejs\npm.CMD" test
Process ID: 8604
> quiz@2.0.0-pre test
> vitest run
 RUN  v5.1.2 C:/Dev-Projects/2026-kerstquiz/.plan/work/T0007-define-the-question-bank-format-and-add-a
 Test Files  7 passed (7)
      Tests  170 passed (170)
   Start at  16:25:49
   Duration  5.41s (tests 86%, import 7%, transform 5%, worker 2%)
Command: "C:\Program Files\nodejs\npm.CMD" run test:slow
Process ID: 25832
> quiz@2.0.0-pre test:slow
> vitest run --config vitest.slow.config.js
 RUN  v5.1.2 C:/Dev-Projects/2026-kerstquiz/.plan/work/T0007-define-the-question-bank-format-and-add-a
 Test Files  1 passed (1)
      Tests  13 passed (13)
   Start at  16:25:56
   Duration  6.28s (tests 99%, import 1%)
No build step: the server runs from src/.
```
