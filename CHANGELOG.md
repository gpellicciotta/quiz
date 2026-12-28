# Changelog
All notable changes to this project are documented here.

> Areas: `BackEnd`, `FrontEnd`, `CLI`, `Content`, `DevEx`, and `Docs`.

---

## v2.1.1-pre

## v2.1.0 [released: 2026-12-28]
- FrontEnd: The screens have six themes, each with its own colors and effect; the default is plain, without snow.
- FrontEnd: The moderator can pick the theme on the moderator page; all screens follow at once, also during a game.
- CLI: Added `--theme {{name}}` to `quiz serve`, and `theme` to the front matter of a quiz.
- Content: The Christmas quiz names the christmas theme, so it keeps its snow.
- FrontEnd: Long words in questions and answers break instead of running out of their box.
- FrontEnd: The correct answer turns green for every letter, and pictures have a white frame that sets them off from the background.
- FrontEnd: The presenter no longer distorts question pictures, and tall ones no longer push the question off the screen.
- CLI: `quiz serve` works without a quiz name; the moderator then chooses the first quiz before players can join.
- FrontEnd: The moderator can reopen the previous question, which discards its answers and points.
- FrontEnd: The moderator can choose the quiz for a new game, and upload a new quiz file from the moderator page.
- Content: Added a quiz about the Belgian traffic rules and four country quizzes: flags, capitals, maps, and a mix.
- FrontEnd: With a time limit, the presenter screen counts down and each question closes by itself when the time is up.
- CLI: Added `--time-limit {{seconds}}` to `quiz serve`, and `time-limit` to the front matter of a quiz.
- CLI: Added `quiz export {{quiz}}`, which writes a PDF with one question per page and a condensed answers PDF.
- DevEx: `import-bank` keeps the old bank and explains the cause when Windows refuses to replace the bank folder.
- Content: The `countries` bank has a map for all 249 items, drawn in one style from public domain Natural Earth data.
- DevEx: `import-bank countries` draws the maps with colors from one place, and no longer reads the maps of country-study-help.
- DevEx: Added `python scripts/devops.py build-world-map` to build the country shapes from a pinned Natural Earth version.

## v2.0.0 [released: 2026-12-26]
- FrontEnd: Added English, French, and Italian screens next to Dutch, with one language per game and English as default.
- CLI: Added `--language` to `quiz serve`, and the language of each quiz to `quiz list`.
- Content: A quiz can set its screen language and points per question in YAML front matter, with `(Points: {{number}})` per question.
- Content: Question headings can start with `Question` or `Domanda`.
- Content: **[breaking]** A heading with `bonus` no longer scores 5 points; use `(Points: 5)` in the heading.
- DevEx: Lowered the required Node.js version to 22.12.
- BackEnd: The game accepts only the answer letters of the current question, for two to six answers.
- FrontEnd: The screens show two to six answers, with colors for `E` and `F` and a presenter layout that fits.
- Content: A question can have two to six answers, `A.` to `F.` in order; a seventh answer is an error.
- CLI: A quiz format error now names the quiz file instead of crashing `quiz serve`.
- BackEnd: The server serves the images in the folder beside a quiz file at `/media/{{file}}`, so quizzes work offline.
- Content: A question image can name a file in the media folder of its quiz; a missing file stops `quiz serve`.
- FrontEnd: The screens can show an image in an answer box, next to or instead of the answer text.
- Content: An answer can be an image, `A. ![{{alt}}]({{file}})`, with the same rules as a question image.
- Content: Added the question bank format and a loader that lists, checks, and loads the banks in `data/`.
- CLI: Added `quiz banks list` and `quiz banks check {{bank}}`, with `--format text|json`, to list and validate question banks.
- Content: Added the `belgian-traffic-rules` bank: 353 traffic rule questions in five languages, with 197 signs and 55 photos.
- DevEx: Added `python scripts/devops.py import-bank belgian-traffic-rules` to import that bank again from verkeersregels-quiz.
- DevEx: Added `python scripts/devops.py generate {{bank}}`, which draws a seeded quiz with neutrally named media from a question bank.
- Content: A question bank can hold items with fields and templates that turn them into questions, next to written questions.
- DevEx: `generate` draws template questions with wrong answers from other items, and `--templates {{ids}}` limits the draw to those templates.
- CLI: `quiz banks list` shows the item count, the templates, and the pool size of a bank with templates.
- Content: Added the `countries` bank: 249 countries with name, capital, region, and flag, in English, Dutch, and Italian.
- DevEx: Added `python scripts/devops.py import-bank countries` to import that bank again from country-study-help.
- Content: Added 245 credited locator maps to the `countries` bank, shrunk to WebP, with `map-to-name` and `name-to-map` templates.
- DevEx: The `countries` import keeps the old bank folder when Windows refuses to move the new one into place.

## v1.0.0 [released: 2026-12-25]
- Content: Added the [Sport in 2026](quizzes/sport-2026.md) quiz next to the [2026 Kerstquiz](quizzes/kerstquiz-2026.md).
- CLI: Added `quiz serve {{quiz}}` to pick the quiz to play, and `quiz list` to list the quizzes.
- BackEnd: Added the live quiz server with registration by code, automatic grading, and saved games per quiz.
- FrontEnd: Added the presenter, moderator, and player screens with a Christmas theme and falling snow.
- Content: **[breaking]** Removed the reveal.js slide deck and its PowerShell generators.
- DevEx: Added the bootstrap and devops scripts, the CI workflow, and the plan store.
- Docs: Added the requirements, the devops guide, README screenshots, and specifications for the architecture, web UI, REST API, and quiz format.
