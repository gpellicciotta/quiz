## Technical Specifications

### Context
- `openQuestion` in `src/game.js` sends `letter` and `text` for each answer.
- `answerGrid` in `src/web/assets/common.js` builds the answer boxes for the three pages.
- Twelve traffic questions and the flag questions offer images as answers (T0009, T0012).

### Requirements
- An answer in a slide can hold `image: { url, alt }`; the question views pass it on unchanged.
- An answer with an image may have an empty `text`.
- The alt text is the accessible name of the answer; fall back to the answer letter when it is empty.
- The image keeps its aspect ratio and fits the answer box.
- Presenter screen: two to six image answers fit a 1920 x 1080 display, with and without a question image.
- Player page: image answers are large enough to tell apart at a width of 360 px.
- The selected, correct, and incorrect states and the pick names stay visible on image answers.
- The moderator view still carries no correct answer.

### Declared Files
- src/game.js
- src/web/assets/common.js
- src/web/assets/app.css
- src/web/assets/theme.css
- tests/game.test.js
- docs/specs/rest-api-spec.md
- docs/specs/web-ui-spec.md

### Tests
- Unit: a slide built in the test with image answers yields views whose answers carry `image`, for all three roles.
- Unit: the views of a text-only question carry no `image` key in their answers.
- Integration: none (the views are covered by the unit tests, and the screens by the visual verification)

### Visual Verification
- The quiz format cannot express image answers yet, so start the server from a scratch script with slides built in code.
- Capture the presenter screen and the player page with four and six image answers, in the open and the closed phase.
- Capture a text-only question before and after the change to show that it looks the same.

Completion check: `python scripts/devops.py check`
Size estimate: 7 files, 200 lines
Combined task: the view field and the answer box that shows it are not verifiable apart.
