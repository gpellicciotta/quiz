## Walkthrough & Validation
Validation of T0009 in the task worktree; paths below the workspace are shown as printed.

### Failing Tests Before the Implementation
Command: `npx vitest run tests/import-traffic-rules.test.js`, exit code 1, before the script existed.

```text
 RUN  v5.1.2 C:/Dev-Projects/2026-kerstquiz/.plan/work/T0009-import-the-belgian-traffic-rules-as-a-question
 ❯ tests/import-traffic-rules.test.js (0 test)
⎯⎯⎯⎯⎯⎯ Failed Suites 1 ⎯⎯⎯⎯⎯⎯⎯
 FAIL  tests/import-traffic-rules.test.js [ tests/import-traffic-rules.test.js ]
Error: Cannot find module '../scripts/import-traffic-rules.js' imported from C:/Dev-Projects/2026-kerstquiz/.plan/work/T0009-import-the-belgian-traffic-rules-as-a-question/tests/import-traffic-rules.test.js
 ❯ tests/import-traffic-rules.test.js:10:1
      8| import { afterEach, beforeEach, describe, expect, it } from 'vitest';
      9| import { checkBank, listBanks } from '../src/banks.js';
     10| import { BANK_NAME, buildSources, importBank, mapQuestion, mapTranslat…
       | ^
     11|
     12| const run = promisify(execFile);
⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/1]⎯
 Test Files  1 failed (1)
      Tests  no tests
   Start at  16:42:09
   Duration  238ms (worker 96%, environment 4%)
exit 1
```

The lint-clean output test, added before the table alignment, failed with exit code 1:

```text
 FAIL  tests/import-traffic-rules.test.js > buildSources > writes Markdown that passes the lint: padded tables and no blank line after a heading
AssertionError: expected '# Sources of the Belgian Traffic Rule…' to contain '| File     | Page                    …'
- Expected
+ Received
- | File     | Page                       |
- | :------- | :------------------------- |
+ # Sources of the Belgian Traffic Rules Bank
+ The `import-bank belgian-traffic-rules` action of `scripts/devops.py` generates this bank.
+ Change the source project and run the action again; never edit these files by hand.
+
+ - Source: [verkeersregels-quiz](https://github.com/gpellicciotta/verkeersregels-quiz), a folder that is not a Git checkout.
+ - Imported on 2026-12-26.
+
+ ## Questions
[... remaining diff lines omitted ...]
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
      Tests  1 failed | 20 passed (21)
exit 1
```

### Devops Action: Dry Run and Missing Source
Command: `python scripts/devops.py import-bank belgian-traffic-rules --source C:/Dev-Projects/verkeersregels-quiz --dry-run`.

```text
Command: "C:\Program Files\nodejs\node.EXE" C:\Dev-Projects\2026-kerstquiz\.plan\work\T0009-import-the-belgian-traffic-rules-as-a-question\scripts\import-traffic-rules.js --source C:\Dev-Projects\verkeersregels-quiz --dry-run
Process ID: 16776
Dry run: the import would replace data/belgian-traffic-rules/ with 258 files from C:/Dev-Projects/verkeersregels-quiz.
  bank.json
  translations.fr.json
  translations.de.json
  translations.en.json
  translations.it.json
  SOURCES.md
  media/: 252 files
It would import 353 questions, 4 translations (fr, de, en, it), 197 signs, and 55 situation photos. Nothing was written.
exit 0
```

Command: `python scripts/devops.py import-bank belgian-traffic-rules`; the default `../verkeersregels-quiz` is missing beside the worktree.

```text
Command: "C:\Program Files\nodejs\node.EXE" C:\Dev-Projects\2026-kerstquiz\.plan\work\T0009-import-the-belgian-traffic-rules-as-a-question\scripts\import-traffic-rules.js --source C:\Dev-Projects\2026-kerstquiz\.plan\work\verkeersregels-quiz
Process ID: 26540
Error: The source folder C:\Dev-Projects\2026-kerstquiz\.plan\work\verkeersregels-quiz does not exist; pass the verkeersregels-quiz checkout with --source.
**[ERROR]** Finished devops import-bank in 0.1s with status: failed
exit 1
```

### Bank Check and Counts Against the Source

```text
$ node src/cli.js banks check belgian-traffic-rules
belgian-traffic-rules: ok
exit 0
$ node src/cli.js banks list
belgian-traffic-rules  Belgische verkeersregels  353 questions, languages nl, de, en, fr, it, 37 tags
exit 0
$ node -e (source counts vs bank tag counts)
source types {"recognize":197,"identify":12,"rule":89,"situation":55}
bank tags    {"recognize":197,"identify":12,"rule":89,"situation":55}
source since 45 bank since tags 45
source sign 202 bank question media signs 202
source image 55 bank question media photos 55
image-option questions 12 three-option 55
media files: signs 197 situations 55
exit 0
```

### Rerun and Media Bytes
After the import was staged, a second import from the same clean commit left `git status` without unstaged changes.
A `cmp` of all 252 source media files against the bank copies reported `compared 252, differing 0`.

### All Checks
Command: `python scripts/devops.py check`, exit code 0, after the documentation commit.

```text
Command: C:\Dev-Projects\2026-kerstquiz\.plan\work\T0009-import-the-belgian-traffic-rules-as-a-question\.venv\Scripts\lint-markdown.EXE check --offline
All 13 markdown files passed linting.
Command: C:\Dev-Projects\2026-kerstquiz\.plan\work\T0009-import-the-belgian-traffic-rules-as-a-question\.venv\Scripts\python.exe -m ruff check scripts
All checks passed!
Command: C:\Dev-Projects\2026-kerstquiz\.plan\work\T0009-import-the-belgian-traffic-rules-as-a-question\.venv\Scripts\python.exe -m ruff format --check scripts
2 files already formatted
Command: "C:\Program Files\nodejs\npm.CMD" run lint
> quiz@2.0.0-pre lint
> eslint .
Command: "C:\Program Files\nodejs\npm.CMD" test
> quiz@2.0.0-pre test
> vitest run
 RUN  v5.1.2 C:/Dev-Projects/2026-kerstquiz/.plan/work/T0009-import-the-belgian-traffic-rules-as-a-question
 Test Files  8 passed (8)
      Tests  191 passed (191)
   Start at  16:48:05
   Duration  5.65s (tests 72%, transform 14%, import 12%, worker 3%)
Command: "C:\Program Files\nodejs\npm.CMD" run test:slow
> quiz@2.0.0-pre test:slow
> vitest run --config vitest.slow.config.js
 RUN  v5.1.2 C:/Dev-Projects/2026-kerstquiz/.plan/work/T0009-import-the-belgian-traffic-rules-as-a-question
 Test Files  1 passed (1)
      Tests  18 passed (18)
   Start at  16:48:11
   Duration  6.46s (tests 99%)
No build step: the server runs from src/.
```
