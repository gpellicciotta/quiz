## Walkthrough & Validation

### Failing tests before the implementation
Command: `npx vitest run tests/server.test.js tests/cli.slow.test.js` (exit code 1; the slow file is excluded by the default config)

```text
 ❯ tests/server.test.js (22 tests | 1 failed) 688ms
   ❯ media files (2)
     × serves SVG and PNG files from the media folder with their content type 35ms

 FAIL  tests/server.test.js > media files > serves SVG and PNG files from the media folder with their content type
AssertionError: expected 404 to be 200 // Object.is equality
 ❯ tests/server.test.js:224:28
    223|         const svg = await fetch(`${baseUrl}/media/flag-be.svg`);
    224|         expect(svg.status).toBe(200);

 Test Files  1 failed (1)
      Tests  1 failed | 21 passed (22)
```

The refusal tests passed before the change, because every unknown path already returned 404.
They guard the implementation against path traversal.

Command: `npx vitest run --config vitest.slow.config.js tests/cli.slow.test.js` (exit code 1)

```text
- State file: state.json (new game)
- Port: 63026
[... 6 lines omitted ...]
Stopped quiz after 0.1s with status: ok
"
 ❯ tests/cli.slow.test.js:171:31
    171|         expect(result.stdout).toMatch(/- Media folder: none\n/);
 FAIL  tests/cli.slow.test.js > quiz CLI > serves the media folder beside the quiz file and names it at startup
AssertionError: expected 404 to be 200 // Object.is equality
 ❯ tests/cli.slow.test.js:190:28
    190|         expect(svg.status).toBe(200);
 Test Files  1 failed (1)
      Tests  2 failed | 9 passed (11)
```

### New tests after the implementation
Command: `npx vitest run tests/server.test.js` (exit code 0)

```text
 Test Files  1 passed (1)
      Tests  22 passed (22)
```

Command: `npx vitest run --config vitest.slow.config.js tests/cli.slow.test.js` (exit code 0)

```text
 Test Files  1 passed (1)
      Tests  11 passed (11)
```

### All checks
Command: `python scripts/devops.py check` (exit code 0), rerun after the documentation changes.
The worktree first needed `python scripts/bootstrap-dev-environment.py` to create its `.venv`.
Lines starting with `Command:`, `Process ID:`, and `>` are left out below.

```text
All 11 markdown files passed linting.
All checks passed!
2 files already formatted
 RUN  v5.1.2 C:/Dev-Projects/2026-kerstquiz/.plan/work/T0003-serve-the-media-files-of-a-quiz-from
 Test Files  6 passed (6)
      Tests  100 passed (100)
 RUN  v5.1.2 C:/Dev-Projects/2026-kerstquiz/.plan/work/T0003-serve-the-media-files-of-a-quiz-from
 Test Files  1 passed (1)
      Tests  11 passed (11)
No build step: the server runs from src/.
```

### Summary of changes
- `GET /media/{{file}}` serves image files from the folder beside the quiz file, with `nosniff` and an SVG sandbox policy.
- `quiz serve` derives the folder and logs `- Media folder: {{folder}} ({{n}} files)` or `- Media folder: none`.
