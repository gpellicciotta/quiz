## Walkthrough & Validation

### Key Changes
- `src/banks.js` checks items, templates, and their translations, and lists the pool per bank.
- `src/generate.js` draws from the pool of written questions and item-template pairs.
- `scripts/generate-quiz.js` and `scripts/devops.py` accept `--templates`.
- `quiz banks list` shows the item count, the templates, and the pool size.
- New fixture: `tests/fixtures/item-banks/sample-countries/`, seven items, three templates, a Dutch translation.

### Failing Tests Before the Implementation
Full outputs: `red-fast.txt` and `red-slow.txt` in this folder.

Command: `npx vitest run tests/banks.test.js tests/generate.test.js` (exit code 1)

```text
 FAIL  tests/banks.test.js > listBanks > describes a valid bank and lists a broken bank with its error
 FAIL  tests/banks.test.js > loadBank > loads a valid bank with its questions and its translation
 FAIL  tests/banks.test.js > checkBank > reports neither questions nor items
 FAIL  tests/banks.test.js > items and templates > accepts a bank of items and templates without written questions
 FAIL  tests/banks.test.js > items and templates > loads the items, the templates, and their translation
BankFormatError: Bank "sample-countries" has 6 problems: bank.json has an unknown key "items". bank.json has an unknown key "templates". bank.json "questions" must be a list of at least one question. (and 3 more)
[... 70 failing test lines omitted ...]
 FAIL  tests/generate.test.js > generate-quiz.js > draws from the templates that --templates names and writes a quiz that loadQuiz accepts
+ Error: Unknown option '--templates'. To specify a positional argument starting with a '-', place it at the end of the command after '--', as in '-- "--templates"
      Tests  81 failed | 73 passed (154)
```

Command: `npx vitest run --config vitest.slow.config.js tests/cli.slow.test.js tests/generate.slow.test.js` (exit code 1)

```text
 FAIL  tests/cli.slow.test.js > quiz CLI > banks > lists the items, the templates, and the pool of a bank with items
AssertionError: expected 'sample-bank       Sample bank  3 ques…' to match /sample-countries\s+Sample countries\s…/
 FAIL  tests/cli.slow.test.js > quiz CLI > banks > lists the banks as one JSON document
AssertionError: expected { name: 'sample-bank', …(6) } to deeply equal { name: 'sample-bank', …(9) }
 FAIL  tests/generate.slow.test.js > devops generate > passes --templates through to the generator
AssertionError: expected '**[ERROR]** unrecognized arguments: -…' to contain 'no template "flag-to-name"; it has no…'
      Tests  3 failed | 25 passed (28)
```

### All Checks After the Implementation
Command: `python scripts/devops.py check` (exit code 0)

```text
All 13 markdown files passed linting.
All checks passed!
2 files already formatted
> quiz@2.0.0-pre lint
> eslint .
> quiz@2.0.0-pre test
> vitest run
 Test Files  9 passed (9)
      Tests  293 passed (293)
> quiz@2.0.0-pre test:slow
> vitest run --config vitest.slow.config.js
 Test Files  2 passed (2)
      Tests  28 passed (28)
No build step: the server runs from src/.
```

### Seeded Draws of an Existing Bank Stay the Same
Command: the generator of `main` and of this branch, same options, then `diff -r` (exit code 0)

```text
$ node {{main-checkout}}/scripts/generate-quiz.js belgian-traffic-rules --seed 2026 --tags recognize --quizzes $T/a
$ node scripts/generate-quiz.js belgian-traffic-rules --seed 2026 --tags recognize --quizzes $T/b
$ diff -r $T/a $T/b && echo IDENTICAL
IDENTICAL
$ node src/cli.js banks check
belgian-traffic-rules: ok
```
