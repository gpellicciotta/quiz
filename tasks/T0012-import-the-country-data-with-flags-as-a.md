---
id: T0012
owner: ~
needs: [T0011]
branch: —
worktree: —
status: ready
started_at: —
ended_at: —
review: agent
preview: none
protocol: standard
---
# T0012: Import the country data with flags as a question bank with a repeatable import script

## Goals
Import the country data from the country-study-help project as the question bank `data/countries/`.
A repeatable import script converts 249 countries with their name, capital, region, and flag into items.
Templates ask for the country by flag, the flag by country, the capital by country, and the country by capital.
The texts exist in English, Dutch, and Italian.
The locator maps stay out; T0013 adds them.
The user must first decide how the source rule of this project applies to generated questions.

## Task Execution Steps
- [ ] **[Read]**      Read the technical specification and the code it names.
- [ ] **[Decide]**    Ask the user how the source rule applies to generated country questions; suspend until answered.
- [ ] **[Verify]**    Fetch and read the license pages of the country data and the flag images.
- [ ] **[Implement]** Author the failing tests that the technical specification names.
- [ ] **[Verify]**    Run the new tests and record their failure output.
- [ ] **[Implement]** Implement the change until the new tests pass.
- [ ] **[Verify]**    Run `python scripts/devops.py check` and record its output.
- [ ] **[Implement]** Run the import and commit the bank data, the flags, and `SOURCES.md`.
- [ ] **[Verify]**    Run `quiz banks check countries`, then generate and play one quiz per template.
- [ ] **[Visual]**    Capture before and after screenshots of the screens and check the browser console.
- [ ] **[Doc]**       Update the specifications, the other documentation, and CHANGELOG.md.
- [ ] **[Review]**    Obtain review approval of the finished work before completion.

## Execution Log
- [2026-12-26] **[Doc]**
  Companion task file scaffolded at task creation.
