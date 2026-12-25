# Changelog
All notable changes to this project are documented here.

> Areas: `BackEnd`, `FrontEnd`, `CLI`, `Content`, `DevEx`, and `Docs`.

---

## v1.0.1-pre
- DevEx: Lowered the required Node.js version to 22.12.

## v1.0.0 [released: 2026-12-25]
- Content: Added the [Sport in 2026](quizzes/sport-2026.md) quiz next to the [2026 Kerstquiz](quizzes/kerstquiz-2026.md).
- CLI: Added `quiz serve {{quiz}}` to pick the quiz to play, and `quiz list` to list the quizzes.
- BackEnd: Added the live quiz server with registration by code, automatic grading, and saved games per quiz.
- FrontEnd: Added the presenter, moderator, and player screens with a Christmas theme and falling snow.
- Content: **[breaking]** Removed the reveal.js slide deck and its PowerShell generators.
- DevEx: Added the bootstrap and devops scripts, the CI workflow, and the plan store.
- Docs: Added the requirements, the devops guide, README screenshots, and specifications for the architecture, web UI, REST API, and quiz format.
