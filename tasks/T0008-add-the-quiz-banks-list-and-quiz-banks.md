---
id: T0008
owner: ~
needs: [T0007]
branch: —
worktree: —
status: ready
started_at: —
ended_at: —
review: agent
preview: none
protocol: standard
---
# T0008: Add the quiz banks list and quiz banks check commands

## Goals
Add the `quiz banks list` and `quiz banks check` commands.
`list` shows every bank in `data/` with its question count, its languages, and its tags.
`check` validates one bank or all banks, prints every problem, and exits 1 when it finds one.
Both commands support `--format text|json`.

## Task Execution Steps
- [ ] **[Read]**      Read the technical specification and the code it names.
- [ ] **[Implement]** Author the failing tests that the technical specification names.
- [ ] **[Verify]**    Run the new tests and record their failure output.
- [ ] **[Implement]** Implement the change until the new tests pass.
- [ ] **[Verify]**    Run `python scripts/devops.py check` and record its output.
- [ ] **[Doc]**       Update the specifications, the other documentation, and CHANGELOG.md.
- [ ] **[Review]**    Obtain review approval of the finished work before completion.

## Execution Log
- [2026-12-26] **[Doc]**
  Companion task file scaffolded at task creation.
