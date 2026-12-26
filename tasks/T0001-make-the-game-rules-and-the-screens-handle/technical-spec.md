## Technical Specifications

### Context
- `ANSWER_LETTERS` in `src/game.js` fixes the letters `A` to `D`, and `submitAnswer` rejects every other letter.
- `src/web/assets/theme.css` colors only `answer-a` to `answer-d` and lays the answers out in two columns.
- `answerGrid` in `src/web/assets/common.js` already renders whatever answers a view carries.
- The saved game stores answers by letter, so the state file format does not change.

### Requirements
- `submitAnswer` accepts a letter only when the current question slide has an answer with that letter.
- Any other letter raises the existing `invalid-answer` error.
- Grading and the views work for a correct letter from `A` to `F`.
- Add colors for `answer-e` and `answer-f` that differ from `A` to `D` and from the correct and incorrect states.
- Presenter screen: two, three, four, five, and six answers fit a 1920 x 1080 display, with and without a question image.
- Player and moderator pages: the answers stay one per row and usable at a width of 360 px.
- Keep the look of a four-answer question unchanged.

### Declared Files
- src/game.js
- src/web/assets/theme.css
- src/web/assets/app.css
- tests/game.test.js
- tests/server.test.js
- docs/specs/web-ui-spec.md
- docs/specs/rest-api-spec.md
- docs/specs/architecture-spec.md

### Tests
- Unit: a six-answer slide built in the test accepts letter `F` and grades `E` as correct.
- Unit: a three-answer slide rejects letter `D` with `invalid-answer`.
- Integration: a server started with a six-answer slide accepts `POST /api/answer` with `F` and shows six answers in the player view.

### Visual Verification
- The quiz format cannot express these questions yet, so start the server from a scratch script with slides built in code.
- Capture the presenter screen and the player page with two, three, and six answers, in the open and the closed phase.
- Capture a four-answer question before and after the change to show that it looks the same.

Completion check: `python scripts/devops.py check`
Size estimate: 8 files, 220 lines
Combined task: the rules and the screens share the answer letters, and neither is verifiable without the other.
